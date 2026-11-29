/**
 * W-ISS-C C1 判别单测（0.1.135 候）— 工单 docs/2026-11-30-wissc-ticket.md §1 格 1-3
 *
 * 格 1（#8①）：resolveModelRefStrict 合法集 = provider ref ∪ 角色别名；
 *   别名未配 = unconfigured-role（定向报错形）；其余 = unknown。
 * 格 2（#8②+#12）：resolveDefaultRole 三角色校验，未设/非法 = 'premium'（零回归锚）。
 * 格 3（#11）：ModelPoolExhaustedError 404 → /v1 定向句；quota 二态不扰。
 * 无网络/无磁盘/无 PTY（EndpointConfigSource 注入 fake，afterAll 复位）。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import {
  resolveModelRefStrict,
  resolveDefaultRole,
  ModelPoolExhaustedError,
  setEndpointConfigSource,
  resetEndpointConfigSource,
  type EndpointConfigSource,
} from '../../src/modelprovider'
import { readFileSync } from 'fs'

const fakeSource: EndpointConfigSource = {
  getRoleSetting: (role: string) =>
    ({
      premium: { models: ['provA/prem-1'] },
      fast: { models: ['provA/fast-1'] },
      small: { models: ['provA/small-1'] },
    })[role] ?? {},
  getProviders: () => ({
    provA: {
      baseURL: 'http://gw.test/v1',
      apiKey: 'k',
      models: [{ id: 'm1' }, { id: 'prem-1' }, { id: 'fast-1' }, { id: 'small-1' }],
    },
  }),
  getGlobalApiKey: () => undefined,
}

setEndpointConfigSource(fakeSource)
afterAll(() => resetEndpointConfigSource())

describe('格 1 resolveModelRefStrict — provider ref 支', () => {
  test('全 ref 形 provA/m1 → provider 命中', () => {
    const r = resolveModelRefStrict('provA/m1')
    expect(r.kind).toBe('provider')
    if (r.kind === 'provider') {
      expect(r.model.modelRef).toBe('provA/m1')
      expect(r.model.provider).toBe('provA')
      expect(r.model.modelId).toBe('m1')
    }
  })

  test('裸 id 命中 providers 表 → normalizeRef 加前缀归一（同形前缀查）', () => {
    const r = resolveModelRefStrict('m1')
    expect(r.kind).toBe('provider')
    if (r.kind === 'provider') expect(r.model.modelRef).toBe('provA/m1')
  })

  test('未知裸 id（不在表）非角色名 → unknown', () => {
    expect(resolveModelRefStrict('ghost-id-xyz').kind).toBe('unknown')
  })

  test('未知 provider 前缀 ref ghost-provider-xyz/m1 → unknown（#8 fail-open 直证形）', () => {
    expect(resolveModelRefStrict('ghost-provider-xyz/m1').kind).toBe('unknown')
  })
})

describe('格 1 resolveModelRefStrict — 角色别名支（审计合法集折入）', () => {
  test('三别名已配形 → role（helps-text 锚）', () => {
    expect(resolveModelRefStrict('premium')).toEqual({ kind: 'role', role: 'premium' })
    expect(resolveModelRefStrict('fast')).toEqual({ kind: 'role', role: 'fast' })
    expect(resolveModelRefStrict('small')).toEqual({ kind: 'role', role: 'small' })
  })

  test('别名未配 → unconfigured-role（定向报错形，非 unknown）', () => {
    // 换未注入空源判别名未配形
    setEndpointConfigSource({
      getRoleSetting: () => ({}),
      getProviders: () => ({}),
      getGlobalApiKey: () => undefined,
    })
    const r = resolveModelRefStrict('premium')
    expect(r).toEqual({ kind: 'unconfigured-role', role: 'premium' })
    setEndpointConfigSource(fakeSource)
  })

  test('判别序：别名撞 provider 名时 provider ref 合法性并集优先', () => {
    setEndpointConfigSource({
      getRoleSetting: () => ({}), // premium 角色未配
      getProviders: () => ({
        premium: { baseURL: 'http://x/v1', models: [{ id: 'mm' }] },
      }),
      getGlobalApiKey: () => undefined,
    })
    // 'premium' 命中 provider 名（resolveModel 命中）→ provider（并集语义，不误报未配角色）
    expect(resolveModelRefStrict('premium').kind).toBe('provider')
    setEndpointConfigSource(fakeSource)
  })
})

describe('格 2 resolveDefaultRole — defaultRole 读面（#8②/#12）', () => {
  test('未设（undefined）→ premium（零回归锚 §5-2）', () => {
    expect(resolveDefaultRole(undefined)).toBe('premium')
  })

  test('非法值 → premium（不变锚）', () => {
    expect(resolveDefaultRole('weird-role')).toBe('premium')
    expect(resolveDefaultRole('')).toBe('premium')
    expect(resolveDefaultRole(42)).toBe('premium')
    expect(resolveDefaultRole('Small')).toBe('premium') // 大小写敏感，严格集
  })

  test('三合法值各直通', () => {
    expect(resolveDefaultRole('premium')).toBe('premium')
    expect(resolveDefaultRole('fast')).toBe('fast')
    expect(resolveDefaultRole('small')).toBe('small')
  })
})

describe('格 3 ModelPoolExhaustedError — 404 /v1 定向句（#11）', () => {
  test('api_error_404 → Fix 追加 /v1 定向句（含 baseURL 指引）', () => {
    const err = new ModelPoolExhaustedError('premium', [
      { ref: 'provA/m1', code: 'api_error_404' },
    ])
    expect(err.message).toContain('/v1')
    expect(err.message).toContain('api_error_404 often means the URL path is wrong')
    expect(err.message).toContain('providers.<name>.baseURL')
  })

  test('quota 态无 404 → 无定向句（quota 文案二态不扰）', () => {
    const err = new ModelPoolExhaustedError('premium', [
      { ref: 'provA/m1', code: 'quota_exhausted' },
    ])
    expect(err.message).toContain('Top up your provider quota')
    expect(err.message).not.toContain('URL path is wrong')
  })

  test('credentials 态无 404 → 无定向句（既有文案逐字）', () => {
    const err = new ModelPoolExhaustedError('premium', [
      { ref: 'provA/m1', code: 'auth_error' },
    ])
    expect(err.message).toContain('Check provider credentials/quota')
    expect(err.message).not.toContain('URL path is wrong')
  })

  test('quota+404 混合 → 两句叠加（failures 结构零变）', () => {
    const err = new ModelPoolExhaustedError('premium', [
      { ref: 'provA/m1', code: 'quota_exhausted' },
      { ref: 'provA/m2', code: 'api_error_404' },
    ])
    expect(err.message).toContain('Top up your provider quota')
    expect(err.message).toContain('URL path is wrong')
    expect(err.failures).toHaveLength(2)
  })
})

describe('print.ts 组合面源钉（fail-fast + 直映射接线在场）', () => {
  const src = readFileSync(new URL('../../src/cli/print.ts', import.meta.url), 'utf8')
  test('unknown ref 报错句在场（工单格 1 文案形）', () => {
    expect(src).toContain("unknown model ref '${options.model}' (no provider entry in settings.json providers table)")
  })
  test('未配角色定向报错句在场（非 unknown 形）', () => {
    expect(src).toContain("role '${strictModelRef.role}' is not configured (modelRoles.${strictModelRef.role})")
  })
  test('defaultRole 读面接线在场（resolveDefaultRole + settings.defaultRole）', () => {
    expect(src).toContain('resolveDefaultRole(')
    expect(src).toContain("defaultRole?: string")
  })
  test('别名直映射 sessionModel 面（纯别名不 pin 字面）', () => {
    expect(src).toContain("strictModelRef?.kind === 'role' ? undefined : options.model")
  })
})

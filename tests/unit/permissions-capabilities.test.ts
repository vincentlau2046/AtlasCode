/**
 * W-APPROVALRULES-1 W1b-ii（0.1.156 候）—— `permissions capabilities`
 * 查询核心判别单测（A01/A02 腿）。
 *
 * 覆盖面：
 *  - parseCapabilitiesArgs：合法形 / 缺 --json / 缺 --version-contract /
 *    错值 / 未知参数 / 缺值（A01 help/参数一致语义）；
 *  - buildCapabilitiesSnapshot：全可用形字段序 + auto 恒
 *    classifier_unavailable（v1 接缝位诚实形）+ bypassPermissions
 *    policy_denied（policyForcePromptMode 注入）+ workspace_untrusted 腿
 *    （A02 逐项原因验证）；
 *  - readPersistedWorkspaceTrust：注入 deps 三腿——命中 / 未命中 /
 *    解析失败 fail-closed（零真实盘）；
 *  - readPolicyForcePromptMode：注入面经 getSettingsForSource？——不 mock
 *    engine（mock.module 全局泄漏坑，memory 先例）：该函数实现在 core，
 *    单测只覆盖纯投影腿（mode === 'default' | 'plan' 经模块内私有面不可
 *    直接注入——见 Ruling，投影函数留集成层验真）。
 *
 * Ruling（W1b-ii）：readPolicyForcePromptMode / readModelFace 依赖 engine
 * settings 缓存与 modelprovider 单例，同进程 mock 全局泄漏（memory
 * mock-module-export-surface 先例）——本文件不 mock 该两模块，其真实现
 * 联调归 W6 正式包联调段（A01 腿以真实包 run 验证），此处只锁纯面。
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  buildCapabilitiesSnapshot,
  parseCapabilitiesArgs,
  readPersistedWorkspaceTrust,
} from '../../src/cli/permissionsCapabilitiesCore'
import { computeWorkspaceId } from '../../src/permissions'

describe('parseCapabilitiesArgs', () => {
  test('合法形（两 flag 齐全，version-contract=1）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '1'])
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.args.json).toBe(true)
      expect(r.args.versionContract).toBe('1')
    }
  })

  test('flag 顺序无关', () => {
    const r = parseCapabilitiesArgs(['--version-contract', '1', '--json'])
    expect(r.ok).toBe(true)
  })

  test('缺 --json → 拒', () => {
    const r = parseCapabilitiesArgs(['--version-contract', '1'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--json')
  })

  test('缺 --version-contract → 拒', () => {
    const r = parseCapabilitiesArgs(['--json'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--version-contract')
  })

  test('错版本值 → 拒（fail-closed：未知契约不落默认）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '2'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('2')
  })

  test('--version-contract 缺值 → 拒', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract'])
    expect(r.ok).toBe(false)
  })

  test('未知参数 → 拒（fixture 换真未知参——W-P39-1 G2 起 --session-id 转正 additive）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '1', '--advisor', 'x'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--advisor')
  })
})

describe('buildCapabilitiesSnapshot（A01/A02 腿）', () => {
  const fullOk = {
    policyForcePromptMode: false,
    workspaceTrusted: true,
    modelSupported: true,
    classifierAvailable: true,
    scopeUnambiguous: true,
  }

  test('全可用形：六键齐 + 字段形（v/workspace_id/session_id=null/model/rules）', () => {
    const wsId = computeWorkspaceId('/tmp/ws')
    const line = buildCapabilitiesSnapshot({
      workspaceId: wsId,
      model: 'm1',
      env: fullOk,
    })
    const parsed = JSON.parse(line) as Record<string, unknown>
    expect(parsed['v']).toBe(1)
    // workspace_id = workspaceIdentity 单源（W2——回执 v1 同一生成器）
    expect(parsed['workspace_id']).toBe(wsId)
    expect(parsed['session_id']).toBeNull() // 查询零会话创建——契约红线
    expect(parsed['model']).toBe('m1')
    expect(parsed['rules']).toEqual({ v: 1, scopes: ['session', 'workspace'] })
    const modes = parsed['modes'] as Record<string, unknown>
    expect(Object.keys(modes).sort()).toEqual(
      [
        'default',
        'acceptEdits',
        'dontAsk',
        'plan',
        'bypassPermissions',
        'auto',
      ].sort(),
    )
    for (const key of Object.keys(modes)) {
      const m = modes[key] as Record<string, unknown>
      expect(m['available']).toBe(true)
    }
  })

  test('A02：classifierAvailable=false → auto 不可用 reason=classifier_unavailable（v1 接缝位诚实形，其余五键不受累）', () => {
    const line = buildCapabilitiesSnapshot({
      workspaceId: '/tmp/ws',
      model: 'm1',
      env: { ...fullOk, classifierAvailable: false },
    })
    const modes = (JSON.parse(line) as { modes: Record<string, { available: boolean; reason?: string }> }).modes
    expect(modes['auto']).toEqual({ available: false, reason: 'classifier_unavailable' })
    expect(modes['default']).toEqual({ available: true })
    expect(modes['acceptEdits']).toEqual({ available: true })
  })

  test('A02：policyForcePromptMode=true → bypassPermissions 不可用 reason=policy_denied', () => {
    const line = buildCapabilitiesSnapshot({
      workspaceId: '/tmp/ws',
      model: 'm1',
      env: { ...fullOk, policyForcePromptMode: true },
    })
    const modes = (JSON.parse(line) as { modes: Record<string, { available: boolean; reason?: string }> }).modes
    expect(modes['bypassPermissions']).toEqual({ available: false, reason: 'policy_denied' })
  })

  test('A02：workspaceTrusted=false → auto 不可用 reason=workspace_untrusted（五腿只门 auto——W1a 单源语义；五值模式不假报信任错误）', () => {
    const line = buildCapabilitiesSnapshot({
      workspaceId: '/tmp/ws',
      model: 'm1',
      env: { ...fullOk, workspaceTrusted: false },
    })
    const modes = (JSON.parse(line) as { modes: Record<string, { available: boolean; reason?: string }> }).modes
    expect(modes['auto']).toEqual({ available: false, reason: 'workspace_untrusted' })
    expect(modes['default']).toEqual({ available: true })
    expect(modes['bypassPermissions']).toEqual({ available: true })
  })

  test('A02：modelSupported=false → model=null + auto 不可用 reason=model_unsupported', () => {
    const line = buildCapabilitiesSnapshot({
      workspaceId: '/tmp/ws',
      model: null,
      env: { ...fullOk, modelSupported: false },
    })
    const parsed = JSON.parse(line) as {
      model: string | null
      modes: Record<string, { available: boolean; reason?: string }>
    }
    expect(parsed.model).toBeNull()
    expect(parsed.modes['auto']).toEqual({ available: false, reason: 'model_unsupported' })
    expect(parsed.modes['default']).toEqual({ available: true })
  })

  test('单行 JSON（无换行内嵌——stdout 恰一行契约）', () => {
    const line = buildCapabilitiesSnapshot({ workspaceId: '/w', model: null, env: fullOk })
    expect(line).not.toContain('\n')
  })
})

describe('readPersistedWorkspaceTrust（注入 deps，零真实盘）', () => {
  const configFor = (projects: Record<string, unknown>) =>
    JSON.stringify({ projects })

  const depsFor = (raw: string | null, throwOnRead = false) => ({
    readTextFile: async (_path: string) => {
      if (throwOnRead) throw new Error('boom')
      return raw
    },
    normalizeKey: (p: string) => p.replace(/\\/g, '/'),
    resolve: (...segs: string[]) =>
      segs.length > 1 && segs[1] === '..'
        ? (segs[0] as string).replace(/\/[^/]+$/, '')
        : (segs[0] as string),
  })

  test('命中：dir 精确键 hasTrustDialogAccepted=true → true', async () => {
    const deps = depsFor(
      configFor({ '/tmp/ws': { hasTrustDialogAccepted: true } }),
    )
    expect(await readPersistedWorkspaceTrust('/tmp/ws', deps)).toBe(true)
  })

  test('命中：祖先键上溯（dir 未记，父记）→ true', async () => {
    const deps = depsFor(configFor({ '/tmp': { hasTrustDialogAccepted: true } }))
    expect(await readPersistedWorkspaceTrust('/tmp/ws/sub', deps)).toBe(true)
  })

  test('未命中：无 projects / 无键 / hasTrustDialogAccepted 非 true → false', async () => {
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor('{}'))).toBe(false)
    expect(
      await readPersistedWorkspaceTrust(
        '/tmp/ws',
        depsFor(configFor({ '/tmp/ws': { hasTrustDialogAccepted: false } })),
      ),
    ).toBe(false)
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor(null))).toBe(false)
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor(''))).toBe(false)
  })

  test('fail-closed：解析失败 / 读抛异常 → false（不 false-positive 信任）', async () => {
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor('not json{'))).toBe(false)
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor(null, true))).toBe(false)
  })

  test('fail-closed：projects 非对象形 → false', async () => {
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor('{"projects":5}'))).toBe(false)
    expect(await readPersistedWorkspaceTrust('/tmp/ws', depsFor('{"projects":null}'))).toBe(false)
  })
})

describe('classifier 接缝位（W3 真实接线）', () => {
  test('W3 后 classifierAvailable = isHeadlessClassifierAvailable（small 池配置面投影；接线面归 print.ts/permissionsAutoClassifier——真实现联调归 W6）', () => {
    // 接缝面由 src 消费点锁定（print.ts/handler import isHeadlessClassifierAvailable）
    const printSrc = readFileSync(
      join(import.meta.dir, '..', '..', 'src', 'cli', 'print.ts'),
      'utf8',
    )
    expect(printSrc).toContain('isHeadlessClassifierAvailable()')
    const handlerSrc = readFileSync(
      join(
        import.meta.dir,
        '..',
        '..',
        'src',
        'cli',
        'handlers',
        'permissionsCapabilities.ts',
      ),
      'utf8',
    )
    expect(handlerSrc).toContain('isHeadlessClassifierAvailable()')
  })
})

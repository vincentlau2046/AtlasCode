/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W1 — providerSettingsCore 单测。
 *
 * 覆盖腿：canonical 稳定序列化（键排序/数组保序/缺失 vs null 区分）/
 * revision（稳定、凭据轮换轮换、隐藏端点轮换、无关元数据不轮换、恒定
 * 时间比较）/ URL 脱敏（§2a-1） / providers 投影与损坏检测（D4/R05）/
 * 角色视图（R04 configuredRef vs effectiveRef 分离）。
 * 密钥均一次性测试值（非真凭据）。
 */
import { describe, expect, test } from 'bun:test'
import {
  PROVIDER_SETTINGS_REVISION_PREFIX,
  ProviderSettingsCorruptionError,
  canonicalizeStable,
  computeProviderSettingsRevision,
  extractProviderViews,
  extractRoleViews,
  isEditableBaseUrl,
  sameRevision,
} from '../../src/cli/providerSettingsCore'

const K = Buffer.alloc(32, 7)

describe('canonicalizeStable', () => {
  test('对象键递归码元序排序', () => {
    expect(canonicalizeStable({ b: 1, a: { d: 2, c: 3 } })).toBe(
      '{"a":{"c":3,"d":2},"b":1}',
    )
  })
  test('数组保序', () => {
    expect(canonicalizeStable([3, 1, 2])).toBe('[3,1,2]')
  })
  test('缺失 vs 显式 null 区分', () => {
    expect(canonicalizeStable({ a: undefined })).toBe('{}')
    expect(canonicalizeStable({ a: null })).toBe('{"a":null}')
  })
})

describe('revision', () => {
  const base = {
    providers: {
      ex: { baseURL: 'https://example.invalid/v1', api: 'openai-completions', apiKey: 'sk-old', models: [{ id: 'm1' }] },
    },
    modelRoles: { fast: { models: [{ model: 'ex/m1' }] } },
  }
  test('同输入稳定', () => {
    const r1 = computeProviderSettingsRevision(K, base)
    const r2 = computeProviderSettingsRevision(K, structuredClone(base))
    expect(r1).toBe(r2)
    expect(r1.startsWith(PROVIDER_SETTINGS_REVISION_PREFIX)).toBe(true)
    expect(r1.length).toBe(PROVIDER_SETTINGS_REVISION_PREFIX.length + 64)
  })
  test('凭据轮换 → revision 轮换', () => {
    const rotated = structuredClone(base)
    ;(rotated.providers!.ex as Record<string, unknown>).apiKey = 'sk-new'
    expect(computeProviderSettingsRevision(K, base)).not.toBe(
      computeProviderSettingsRevision(K, rotated),
    )
  })
  test('隐藏端点（unsafe URL）变化 → revision 轮换', () => {
    const changed = structuredClone(base)
    ;(changed.providers!.ex as Record<string, unknown>).baseURL =
      'https://u:p@example.invalid/v1?x=1'
    expect(computeProviderSettingsRevision(K, base)).not.toBe(
      computeProviderSettingsRevision(K, changed),
    )
  })
  test('无关元数据（容量/显示名）不轮换', () => {
    const meta = structuredClone(base)
    ;(meta.providers!.ex as Record<string, unknown>).defaultContextWindow = 999999
    ;((meta.providers!.ex as Record<string, unknown>).models![0] as Record<string, unknown>)['name'] = 'renamed'
    expect(computeProviderSettingsRevision(K, base)).toBe(
      computeProviderSettingsRevision(K, meta),
    )
  })
  test('模型表顺序变化 → revision 轮换（池序绑定）', () => {
    const reordered = structuredClone(base)
    ;(reordered.providers!.ex as Record<string, unknown>).models = [
      { id: 'm1' },
      { id: 'm2' },
    ]
    const reordered2 = structuredClone(reordered)
    ;(reordered2.providers!.ex as Record<string, unknown>).models = [
      { id: 'm2' },
      { id: 'm1' },
    ]
    expect(computeProviderSettingsRevision(K, reordered)).not.toBe(
      computeProviderSettingsRevision(K, reordered2),
    )
  })
  test('缺密钥摘要不可离线伪造（HMAC keyed；不同 K 不同值）', () => {
    const K2 = Buffer.alloc(32, 9)
    expect(computeProviderSettingsRevision(K, base)).not.toBe(
      computeProviderSettingsRevision(K2, base),
    )
  })
  test('sameRevision：等长恒定时间 + 不等长先拒', () => {
    const r = computeProviderSettingsRevision(K, base)
    expect(sameRevision(r, r)).toBe(true)
    expect(sameRevision(r, 'ps1.' + '0'.repeat(64))).toBe(false)
    expect(sameRevision(r, undefined)).toBe(false)
    expect(sameRevision(undefined, r)).toBe(false)
    expect(sameRevision(r, r.slice(0, -1))).toBe(false)
  })
})

describe('isEditableBaseUrl（§2a-1）', () => {
  test('http/https 安全形可披露', () => {
    expect(isEditableBaseUrl('https://example.invalid/v1')).toBe(true)
    expect(isEditableBaseUrl('http://127.0.0.1:8000/v1')).toBe(true)
  })
  test('userinfo/query/fragment → 不可披露', () => {
    expect(isEditableBaseUrl('https://u:p@example.invalid/v1')).toBe(false)
    expect(isEditableBaseUrl('https://example.invalid/v1?key=1')).toBe(false)
    expect(isEditableBaseUrl('https://example.invalid/v1#frag')).toBe(false)
  })
  test('非 http(s) scheme / 坏串 / 非串 → 不可披露', () => {
    expect(isEditableBaseUrl('ftp://example.invalid')).toBe(false)
    expect(isEditableBaseUrl('not a url')).toBe(false)
    expect(isEditableBaseUrl(undefined)).toBe(false)
    expect(isEditableBaseUrl(42)).toBe(false)
  })
})

describe('extractProviderViews（D4/R02/R05）', () => {
  test('安全 URL 披露 / unsafe null / hasKey / 按序', () => {
    const views = extractProviderViews({
      providers: {
        zeta: { baseURL: 'https://z.invalid/v1', api: 'openai-completions', models: [{ id: 'z1' }], apiKey: 'sk-z' },
        alpha: { baseURL: 'https://u:p@a.invalid/v1?x=1', api: 'openai-completions', models: [] },
      },
    })
    expect(views.map((v) => v.id)).toEqual(['alpha', 'zeta'])
    expect(views[0]!.baseUrl).toBeNull()
    expect(views[0]!.hasKey).toBe(false)
    expect(views[1]!.baseUrl).toBe('https://z.invalid/v1')
    expect(views[1]!.hasKey).toBe(true)
    expect(views[1]!.rawBaseUrl).toBe('https://z.invalid/v1')
  })
  test('models 项缺 string id → 损坏 exit 1 形', () => {
    expect(() =>
      extractProviderViews({ providers: { a: { models: [{ name: 'x' }] } } }),
    ).toThrow(ProviderSettingsCorruptionError)
  })
  // W-PSREAD-1 B 形：重复 id corruption class 裁除——读面投影形状零变，重复条目两次诚实呈现
  // （写面防再入由 parseUpdateRequest 既有门承担，见 psread1-lossless-diagnostics R4a）。
  test('同 Provider 重复模型 id → 两次诚实呈现（W-PSREAD-1 B 形，旧 R05 corruption class 已裁）', () => {
    const views = extractProviderViews({
      providers: { a: { models: [{ id: 'm' }, { id: 'm' }] } },
    })
    expect(views).toHaveLength(1)
    expect(views[0]!.models).toEqual(['m', 'm'])
  })
  test('providers 非对象 → 损坏', () => {
    expect(() => extractProviderViews({ providers: 'x' })).toThrow(
      ProviderSettingsCorruptionError,
    )
    expect(() => extractProviderViews({ providers: [1] })).toThrow(
      ProviderSettingsCorruptionError,
    )
  })
  test('缺失/空 → 空表（合法，非损坏）', () => {
    expect(extractProviderViews(undefined)).toEqual([])
    expect(extractProviderViews({})).toEqual([])
  })
})

describe('extractRoleViews（R04）', () => {
  test('configuredRef 用户层直配优先 / 池首次之 / 无映射 null', () => {
    const views = extractRoleViews({
      modelRoles: {
        fast: { model: 'ex/direct' },
        premium: { models: [{ model: 'ex/poolhead' }, { model: 'ex/second' }] },
      },
    })
    expect(views.map((v) => v.id)).toEqual(['premium', 'fast', 'small'])
    expect(views.find((v) => v.id === 'fast')!.configuredRef).toBe('ex/direct')
    expect(views.find((v) => v.id === 'premium')!.configuredRef).toBe('ex/poolhead')
    expect(views.find((v) => v.id === 'small')!.configuredRef).toBeNull()
  })
  test('未解析（无 providers 表）→ effectiveRef/source null，不编造', () => {
    const views = extractRoleViews({
      modelRoles: { fast: { model: 'ex/direct' } },
    })
    // 本测试进程未注入真实 providers 表（空 stub）→ 不可解析 → null
    const fast = views.find((v) => v.id === 'fast')!
    expect(fast.configuredRef).toBe('ex/direct')
    expect(fast.effectiveRef).toBeNull()
    expect(fast.source).toBeNull()
  })
})

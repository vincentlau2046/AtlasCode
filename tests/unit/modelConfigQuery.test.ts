/**
 * W-MODELCFG-1（0.1.148 候）— contract v1 查询核心单测
 *
 * 注入面：setEndpointConfigSource 假源（per-layer roleSetting/providers/
 * availableModels/defaultRole 全控），env 快照 save/restore 隔离。
 * 覆盖：user/policy 优先序、env 覆盖 source=environment、别名/前缀 canonical、
 * choices 并集去重 + availableModels 披露过滤、credentialStatus 负控（missing
 * vs unverified）、requested 四态、脱敏白名单（响应字段全形锁）、零网络探针
 * （查询核心为同步纯函数，无 fetch 依赖面——import 面封闭）。
 * 无网络/无磁盘/无 PTY。
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  setEndpointConfigSource,
  resetEndpointConfigSource,
  type EndpointConfigSource,
} from '../../src/modelprovider/roles'
import { resolveModelConfigQuery } from '../../src/modelprovider/modelConfigQuery'
import { resetLoopFallbackForTesting } from '../../src/engine/query/loopFallbackStore'

// ── 假源构造 ─────────────────────────────────────────────────────────

interface LayerFixture {
  modelRoles?: Record<string, any>
  providers?: Record<string, any>
}

interface Fixture {
  user?: LayerFixture
  policy?: LayerFixture
  availableModels?: string[]
  defaultRole?: unknown
}

function makeSource(fx: Fixture): EndpointConfigSource {
  const layerOf = (l: 'user' | 'policy'): LayerFixture => fx[l] ?? {}
  return {
    // 级联合并形（user → policy，后者胜）：getRoleConfig/getRoleModels 消费面
    getRoleSetting: (role) => ({
      ...layerOf('user').modelRoles?.[role],
      ...layerOf('policy').modelRoles?.[role],
    }),
    getProviders: () => fx.user?.providers ?? {},
    getGlobalApiKey: () => undefined,
    getRoleSettingForLayer: (layer, role) =>
      layerOf(layer).modelRoles?.[role] ?? {},
    getAvailableModels: () => fx.availableModels,
    getDefaultRole: () => fx.defaultRole,
  }
}

// 标准两 provider 灯具：prov-a（带 key + name）与 prov-b（无 key）
const BASE_PROVIDERS = {
  'prov-a': {
    baseURL: 'https://a.example',
    apiKey: 'sk-a',
    models: [
      { id: 'model-a1', name: 'Alpha One' },
      { id: 'model-a2' },
    ],
  },
  'prov-b': {
    baseURL: 'https://b.example',
    models: [{ id: 'model-b1' }],
  },
}

// env 快照隔离（ATLAS_*_MODEL / ATLAS_*_API_KEY 全清）
const ENV_KEYS = [
  'ATLAS_PREMIUM_MODEL',
  'ATLAS_FAST_MODEL',
  'ATLAS_SMALL_MODEL',
  'ATLAS_PREMIUM_API_KEY',
  'ATLAS_FAST_API_KEY',
  'ATLAS_SMALL_API_KEY',
  'ATLAS_PREMIUM_PROVIDER',
  'ATLAS_SMALL_PROVIDER',
]
let savedEnv: Record<string, string | undefined>

beforeEach(() => {
  savedEnv = {}
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k]
    delete process.env[k]
  }
})

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  resetEndpointConfigSource()
  resetLoopFallbackForTesting()
})

// ── effectiveDefault ─────────────────────────────────────────────────

describe('effectiveDefault — 解析与 source 归属', () => {
  test('user 层直配 model → resolved + source=user', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'resolved',
      ref: 'prov-a/model-a1',
      source: 'user',
    })
  })

  test('user 层裸 model id 经 providers 前缀查 canonical 化', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'model-a1' } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'resolved',
      ref: 'prov-a/model-a1',
      source: 'user',
    })
  })

  test('policy 层供应选定值 → source=policy（policy 优先 user）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'prov-a/model-a2' } },
        },
        policy: {
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    // 直配链：getRoleConfig 经级联 getRoleSetting（stub 返回 policy 面）→
    // 假源 getRoleSetting 供 policy 直配 model-a1 → 选定值 a1 → policy 层供应
    expect(r.effectiveDefault).toMatchObject({
      status: 'resolved',
      ref: 'prov-a/model-a1',
      source: 'policy',
    })
  })

  test('env 覆盖 → source=environment（胜过 policy/user）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
        policy: {
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
      }),
    )
    process.env.ATLAS_PREMIUM_MODEL = 'prov-b/model-b1'
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'resolved',
      ref: 'prov-b/model-b1',
      source: 'environment',
    })
  })

  test('env 覆盖不可解析 ref → unavailable unknown_model', () => {
    setEndpointConfigSource(makeSource({ user: { providers: BASE_PROVIDERS } }))
    process.env.ATLAS_PREMIUM_MODEL = 'ghost/none'
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'unavailable',
      reasonCode: 'unknown_model',
    })
  })

  test('三角色全未配 → unavailable model_not_configured', () => {
    setEndpointConfigSource(makeSource({ user: { providers: BASE_PROVIDERS } }))
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'unavailable',
      reasonCode: 'model_not_configured',
    })
  })

  test('defaultRole 非法值 → 归一 premium（resolveDefaultRole 语义）', () => {
    setEndpointConfigSource(
      makeSource({
        defaultRole: 'bogus',
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toMatchObject({ status: 'resolved' })
  })

  test('policy 层角色池供应池首 → source=policy', () => {
    setEndpointConfigSource(
      makeSource({
        user: { providers: BASE_PROVIDERS },
        policy: {
          modelRoles: { premium: { models: ['prov-a/model-a2', 'prov-b/model-b1'] } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.effectiveDefault).toEqual({
      status: 'resolved',
      ref: 'prov-a/model-a2',
      source: 'policy',
    })
  })
})

// ── choices ──────────────────────────────────────────────────────────

describe('choices — 并集去重 / canonical / 披露过滤 / 凭据面', () => {
  test('池并集去重 + canonical ref + displayName', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: {
            premium: { models: ['prov-a/model-a1', 'prov-a/model-a2'] },
            fast: { models: ['prov-a/model-a2', 'prov-b/model-b1'] },
          },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    const refs = r.choices.map(c => c.ref)
    expect(refs).toEqual([
      'prov-a/model-a1',
      'prov-a/model-a2',
      'prov-b/model-b1',
    ])
    const a1 = r.choices[0]!
    expect(a1.displayName).toBe('Alpha One') // provider 元数据 name
    expect(a1.reasonCode).toBeNull()
    expect(a1.source).toBe('user')
    expect(a1.credentialStatus).toBe('unverified') // prov-a 带 key
    const b1 = r.choices[2]!
    expect(b1.displayName).toBe('prov-b/model-b1') // 无 name → ref
    // b1 无 provider key 且贡献角色（premium/fast）无 settings/env key →
    // 最小形裁定 'missing'（负控主腿在下一 test）
    expect(b1.credentialStatus).toBe('missing')
  })

  test('裸 id 池条目 canonical 化（providers 前缀查）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { small: { models: ['model-b1'] } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.choices.map(c => c.ref)).toEqual(['prov-b/model-b1'])
  })

  test('零凭据 → credentialStatus=missing（负控）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: { 'prov-b': BASE_PROVIDERS['prov-b'] },
          modelRoles: { small: { models: ['prov-b/model-b1'] } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.choices[0]!.credentialStatus).toBe('missing')
    // 响应中零凭据泄漏（脱敏白名单）
    expect(JSON.stringify(r)).not.toContain('apiKey')
    expect(JSON.stringify(r)).not.toContain('sk-')
    expect(JSON.stringify(r)).not.toContain('baseURL')
  })

  test('角色 env API key 在场 → unverified（ATLAS_<ROLE>_API_KEY 源）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: { 'prov-b': BASE_PROVIDERS['prov-b'] },
          modelRoles: { small: { models: ['prov-b/model-b1'] } },
        },
      }),
    )
    process.env.ATLAS_SMALL_API_KEY = 'sk-env'
    const r = resolveModelConfigQuery({})
    expect(r.choices[0]!.credentialStatus).toBe('unverified')
  })

  test('availableModels 未设 → 全放行；空数组 → 全禁（choices=[]）', () => {
    const fx: Fixture = {
      user: {
        providers: BASE_PROVIDERS,
        modelRoles: { premium: { models: ['prov-a/model-a1'] } },
      },
    }
    setEndpointConfigSource(makeSource(fx))
    expect(resolveModelConfigQuery({}).choices.length).toBe(1)
    // 空数组 = 全禁
    setEndpointConfigSource(
      makeSource({ ...fx, availableModels: [] }),
    )
    expect(resolveModelConfigQuery({}).choices).toEqual([])
  })

  test('availableModels 通配：角色别名放行池成员 + 具体条目过滤他者', () => {
    const fx: Fixture = {
      user: {
        providers: BASE_PROVIDERS,
        modelRoles: { premium: { models: ['prov-a/model-a1'] } },
      },
      availableModels: ['premium'],
    }
    setEndpointConfigSource(makeSource(fx))
    expect(resolveModelConfigQuery({}).choices.map(c => c.ref)).toEqual([
      'prov-a/model-a1',
    ])
    // 具体条目放行本尊、过滤他者
    setEndpointConfigSource(
      makeSource({
        ...fx,
        availableModels: ['model-a1'],
      }),
    )
    // model-a1 ∈ premium 池（modelId 直中）→ 保留
    expect(resolveModelConfigQuery({}).choices.map(c => c.ref)).toEqual([
      'prov-a/model-a1',
    ])
    setEndpointConfigSource(
      makeSource({
        ...fx,
        availableModels: ['model-b1'],
      }),
    )
    // a1 不在表 → 不列
    expect(resolveModelConfigQuery({}).choices).toEqual([])
  })

  test('不可解析池条目不暴露（静默滤除）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { models: ['ghost/none', 'prov-a/model-a1'] } },
        },
      }),
    )
    const r = resolveModelConfigQuery({})
    expect(r.choices.map(c => c.ref)).toEqual(['prov-a/model-a1'])
  })
})

// ── requested ────────────────────────────────────────────────────────

describe('requested — 四态与 gate', () => {
  const baseFx: Fixture = {
    user: {
      providers: BASE_PROVIDERS,
      modelRoles: { premium: { model: 'prov-a/model-a1' } },
    },
  }

  test('provider ref 命中 → resolved（canonical）+ requested 仅在 --ref 时在', () => {
    setEndpointConfigSource(makeSource(baseFx))
    const withoutRef = resolveModelConfigQuery({})
    expect('requested' in withoutRef).toBe(false)
    const withRef = resolveModelConfigQuery({ ref: 'prov-a/model-a2' })
    expect(withRef.requested).toEqual({
      status: 'resolved',
      ref: 'prov-a/model-a2',
      source: 'user',
    })
  })

  test('裸 id → canonical ref（前缀查）', () => {
    setEndpointConfigSource(makeSource(baseFx))
    const r = resolveModelConfigQuery({ ref: 'model-b1' })
    expect(r.requested).toEqual({
      status: 'resolved',
      ref: 'prov-b/model-b1',
      source: 'user',
    })
  })

  test('角色别名 → canonical（池首）+ source 按层', () => {
    setEndpointConfigSource(makeSource(baseFx))
    const r = resolveModelConfigQuery({ ref: 'premium' })
    expect(r.requested).toEqual({
      status: 'resolved',
      ref: 'prov-a/model-a1',
      source: 'user',
    })
  })

  test('未配角色别名 → unavailable model_not_configured', () => {
    setEndpointConfigSource(makeSource(baseFx))
    const r = resolveModelConfigQuery({ ref: 'small' })
    expect(r.requested).toEqual({
      status: 'unavailable',
      reasonCode: 'model_not_configured',
    })
  })

  test('未知 ref → unavailable unknown_model', () => {
    setEndpointConfigSource(makeSource(baseFx))
    const r = resolveModelConfigQuery({ ref: 'ghost/none' })
    expect(r.requested).toEqual({
      status: 'unavailable',
      reasonCode: 'unknown_model',
    })
  })

  test('availableModels 门拒绝显式 ref → policy_denied（choices 同步不列）', () => {
    setEndpointConfigSource(
      makeSource({
        ...baseFx,
        availableModels: ['prov-b/model-b1'],
      }),
    )
    const r = resolveModelConfigQuery({ ref: 'prov-a/model-a1' })
    expect(r.requested).toEqual({
      status: 'unavailable',
      reasonCode: 'policy_denied',
    })
    // 门内 ref 仍 resolved
    const ok = resolveModelConfigQuery({ ref: 'prov-b/model-b1' })
    expect(ok.requested).toMatchObject({ status: 'resolved' })
  })
})

// ── 脱敏红线（响应字段全形锁）───────────────────────────────────────

describe('脱敏白名单 — 响应只含契约声明字段', () => {
  test('全形键集锁（顶层 + choice）', () => {
    setEndpointConfigSource(
      makeSource({
        user: {
          providers: BASE_PROVIDERS,
          modelRoles: { premium: { model: 'prov-a/model-a1' } },
        },
      }),
    )
    const r = resolveModelConfigQuery({ ref: 'prov-a/model-a1' })
    expect(Object.keys(r).sort()).toEqual([
      'choices',
      'effectiveDefault',
      'requested',
      'schemaVersion',
    ])
    expect(r.schemaVersion).toBe(1)
    for (const c of r.choices) {
      expect(Object.keys(c).sort()).toEqual([
        'credentialStatus',
        'displayName',
        'reasonCode',
        'ref',
        'source',
      ])
    }
    // 恒无执行副作用面（同步纯函数：无 fetch/child_process 引用保证由
    // import 封闭面 + 查询核心无 await 双保险）
    expect(JSON.stringify(r)).not.toContain('sk-a')
    expect(JSON.stringify(r)).not.toContain('https://')
  })
})

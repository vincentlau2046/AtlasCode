/**
 * W-ALLOWLIST-1 @0.1.150 — 执行侧 availableModels 策略门单测
 *
 * 覆盖（工单 §3a 有向 delta 通道列名报备）：
 *   1. isAllowedByPolicyList 纯匹配核心（查询/执行共享判定单源）：空表全禁、
 *      直配（canonical ref / 裸 modelId）、角色别名通配（池成员 modelId）、
 *      池首视图命中（getRoleModel 语义 = 直配优先）、跨 provider 同 ID、
 *      大小写归一、表外拒绝。
 *   2. createModelPolicyGate 启动快照：availableModels 未设 = undefined（零门）；
 *      空数组 = active 门全禁；快照冻结语义（工厂后改 stub 源 availableModels
 *      不影响已建 gate 判定——不逐请求重读）。
 *   3. deniesRef：可解析被拒 = true / 不可解析 ref = false（原 unknown_reference
 *      错误路径保留）。
 *   4. isRefDisclosable 重锚恒等锚：重锚后查询面语义与共享核心一致（同 fixture
 *      下两入口同判）。
 *   5. pickNextAllowedFallbackRef（turnRecovery）：无门 = nextFallbackRef 恒等
 *      退化形；被拒候选跳过 + consumed 推进游标；全拒 = pinned undefined；
 *      consumed 不重复纳入 tried。
 * 注入面同 modelConfigQuery.test.ts（setEndpointConfigSource 假源 + env 快照
 * 隔离）。无网络/无磁盘/无 PTY。
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  setEndpointConfigSource,
  resetEndpointConfigSource,
  type EndpointConfigSource,
} from '../../src/modelprovider/roles'
import {
  isAllowedByPolicyList,
  createModelPolicyGate,
  ModelPolicyDeniedError,
} from '../../src/modelprovider/modelPolicyGate'
import { isRefDisclosable } from '../../src/modelprovider/modelConfigQuery'
import { pickNextAllowedFallbackRef } from '../../src/engine/query/turnRecovery'
import { resolveModel } from '../../src/modelprovider/roles'

// ── 假源构造（同 modelConfigQuery.test.ts 形）────────────────────────

interface Fixture {
  modelRoles?: Record<string, any>
  providers?: Record<string, any>
  availableModels?: string[]
  defaultRole?: unknown
}

function makeSource(fx: Fixture): EndpointConfigSource {
  return {
    getRoleSetting: (role) => fx.modelRoles?.[role] ?? {},
    getProviders: () => fx.providers ?? {},
    getGlobalApiKey: () => undefined,
    getRoleSettingForLayer: (_layer, role) => fx.modelRoles?.[role] ?? {},
    getAvailableModels: () => fx.availableModels,
    getDefaultRole: () => fx.defaultRole,
  }
}

const PROVIDERS = {
  'prov-a': {
    baseURL: 'https://a.example',
    apiKey: 'sk-a',
    models: [
      { id: 'model-a1' },
      { id: 'model-a2' },
    ],
  },
  'prov-b': {
    baseURL: 'https://b.example',
    models: [
      { id: 'model-a1' }, // 跨 provider 同 ID
      { id: 'model-b1' },
    ],
  },
}

// env 快照隔离（ATLAS_*_MODEL 全清——池臂环境面不串测试）
const ENV_KEYS = ['ATLAS_PREMIUM_MODEL', 'ATLAS_FAST_MODEL', 'ATLAS_SMALL_MODEL']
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
})

// ── 1. 共享匹配核心 ─────────────────────────────────────────────────

describe('isAllowedByPolicyList 共享匹配核心', () => {
  const pools = { premium: ['model-a1'], fast: ['model-a2'] }
  const heads = { premium: 'model-a1', fast: 'model-a2' }

  test('空表全禁', () => {
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' }, [], pools, heads)).toBe(false)
  })

  test('直配 canonical ref / 裸 modelId 命中（大小写归一）', () => {
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' }, ['prov-a/model-a1'], pools, heads)).toBe(true)
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a2', modelId: 'model-a2' }, ['MODEL-A2'], pools, heads)).toBe(true)
  })

  test('角色别名通配：池成员 modelId 命中', () => {
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' }, ['premium'], pools, heads)).toBe(true)
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a2', modelId: 'model-a2' }, ['fast'], pools, heads)).toBe(true)
  })

  test('池首视图命中（getRoleModel 语义位）', () => {
    expect(isAllowedByPolicyList({ modelRef: 'prov-b/model-a1', modelId: 'model-a1' }, ['premium'], pools, heads)).toBe(true)
  })

  test('表外拒绝', () => {
    expect(isAllowedByPolicyList({ modelRef: 'prov-a/model-a2', modelId: 'model-a2' }, ['premium'], pools, heads)).toBe(false)
  })
})

// ── 2. 启动快照门 ───────────────────────────────────────────────────

describe('createModelPolicyGate 启动快照', () => {
  test('availableModels 未设 = undefined（零门）', () => {
    setEndpointConfigSource(makeSource({ providers: PROVIDERS }))
    expect(createModelPolicyGate()).toBeUndefined()
  })

  test('空数组 = active 门全禁', () => {
    setEndpointConfigSource(makeSource({ providers: PROVIDERS, availableModels: [] }))
    const gate = createModelPolicyGate()
    expect(gate?.active).toBe(true)
    expect(gate?.isAllowed({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' })).toBe(false)
  })

  test('快照冻结：建门后改源 availableModels 不影响判定（不逐请求重读）', () => {
    setEndpointConfigSource(makeSource({ providers: PROVIDERS, availableModels: ['prov-a/model-a1'] }))
    const gate = createModelPolicyGate()
    expect(gate?.isAllowed({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' })).toBe(true)
    // 运行中改白名单（撤销许可）→ 本次 gate 视图不变（下一次调用生效）
    setEndpointConfigSource(makeSource({ providers: PROVIDERS, availableModels: [] }))
    expect(gate?.isAllowed({ modelRef: 'prov-a/model-a1', modelId: 'model-a1' })).toBe(true)
  })

  test('角色别名通配执行侧同判（表内家族别名 premium 形）', () => {
    setEndpointConfigSource(
      makeSource({
        providers: PROVIDERS,
        modelRoles: {
          premium: { models: [{ model: 'prov-a/model-a1' }, { model: 'prov-a/model-a2' }] },
          fast: { models: [{ model: 'prov-b/model-a1' }] },
          small: { models: [{ model: 'prov-a/model-a1' }] },
        },
        availableModels: ['premium'],
      }),
    )
    const gate = createModelPolicyGate()
    // premium 池成员放行（含非首成员）
    expect(gate?.isAllowed({ modelRef: 'prov-a/model-a2', modelId: 'model-a2' })).toBe(true)
    // 跨 provider 同 ID 命中（既有语义：按解析后 modelId 比对，工单 §2 通配边界显文）
    expect(gate?.isAllowed({ modelRef: 'prov-b/model-a1', modelId: 'model-a1' })).toBe(true)
    // 池外独有 id 拒绝（不在 premium 池、无直配命中）
    expect(gate?.isAllowed({ modelRef: 'prov-b/model-b1', modelId: 'model-b1' })).toBe(false)
  })

  test('deniesRef：[] 拒绝全部可解析 / 未知 provider 不拒（原错误路径保留）', () => {
    setEndpointConfigSource(makeSource({ providers: PROVIDERS, availableModels: [] }))
    const gate = createModelPolicyGate()
    expect(gate?.deniesRef('prov-a/model-a1')).toBe(true)
    // 工单 §2-1：显式 [] 拒绝「全部可解析模型」——providers 表项在、id 未列
    // 亦属可解析（resolveModel 命中 provider 即返），照拒。
    expect(gate?.deniesRef('prov-a/nonexistent')).toBe(true)
    // 未知 provider = 不可解析 → 不拒（provider 循环 unknown_reference 原路径）
    expect(gate?.deniesRef('unknown-provider/x')).toBe(false)
  })

  test('ModelPolicyDeniedError 判别锚（instanceof + 安全文案零泄漏形）', () => {
    const err = new ModelPolicyDeniedError()
    expect(err instanceof ModelPolicyDeniedError).toBe(true)
    expect(err.message).not.toMatch(/sk-/)
    expect(err.message).not.toMatch(/prov-a/)
  })
})

// ── 3. isRefDisclosable 重锚恒等锚 ──────────────────────────────────

describe('isRefDisclosable 重锚（查询/执行同源）', () => {
  test('同 fixture 下查询面与共享核心同判', () => {
    setEndpointConfigSource(
      makeSource({
        providers: PROVIDERS,
        modelRoles: { premium: { models: [{ model: 'prov-a/model-a1' }] } },
        availableModels: ['premium', 'prov-a/model-a2'],
      }),
    )
    const a1 = resolveModel('prov-a/model-a1')!
    const b1 = resolveModel('prov-b/model-a1')!
    const a2 = resolveModel('prov-a/model-a2')!
    expect(isRefDisclosable(a1)).toBe(true) // premium 池通配
    expect(isRefDisclosable(a2)).toBe(true) // 直配
    expect(isRefDisclosable(b1)).toBe(true) // 跨 provider 同 ID 命中（既有语义）
    const b1x = resolveModel('prov-b/model-b1')!
    expect(isRefDisclosable(b1x)).toBe(false) // 池外独有 id 拒绝
  })
})

// ── 4. 回合级 fallback 先判定后切换 ─────────────────────────────────

describe('pickNextAllowedFallbackRef', () => {
  const denied = (ref: string) => ref === 'prov-a/denied'

  test('无门 = nextFallbackRef 恒等退化形', () => {
    expect(pickNextAllowedFallbackRef(['a', 'b'], new Set())).toEqual({ pinned: 'a', consumed: ['a'] })
    expect(pickNextAllowedFallbackRef(['a', 'b'], new Set(['a']))).toEqual({ pinned: 'b', consumed: ['b'] })
    expect(pickNextAllowedFallbackRef(undefined, new Set()).pinned).toBeUndefined()
    expect(pickNextAllowedFallbackRef(['a'], new Set(['a'])).pinned).toBeUndefined()
  })

  test('被拒候选跳过 + consumed 推进游标', () => {
    const pick = pickNextAllowedFallbackRef(['prov-a/denied', 'ok'], new Set(), { deniesRef: denied })
    expect(pick.pinned).toBe('ok')
    expect(pick.consumed).toEqual(['prov-a/denied', 'ok'])
  })

  test('全表被拒 = pinned undefined（穿透原错误）', () => {
    const pick = pickNextAllowedFallbackRef(['prov-a/denied'], new Set(), { deniesRef: denied })
    expect(pick.pinned).toBeUndefined()
    expect(pick.consumed).toEqual(['prov-a/denied'])
  })

  test('consumed 不重复纳入已 tried 集', () => {
    const pick = pickNextAllowedFallbackRef(['a', 'b'], new Set(['a']), { deniesRef: () => false })
    expect(pick.pinned).toBe('b')
    expect(pick.consumed).toEqual(['b'])
  })
})

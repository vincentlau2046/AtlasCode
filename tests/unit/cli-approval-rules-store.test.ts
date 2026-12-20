// W-APPROVALRULES-1 W4 wiring 单测（0.1.156 候；冻结契约 §4/§8 落钉 C）：
// assembleRuleOffer 合格面（WebSearch 唯一 v1 合格 + pending 登记）、
// handleDecideAndSave 校验链（落钉 C：unknown offer → expired；一次性
// already_consumed；TTL 过期 → expired；scope_denied；stale；storage_error；
// committed + W5 result 记录）、matchSavedRuleForCall 命中/未命中。
import { afterEach, describe, expect, test } from 'bun:test'
import {
  assembleRuleOffer,
  getLastRuleResult,
  handleDecideAndSave,
  isRuleOfferEligibleTool,
  matchSavedRuleForCall,
  registerPendingRuleOfferForTests,
  resetApprovalRuleStoreDepsForTests,
  resetPendingRuleOffersForTests,
  type PendingRuleOffer,
} from '../../src/cli/approvalRulesStore'
import type {
  ApprovalRuleStore,
  ApprovalRuleStoreDeps,
} from '../../src/permissions/approvalRules'

/** 内存 store 替身注入（复用 approvalRules 事务语义）。 */
function makeMemDeps(initial?: ApprovalRuleStore): {
  deps: ApprovalRuleStoreDeps
  store: ApprovalRuleStore
} {
  const store: ApprovalRuleStore =
    initial ?? { v: 1, revision: 0, rules: [] }
  const deps: ApprovalRuleStoreDeps = {
    readStore: async () =>
      JSON.parse(JSON.stringify(store)) as ApprovalRuleStore,
    writeStore: async next => {
      store.v = next.v
      store.revision = next.revision
      store.rules = next.rules
    },
    withLock: async fn => await fn(),
    now: () => new Date(),
  }
  return { deps, store }
}

afterEach(() => {
  resetApprovalRuleStoreDepsForTests(undefined)
  resetPendingRuleOffersForTests()
})

describe('isRuleOfferEligibleTool 契约 §4 v1 清单', () => {
  test('WebSearch 合格；写入类/MCP/其他不合格（MCP trust face = W6 seam）', () => {
    expect(isRuleOfferEligibleTool('WebSearch')).toBe(true)
    expect(isRuleOfferEligibleTool('WebFetch')).toBe(false)
    expect(isRuleOfferEligibleTool('Bash')).toBe(false)
    expect(isRuleOfferEligibleTool('mcp__server__tool')).toBe(false)
  })
})

describe('assembleRuleOffer 组装 + pending 登记（落钉 C）', () => {
  test('WebSearch：offer_id/revision/scopes 双形/10min TTL', async () => {
    const { deps } = makeMemDeps({ v: 1, revision: 4, rules: [] })
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    expect(offer).toBeDefined()
    if (offer === undefined) return
    expect(offer.revision).toBe(4)
    expect(offer.scopes).toEqual(['session', 'workspace'])
    const expires = new Date(offer.expires_at).getTime()
    expect(expires - Date.now()).toBeGreaterThan(9 * 60 * 1000)
    expect(expires - Date.now()).toBeLessThanOrEqual(10 * 60 * 1000)
    expect(offer.preview).toContain('WebSearch')
    // 预览禁原始参数（display_name engine 生成同源纪律）
    expect(offer.preview).not.toContain('atlas')
  })
  test('不合格工具返回 undefined（零 pending 登记）', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'Bash',
      toolInput: { command: 'ls' },
      sessionId: 's-1',
    })
    expect(offer).toBeUndefined()
  })
})

describe('handleDecideAndSave 校验链（契约 §8 依序）', () => {
  test('unknown offer_id → expired（落钉 C：重启失效=expired 非 invalid_request）', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-1',
      offerId: 'missing',
      scope: 'session',
      expectedRevision: 0,
    })
    expect(result).toEqual({ ok: false, errorCode: 'expired' })
    expect(getLastRuleResult('op-1')?.status).toBe('failed')
    expect(getLastRuleResult('op-1')?.error).toBe('expired')
  })

  test('committed：params 从 pending 固化 + 规则落盘 + consumed 一次性', async () => {
    const { deps, store } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-2',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: offer.revision,
    })
    expect(result.ok).toBe(true)
    if (result.ok !== true) return
    expect(result.revision).toBe(1)
    expect(store.rules).toHaveLength(1)
    expect(store.rules[0]!.tool_name).toBe('WebSearch')
    expect(store.rules[0]!.params).toEqual({ query: 'atlas' })
    expect(store.rules[0]!.session_id).toBe('s-1')
    expect(getLastRuleResult('op-2')?.status).toBe('committed')
    // 一次性：同 offer 二次 decide → already_consumed
    const second = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-3',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: 1,
    })
    expect(second).toEqual({ ok: false, errorCode: 'already_consumed' })
  })

  test('TTL 过期 → expired（测试缝直注过期 pending；候选过期与持久规则寿命分开）', async () => {
    const { deps, store } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    registerPendingRuleOfferForTests({
      offer_id: 'stale-offer',
      tool_name: 'WebSearch',
      params: { query: 'x' },
      scopes: ['session', 'workspace'],
      expires_at: Date.now() - 1,
      revision: 0,
      workspace_id: 'w-test',
      session_id: 's-1',
      consumed: false,
    })
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-ttl',
      offerId: 'stale-offer',
      scope: 'session',
      expectedRevision: 0,
    })
    expect(result).toEqual({ ok: false, errorCode: 'expired' })
    expect(store.rules).toHaveLength(0)
    expect(getLastRuleResult('op-ttl')?.error).toBe('expired')
  })

  test('scope ∉ offer.scopes → scope_denied（不写盘）', async () => {
    const { deps, store } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    registerPendingRuleOfferForTests({
      offer_id: 'scoped-offer',
      tool_name: 'WebSearch',
      params: { query: 'x' },
      scopes: ['session'],
      expires_at: Date.now() + 60_000,
      revision: 0,
      workspace_id: 'w-test',
      session_id: 's-1',
      consumed: false,
    })
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-scope',
      offerId: 'scoped-offer',
      scope: 'workspace',
      expectedRevision: 0,
    })
    expect(result).toEqual({ ok: false, errorCode: 'scope_denied' })
    expect(store.rules).toHaveLength(0)
  })

  test('revision 不符 → stale（不写盘）', async () => {
    const { deps, store } = makeMemDeps({ v: 1, revision: 7, rules: [] })
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'x' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    // 并发写推进 revision（模拟第二进程保存）
    store.revision = 8
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-4',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: offer.revision,
    })
    expect(result).toEqual({ ok: false, errorCode: 'stale' })
    expect(store.rules).toHaveLength(0)
    expect(getLastRuleResult('op-4')?.error).toBe('stale')
  })

  test('storage_error：writeStore 抛 → failed 事件码（决策不拖累由通道层保证）', async () => {
    const mem = makeMemDeps()
    const deps: ApprovalRuleStoreDeps = {
      ...mem.deps,
      writeStore: async () => {
        throw new Error('ENOSPC')
      },
    }
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'x' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    const result = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-5',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: offer.revision,
    })
    expect(result).toEqual({ ok: false, errorCode: 'storage_error' })
    expect(getLastRuleResult('op-5')?.error).toBe('storage_error')
  })
})

describe('matchSavedRuleForCall 前置腿', () => {
  test('命中：同 workspace + 逐字参数 + scope', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    const saved = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-6',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: offer.revision,
    })
    if (saved.ok !== true) throw new Error('save failed')
    const matched = await matchSavedRuleForCall({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    expect(matched?.rule_id).toBeDefined()
  })
  test('参数非逐字不命中', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-7',
      offerId: offer.offer_id,
      scope: 'session',
      expectedRevision: offer.revision,
    })
    const matched = await matchSavedRuleForCall({
      toolName: 'WebSearch',
      toolInput: { query: 'other' },
      sessionId: 's-1',
    })
    expect(matched).toBeUndefined()
  })
  test('空 store → undefined', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const matched = await matchSavedRuleForCall({
      toolName: 'WebSearch',
      toolInput: { query: 'x' },
      sessionId: 's-1',
    })
    expect(matched).toBeUndefined()
  })
})

// 类型面引用保活（PendingRuleOffer 导出面契约——W5 result 查询消费）
export type { PendingRuleOffer }

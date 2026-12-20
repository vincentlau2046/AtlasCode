/**
 * approvalRules — Always 候选/持久规则存储与匹配纯核（W-APPROVALRULES-1 W4，
 * 0.1.156 候；SDD §3 + 冻结契约 §3 scope 双形 / §4 工具清单 / §5 管理命令）。
 *
 * 安全语义（SDD §3 逐字折）：
 *  - 引擎保存不可变 pending，绑定用户/工作区/会话/轮次/审批 ID/操作 ID/
 *    工具身份/完整规范化参数/策略版本/有效期/候选范围/规则集 revision
 *    （pending = 进程内存 Map——落钉 C：重启即失效，decide 引用未知
 *    offer_id → error 'expired'，冻结契约 §8）；
 *  - 匹配须覆盖所有影响行为的参数：匹配 = tool_name + **全量参数逐字
 *    deep-equal**（键序无关、值恒等）——不允许前缀/通配/子集匹配；
 *  - scope 双形（契约 §3）：session = 同用户+同工作区+同会话（resume 有效、
 *    fork/新会话不继承）；workspace = 同用户+同工作区（须单独明示确认）；
 *  - 客户端禁提交规则文本/替换参数/扩 scope（引擎生成窄规则唯一来源——
 *    rule 对象含 engine 生成 display_name，本核是唯一写入方）；
 *  - 候选过期与持久规则寿命分开表示（v1：持久规则无 expires_at）。
 *
 * 存储引擎（落钉定形）：单 JSON 文件 + proper-lockfile 跨进程互斥（依赖
 * 已在 package.json dependencies——打包证据面）+ tmp+rename 原子写。文件 =
 * `<configHome>/approval-rules.json`，schema {v:1, revision, rules[]}。
 * 本核为纯逻辑 + fs 注入（DEP-2 permissions allow=[shared]；真实 fs/lock
 * 面 = cli 域 approvalRulesStore wiring）。
 */

import { randomUUID } from 'crypto'

export type ApprovalRuleScope = 'session' | 'workspace'

export type SavedApprovalRule = {
  rule_id: string
  version_contract: 1
  /** engine 生成（契约 §2：AtlasWeb 缺面补齐——展示名唯一来源=引擎）。 */
  display_name: string
  tool_name: string
  /** 全量规范化参数（匹配逐字 deep-equal；引擎从真实 tool input 固化）。 */
  params: Record<string, unknown>
  scope: ApprovalRuleScope
  workspace_id: string
  /** session scope 必带；workspace scope 恒缺席。 */
  session_id?: string
  created_at: string
  revision: number
}

export type ApprovalRuleStore = {
  v: 1
  revision: number
  rules: SavedApprovalRule[]
}

export type ApprovalRuleStoreDeps = {
  readStore(): Promise<ApprovalRuleStore | null> // null = 文件不存在
  writeStore(store: ApprovalRuleStore): Promise<void>
  withLock<T>(fn: () => Promise<T>): Promise<T>
  now(): Date
}

export const EMPTY_RULE_STORE: ApprovalRuleStore = {
  v: 1,
  revision: 0,
  rules: [],
}

/**
 * 稳定串行化（键序无关 deep-equal 匹配底座；数组序敏感——参数数组序影响
 * 行为，属「影响行为的参数」）。
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`
}

export function paramsMatchExactly(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  return stableStringify(a) === stableStringify(b)
}

/**
 * scope 有效性判定（契约 §3）：session = 同 workspace + 同 session；
 * workspace = 同 workspace（用户隔离由 workspace_id 生成器承载）。
 */
export function ruleScopeMatches(
  rule: SavedApprovalRule,
  ctx: { workspaceId: string; sessionId: string },
): boolean {
  if (rule.workspace_id !== ctx.workspaceId) return false
  if (rule.scope === 'session') return rule.session_id === ctx.sessionId
  return true
}

/**
 * 匹配持久规则（checkPermission ask 前置腿消费；命中 = 窄自动放行）。
 * 无匹配 / scope 不符 / 参数非逐字 → null（不放宽）。
 */
export function matchApprovalRule(
  rules: ReadonlyArray<SavedApprovalRule>,
  query: {
    toolName: string
    input: Record<string, unknown>
    workspaceId: string
    sessionId: string
  },
): SavedApprovalRule | null {
  for (const rule of rules) {
    if (rule.tool_name !== query.toolName) continue
    if (!ruleScopeMatches(rule, query)) continue
    if (!paramsMatchExactly(rule.params, query.input)) continue
    return rule
  }
  return null
}

export type SaveRuleResult =
  | { status: 'committed'; rule: SavedApprovalRule; revision: number }
  | { status: 'stale'; revision: number }
  | { status: 'storage_error'; reason: string }

/**
 * 保存规则（事务：lock → load → expectedRevision 校验 → 追加 → revision+1
 * → 原子写）。expectedRevision 不符 → stale（八枚举失败码之一）。
 */
export async function saveApprovalRule(
  deps: ApprovalRuleStoreDeps,
  input: {
    display_name: string
    tool_name: string
    params: Record<string, unknown>
    scope: ApprovalRuleScope
    workspace_id: string
    session_id?: string
    expected_revision: number
  },
): Promise<SaveRuleResult> {
  try {
    return await deps.withLock(async () => {
      const store = (await deps.readStore()) ?? EMPTY_RULE_STORE
      if (store.revision !== input.expected_revision) {
        return { status: 'stale', revision: store.revision }
      }
      const rule: SavedApprovalRule = {
        rule_id: randomUUID(),
        version_contract: 1,
        display_name: input.display_name,
        tool_name: input.tool_name,
        params: input.params,
        scope: input.scope,
        workspace_id: input.workspace_id,
        ...(input.scope === 'session' && input.session_id !== undefined
          ? { session_id: input.session_id }
          : {}),
        created_at: deps.now().toISOString(),
        revision: store.revision + 1,
      }
      const next: ApprovalRuleStore = {
        v: 1,
        revision: store.revision + 1,
        rules: [...store.rules, rule],
      }
      await deps.writeStore(next)
      return { status: 'committed', rule, revision: next.revision }
    })
  } catch (error) {
    return {
      status: 'storage_error',
      reason: error instanceof Error ? error.name : 'Unknown',
    }
  }
}

export type RevokeRuleResult =
  | { status: 'committed'; revision: number }
  | { status: 'not_found' }
  | { status: 'stale'; revision: number }
  | { status: 'storage_error'; reason: string }

/** 撤销规则（scope 校验由调用面做——本核按 rule_id 精确删）。 */
export async function revokeApprovalRule(
  deps: ApprovalRuleStoreDeps,
  input: { rule_id: string; expected_revision: number },
): Promise<RevokeRuleResult> {
  try {
    return await deps.withLock(async () => {
      const store = (await deps.readStore()) ?? EMPTY_RULE_STORE
      if (store.revision !== input.expected_revision) {
        return { status: 'stale', revision: store.revision }
      }
      const next = store.rules.filter((r) => r.rule_id !== input.rule_id)
      if (next.length === store.rules.length) return { status: 'not_found' }
      const updated: ApprovalRuleStore = {
        v: 1,
        revision: store.revision + 1,
        rules: next,
      }
      await deps.writeStore(updated)
      return { status: 'committed', revision: updated.revision }
    })
  } catch (error) {
    return {
      status: 'storage_error',
      reason: error instanceof Error ? error.name : 'Unknown',
    }
  }
}

/** 列举（管理命令 list 消费；workspace 过滤 = 用户隔离边界）。 */
export async function listApprovalRules(
  deps: Pick<ApprovalRuleStoreDeps, 'readStore'>,
  filter: { workspace_id?: string; session_id?: string; tool_name?: string },
): Promise<{ store: ApprovalRuleStore; matched: SavedApprovalRule[] }> {
  const store = (await deps.readStore()) ?? EMPTY_RULE_STORE
  const matched = store.rules.filter(
    (r) =>
      (filter.workspace_id === undefined ||
        r.workspace_id === filter.workspace_id) &&
      (filter.session_id === undefined || r.session_id === filter.session_id) &&
      (filter.tool_name === undefined || r.tool_name === filter.tool_name),
  )
  return { store, matched }
}

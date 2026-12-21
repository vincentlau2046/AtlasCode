/**
 * permissionsApprovalReason — W-0138B（0.1.157 候）审批 reason 闭集映射核
 * （SDD v1.2 @b0155a38 §2.1/§2.2/§2.3 全折；审计必改 1 互斥完备形）。
 *
 * **approval_request.reason 闭集（可批准载荷，四值）**：
 *   ordinary_ask（verdict.ask 且 decisionReason 缺失——primary，3 终端
 *   passthrough fall-through）/ explicit_ask（1b/1b-p/1f 规则 ask，bypass-
 * immune）/ safety_check（1g，bypass-immune）/ unknown（fail-closed 显文禁猜）。
 * **approval_denied.reason 域（拒绝事件面，三值）**：policy_denied（1a/1a-p
 * hard_rule + 1d tool_self）| safety_check | unknown（后两值 v1 无生产者——
 * reserved 前向保留，消费者须容错全闭集）。**policy_denied 永不进可批准载荷**
 * （分集显文——硬红线：硬拒绝不得经 reason 字段变为可批准）。
 *
 * **用途集合显文（手册③）**：reason 仅用于宿主审批卡呈现触发原因 + 区分
 * 「Bypass 失效 vs 按设计拦截」+ 强制审批 UI 标明。禁用于自动批准逻辑、
 * 权限升级决策、日志/分享/导出/诊断包（脱敏边界：枚举值本身非敏感，
 * approval_request 全文照 0.1.154 脱敏纪律）。
 */

/** approval_request.reason 可批准载荷闭集（四值；policy_denied 禁入）。 */
export type ApprovalRequestReason =
  | 'ordinary_ask'
  | 'explicit_ask'
  | 'safety_check'
  | 'unknown'

/** approval_denied 事件 reason 域（三值闭集）。 */
export type ApprovalDeniedReason = 'policy_denied' | 'safety_check' | 'unknown'

/** approval_denied.source 闭集（引擎侧硬拒归属）。 */
export type ApprovalDeniedSource = 'hard_rule' | 'tool_self'

/** gate ask/deny verdict 携带的判定来源（PermissionDecisionReason 窄视图）。 */
export type VerdictDecisionReason = {
  type: string
  rule?: { ruleBehavior?: string }
  /** subcommandResults 聚合形（bashPermissions）：键=子命令，值=内层 PermissionResult。 */
  reasons?: Map<string, unknown> | Record<string, unknown>
}

export type AskVerdictShape = {
  ask?: boolean
  decisionReason?: VerdictDecisionReason
}

/**
 * §2.2 ask 映射（primary 显文）：
 *   - verdict.ask 且 decisionReason 缺失 → ordinary_ask（3 终端 passthrough
 *     fall-through 本就无 decisionReason——R4 腿 D）；
 *   - rule(ruleBehavior:'ask') → explicit_ask（1b/1b-p/1f）；
 *   - safetyCheck → safety_check（1g）；
 *   - 在场且非上两者 → unknown（mode/subcommandResults/classifier/workingDir/
 *     other 等变体 fail-closed；tool-self ask 形态若存在同落 unknown）。
 * 两规则互斥完备：缺失 → ordinary_ask；在场且非 rule-ask/safetyCheck → unknown。
 */
export function mapAskReason(verdict: AskVerdictShape): ApprovalRequestReason {
  const dr = verdict.decisionReason
  if (dr === undefined) return 'ordinary_ask'
  if (dr.type === 'rule' && dr.rule?.ruleBehavior === 'ask') return 'explicit_ask'
  if (dr.type === 'safetyCheck') return 'safety_check'
  return 'unknown'
}

export type DenyEventShape = {
  reason: ApprovalDeniedReason
  source: ApprovalDeniedSource
}

/**
 * §2.3 deny 事件映射（范围 = 仅引擎侧硬拒；返回 null = 事件范围外不出）：
 *   - rule(ruleBehavior:'deny') → {policy_denied, hard_rule}（1a/1a-p）；
 *   - decisionReason 缺失 → {policy_denied, tool_self}（1d 工具自拒裸形）；
 *   - mode（plan 写门/dontAsk 转换②）/ classifier / hook / 其他在场变体 →
 *     null（Auto 波既有语义承接 + 落钉 2a reserved——misattribute 防线，
 *     工具结果面既有呈现兜底非行为变化）。
 * 落钉 2b：0.1.155 执行前重验拒（P14/P15 形）不经本映射（重验拒在
 * capabilities/回执车道，非 canUseTool deny verdict）；禁挂
 * permission_mode_failed 由事件生产点不触碰该 subtype 保证。
 */
export function mapDenyEvent(verdict: {
  allowed?: boolean
  ask?: boolean
  decisionReason?: VerdictDecisionReason
}): DenyEventShape | null {
  if (verdict.allowed !== false) return null
  // ask verdict 形（allowed:false + ask:true——gate ask 支同形）不是 deny：
  // 其下游走审批/分类器/SDK prompt 车道，事件范围外（misattribute 防线）。
  if (verdict.ask === true) return null
  const dr = verdict.decisionReason
  if (dr === undefined) return { reason: 'policy_denied', source: 'tool_self' }
  if (dr.type === 'rule' && dr.rule?.ruleBehavior === 'deny') {
    return { reason: 'policy_denied', source: 'hard_rule' }
  }
  // Bash deny 规则命中经 bashPermissions 聚合器包装（subcommandResults，
  // reasons = Map<子命令, 内层 PermissionResult>；R4/B-T05 实测形）——
  // 内层 rule-deny 在场即 hard_rule（规则硬拒语义穿透聚合层）；内层非
  // 规则 deny（路径约束等）→ null 范围外（fail-closed 同上）。
  if (dr.type === 'subcommandResults' && dr.reasons !== undefined) {
    const inner: unknown[] =
      dr.reasons instanceof Map
        ? [...dr.reasons.values()]
        : Object.values(dr.reasons)
    const ruleDeny = inner.some(
      r =>
        typeof r === 'object' &&
        r !== null &&
        (r as { behavior?: string }).behavior === 'deny' &&
        (() => {
          const d = (r as { decisionReason?: VerdictDecisionReason })
            .decisionReason
          return d?.type === 'rule' && d.rule?.ruleBehavior === 'deny'
        })(),
    )
    if (ruleDeny) return { reason: 'policy_denied', source: 'hard_rule' }
  }
  return null
}

const REQUEST_REASON_CLOSED_SET: ReadonlySet<string> = new Set([
  'ordinary_ask',
  'explicit_ask',
  'safety_check',
  'unknown',
])

/**
 * wire 序列化闭集校验（§2.5）：遇未知值 fail-closed → unknown（不拒发
 * 请求——审批流不因 reason 面中断，B-T10）。
 */
export function serializeApprovalRequestReason(
  value: unknown,
): ApprovalRequestReason {
  return typeof value === 'string' && REQUEST_REASON_CLOSED_SET.has(value)
    ? (value as ApprovalRequestReason)
    : 'unknown'
}

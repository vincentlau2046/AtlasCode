/**
 * planRouting — ExitPlanMode 计划审批前置单支路由核（W-P40-7，工单 v1.0
 * @57f323c5 §2/§6 三钉；askRouting.ts 同构镜像判例；0.1.169 候）。
 *
 * CP0-F1/F2 销项（工单 §1）：F1 auto 分类器代批 / F2 bypass 零审阅放行
 * ——计划正文宿主零可见即批准+模式迁移（推进性语义）。本路由核 = 前置支
 * 判别单源（print.ts 前置支薄分派；结算面 = print.ts 既有 :1886 approval
 * 分支体原位提取 settleApprovalViaChannel 单源——臂构造/决策映射复用既有
 * buildPlanArm/classifyApprovalKind/decision 映射，禁第二套臂构造，预注③）。
 *
 * 三钉形（工单 §6）：
 * ① 前置支仅显式模式结算/否认——default 落穿既有序零变（规则前置腿→
 *    approval 分支现形保真，对树实证 :1864 现行序 = CP0 default 全对形格）。
 * ② 触发判据 = approvalChannel **对象在场**（print.ts 侧 approvalChannel
 *    !== undefined 传布尔）——--ask-channel 旗标在场不构成 plan 审批触发
 *    充分条件（红线 1 两通道物理分立族：判据对象 = 实际承载结算的通道
 *    本体，防「旗标在场但载体缺席」错配）。
 * ③ deny reason = 独立常量 plan_review_unavailable（「用户咨询不可用」
 *    误述「计划审阅不可用」——模型面 reason 须精确；不入 ApprovalDigest
 *    Reason 审批域，W-P40-5 ② 族形）；deny 于 emission 站点之后 return =
 *    结构性零 approval_denied 事件（W-P40-5 必改 1=(a) 形同款）。
 *
 * hardDenied 先决（W-P40-5 finding-1 同款）：gate 硬拒胜过通道路由——
 * fallthrough = deny 保全零通道调用（PL-3 防回归）。
 */
import { classifyApprovalKind } from './approvalChannel'

export const PLAN_REVIEW_UNAVAILABLE_REASON = 'plan_review_unavailable'

export type PlanRoutingMode = 'default' | 'auto' | 'bypass'

export type PlanRoutingOutcome =
  /** 显式模式 + 通道缺席 → deny（plan_review_unavailable；零事件面）。 */
  | { route: 'deny'; reason: string }
  /** 显式模式 + 通道在场 → 委托 print.ts settleApprovalViaChannel 单源结算
   * （arm 组装 + approval_request kind=plan + decision 映射——既有函数）。 */
  | { route: 'settle' }
  /** 非 plan 族 / hardDenied 先决 / default 模式 → 既有序零变落穿。 */
  | { route: 'fallthrough' }

export function routePlanApproval(args: {
  toolName: string
  approvalChannelPresent: boolean
  mode: PlanRoutingMode
  hardDenied: boolean
}): PlanRoutingOutcome {
  // hardDenied 先决（PL-3）：gate 硬拒语义胜过通道路由与短路 deny——
  // 落穿既有序 = verdict 原样返回（deny 保全，零通道调用）。
  if (args.hardDenied) {
    return { route: 'fallthrough' }
  }
  // toolName 判据 = classifyApprovalKind==='plan'（EXIT_PLAN_MODE 族单源
  // ——与 :1897 既有判据同函数，禁第二套族判定）。
  if (classifyApprovalKind(args.toolName) !== 'plan') {
    return { route: 'fallthrough' }
  }
  // 预注①：default 落穿既有序零变（现行序 = 规则前置腿 → approval 分支
  // ——CP0 全对形格保真）。
  if (args.mode === 'default') {
    return { route: 'fallthrough' }
  }
  // 预注②：触发判据 = approvalChannel 对象在场（布尔由 print.ts 以
  // approvalChannel !== undefined 传入）。
  if (!args.approvalChannelPresent) {
    return { route: 'deny', reason: PLAN_REVIEW_UNAVAILABLE_REASON }
  }
  return { route: 'settle' }
}

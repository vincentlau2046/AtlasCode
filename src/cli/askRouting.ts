/**
 * askRouting — AskUserQuestion 前置单支路由核（W-P40-5，工单 v1.2
 * @a3a9fe9e §7 终裁 + §8 两必改；SDD @1dc65e86 全案）。
 *
 * 定形（F4 终裁）：
 *   - **前置提升**：本核在 routePermissionVerdict 的 auto 分类器分支之前
 *     调用——路由序实勘（SDD §1）：auto 分支 :1799 两路皆 return +
 *     bypass 零 verdict.ask，原 :1847 条件改写在两显式模式下均不可达；
 *     前置支 toolName 判据独立于 verdict.ask = bypass 可达。
 *   - Fork A-(a)：通道在场胜过模式短路——bypass 治权限问询、
 *     --ask-channel 治问题路由，两个不同同意粒度。
 *   - Fork B-(i)+必改 1：通道缺席 + 显式模式 → 显式 unavailable deny 形
 *     （零 answers:{} 空答残留——C2 销项判据）。**deny 不发
 *     approval_denied 事件**（B 卡 scope={hard_rule,tool_self} 双值冻结，
 *     第三类越 scope 禁默混）——本核纯函数零事件面，print.ts 前置支的
 *     deny return 位于 emission 站点之后 = 结构性零事件；reason 仅呈
 *     工具结果面 + permission_denials 记账。
 *   - Fork C：分类器结构性移出问题路由——本核零分类器依赖（auto 模式
 *     AskUserQuestion 恒在本核结算，A03 classifier_calls===0 结构性成立）。
 *   - Fork B/D5：default 模式通道缺席 = 落穿（TUI answers 合入主车道
 *     零触；headless default 现状登记维持）。
 *   - reason 独立常量（必改 2/工单②）：**不入 ApprovalDigestReason 族**
 *     （AskUserQuestion tool_result 非审批 digest，域异物）。
 *
 * fail-closed 序（C2 销项）：显式模式下本核任何非「通道结算」结局 =
 * deny（含 questions 载荷非法形——通道在场也不放行空答执行）。
 */
import {
  AskStreamClosedError,
  buildAnsweredInput,
  type StreamJsonAskChannel,
} from './askChannel.js'
// 工具名单一源（engine 门面同 print.ts 先例——cli→engine 门面合法域）。
import { ASK_USER_QUESTION_TOOL_NAME } from '../engine'

/** Fork B-(i)+必改 2：reason 闭集单形（独立常量，禁入审批 digest 族）。 */
export const USER_CONSULTATION_UNAVAILABLE_REASON =
  'user_consultation_unavailable_in_mode'

export type AskRoutingMode = 'default' | 'auto' | 'bypass'

export type AskRoutingOutcome =
  | { route: 'channel'; updatedInput: Record<string, unknown> }
  | { route: 'deny'; reason: string }
  | { route: 'fallthrough' }

type AskChannelView = Pick<StreamJsonAskChannel, 'requestAnswers'>

export async function routeAskUserQuestion(args: {
  toolName: string
  input: unknown
  askChannel: AskChannelView | undefined
  mode: AskRoutingMode
  verdictAsk: boolean
  sessionId: string
  /** gate 硬拒（allowed===false 且非 ask——策略/工具禁用/hard_rule）：硬拒
   * 胜过通道路由（security review #1——通道在场不得开硬拒放行口；本核
   * fallthrough → print.ts 透传 gate verdict = deny 保全）。 */
  hardDenied: boolean
}): Promise<AskRoutingOutcome> {
  if (args.toolName !== ASK_USER_QUESTION_TOOL_NAME) {
    return { route: 'fallthrough' }
  }
  if (args.hardDenied) {
    return { route: 'fallthrough' }
  }

  // 显式模式（auto/bypass）：通道在场 = 通道结算；缺席/载荷非法 = deny
  // （fail-closed 毯式——显式模式零空答执行，C2 洞全形封死）。
  if (args.mode !== 'default') {
    if (args.askChannel === undefined) {
      return { route: 'deny', reason: USER_CONSULTATION_UNAVAILABLE_REASON }
    }
    const questions = extractQuestions(args.input)
    if (questions === undefined) {
      return { route: 'deny', reason: USER_CONSULTATION_UNAVAILABLE_REASON }
    }
    return await settleViaChannel(args.askChannel, questions, args.input, args.sessionId)
  }

  // default 模式：通道在场 + ask 决断 = 通道（原 :1847 分支体迁移，行为
  // 零变）；其余（通道缺席落穿 D5 / 非 ask 决断落穿 / 载荷非法落穿走
  // 后续 approval/prompt 分支）= 现状零变。
  if (args.verdictAsk && args.askChannel !== undefined) {
    const questions = extractQuestions(args.input)
    if (questions !== undefined) {
      return await settleViaChannel(args.askChannel, questions, args.input, args.sessionId)
    }
  }
  return { route: 'fallthrough' }
}

/** questions 载荷校验（原 :1847 内联形逐字迁移——非空数组逐项 question:string）。 */
function extractQuestions(input: unknown):
  | ReadonlyArray<{ question: string }>
  | undefined {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return undefined
  }
  const raw = (input as Record<string, unknown>)['questions']
  if (
    !Array.isArray(raw) ||
    raw.length === 0 ||
    !raw.every(
      q =>
        q !== null && typeof q === 'object' &&
        typeof (q as Record<string, unknown>)['question'] === 'string',
    )
  ) {
    return undefined
  }
  return raw as ReadonlyArray<{ question: string }>
}

/** 通道结算（原 :1847 内联形逐字迁移——EOF = deny fail-closed，零默认代选）。 */
async function settleViaChannel(
  askChannel: AskChannelView,
  questions: ReadonlyArray<{ question: string }>,
  input: unknown,
  sessionId: string,
): Promise<AskRoutingOutcome> {
  try {
    const answer = await askChannel.requestAnswers({
      toolName: ASK_USER_QUESTION_TOOL_NAME,
      questions,
      sessionId,
    })
    return {
      route: 'channel',
      updatedInput: buildAnsweredInput(input, answer),
    }
  } catch (error) {
    if (error instanceof AskStreamClosedError) {
      return { route: 'deny', reason: 'ask stream closed before answer' }
    }
    throw error
  }
}

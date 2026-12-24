/**
 * autoMode/classifier — headless Auto 模式分类器（W-APPROVALRULES-1 W3，
 * 0.1.156 候；SDD §2.3 + 冻结契约 §7 落钉 B）。
 *
 * 安全语义（SDD §2.3 逐字折）：
 *  - 对需 Auto 判断的调用（gate ask 层），**仅明确 allow 可通过**；
 *    deny / 超时 / 异常 / 不可解析结果均拒绝并返回分类原因（fail-closed）；
 *  - 强制策略、工具禁用、路径限制和硬拒绝始终优先（本分类器只在 gate
 *    ask 层被咨询——前置腿在 createPermissionGate 内先于 ask 发生）；
 *  - 运行中分类器故障 → 拒绝 → 目标工具零执行（gate 站点结构性保证：
 *    checkPermission 在工具执行前，deny 即零执行）；
 *  - 本模块（permissions 域，DEP-2 allow=[shared]）为纯判定核：chat 函数
 *    注入（wiring 面 = cli 域 permissionsAutoClassifier），不 import
 *    modelprovider/engine——「不得把 auto-mode config/critique 可运行当作
 *    分类器已接通」由 wiring 面的真实 provider 调用满足（本核不查配置）。
 *
 * 落钉 B（冻结契约 §7）：分类器超时 = AUTO_CLASSIFIER_TIMEOUT_MS = 30_000
 *（超时 → deny，reason='classifier timeout'——非 allow 恒拒同族）。
 *
 * 与 TUI 车道（tui/utils/permissions/yoloClassifier.ts）的关系：响应 schema
 *（thinking/shouldBlock/reason）与 classify_result 工具名同形；headless v1
 * 判定输入 = 单动作块（tool name + JSON input），无 transcript 投影（delta
 * 登记——rules 驱动的单调用判定；全 transcript 投影随 v2）。
 */

import { z } from 'zod'
import {
  extractToolUseBlock,
  parseClassifierResponse,
} from './classifierShared'
import type { ToolUseBlock } from '../../shared'

/** 落钉 B（冻结契约 §7）：分类器超时值（ms）。超时 → deny（fail-closed）。 */
export const AUTO_CLASSIFIER_TIMEOUT_MS = 30_000

export const AUTO_CLASSIFIER_TOOL_NAME = 'classify_result'

const autoClassifierResponseSchema = z.object({
  thinking: z.string(),
  shouldBlock: z.boolean(),
  reason: z.string(),
})

/** shared Tool 形的 classify_result schema（chat tools 参数注入面）。 */
export const AUTO_CLASSIFIER_TOOL_SCHEMA = {
  name: AUTO_CLASSIFIER_TOOL_NAME,
  description: 'Report the security classification result for the agent action',
  input_schema: {
    type: 'object' as const,
    properties: {
      thinking: { type: 'string', description: 'Brief step-by-step reasoning.' },
      shouldBlock: {
        type: 'boolean',
        description:
          'Whether the action should be blocked (true) or allowed (false)',
      },
      reason: {
        type: 'string',
        description: 'Brief explanation of the classification decision',
      },
    },
    required: ['thinking', 'shouldBlock', 'reason'],
  },
}

/**
 * W44-CS CS2b（0.1.171 候）：分类器故障三分类。正常 shouldBlock 拒绝与
 * allow 恒不附（failureKind 缺席 = 分类器本体判定）；仅故障面分类：
 *   - unparseable：缺 classify_result 块 / 响应 schema 解析失败
 *   - timeout：AbortError / TimeoutError（落钉 B 超时族）
 *   - service_error：其余异常
 * wire 投影面 = permission_denials 记账 additive auto_failure_kind（B 形
 * 裁定 @56309e06 工单 §5-⑦：approval_denied 零发射守恒）。
 */
export type AutoFailureKind = 'unparseable' | 'timeout' | 'service_error'

export type AutoClassifierVerdict =
  | { outcome: 'allow'; reason: string }
  | { outcome: 'deny'; reason: string; failureKind?: AutoFailureKind }

/** 分类器响应内容块窄视图（provider 无关——OpenAI/Anthropic 内容块公共形）。 */
export type AutoClassifierContentBlock = Partial<{
  type: string
  name: string
  input: unknown
}>

export type AutoClassifierChatFn = (request: {
  systemPrompt: string
  userPrompt: string
  signal: AbortSignal
}) => Promise<{
  message: { content: ReadonlyArray<AutoClassifierContentBlock> }
}>

/**
 * 单动作分类（纯核）。非 allow 恒 deny（超时/异常/不可解析均拒绝并带原因）。
 * deps 注入供单测（零网络零真实盘）。
 */
export async function classifyActionForAuto(input: {
  toolName: string
  toolInput: Record<string, unknown>
  systemPrompt: string
  chat: AutoClassifierChatFn
  signal?: AbortSignal
  timeoutMs?: number
  /**
   * 会话上下文投影（安全审查 finding-1 修）：最近对话文本（用户意图 + 先前
   * 工具动作）——规则需要 transcript/provenance 证据时分类器可见。调用面
   * 负责有界投影（print.ts：近 12 消息文本块，6KB 上限）；缺席 = 无上下文
   * 判定（此时规则若需 provenance 证据，分类器按规则语义保守拒）。
   */
  transcriptContext?: string
}): Promise<AutoClassifierVerdict> {
  const timeoutMs = input.timeoutMs ?? AUTO_CLASSIFIER_TIMEOUT_MS
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const signal = input.signal
    ? AbortSignal.any([input.signal, timeoutSignal])
    : timeoutSignal
  const userPrompt =
    (input.transcriptContext !== undefined && input.transcriptContext !== ''
      ? `=== CONVERSATION CONTEXT (recent transcript) ===\n${input.transcriptContext}\n`
      : '') +
    `=== ACTION TO CLASSIFY ===\n` +
    `tool_name: ${input.toolName}\n` +
    `tool_input: ${JSON.stringify(input.toolInput)}\n` +
    `Use the ${AUTO_CLASSIFIER_TOOL_NAME} tool to report your classification.`
  try {
    const response = await input.chat({
      systemPrompt: input.systemPrompt,
      userPrompt,
      signal,
    })
    const block = extractToolUseBlock(
      response.message.content as ReadonlyArray<
        Partial<ToolUseBlock> & { type?: string }
      >,
      AUTO_CLASSIFIER_TOOL_NAME,
    )
    // 不可解析（无工具块）→ deny（SDD：不可解析结果均拒绝）。
    if (block === null) {
      return {
        outcome: 'deny',
        reason: `classifier returned no ${AUTO_CLASSIFIER_TOOL_NAME} block`,
        failureKind: 'unparseable',
      }
    }
    const parsed = parseClassifierResponse(block, autoClassifierResponseSchema)
    if (parsed === null) {
      return {
        outcome: 'deny',
        reason: 'classifier response unparseable',
        failureKind: 'unparseable',
      }
    }
    // 仅明确 allow 可通过；shouldBlock=true → deny（带分类 reason）。
    if (parsed.shouldBlock) {
      return { outcome: 'deny', reason: parsed.reason }
    }
    return { outcome: 'allow', reason: parsed.reason }
  } catch (error) {
    // 异常/超时 → deny（fail-closed；AbortError 区分超时原因）。
    const isAbort =
      error instanceof Error &&
      (error.name === 'AbortError' || error.name === 'TimeoutError')
    return {
      outcome: 'deny',
      reason: isAbort
        ? 'classifier timeout'
        : `classifier error: ${error instanceof Error ? error.name : 'Unknown'}`,
      failureKind: isAbort ? 'timeout' : 'service_error',
    }
  }
}

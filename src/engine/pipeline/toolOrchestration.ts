/**
 * engine/pipeline — 一轮 tool 批次编排（§8.21 E-1 窄 spine T-2，旧仓 toolOrchestration 裁剪版）
 *
 * 把一轮 assistant 的多个 tool_use 分区（连续 concurrency-safe 归一批，非 safe 单独成批）
 * 后执行。窄 spine 全部批次串行跑（concurrency 接缝 = 1）。
 *
 * 裁剪 + 残留守头注释（防「以为已全」）：
 *   - 分区用真 `tool.isConcurrencySafe(input)`（旧仓 partitionToolCalls 同语义；throws 保守判非 safe）。
 *   - 窄 spine 串行：连 safe 批也串行跑（concurrency 接缝留此）——
 *     E-1b 把 safe 批换成并发池（`ATLAS_MAX_TOOL_USE_CONCURRENCY` 默认 10，旧仓
 *     StreamingToolExecutor + runToolsConcurrently）；本版不预造并发池。
 *   - MCP 路由接缝（E-2）/ 工具级流式（E-1b）不在批量层，见 toolExecution 残留守。
 */
import type { AssistantMessage, ToolResultBlockParam, ToolUseBlock } from '../../shared'
import type { InDomainUserMessage } from '../tools/files/userMessage'
import { beginCheckpointTurn, endCheckpointTurn } from '../files/checkpoints/checkpoints'
import { executeToolUse, findTool, type PipelineDeps } from './toolExecution'

export type ToolBatch = { isConcurrencySafe: boolean; blocks: ToolUseBlock[] }

/**
 * 按 concurrency-safe 分区（旧仓 partitionToolCalls 真语义）：
 * 连续 safe 工具归一批，非 safe 各自单独成批。未知 tool 保守判非 safe。
 */
export function partitionToolCalls(
  toolUses: ToolUseBlock[],
  tools: Parameters<typeof findTool>[0],
): ToolBatch[] {
  return toolUses.reduce((acc: ToolBatch[], tu) => {
    const tool = findTool(tools, tu.name)
    let safe = false
    try {
      safe = tool ? tool.isConcurrencySafe(tu.input) : false
    } catch {
      // isConcurrencySafe throws（如 shell-quote 解析失败）→ 保守判非 concurrency-safe（旧仓同语义）。
      safe = false
    }
    if (safe && acc[acc.length - 1]?.isConcurrencySafe) {
      acc[acc.length - 1]!.blocks.push(tu)
    } else {
      acc.push({ isConcurrencySafe: safe, blocks: [tu] })
    }
    return acc
  }, [])
}

export interface ToolBatchOutcome {
  toolUseId: string
  name: string
  /** AD-45 0.1.52：defer 挂起支缺席（判别式 = 同 outcome 的 deferred 标志）。 */
  block?: ToolResultBlockParam
  isError: boolean
  /** G1（#258）：工具原生 Output 透传（挂法见 toolExecution ToolExecutionOutcome 头注）。 */
  toolUseResult?: unknown
  /** AD-45 0.1.52：defer 挂起（工具未执行、不产 tool_result；批次短路剩余 tool_use）。 */
  deferred?: boolean
  /** defer 挂起理由（hook permissionDecisionReason 透传）。 */
  deferReason?: string
  /**
   * 0.1.85-B（C85-B）：补充消息透传（合法化形 + 源 tool_use 关联已在
   * executeToolUse 完成，批次层原样携带；语义与清空面见 toolExecution
   * ToolExecutionOutcome.newMessages 头注）。消费面 = queryOneRound 追加进
   * roundMessages（tool_result 之后、defer 标记之前）。
   */
  newMessages?: InDomainUserMessage[]
}

/**
 * 执行一轮 tool 批次（窄 spine：全串行）。E-1b 接缝：safe 批换并发池（MAX_TOOL_USE_CONCURRENCY）。
 */
export async function runToolBatch(
  toolUses: ToolUseBlock[],
  assistantMsg: AssistantMessage,
  deps: PipelineDeps,
): Promise<ToolBatchOutcome[]> {
  // W47-CD CD1b（SDD §CD1b）：检查点 turn 生命周期绑定批次层（每回合一个
  // manifest——turn_id = assistantMsg.id 在则带）。写工具经 capture/record
  // 挂 item；非写工具零记录（attribution:'tool_only'——shell/bash 变更明确
  // 排除，诚实显文）。终收口落 manifest；空 turn 不落盘。句柄制（fail-closed）：
  // 嵌套/交叠批次 begin 返回 null → 该批次零捕获，finally 不误收口外层。
  const checkpointTurn = beginCheckpointTurn({ turnId: assistantMsg.id })
  try {
    return await runToolBatchInner(toolUses, assistantMsg, deps)
  } finally {
    endCheckpointTurn(checkpointTurn)
  }
}

async function runToolBatchInner(
  toolUses: ToolUseBlock[],
  assistantMsg: AssistantMessage,
  deps: PipelineDeps,
): Promise<ToolBatchOutcome[]> {
  const outcomes: ToolBatchOutcome[] = []
  for (const batch of partitionToolCalls(toolUses, deps.tools)) {
    // 窄 spine：批次内串行（含 safe 批）。E-1b 接缝：safe 批并发池在此替换。
    for (const tu of batch.blocks) {
      const r = await executeToolUse(tu, assistantMsg, deps)
      outcomes.push({
        toolUseId: tu.id,
        name: tu.name,
        block: r.block,
        isError: r.isError,
        toolUseResult: r.toolUseResult,
        deferred: r.deferred,
        deferReason: r.deferReason,
        ...(r.newMessages ? { newMessages: r.newMessages } : {}),
      })
      if (r.deferred) {
        // AD-45 0.1.52：挂起 → 本轮剩余 tool_use 不再执行（挂起后不续跑，
        // 稍后 --resume 重评从挂起点恢复）；部分 outcomes 原样返回。
        return outcomes
      }
    }
  }
  return outcomes
}

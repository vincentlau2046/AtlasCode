/**
 * engine/pipeline — 单 tool_use 执行链（§8.21 E-1 窄 spine T-2，旧仓 toolExecution 裁剪版真核心）
 *
 * 链路：find（注册表 + aliases）→ schema 浅校验 → validateInput 接缝 → pre-hook 接缝
 *   → 权限门接缝 → Tool.call → mapToolResultToToolResultBlockParam → post-hook 接缝
 *   （顺序 = 旧仓 checkPermissionsAndCallTool：safeParse→validateInput→pre-hooks→
 *     permission→call，review 2026-09-23 I-3 订正——pre-hook 可携带 hook 权限裁定，
 *     权限门必须最后、紧贴 call 前）。
 * 未知 tool → is_error block（不静默丢弃，LLM 仍收到该 tool_use 的回应）。
 *
 * 裁剪（旧仓 checkPermissionsAndCallTool 1511L 单体）+ 残留守头注释（防「以为已全」）：
 *   - 旧仓单体把 permission 规则树 + MCP 路由 + OTel 遥测 + tool.call + result map 混一处。
 *     本版只留最小执行链，其余按 §8.21 归后续纵切：
 *     · 权限门 → deps.checkPermission 接缝（E-4 规则求值树注入；窄 spine 默认放行）
 *     · MCP 路由 → 已按 E-2 裁定以注册表构建形态闭环（createMcpTools 预构建时把连接绑进
 *       call 闭包，MCP tool 经 getAllBaseTools 并入注册表，pipeline 当普通 Tool 执行，
 *       **无** pipeline 路由分支；不预造无消费点接缝，登记 §8.22 残余 ⑧）。C5-3（0.1.79
 *       W-C）增 MCP 慢调用转后台**计时面** PipelineDeps 槽（onMcpToolBackgrounded，
 *       非路由面——isMcp 门控 race，见 mcpAutoBackground 头注）。
 *       MCP 连接生命周期（connect/reconnect/cache）仍残留守（归连接层纵切，见 mcp.ts 头注）。
 *     · 钩子 → deps.hooks 接缝（E-5 S-5a 落：ToolHooks 返回值类型化 + 消费支
 *       （pre：blockingError 短路 / preventContinuation 短路（§8.42 MAJOR-1）/
 *       updatedInput 回写 / hookBehavior 合权限门 mergeHookPermission；
 *       post：additionalContext 捕获，回灌 = 消息面残留守前向接缝登记）；
 *       窄 spine（未注入）无操作。settings.hooks 生产接线的
 *       适配器 = engine/hooks L3 连接器（createToolHooks，§8.39 C-1））
 *     · OTel 遥测 → 旧仓已删（879 logEvent 点清零），无对应物
 *     · 旧仓 zod `inputSchema.safeParse` → E-1b T-4c 落 JSON-schema 浅校验替身
 *       （schemaValidation.validateInputBySchema + buildSchemaNotSentHint 纯函数）
 *   - 残留守：复合 schema 校验（anyOf/嵌套/enum/区间，见 schemaValidation 头注）/
 *     并发（E-1b，见 toolOrchestration）/ streaming executor（E-1b）/
 *     MCP 连接生命周期（连接层纵切，见 mcp.ts 头注；MCP 路由本身已闭环）/
 *     abort CANCEL 短路（deps.signal.aborted → 不调 tool.call 直返 cancel 结果；旧仓
 *     abort 语义在 loop 层收口，toolExecution 层短路行为未移植，E-1b-full 裁定，
 *     review 2026-09-23 M-4 登记）。
 */
import type {
  AssistantMessage,
  PermissionDecisionReason,
  Tool,
  ToolResultBlockParam,
  ToolUseBlock,
  Tools,
} from '../../shared'
// 0.1.85-B（C85-B）：工具补充消息合法化 — 域内 UserMessage 最小形 + 戳 helper
// （engine/tools/files/userMessage.ts 单一事实源；InDomainUserMessage 加性扩面
// sourceToolUseId 关联源 tool_use）。
import { createUserMessage, type InDomainUserMessage } from '../tools/files/userMessage'
import type { ToolActivityHandle, ToolActivityObserver } from '../ports/toolActivity'
import { didBuiltinShellFail } from '../tools/toolActivityTools'
import { classifyToolError } from './errorClassification'
// wave0190 任务 B：repeat-tool 连击建议守（锁面批注 §5.2；型 + 工厂）
import type { RepeatToolCallTracker } from './repeatToolReminder'
import { sanitizeUpdatedInput } from './sanitizeUpdatedInput'
import { buildSchemaNotSentHint, validateInputBySchema } from './schemaValidation'
import {
  getMcpAutoBackgroundMs,
  callWithMcpAutoBackground,
  type McpToolBackgroundedInfo,
} from './mcpAutoBackground'
import {
  getToolHeartbeatIntervalMs,
  runWithToolHeartbeat,
  type ToolHeartbeatInfo,
} from './toolHeartbeat'
// 0.1.104 切片 2：per-tool timeoutMs 声明预算 wrapper（lock-face 必答 2/4 + 钉⑥）。
import {
  createToolTimeoutGuard,
  raceWithToolDeadline,
  ToolTimeoutError,
  type ToolTimeoutGuard,
} from './toolTimeout'

/**
 * E-4 接缝：权限门。窄 spine 默认放行；E-4 注入规则求值树后在此做
 * allow/deny/ask 裁定（S-4d 3 值 verdict，§8.36）：
 *   - allowed=true → 执行
 *   - allowed=false（无 ask）→ 硬 deny → is_error `permission denied`
 *   - ask=true → 需用户确认（旧仓 TUI 弹窗面，新仓残留守）→ **fail-closed**
 *     is_error + 确认标记（静默执行 = 安全洞；映射支 message 分叉 = ask 字段
 *     消费点，E-5/UI prompt 面落时区分硬拒与待确认）。
 *
 * 门消费面（E-wave-end S-E1 I-1 换回，§8.52 A1）：createPermissionGate 消费
 * base hasPermissionsToUseTool 全决策体（mode-level 支 2a / 规则支 2b /
 * ⑥ sandbox 自动放行半落 / 1c 鸭子分发 + updatedInput），非仅规则支
 * checkRuleBasedPermissions——单决策体单一事实源（E-6 M-1 门工厂消费面
 * 事实订正换回项）。verdict 扩 updatedInput = 门改写 call 入参（旧仓
 * 决策体 updatedInput 语义；现零非-passthrough 工具面 checkPermissions 实现
 * （updatedInput 产出侧为零——mcp.ts/AgentTool 两活实现均返 passthrough，
 * 审视 M-3 措辞订正）→ 恒为 fallback 原入参，行为惰性，工具本体波落
 * checkPermissions 后生效）。
 */
/**
 * W3-3b（§8.74.15）：权限门调用上下文（executeToolUse 在门消费点填充）。
 * toolUseId / assistantMessage 是 TUI 交互权限面（canUseTool 弹窗队列 +
 * classifier 审批键控 + messageId 日志）的事实源——旧仓 checkPermissionsAndCallTool
 * 逐 tool_use 携带 tu.id + assistantMsg，门消费点本为闭包内可见；W3-3b 把门
 * 提升为 AgentLoopDeps 注入口后此上下文须显式透传（窄 spine 缺省 = 未填，
 * 门按 2 参闭包消费不变，零行为）。
 */
export type PermissionCallContext = {
  toolUseId?: string
  assistantMessage?: unknown
}

export type PermissionGate = (
  tool: Tool,
  input: unknown,
  callContext?: PermissionCallContext,
) => Promise<GateVerdict>

/**
 * E-5 S-5a：pre-hook 结果（§8.39 C-6：消费 AggregatedHookResult，非 fire-and-forget）。
 * 字段 = hooks 域聚合面的 pipeline 可见子集（engine/hooks createToolHooks 适配器产出）：
 *  - blockingError：钩子阻塞（JSON block / exit-2 / permissionDecision deny 域聚合）
 *    → executeToolUse 短路 tool_result is_error（工具不执行）。
 *  - updatedInput：钩子改写输入（多钩子 last wins，域聚合语义）→ effective 入参
 *    （权限门在 effective 入参上重判 + tool.call 消费，旧仓 toolHooks.ts:270 语义）。
 *  - hookBehavior：钩子权限裁定（域最严优先聚合 deny>ask>allow>passthrough）
 *    → mergeHookPermission 合 E-4 权限门（不变量：hook 'allow' 不绕过 settings deny/ask）。
 *  - preventContinuation / stopReason（§8.42 整波审视 MAJOR-1 修复）：钩子 turn
 *    终止意图（JSON continue:false 域聚合，旧仓 toolHooks.ts:438-446 pre 支 yield
 *    面）→ executeToolUse 短路 is_error（工具不执行）。消息 = 旧仓
 *    toolExecution.ts:869 逐字形态（`Execution stopped by PreToolUse hook[: reason]`）。
 *    角裁定：旧仓该标记仅在权限非 allow 时作消息兜底，新仓简化为直接短路（更严，
 *    钩子 stop 意图不丢；§8.42 登记）。
 */
export interface PreToolUseHookOutcome {
  blockingError?: string
  updatedInput?: unknown
  hookBehavior?: HookPermissionBehavior
  preventContinuation?: boolean
  stopReason?: string
  /**
   * AD-45 0.1.52：钩子权限裁定理由透传（hooks 域 AggregatedHookResult
   * .permissionDecisionReason，defer/deny/ask 均可能携带）→ mergeHookPermission
   * defer 支挂起理由载体（挂起标记 + headless result 文案消费）。
   */
  hookPermissionDecisionReason?: string
  /**
   * K3-D D2（0.1.82，上游 301）：胜出权限裁定钩子的来源标签
   * （AggregatedHookResult.permissionDecisionSource，'plugin:<名>' /
   * 'skill:<名>' / 'settings'）→ mergeHookPermission ask 支归附文案载体
   * （`(from plugin:foo)`）；settings/缺省不归附（字面逐字不变）。
   */
  hookSource?: string
}

/** E-5 S-5a：post-hook 结果（additionalContext 回灌 = 消息面残留守，见下前向接缝登记）。 */
export interface PostToolUseHookOutcome {
  /** 钩子附加上下文（回灌 LLM 上下文 = message/REPL 波残留守，本版仅透传不硬填）。 */
  additionalContext?: string
  /**
   * 0.1.56 B · updatedToolOutput 全工具化（CC 2.1.121）：PostToolUse 钩子改写后的
   * 工具输出文本。executeToolUse 消费点在场则替换 block content + toolUseResult
   * （全工具生效，非 MCP 专属）；未返回 = undefined → 零行为变更。
   */
  updatedToolOutput?: string
  /**
   * C8-5（0.1.79 W-C）：PostToolUse block 拒绝理由回喂（CC 2.1.139
   * continueOnBlock）。仅当钩子配置显式声明 continueOnBlock:true 时适配器
   * （toolHooks.ts）才透传（Option B：缺省 = blockingError 不透传，基线
   * fail-closed 不变）。消费点 = 下方 postOutcome 消费支：非 undefined 时
   * 改写 tool_result 为 is_error + 拒绝理由，回合继续（LLM 收到拒绝原因
   * 可调整后续动作，同 catch 支形态）。
   */
  blockingError?: string
}

/**
 * 钩子权限裁定值集（hooks 域 AggregatedHookResult.permissionBehavior 值集）。
 * AD-45 0.1.52：'defer' = 挂起裁定（rank 最严，胜权限裁定值——resume 重评时
 * deny/ask 钩子再执行，阻塞意图不丢）。区别于规则面 3 值 PermissionBehavior。
 */
export type HookPermissionBehavior = 'allow' | 'deny' | 'ask' | 'passthrough' | 'defer'

/**
 * 权限门 verdict 形态（PermissionGate 返回值，mergeHookPermission 参数/返回）。
 * updatedInput（E-wave-end S-E1 I-1）：门（全决策体 2a/2b / 1c 工具面 allow）
 * 改写后的 call 入参；executeToolUse 在门放行后采纳（门晚于 hook，last wins
 * = 门改写优先于 hook updatedInput）。
 */
export type GateVerdict = {
  allowed: boolean
  reason?: string
  ask?: boolean
  updatedInput?: unknown
  /** W44-CS CS2b（0.1.171 候）：Auto 分类器故障三分类（unparseable|timeout|
   * service_error——分类器本体 allow/正常拒绝不附）。仅 headless autoDecide
   * 分类器车道设置；permission_denials 记账面 additive auto_failure_kind
   * 投影（B 形裁定 @56309e06 工单 §5-⑦：approval_denied 零发射守恒，
   * mapDenyEvent classifier→null 防线零触碰）。加性字段：既有构造点零改动。 */
  autoFailureKind?: 'unparseable' | 'timeout' | 'service_error'
  /** #278 A4 allow 面（0.1.26）：engine 门 allow 判定附带的 decisionReason（rule-allow /
   *  mode-bypass 等「为何自动放行」结构体），供 TUI 桥（loopPermissionBridge）在确定性
   *  allow 快路径置 setAllowVerdict → 成功卡渲可解释句。deny/ask 走 reason 字符串，
   *  未附（工具面 1c 等）= undefined。加性字段：既有 GateVerdict 构造点零改动。 */
  decisionReason?: PermissionDecisionReason
  /**
   * W47-CD CD1a（0.1.174 候，SDD §CD1a）：写入 CAS 绑定（headless 审批通道
   * settleApprovalViaChannel 在 approved 文件决策附带；print.ts checkPermission
   * wrapper 逐字透传 → executeToolUse 在 callInput 合入点并入 toolCallContext
   * → FilesToolUseContext.writeBinding → Write/Edit 写入期校验）。加性字段：
   * 既有 GateVerdict 构造点零改动。
   */
  writeBinding?: { expectedPreSha256: string }
  /**
   * AD-45 0.1.52：挂起判定（hook 'defer' 裁定无条件胜门——挂起 = 现在不裁决，
   * 稍后 --resume 重评再跑 hook+门；reason 携带挂起理由文案）。
   */
  deferred?: boolean
}

/**
 * E-5 S-5a：钩子权限裁定 × E-4 权限门合流（§8.39 C-6，旧仓 toolHooks.ts:270
 * resolveHookPermissionDecision 逐字语义裁剪版）。落 pipeline（纯函数，防
 * engine/hooks↔pipeline 循环 import）：
 *  - hook 'deny' = 最严：直接拒（不参考门；域聚合 blockingError 先行短路，此为兜底支）。
 *  - 门 verdict 优先于 hook 'allow'（**不变量：hook allow 不绕过 settings deny/ask**——
 *    门 allowed=false（硬 deny / ask fail-closed）原样返回，hook allow 不翻案）。
 *  - hook 'ask'：门放行但钩子要求确认 → fail-closed 确认标记（prompt 面残留守，
 *    同 E-4 ask 裁定 §8.36；门已拒时门优先，ask 不覆盖 deny）。
 *  - 'allow' / 'passthrough' / 缺省：门 verdict（门 allowed=true → 放行）。
 */
export function mergeHookPermission(
  hookBehavior: HookPermissionBehavior | undefined,
  gate: GateVerdict,
  /** AD-45 0.1.52：钩子裁定理由（defer 支挂起理由载体；加性参，2 参调用点零改动）。 */
  hookReason?: string,
  /**
   * K3-D D2（0.1.82，上游 301）：胜出钩子来源标签（ask 支归附文案载体；
   * 加性参，3 参既有调用点零改动）。'settings' 与缺省不归附（字面逐字
   * 不变——settings 钩子零行为差，既有断言兼容）。
   */
  hookSource?: string,
): GateVerdict {
  if (hookBehavior === 'defer') {
    // AD-45 0.1.52：挂起 = 现在不裁决（不产 tool_result，工具不执行，会话挂起待
    // --resume 重评）。defer 无条件胜门 verdict——重评时 hook + 门都会重跑，
    // 挂起期间的门状态变化不丢（重评取当时最新裁决）。
    return {
      allowed: false,
      deferred: true,
      reason: hookReason ?? 'deferred by hook',
    }
  }
  if (hookBehavior === 'deny') {
    return { allowed: false, reason: 'blocked by hook' }
  }
  if (!gate.allowed) return gate
  if (hookBehavior === 'ask') {
    // K3-D D2：插件/skill 来源归附（上游 301——用户须能分辨是哪个插件/skill
    // 的钩子要求确认）；settings 面不归附保字面恒等。
    const reason =
      hookSource && hookSource !== 'settings'
        ? `hook requested confirmation (from ${hookSource})`
        : 'hook requested confirmation'
    return { allowed: false, ask: true, reason }
  }
  return gate
}

/**
 * E-5 接缝：工具钩子。窄 spine 无操作（未注入）；E-5 S-5a 起返回值类型化
 * （C-6 消费支，§8.39）——pre 返 PreToolUseHookOutcome（executeToolUse 消费：
 * blockingError 短路 / updatedInput 回写 / hookBehavior 合权限门），post 返
 * PostToolUseHookOutcome（additionalContext 回灌 = 消息面残留守，前向接缝登记
 * 于本文件头注，本版仅消费不硬填）。同步 void 回调（测试替身）经 void-return
 * 回调豁免仍类型合法，await 得 undefined = 窄 spine 语义不变。
 */
export interface ToolHooks {
  preToolUse?: (
    tool: Tool,
    input: unknown,
    toolUseId: string,
  ) => Promise<PreToolUseHookOutcome>
  postToolUse?: (
    tool: Tool,
    input: unknown,
    block: ToolResultBlockParam,
    toolUseId: string,
  ) => Promise<PostToolUseHookOutcome>
}

export interface PipelineDeps {
  tools: Tools
  observeToolActivity?: ToolActivityObserver
  checkPermission?: PermissionGate
  hooks?: ToolHooks
  /** 中止信号（T-4c）：透传给 tool.call 第 2 参 context = { signal }（不改 shared Tool.call 契约）。 */
  signal?: AbortSignal
  /**
   * schema 实际下发给模型的工具名集合（T-4c）：未注入 = 全注册工具均下发（窄 spine 语义，
   * buildSchemaNotSentHint 恒 null）；ToolSearch/deferred-tools 层注入真实 discovered 集后，
   * deferred 工具 schema 未下发时 schema 校验失败会回 not-sent 提示。
   */
  discoveredToolNames?: ReadonlySet<string>
  /**
   * R6（P0，user-e2e 第 3 轮）：工具调用 context 桥（TUI ToolUseContext 跨域注入面；
   * 型 = object 保 engine React-free，loopPermissionBridge 同型跨域面）。未注入 =
   * 窄 spine 语义不变（validateInput/call 第 2 参 = 最小 context { signal, checkPermission }）；
   * 注入时第 2 参 = { ...toolContext, signal, checkPermission }（engine 运行字段优先——
   * F1 子代理门透传契约仍权威；TUI 工具按 ToolUseContext 消费 getAppState/setAppState/
   * abortController/readFileState/options 全活面——Write/TaskCreate/WebFetch/WebSearch
   * 崩溃族单点修复，旧仓 toolExecution 双处传全量 toolUseContext 语义复原）。
   */
  toolContext?: object
  /**
   * C4-3（0.1.79 W-C）：长工具进度心跳槽（窄 spine 可选注入）。注入时 tool.call
   * 被 runWithToolHeartbeat 包裹，每 ATLAS_TOOL_HEARTBEAT_MS（默认 30s，下限 100ms）
   * 发一次 { toolUseId, toolName, elapsedMs }；未注入 = 直接调用零开销（headless
   * 恒等锚）。瞬态信号不入 transcript。
   */
  onToolHeartbeat?: (info: ToolHeartbeatInfo) => void
  /**
   * C5-3（0.1.79 W-C）：MCP 慢调用转后台通知槽（窄 spine 可选注入）。注入且
   * tool.isMcp 时 tool.call 被 callWithMcpAutoBackground 包裹，超 mcpAutoBackgroundMs
   * （默认 120s，env ATLAS_MCP_AUTO_BACKGROUND_MS，下限 1s）即合成非 error
   * 「已转后台」tool_result 早返（跳过 post-hook——后台化 ≠ 完成），真终态经本
   * 回调送达（REPL task-notification → 回合间再注入）；未注入 / 非 MCP 工具 =
   * 直接调用零开销恒等锚（headless 窄 spine）。
   */
  onMcpToolBackgrounded?: (info: McpToolBackgroundedInfo) => void
  /**
   * C5-3（0.1.79 W-C）：转后台阈值覆盖（dep 优先于 env——测试可注入小值，
   * 避免 process.env 竞态；未注入 = getMcpAutoBackgroundMs() 解析 env）。
   */
  mcpAutoBackgroundMs?: number
  /**
   * wave0190 任务 B（锁面批注 §5.2）：repeat-tool 连击建议守 tracker（run 生命周期
   * 注入一次 = per-agent 隔离）。注入时 executeToolUse 逐调用 observe（成功/失败均
   * 计数），跨阈且本调用成功支产出非 error tool_result 时以 in-band user + isMeta
   * 提醒追加进 newMessages（走 C85-B 既有交付链，零新投递面）；未注入 = 零行为
   * 恒等锚（单轮 queryOneRound 直调 / 窄 spine 不受影响）。
   */
  repeatToolTracker?: RepeatToolCallTracker
}

export interface ToolExecutionOutcome {
  /**
   * tool_result 块（成功 / 各错误短路支产出）。AD-45 0.1.52：defer 挂起支缺席
   * （不产 tool_result = 挂起面核心；判别式 = 同 outcome 的 deferred 标志）。
   */
  block?: ToolResultBlockParam
  isError: boolean
  /**
   * G1（TUI 对比轮，#258）：工具原生 Output（res.data，UI-native tool Out 面）。
   * 旧仓 toolExecution.ts addToolResult 随 user message 携带 toolUseResult（UI 渲染面：
   * Edit diff / Write 行数 / Bash 输出经各工具 renderToolResultMessage 入转录）；
   * 新仓此前只透传 block → TUI UserToolSuccessMessage 因 !message.toolUseResult
   * 恒 return null → 默认转录只见工具名行（S2-edit 对比缺口 G1）。成功支 = res.data；
   * catch 支 = 错误文本串（旧仓 detailedError 串挂法等价）；早退支（unknown tool /
   * schema / validate / hook / 权限）= undefined 最小挂法（登记：旧仓各错误支挂错误串，
   * 新仓错误 UI 面消费 block.content 非 toolUseResult，早退支不挂，isHumanTurn 谓词对
   * 早退错误支的误计为既有态，deferred）。
   */
  toolUseResult?: unknown
  /**
   * AD-45 0.1.52：defer 挂起（pre-hook 'defer' 裁定）：工具未执行、不产 tool_result、
   * 非 error 短路（isError=false）。消费面 = loop 层挂起标记 + AgentLoopResult.deferred
   * （headless 挂起协议，--resume 重评）。
   */
  deferred?: boolean
  /** defer 挂起理由（hook permissionDecisionReason 透传；mergeHookPermission defer 支）。 */
  deferReason?: string
  /**
   * 0.1.85-B（C85-B）：工具补充消息（工单 §1-B）。ToolResult.newMessages 此前对
   * pipeline 零消费（Gap B 主断点——Read pages 页图补充在执行边界被丢弃，永不交付）。
   * 语义：仅成功支提取 + 合法化（user + isMeta=true + 稳定 uuid/timestamp 保留/补全 +
   * sourceToolUseId 关联源 tool_use；content 限 string 或 text/image 块数组）；
   * 坏形态 = 明确工具错误（is_error）且不交付，不静默忽略后报成功。清空面（保守）：
   * call/map 失败（catch 支）、is_error block、post updatedToolOutput（输出替换不得
   * 旁路原媒体）、post blockingError；拒绝支（deny/ask/defer/unknown/schema/validate/
   * pre-hook）工具未执行自然无；MCP 后台早返发生在提取前（未完成补充不交付）。
   * 消费面 = runToolBatch 携带 → queryOneRound 追加进 roundMessages（tool_result 之后、
   * defer 标记之前）；toolResults 计数不含补充（仍只计实际工具回应）。
   */
  newMessages?: InDomainUserMessage[]
}

/**
 * 0.1.85-B（C85-B）：补充消息执行边界合法化（工单 §1-B 合法化面）。
 *
 * 输入 = ToolResult.newMessages（工具侧原始产出，unknown[]）。逐条校验：
 *  - user 消息形（type:'user' + message.role:'user'；content 双形态读取
 *    message.content ?? content，同 params T-5c F-1 加固先例）
 *  - isMeta === true（补充 = 对模型不可见的上下文注入，非用户回合）
 *  - content 限 string（非空）或块数组且每块仅 text/image（tool_result 伪回应块、
 *    document 等其它块形 = 坏形态——补充面禁止工具伪造回合结构）
 *  - uuid/timestamp：字符串在场则保留（稳定面——重试不重复 stamp），缺席补 stamp
 * 投影 = InDomainUserMessage + sourceToolUseId（加性字段，关联源 tool_use）。
 * 任一条目坏形 → 整批不交付（ok:false + reason；调用方转 is_error 工具错误）。
 */
function sanitizeSupplementalMessages(
  raw: unknown,
  sourceToolUseId: string,
): { ok: true; messages: InDomainUserMessage[] } | { ok: false; reason: string } {
  if (!Array.isArray(raw)) {
    return { ok: false, reason: `supplemental newMessages must be an array, got ${typeof raw}` }
  }
  const out: InDomainUserMessage[] = []
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i] as Record<string, unknown> | null | undefined
    if (typeof m !== 'object' || m === null) {
      return { ok: false, reason: `supplemental newMessages[${i}] is not an object` }
    }
    if (m.type !== 'user') {
      return { ok: false, reason: `supplemental newMessages[${i}] type must be 'user', got ${String(m.type)}` }
    }
    if (m.isMeta !== true) {
      return { ok: false, reason: `supplemental newMessages[${i}] must be isMeta:true` }
    }
    const inner = m.message as Record<string, unknown> | undefined
    if (typeof inner !== 'object' || inner === null || inner.role !== 'user') {
      return { ok: false, reason: `supplemental newMessages[${i}] message.role must be 'user'` }
    }
    const content = (inner.content ?? m.content) as unknown
    const blockOk = (b: unknown): boolean =>
      typeof b === 'object' &&
      b !== null &&
      ((b as Record<string, unknown>).type === 'text' || (b as Record<string, unknown>).type === 'image')
    if (typeof content === 'string') {
      if (content.length === 0) {
        return { ok: false, reason: `supplemental newMessages[${i}] has empty content` }
      }
    } else if (Array.isArray(content)) {
      if (content.length === 0 || !content.every(blockOk)) {
        return {
          ok: false,
          reason: `supplemental newMessages[${i}] content blocks must be non-empty text/image (tool_result and other block types are not deliverable as supplemental media)`,
        }
      }
    } else {
      return { ok: false, reason: `supplemental newMessages[${i}] content must be a string or a text/image block array` }
    }
    const msg = createUserMessage({
      content: content as string | unknown[],
      isMeta: true,
    })
    // 稳定面：工具侧已带 uuid/timestamp 则保留（重试不重复 stamp），缺席用新 stamp。
    if (typeof m.uuid === 'string' && m.uuid.length > 0) msg.uuid = m.uuid
    if (typeof m.timestamp === 'string' && m.timestamp.length > 0) msg.timestamp = m.timestamp
    msg.sourceToolUseId = sourceToolUseId
    out.push(msg)
  }
  return { ok: true, messages: out }
}

/** 注册表按 name/aliases 查工具（旧仓 findToolByName 的窄 spine 等价物）。 */
export function findTool(tools: Tools, name: string): Tool | undefined {
  return tools.find((t) => t.name === name || (t.aliases?.includes(name) ?? false))
}

/**
 * 单 tool_use 执行链。port 之下全真：Tool.call / mapResult 走 shared Tool 契约（非 fake），
 * 权限/钩子/MCP 为显式接缝（未注入时窄 spine 语义：放行 / 无操作 / 未注册）。
 */
export async function executeToolUse(
  tu: ToolUseBlock,
  assistantMsg: AssistantMessage,
  deps: PipelineDeps,
): Promise<ToolExecutionOutcome> {
  const tool = findTool(deps.tools, tu.name)
  if (!tool) {
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: `unknown tool: ${tu.name}`,
        is_error: true,
      },
      isError: true,
    }
  }

  const report = deps.observeToolActivity && observeSafely(() => deps.observeToolActivity?.(tool))
  const activity = report ? { report, invoked: false } : undefined
  const outcome = await executeResolvedToolUse(tu, assistantMsg, deps, tool, activity)
  if (activity && !activity.invoked) {
    if (outcome.deferred) observeSafely(() => activity.report.settled('deferred'))
    else if (outcome.isError) observeSafely(() => activity.report.settled('not_started'))
  }
  return outcome
}

function observeSafely<T>(observe: () => T): T | undefined {
  try {
    return observe()
  } catch {
    // Public activity is optional diagnostics and cannot change execution.
    return undefined
  }
}

async function executeResolvedToolUse(
  tu: ToolUseBlock,
  assistantMsg: AssistantMessage,
  deps: PipelineDeps,
  tool: Tool,
  activity: { report: ToolActivityHandle; invoked: boolean } | undefined,
): Promise<ToolExecutionOutcome> {
  // R6（P0）：工具调用 context = 桥面（TUI ToolUseContext，未注入 = 窄 spine）+
  // engine 运行字段（signal/checkPermission 优先——F1 子代理门透传契约权威）。
  // validateInput 与 call 共用同一 context（旧仓双处传全量 toolUseContext 语义）。
  const toolCallContext =
    deps.toolContext !== undefined
      ? { ...deps.toolContext, signal: deps.signal, checkPermission: deps.checkPermission }
      : { signal: deps.signal, checkPermission: deps.checkPermission }

  // 输入校验 ①：浅 JSON-schema 校验（T-4c，旧仓 zod safeParse 替身）+ schema-not-sent 提示
  const schemaResult = validateInputBySchema(tu.input, tool.inputSchema)
  if (schemaResult.valid === false) {
    const discovered =
      deps.discoveredToolNames ?? new Set(deps.tools.map((t) => t.name))
    const schemaHint = buildSchemaNotSentHint(tool, discovered)
    const errorContent = schemaHint
      ? `${schemaResult.message}${schemaHint}`
      : schemaResult.message
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: `<tool_use_error>InputValidationError: ${errorContent}</tool_use_error>`,
        is_error: true,
      },
      isError: true,
    }
  }
  // 输入校验 ②：tool 自带 validateInput（真契约钩子，可选）；context 透传
  // （R6：同 tool.call 的合并 context——TUI 工具 validateInput 亦按 ToolUseContext 消费）
  const validation = await tool.validateInput?.(tu.input, toolCallContext)
  if (validation && validation.result === false) {
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: `<tool_use_error>InputValidationError: ${validation.message}</tool_use_error>`,
        is_error: true,
      },
      isError: true,
    }
  }

  // E-5 S-5a 接缝：pre-hook（C-6 消费支：非 fire-and-forget，§8.39）
  const preOutcome = await deps.hooks?.preToolUse?.(tool, tu.input, tu.id)
  // 钩子阻塞（exit-2 / JSON block / permissionDecision deny，域聚合 blockingError）
  // → 短路 is_error（工具不执行，LLM 仍收到该 tool_use 的回应）。
  if (preOutcome?.blockingError) {
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: `<tool_use_error>hook blocked: ${preOutcome.blockingError}</tool_use_error>`,
        is_error: true,
      },
      isError: true,
    }
  }
  // §8.42 整波审视 MAJOR-1：钩子 turn 终止意图（JSON continue:false 域聚合）→
  // 短路 is_error（工具不执行；LLM 仍收到该 tool_use 的回应）。消息 = 旧仓
  // toolExecution.ts:869 逐字形态（角裁定：新仓直接短路，严于旧仓「权限非 allow
  // 时消息兜底」，见 PreToolUseHookOutcome 头注）。
  if (preOutcome?.preventContinuation) {
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: `<tool_use_error>Execution stopped by PreToolUse hook${preOutcome.stopReason ? `: ${preOutcome.stopReason}` : ''}</tool_use_error>`,
        is_error: true,
      },
      isError: true,
    }
  }
  // 钩子改写输入（last wins）→ effective 入参（权限门 + tool.call 均消费）。
  // K3-A2（0.1.82）：消费面键白名单——hook 只能改写已知键的值，不得注入
  // 原入参中不存在的键（未知键丢弃；未提及键保原值；非 plain object
  // fail-safe 保原入参）。门改写 verdict.updatedInput（内部全决策体）不经过此面。
  const effectiveInput =
    preOutcome?.updatedInput !== undefined
      ? sanitizeUpdatedInput(tu.input, preOutcome.updatedInput)
      : tu.input

  // E-4 接缝：权限门（旧仓序：pre-hook 后、call 前——hook 权限裁定在此合流；
  // 门在钩子改写后的 effective 入参上重判，旧仓 checkRuleBasedPermissions 语义）。
  // 不变量（mergeHookPermission）：hook 'allow' 不绕过 settings deny/ask。
  // 窄 spine（门未注入）= 默认放行。
  const gateVerdict = deps.checkPermission
    ? await deps.checkPermission(tool, effectiveInput, {
        toolUseId: tu.id,
        assistantMessage: assistantMsg,
      })
    : { allowed: true }
  const verdict = mergeHookPermission(
    preOutcome?.hookBehavior,
    gateVerdict,
    preOutcome?.hookPermissionDecisionReason,
    // K3-D D2（0.1.82，上游 301）：胜出钩子来源（ask 支归附文案）。
    preOutcome?.hookSource,
  )
  if (verdict.deferred) {
    // AD-45 0.1.52：defer 挂起——不产 tool_result（block 缺席）、工具不执行、
    // 非 error 短路（挂起 ≠ 阻塞；阻塞意图由 rank 最严的 defer 裁定承载，
    // --resume 重评时 hook + 门重跑再裁决）。
    return { deferred: true, deferReason: verdict.reason, isError: false }
  }
  if (!verdict.allowed) {
    // S-4d：ask 支 fail-closed（prompt 面残留守登记，§8.36）；deny 支 message 逐字
    // 不变（engine-pipeline.test.ts 既有断言兼容）
    const content = verdict.ask
      ? `<tool_use_error>permission confirmation required (prompt 面残留守): ${verdict.reason ?? tu.name}</tool_use_error>`
      : `<tool_use_error>permission denied: ${verdict.reason ?? tu.name}</tool_use_error>`
    return {
      block: {
        type: 'tool_result',
        tool_use_id: tu.id,
        content,
        is_error: true,
      },
      isError: true,
    }
  }

  // I-1（E-wave-end S-E1）：门放行后采纳门改写入参（全决策体 updatedInput 语义；
  // 未注入 / 未改写 = undefined → effectiveInput 不变，窄 spine 语义保持）。
  // 提升函数作用域（审视 N-1：:280 !verdict.allowed 早退后 verdict.allowed 恒真，
  // 去死支）；post-hook 同消费 callInput（审视 M-1 修复——旧仓 toolExecution.ts:951-952
  // post-hook 收 processedInput = 权限决策后实际入参，本版本传门改写前 effectiveInput
  // 系未登记 delta；门 updatedInput 当前惰性（零非-passthrough 工具面实现），休眠期
  // 零行为差，工具本体波回填时与旧仓语义自动一致）。
  const callInput = verdict.updatedInput ?? effectiveInput
  // W47-CD CD1a（SDD §CD1a）：gate 放行附带的写入 CAS 绑定在 callInput 合入
  // 点并入 toolCallContext（FilesToolUseContext.writeBinding 消费——Write/Edit
  // 写入期校验）。加性注入：verdict 缺 writeBinding = 零行为变更。
  if (verdict.writeBinding !== undefined) {
    ;(toolCallContext as { writeBinding?: { expectedPreSha256: string } }).writeBinding =
      verdict.writeBinding
  }
  // 0.1.104 切片 2（lock-face 必答 2）：per-tool timeoutMs 声明预算 wrapper。
  // 钉(a) arm 时点 = 此处（权限门后实际执行开始——浅校验/validateInput/pre-hook/
  // gate/defer/ask 早退支全部已过，预执行等待零预算）。钉(c) 组合 signal
  // （AbortSignal.any[deps.signal, 自身]）经既有 toolCallContext.signal 槽透传，
  // 零新终止路径。timeoutMs 不入 LLM schema（wrapper 层契约，必答 5）。
  // 无声明（undefined/0/负）= 不建 guard = 无限期（cooperative 零行为变更）。
  const toolTimeout: ToolTimeoutGuard | undefined =
    tool.timeoutMs !== undefined && tool.timeoutMs > 0
      ? createToolTimeoutGuard({ timeoutMs: tool.timeoutMs, outerSignal: deps.signal })
      : undefined
  if (toolTimeout !== undefined) toolCallContext.signal = toolTimeout.signal
  let block: ToolResultBlockParam
  let isError = false
  // G1（#258）：toolUseResult 挂法（成功 = res.data / catch = 错误文本串，见
  // ToolExecutionOutcome 头注；早退支不挂）。
  let toolUseResult: unknown
  // 0.1.85-B（C85-B）：补充消息槽（成功支提取；catch/清空支保持 undefined）。
  let supplemental: InDomainUserMessage[] | undefined
  // C5-3（0.1.79 W-C）：MCP 慢调用转后台 race——槽注入 + isMcp 双门控 armed；
  // 未注入（headless 窄 spine）/ 非 MCP 工具 = 不包 race，直接调用恒等。
  const mcpAutoBackgroundArmed =
    deps.onMcpToolBackgrounded !== undefined && tool.isMcp === true
  try {
    // signal 经 call 第 2 参 context 透传（T-4c；shared Tool.call 契约 context: unknown 不变，
    // 传最小 context 对象 { signal }，工具实现按需取用）。F1（E-wave-end S-E1）：checkPermission
    // 同入 context = 子代理门透传接缝（AgentTool 消费 → runAgent 子 loop 同门执行，
    // 旧仓子代理共享父会话权限上下文语义；context: unknown 契约不变）。R6（P0）：
    // TUI 桥面注入时 context = 全量 ToolUseContext + engine 运行字段（见 toolCallContext）。
    // C4-3（0.1.79 W-C）：onToolHeartbeat 注入时周期发「进行中」心跳（渲染层
    // 长工具冻结态消解）；未注入 = 直接调用，零开销恒等。C5-3 组合：armed 时心跳
    // 包裹体在 race continuation 内继续跑 → 转后台期间心跳不断（spinner 持「仍在运行」）。
    const callTool = () => {
      if (deps.observeToolActivity) deps.signal?.throwIfAborted()
      if (activity) {
        activity.invoked = true
        observeSafely(() => activity.report.started(callInput))
      }
      return tool.call(callInput, toolCallContext, undefined, assistantMsg)
    }
    const withHeartbeat = () =>
      deps.onToolHeartbeat
        ? runWithToolHeartbeat(
            {
              toolUseId: tu.id,
              toolName: tool.name,
              intervalMs: getToolHeartbeatIntervalMs(),
              onHeartbeat: deps.onToolHeartbeat,
            },
            callTool,
          )
        : callTool()
    let res
    if (mcpAutoBackgroundArmed) {
      const raced = await callWithMcpAutoBackground(
        {
          toolUseId: tu.id,
          toolName: tool.name,
          backgroundAfterMs: deps.mcpAutoBackgroundMs ?? getMcpAutoBackgroundMs(),
          onBackgrounded: deps.onMcpToolBackgrounded!,
        },
        withHeartbeat,
      )
      if (raced.backgrounded === true) {
        // 钉⑥（f4 批复，0.1.104 lock-face）：工具转后台即 disarm deadline——
        // 后台 = 用户显式接管，脱离预算面，禁后台工具被到期 abort 杀死。
        toolTimeout?.disarm()
        // 已转后台：不等真完成即早返。非 error 合成块（LLM 收到「已转后台 + 结果
        // 稍后送达 + 勿重调」回应，agent loop 继续推进）；真终态经 onMcpToolBackgrounded
        // 回调 → REPL task-notification → 回合间自动再注入。**跳过 post-hook**
        // （后台化 ≠ 完成——post-hook 语义是「工具已完成」的消费面，真完成发生在
        // 回调 continuation，无 post-hook 面）。
        const backgroundedContent =
          `[mcp tool ${tool.name} is still running after exceeding the auto-background threshold; ` +
          'it has been moved to the background and will keep running. ' +
          'The result will be delivered later as a task notification — do not call this tool again for the same purpose.'
        return {
          block: {
            type: 'tool_result',
            tool_use_id: tu.id,
            content: backgroundedContent,
            is_error: false,
          },
          isError: false,
          toolUseResult: backgroundedContent,
        }
      }
      res = raced.result
    } else if (toolTimeout !== undefined) {
      // race 死线：deadline 到期先返（工具侧继续经 signal 通道自清理——终止
      // 路径不新增）；到期抛 ToolTimeoutError → 下方 catch 支 isTimeoutAbort
      // 单点比对 → TOOL_TIMEOUT 块（格 3/格 5）。
      res = await raceWithToolDeadline(toolTimeout, () => new ToolTimeoutError(tool.name, tool.timeoutMs ?? 0), withHeartbeat())
    } else {
      res = await withHeartbeat()
    }
    // 正常完成：清 deadline timer（arm 后未到期即返防泄漏；backgrounded 支已 disarm）。
    toolTimeout?.dispose()
    block = tool.mapToolResultToToolResultBlockParam(res.data, tu.id)
    // G1（#258）：挂工具原生 Output（res.data）——TUI 渲染面经 message.toolUseResult
    // 消费（UserToolSuccessMessage → tool.renderToolResultMessage）。
    toolUseResult = res.data
    // 0.1.85-B（C85-B）：补充消息提取 + 合法化（工单 §1-B）。仅 map 后块非
    // is_error 时交付（is_error 面 = 清空语义，S⑤——工具侧 map 标错误的调用
    // 不交付补充，与 catch 支同口径）；坏形态 = 明确工具错误且不交付
    // （不静默忽略后报成功——LLM 收到 tool_use_error 可自纠）。
    if (res.newMessages !== undefined && block.is_error !== true) {
      const sup = sanitizeSupplementalMessages(res.newMessages, tu.id)
      // 非严格 tsconfig（strictNullChecks:false）：布尔判别式真值窄化退化
      //（else 支不消 true 臂，readTool L913 同坑）→ 显式 === true 判别
      if (sup.ok === true) {
        supplemental = sup.messages.length > 0 ? sup.messages : undefined
      } else {
        block = {
          type: 'tool_result',
          tool_use_id: tu.id,
          content: `<tool_use_error>${sup.reason}</tool_use_error>`,
          is_error: true,
        }
        isError = true
        toolUseResult = sup.reason
        supplemental = undefined
      }
    }
    if (activity?.invoked) {
      const failed = isError || block.is_error || didBuiltinShellFail(tool, res.data)
      observeSafely(() => activity.report.settled(failed ? 'failed' : 'succeeded'))
    }
  } catch (error) {
    // 0.1.104 格 3/格 5（lock-face 必答 4）：仅 guard 自身哨兵 abort（deadline
    // 到期）才替换为结构化 TOOL_TIMEOUT isError tool_result；外层 abort
    // （deps.signal / loop watchdog / 用户 Escape）reason 原样透传走既有 catch
    // ——嵌套消歧（外层 timer 读作普通上游 cancel 不误记内层超时）。wrapper 直构
    // 不经 mapToolResult；形与门错误支同惯例（<tool_use_error>…</tool_use_error>），
    // 机器可读路由标记 = content 前缀 `TOOL_TIMEOUT:`（ToolResultBlockParam 无
    // error.code 字段，DSH error.code 落点）。
    if (toolTimeout !== undefined && toolTimeout.isTimeoutAbort()) {
      const timeoutText =
        `<tool_use_error>TOOL_TIMEOUT: ${tool.name} exceeded its ${tool.timeoutMs}ms execution budget and was aborted. ` +
        "The tool's own cleanup (subprocess kill / connection close) runs via its abort path. " +
        'You may retry with adjusted parameters (e.g. a shorter command or explicit timeout_ms for Bash) or a different approach.</tool_use_error>'
      block = {
        type: 'tool_result',
        tool_use_id: tu.id,
        content: timeoutText,
        is_error: true,
      }
      isError = true
      toolUseResult = timeoutText
    } else {
      // 旧仓 detailedError 挂法（toolExecution.ts:423-441）：toolUseResult = block
      // content 内文同串（错误面 UI 消费 block.content，此处保语义面一致，零渲染回归）。
    const errorText = `tool error [${classifyToolError(
      error,
    )}]: ${String((error as Error)?.message ?? error)}`
    block = {
      type: 'tool_result',
      tool_use_id: tu.id,
      content: `<tool_use_error>${errorText}</tool_use_error>`,
      is_error: true,
    }
      isError = true
      toolUseResult = errorText
    }
    if (activity?.invoked && (!deps.signal?.aborted || toolTimeout?.isTimeoutAbort())) {
      observeSafely(() => activity.report.settled('failed'))
    }
  }

  // E-5 S-5a 接缝：post-hook（C-6 消费支：执行 + 捕获，非 fire-and-forget；
  // 钩子本体命令真经 shell 端口执行——本版的真效果）。入参 = callInput（门
  // 改写后实际执行入参，审视 M-1 修复，旧仓 processedInput 语义，见上 callInput 头注）。
  const postOutcome = await deps.hooks?.postToolUse?.(tool, callInput, block, tu.id)
  // additionalContext 上下文回灌 = message/REPL 波前向接缝（§8.39 C-6 登记）：
  // 本版捕获结果不硬填回灌（新仓无消息面）；回灌消费点 = 消息/REPL 波，
  // 登记于 engine/hooks 子门面头注（防 H6 死接缝：接缝有登记 + 有执行效果，非空置）。
  // 0.1.56 B · updatedToolOutput 全工具化（CC 2.1.121）：PostToolUse 钩子返回
  // updatedToolOutput 时，替换 tool_result content + 原生 Output 为改写文本（全工具
  // 生效——消费点在通用 toolExecution，非 MCP 专属）；未返回（无钩子配置 / 未改写）
  // = undefined → 零行为变更（fail-safe）。
  if (postOutcome?.updatedToolOutput !== undefined) {
    block = { ...block, content: postOutcome.updatedToolOutput }
    toolUseResult = postOutcome.updatedToolOutput
    // 0.1.85-B（C85-B）：输出替换保守清空原补充（工单清空面——改写后的工具输出
    // 语义上替换了整次调用结果，原补充媒体不得旁路交付造成图文错位）。
    supplemental = undefined
  }
  // C8-5（0.1.79 W-C）：PostToolUse block 拒绝理由回喂（CC 2.1.139
  // continueOnBlock，仅显式声明钩子的拒绝才到达此处——适配器 Option B 门）：
  // 改写 tool_result 为 is_error + 拒绝理由，isError 置真，回合继续（同上
  // catch 支形态——LLM 收到拒绝原因可调整后续动作）。缺省（无声明 / 无钩子）
  // = undefined → 零行为变更（fail-closed 默认拒绝语义不变）。
  if (postOutcome?.blockingError !== undefined) {
    const hookDenyText = `<tool_use_error>blocked by PostToolUse hook: ${postOutcome.blockingError}</tool_use_error>`
    block = {
      type: 'tool_result',
      tool_use_id: tu.id,
      content: hookDenyText,
      is_error: true,
    }
    isError = true
    toolUseResult = hookDenyText
    // 0.1.85-B（C85-B）：post blocking = 工具结果被拒（清空面——拒绝面不交付补充）。
    supplemental = undefined
  }

  // wave0190 任务 B（锁面批注 §5.2）：repeat-tool 连击建议守——逐调用 observe
  // （成功/失败均计数，DSH observe post-execute 同口径）；跨阈且本调用产出非
  // error tool_result（成功支）时以 in-band user + isMeta 提醒追加进 newMessages
  // （C85-B 既有交付链；失败支无成功块不投递）。构造形已合法（createUserMessage
  // stamp + isMeta），不重过 sanitizeSupplementalMessages。置于 post-hook 分支后
  // = 保守清空面（updatedToolOutput/blocking）之后追加，连击提醒是调用频次事实，
  // 不属被替换的工具输出语义。
  if (deps.repeatToolTracker) {
    const reminder = deps.repeatToolTracker.observe(tu.name, callInput)
    if (reminder && block.is_error !== true) {
      const notice = createUserMessage({ content: reminder, isMeta: true })
      notice.sourceToolUseId = tu.id
      supplemental = [...(supplemental ?? []), notice]
    }
  }

  return {
    block,
    isError,
    toolUseResult,
    ...(supplemental ? { newMessages: supplemental } : {}),
  }
}

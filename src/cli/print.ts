/* eslint-disable custom-rules/no-process-exit -- W4 全量 lint 复原（§8.74.21）：CLI/壳合法进程出口点（exit 分发层/关闭工具/对话框退出动作），登记延后（exit 助手收敛 W-opt 波再议） */
/**
 * Headless 驱动（S-C3 §8.71.1.4 · 旧仓 cli/print.ts headless 核心随迁 +
 * 新仓架构 remap）。
 *
 * 架构裁定（新仓引擎面重构，非旧仓 5046L 逐字）：
 *   旧仓 runHeadless（485L 设置体）+ runHeadlessStreaming（2900L 流式环）
 *   绑定旧 orchestrator `ask` 生成器 + 旧 AppState/React 面 + GrowthBook
 *   → 新仓 headless 核心 = engine 门面 queryAgentLoop（E-1b T-4a 多轮
 *   pre-turn autoCompact + maxTurns + terminal）+ 本文件的协议 / 输出 /
 *   权限路由层。wire 面逐字保留（NDJSON / 控制协议 / result 消息 / 输出
 *   三态 / drain 站点），驱动体换新引擎。
 *
 * 随迁面（逐字 / 同语义）：
 *   - 选项校验 5 支（resumeSessionAt / rewindFiles 约束 / 输入必需 /
 *     stream-json 需 verbose）
 *   - getCanUseToolFn 3 支（stdio / 无 prompt 工具 / MCP prompt 工具）
 *   - 输出三态 writer（text 终文 / json result 或全量 verbose /
 *     stream-json 逐消息）
 *   - drainSdkEvents 4 站点（analytics 波 §8.69 前向接缝核销）：
 *     站点 ① result 消息前 flush（SDK 事件先于 result 上流）/
 *     站点 ② 末 assistant 消息前 flush（task 进度实时上流）/
 *     站点 ③ 多回合 drain 环顶 flush（进度先于 task_notification）/
 *     站点 ④ finally idle 前 flush（idle session_state_changed 上流）
 *   - MCP 启动消费（组合根 initMcpConnections ①②③ 链的无壳形态：
 *     发现 → manager connect allSettled → 引擎连接 + 工具池 + 注册表
 *     同步，全经 mcp / engine 门面，壳零依赖）
 *   - 权限门：createPermissionGate 决策体（单一事实源）+ ask 支路由
 *     structuredIO can_use_tool SDK prompt（旧 getCanUseToolFn 'stdio' 支
 *     语义）；活 TPC ref（allow 支 permission updates 活更新，工具面 1c
 *     getAppState 活读不变量）
 *   - transcript 写面（session 域 record 族，S-E3 A11 先例同型）
 *
 * 裁 / 接缝登记（H6 防空洞，复审勿当遗漏重提）：
 *   - RemoteIO（旧仓 cli/remoteIO.ts 255L，--sdk-url 云传输）= 域外裁
 *     （remote 族波 前向缝登记（§8.74.28 ⑭，#200））→ W-opt 可信波 S1（C-3，#299）：
 *     sdkUrl 字段 / 校验支 / 运行 throw 支全裁，零行为变化。
 *   - 旧仓命令队列 + 后台 agent do-while 等待环（getRunningTasks /
 *     isBackgroundTask / heldBackResult 背压）→ drain pump 架构：
 *     后台 for-await 泵（启动即开跑，SDK host control_response 任意
 *     时点可达含第 1 回合权限 prompt 期间）+ user 消息顺序队列
 *     （driver 回合结果后按序消费 = 旧命令队列顺序语义；后台任务
 *     背压面 = tasks 域引擎内消费，headless 驱动不持有背压状态，
 *     登记）。
 *   - 控制请求 handlers（mcp_set_servers / rewind_files /
 *     set_permission_mode / reload_plugins）= S-C4 handlers/* 前向接缝
 *     （本文件 dispatch 登记支：log + control_response error 回应，host
 *     不悬挂）；initialize = 本文件最小本地支（MCP-SDK in-process server
 *     概念裁——新仓 mcp 域 = 外连型，无 SDK 内嵌 server）。
 *   - MCP 具名 permission-prompt-tool 支：新仓 MCP 工具包装器（engine
 *     buildMcpTool）无旧 PermissionPromptTool 契约（.call 4 参 /
 *     mapToolResultToToolResultBlockParam / inputJSONSchema）→ mcp 波
 *     前向接缝（支内 throw 明示，非假绿）。
 *   - 旧仓 sessionStartHooks 初始消息 / agent 恢复 / Grove（G-3 ⑦ 本波已裁）/ GrowthBook /
 *     headlessProfiler / extractMemories / streamlined 变换 / UDS inbox =
 *     各自归属波裁（hooks 波 / 壳波 / analytics 已删 / engine 残留守），
 *     登记不随迁。
 *   - PermissionGate 签名 gap（E-4 窄契约 (tool, input)）：SDK can_use_tool
 *     请求的 tool_use_id / agent_id wire 字段缺席（型面可选字段）→
 *     resolvedToolUseIds 防重放面降级（仅护开放 subtype 成员），引擎波
 *     扩门签名后回填（前向接缝登记）。
 *   - 会话域：setSessionEnv 未注入 = 域缺省（sessionId 随机 / cwd 活读 /
 *     projectsDir env 缺省）；壳侧活态注入 = 壳波消费接缝。
 *   - --continue 最新 session 枚举面 = S-C4 已回填（cli/sessionList.ts
 *     findLatestSessionId 目录 mtime 枚举；无会话 → 全新会话，旧语义）。
 *   - cron 消费点 = S-C4 已回填（engine 门面 createCronScheduler，旧仓
 *     L2515-2544 同形；旧 feature('AGENT_TRIGGERS') 门 + cronGate
 *     isCronEnabled 检查裁除——新仓裁定无 feature 门，登记不随迁；旧
 *     session 任务支〔dir 缺省 → session store〕旧仓即 `: any` stub
 *    〔scheduler 域头注整砍〕，本消费点走 file-backed durable 路径）。
 *    S-C5 修波 S1 登记（语义漂移，复审勿当遗漏重提）：旧仓 cron onFire
 *    enqueue 带 isMeta:true（system 生成，防 cron prompt 泄漏进 visible
 *    transcript）+ workload:WORKLOAD_CRON（线程进 cc_workload 计费 QoS）；
 *    新仓 shared Message 型无 isMeta 字段 + 无计费 QoS 消费面 → 两字段裁
 *    （transcript meta 域 / billing 域前向接缝，归 session·analytics 波，
 *    登记不随迁——cron 触发 prompt 现以普通 user 消息入队）。
 *   - boundaries allow 面扩展登记（S-C3，eslint.config.mjs cli 规则同
 *     登记）：cli → modelprovider（ModelProvider 实例 + modelToRole /
 *     getRoleModel 角色映射 + getProviderContextWindow 压缩阈值面）。
 */
import { randomUUID } from 'crypto'
import type { Stats } from 'node:fs'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'path'
import { isSessionPersistenceDisabled } from '../bootstrap'
// 0.1.120 件 2：USD 计费面首建（D1 解除）——src/cost 独立域（钉 i），
// 模型名归一强复用 K1-B① stripProviderPrefix（在 pricing.ts 内）。
import { computeCostUsd, resolvePricing, type PricingOverrides } from '../cost'
import {
  isEnvTruthy,
  type AssistantMessage,
  type Message,
  type PermissionDecision,
  type PermissionMode,
  type ThinkingConfig,
  type ToolPermissionContext,
  type ToolResultBlockParam,
  type ToolUseBlock,
  type Tools,
} from '../shared'
import {
  AskUserQuestionTool,
  BashTool,
  getBaseToolEntities,
  compactConversation,
  // 0.1.91 C-6 锁面裁定①：keepRecent 保留段定参单一事实源（TUI agentLoopDeps
  // 同参；N=3，autoCompact.ts 定参面）
  AUTOCOMPACT_KEEP_RECENT,
  // 0.1.91 锁面修订裁定（cd2062cc）：禁用 kill-switch 接线单一事实源（TUI
  // agentLoopDeps 同链——env DISABLE_COMPACT/DISABLE_AUTO_COMPACT ⊕ settings
  // autoCompactWindow off 档位 → merged.autoCompactDisabled → enabled 门）
  getAutoCompactEnvOverrides,
  getInitialSettings,
  getHooksConfigFromSnapshot,
  hasPendingBackgroundAgents,
  mergeAutoCompactOverrides,
  createAgentLoopDeps,
  createAbortController,
  createCronScheduler,
  createDontAskTpc,
  createMcpTools,
  createPermissionGate,
  drainSdkEvents,
  // 0.1.66 Q3-2 a1 R4：headless 进程退出前 drain pending 后台 agent（防静默 kill）
  drainPendingBackgroundAgents,
  // 0.1.93 W-D-A f4 gate 打回修复①：max-turns 缺省有界（loop 内部既有
  // DEFAULT 兜底；context/显示面同源解析，禁 "(undefined)" 显示）
  DEFAULT_AGENT_LOOP_MAX_TURNS,
  // 0.1.93 W-D-A f4 gate 打回修复②：headless 终态 teammate graceful drain
  getSessionContextPort,
  getCronJitterConfig,
  getSchedulerEnv,
  getSettingsWithErrors,
  getSessionEnv,
  queryAgentLoop,
  // AD-45 0.1.52：defer 挂起/resume 重评面（重评 = pipeline executeToolUse
  // 重执行 pre-hook；挂起标记工厂 + 载荷类型）
  executeToolUse,
  makeDeferredToolUseMarker,
  type AgentLoopDeps,
  type AgentLoopResult,
  type AutoCompactDeps,
  type CompactDeps,
  type CompactionResult,
  type CronScheduler,
  type MCPServerConnection,
  type McpClientEntry,
  type McpResourceContent,
  type PermissionGate,
  type ToolHooks,
  type DeferredToolUsePayload,
  setMcpClientRegistry,
  // 0.1.94 W-D-B 段 M（f4 §14 硬条件 1）：todos port 型面（SDK lane
  // TodoWrite 活载体；经 engine 根门面 re-export）
  type TodoWriteTodosPort,
  type TodoList,
  // W-MODELCFG-1（0.1.148 候）：主 loop fallback 对外信号（modelMetadata
  // .fallback 数据源；undefined = loop 未武装 → 'unknown'）
  getLastLoopFallback,
  // W-P40-1 首卡 AC-06：ask 通道路由判别——W-P40-5 前置单支化后判别面
  // 移入 askRouting.ts（askRouting 单源），本文件判别消费零存。
} from '../engine'
// 0.1.93 W-D-A f4 gate 打回修复②：headless 终态 teammate graceful drain
//（cli→swarm 直 import 先例 = cli/setup.ts）
import { gracefulShutdownInProcessTeammates } from '../swarm'
import {
  buildMcpServerConfigs,
  fetchResourcesForClient,
  fetchToolsForClient,
  getMcpConnectionManager,
  getMcpDiscoveryInput,
  // 0.1.81 V3-2 K2 #6：企业策略过滤（策略先行——connect 前过滤）
  filterMcpServersByPolicy,
  getMcpPolicyFromSettings,
  getMcpPolicyInput,
  type McpConnectionManager,
  type McpDiscoveryInput,
  type McpJsonRpcClient,
  type McpPolicyInput,
} from '../mcp'
import {
  getRoleModel,
  getRoleModels,
  resolveModel,
  getProviderContextWindow,
  getModelProvider,
  modelToRole,
  resolveDefaultRole,
  resolveModelRefStrict,
  toResponseFormat,
  // W-ALLOWLIST-1：执行侧 availableModels 策略门（启动快照 + 首选拒绝终态）。
  createModelPolicyGate,
  ModelPolicyDeniedError,
  type ModelPolicyGate,
  type ModelExecutionMetadata,
  type ModelProvider,
  type ModelRole,
  type ModelRefStrictResolution,
} from '../modelprovider'
import {
  type RequiresActionDetails,
  StructuredIO,
} from './structuredIO'
import {
  type CanUseToolFn,
  type SDKControlRequest,
  type SDKMessage,
  type SdkToolUseContext,
  type SdkToolView,
  type SdkUserMessage,
  type StdoutMessage,
} from './sdkTypes'
// W-AB3 ②支（0.1.109，f4 §8b 改形批复 @feced92a）：headless 文件态域链修
// 注入源（cli 域内 bounded duck cache——cli→tui 依赖被 boundaries 拦截
// DEP-3，消费 engine ReadFileState duck 契约）。
import { createHeadlessFileStateCache } from './headlessFileStateCache.js'
import { findLatestSessionId } from './sessionList'
import { installStreamJsonStdoutGuard } from './streamJsonStdoutGuard'
// 0.1.129 C1（呈批书 §1，批复 @af5684e9）：-p stream-json 审批通道
//（approval_request stdout 事件 + approval_response stdin 决策行；
// pending-gated / kernel 权威超时 / 禁复用 SDK control_request 面）
import {
  ApprovalStreamClosedError,
  StreamJsonApprovalChannel,
  buildPlanArm,
  classifyApprovalKind,
  type PlanArm,
  type RuleOffer,
} from './approvalChannel'
// W47-CD CD0（工单 v1.0 @1dcffe04 §1；SDD §CD0c-3）：file_preview 臂构造器
// + 决策期重哈希默认实现（装配单源 = settleApprovalViaChannel——裁定①）。
import {
  buildFilePreviewArm,
  rehashTargetDefault,
  type FilePreviewArm,
} from './filePreviewArm'
// W-P40-3 AC-05：plan 臂身份面（planDomain 只读窥视——peekPlanSlug 禁铸造；
// getPlansDirectory 供 plan_file 路径解析，slug 在场才调）
import { getPlansDirectory, peekPlanSlug } from '../engine/tools/plan'
// W-P40-1 首卡 AC-06（工单 v1.0 @0aa748b2）：-p stream-json 结构化答案
// 通道（ask_user_request stdout + ask_user_response stdin——与审批通道
// 物理分立，红线 1「答案不写审批 stdin」结构性满足；审批面零触碰）。
// W-P40-5：AskUserQuestion 路由核前置单支化（askRouting 单源——本文件
// 仅存通道实例装配，问题载荷路由/EOF/显式模式 deny 面全部域内）。
import { AskStreamClosedError, StreamJsonAskChannel, StreamJsonLineHub } from './askChannel'
import { routeAskUserQuestion } from './askRouting'
import { routePlanApproval } from './planRouting'
import { finishReview, parseReviewRequest, prepareReview, reviewReceipt } from './webReview.js'
import {
  claimHistoryForkTarget,
  HistoryForkError,
  prepareHistoryFork,
  verifyHistoryForkTarget,
} from './historyFork.js'
import { readReviewFileHash, reviewWriteScope, type ReviewWriteEvidence } from '../engine'
import { parseTaskExecutionLaunchFlags } from './handlers/taskExecutionLaunch'
import { resolveProjectConfigKey } from '../kernel/utils/configWriteCore.js'
import {
  assembleRuleOffer,
  handleDecideAndSave,
  matchSavedRuleForCall,
} from './approvalRulesStore'
import { resolveHeadlessSystemPrompt } from './headlessPrompt'
// W-ISS-C C2 格 6（#15，0.1.136）：--agents JSON 定义 headless 车道解析 +
// 查找 fail-loud（内联实现：无 cli→tui import 先例〔boundaries 纪律〕，
// engine 无 JSON agent 解析面〔本格即纵切落点〕；--agents 入 Agent 工具
// spawn 列表 = engine 面，不在本波，回票登记）
import { type AgentDefinition, getBuiltInAgents } from '../engine'
import { asSystemPrompt } from 'src/shared'
// N9-debug（user-e2e 1606 §7 项 6）：headless debug 面真 sink（shared no-op
// 换绑 cli 域 writer；charter C-4 不动）
import { flushDebugSink, initDebugSink, logForDebugging } from './debugSink'
// #240（cli-debug P3）：基线 lifecycle debug 行构造（纯函数，见 debugLines 头注）
import {
  headlessErrorLine,
  headlessStartLine,
  mcpConnectLine,
  modelLine,
  turnEndLine,
  turnStartLine,
} from './debugLines'
// P0 headless「hooks bootstrap 未注入」回归修：hooks 三窗口 cli 域侧接线
// （壳 compose ⑤ 步等价；hooksWiring 头注 = 根因 + 逐字同形裁定）
import { wireCliHooksDeps } from './hooksWiring'
// K3-B1（0.1.82，上游 300 对齐）：headless 退出面 SessionEnd hooks（engine 面）
import { runHeadlessSessionEndHooks } from './headlessSessionEnd'
// W-APPROVALRULES-1 W2（0.1.156 候）：permission_mode 回执 v1 + Auto
// fail-closed 判定面（W1a resolvePermissions 单源 + W1b-ii 四投影同源 +
// workspaceIdentity workspace_id 单源）。
import {
  computeWorkspaceId,
  resolvePermissions,
} from '../permissions'
// W-0138B（0.1.157 候）：approval_request.reason 映射（ask 分支注入）+
// approval_denied 事件映射（引擎侧硬拒判别）。
import { mapAskReason, mapDenyEvent } from './permissionsApprovalReason'
import {
  readModelFace,
  readPersistedWorkspaceTrust,
  readPolicyForcePromptMode,
} from './permissionsCapabilitiesCore'
// W-APPROVALRULES-1 W3（0.1.156 候）：headless Auto 分类器 wiring（真实
// provider chat 调用——非 config 可运行投影）。
import {
  classifyForHeadlessAuto,
  getHeadlessClassifierCallCount,
  isHeadlessClassifierAvailable,
  resetHeadlessClassifierCallCount,
} from './permissionsAutoClassifier'

// ── 选项面（dispatch 侧 program.args 映射 = S-C4 回填；本文件定契约）────

import { checkWebTurnFlags, startWebTurn, type WebTurnFlags } from './webTurn'
import { serializeTurnControl, TurnSteer, TurnSteerInput } from './turnSteer'
import { TurnCancel } from './turnCancel'
import { createTurnTextDelta } from './turnTextDelta'
import { DirectAgentControl } from './directAgentControl'
import { buildAgentApprovalPreview, readAgentApprovalWorkspace } from './agentApprovalPreview'
import { isToolActivityScopeValid, rejectToolActivity } from './toolActivityOptions'
import { createToolActivity, selectDirectAgentReadTools } from './toolActivity'
import { startTurnActivityHistory } from './turnActivityHistory'
import { isTurnActivityHistoryScopeValid, rejectTurnActivityHistory } from './turnActivityHistoryOptions'
import { isArgvPromptScopeValid, rejectArgvPrompt } from './argvPromptOptions'
import { reserveWebUserMessage } from './webUserMessage'
import { isWebUserMessageScopeValid, rejectWebUserMessage, WebUserMessageError } from './webUserMessageOptions'

export interface HeadlessOptions extends WebTurnFlags {
  argvPromptVersion?: string
  webUserMessageId?: string
  turnActivityHistoryVersion?: string
  directAgentControlVersion?: string
  agentApprovalPreviewVersion?: string
  webReviewRequest?: string
  continue?: boolean
  resume?: string | boolean
  resumeSessionAt?: string
  rewindFiles?: string
  verbose?: boolean
  outputFormat?: 'text' | 'json' | 'stream-json'
  allowedTools?: string[]
  disallowedTools?: string[]
  baseTools?: string[]
  permissionMode?: PermissionMode
  permissionPromptToolName?: string
  maxTurns?: number
  model?: string
  dangerouslySkipPermissions?: boolean
  addDirs?: string[]
  // W-opt 可信波 S1（C-3，#299）：sdkUrl 字段裁除（1P 云传输域外，--sdk-url flag 同步裁）
  replayUserMessages?: boolean
  agent?: string
  disablePersistence?: boolean
  // D-5b（S-4，§8.73.2）：headless 高频 5 选项 + --effort 真消费回填（Path B
  // registered-unmapped 核销）——Stage 1 声明。Stage 2 = buildHeadlessOptions
  // 映射（含 -file 读支，parse.ts）；Stage 3 = AgentLoopDeps/queryOneRound 引擎
  // 面真消费（loop.ts + modelprovider chat/roles）。其余 6（taskBudget/teleport/
  // includePartialMessages/enableAuthStatus/workload/setupTrigger/
  // sessionStartHooksPromise）留登记不回填。forkSession/agents 已回填
  //（W-ISS-C C2 格 5/6，0.1.136）。
  systemPrompt?: string
  appendSystemPrompt?: string
  fallbackModel?: string
  /**
   * 0.1.59 C 簇（CC 2.1.166）：回合级有序 fallback 表（≤3 ref，--fallback-models
   * variadic）。区别于单串 fallbackModel（in-request 池末位）——本表由
   * queryAgentLoop 轮内 catch 消费：主模型可重试错误 → 钉下一 ref 为本回合
   * sessionModel 重跑（每 ref 一次性）。缺省 = 零行为变更。
   */
  fallbackModels?: string[]
  jsonSchema?: Record<string, unknown>
  thinkingConfig?: ThinkingConfig
  effort?: string
  // AD-49（0.1.48 A-② MCP）：headless 车道 `--mcp-config` 源真接线（此前
  // headless 不消费该 flag，MCP 仅走 settings/.mcp.json 2 源发现）。dynamic
  // 源走 5s 连接预算；strict = 仅用 --mcp-config 源（忽略 settings/.mcp.json）。
  mcpConfig?: string[]
  strictMcpConfig?: boolean
  // 0.1.129 C1-a（呈批书 §1，批复 @af5684e9）：--approval-channel=stream-json
  // opt-in——ask 权限决断改走 stdout approval_request + stdin 决策行（形 A）。
  // flag 缺席 = 零行为变更；C1-g 互斥/限定校验在 parse.ts 启动期（fail-closed）。
  approvalChannel?: 'stream-json'
  // W-P40-1 首卡 AC-06：--ask-channel=stream-json opt-in——AskUserQuestion
  // ask 权限决断改走 stdout ask_user_request + stdin ask_user_response（形 A
  // 独立通道对）。flag 缺席 = 零行为变更；组合校验在 parse.ts 启动期（fail-closed）。
  askChannel?: 'stream-json'
  // W-ISS-C C2 格 5（#14，0.1.136）：--fork-session 透传（仅 --resume/--continue
  // 时消费；engine processResumedConversation fork 分支 = fresh startup session
  // ID + contentReplacements 播种）。flag 缺席 = undefined = 原行为零变。
  forkSession?: boolean
  // W-D1-RIDER（0.1.158 候）：--session-id 预派 id 透传（runCliSetup 已
  // switchSession 前置生效；本字段仅 fork 形消费——loadResumedMessages 调
  // processResumedConversation 时 fork 分支采纳预派 id + 转录播种；非 fork
  // 形 sessionIdOverride 恒 = 被恢复父 id 不变）。flag 缺席 = undefined =
  // fresh-id fork 现役零动锚（R-T01/R-T06）。
  customSessionId?: string
  // W-ISS-C C2 格 6（#15，0.1.136）：--agents JSON 定义（print.ts 内联解析，
  // fail-loud；flag 缺席 = undefined = 原行为零变）。
  agents?: string
  // W-MODELCFG-1（0.1.148 候）：--model-metadata-version 1 opt-in——terminal
  // result 加 modelMetadata 字段（契约 ModelExecutionMetadata）。仅
  // stream-json 输出合法；版本 ≠1 或缺 stream-json = 启动期 exit 2（runHeadless
  // 选项校验段）。flag 缺席 = undefined = 零行为变更（legacy 严格解码面不动）。
  modelMetadataVersion?: number
  // W-TASKSNAPSHOT-1（0.1.154 契约）：--task-snapshot-version 1 opt-in——
  // task_snapshot 事件发射（每次提交成功后 + 最终 result 前）+ 四 Task 工具
  // headless 启用。仅 stream-json 输出合法；版本 ≠1 / 缺 stream-json /
  // 不安全域（共享/团队列）= 启动期 exit 2（fail before task）。
  taskSnapshotVersion?: number
  // W-CE2-1（契约卡 v1.1 @bc493cb9 §〇 argv 冻结）：--task-execution-* 五旗标
  // ——launch 请求物理载体（每 turn spawn = 一次请求）。配对/uuid/版本/流形
  // 校验在 runHeadless 启动期（parseTaskExecutionLaunchFlags 单源）；绑定即
  // 认领 owner=execution_id；launch 失败 = stderr 单行 + exit 1（钉 b 非异常
  // 路径显文）。
  taskExecutionVersion?: number
  taskExecutionId?: string
  taskExecutionTaskId?: string
  taskExecutionExpectedRevision?: number
  taskExecutionTurnId?: string
  // W46-CR CR0（工单 v1.0 @b2114fb0 §1；SDD §CR0 锚 96eb0cad）：
  // --run-events-version 1 opt-in——run_event 事件发射门（要求 stream-json；
  // 默认关闭 = 旧消费者流上零新行，CR-08 兼容面）。版本 ≠1 / 缺 stream-json =
  // 启动期 exit 2（task-snapshot 同形 fail-fast）。flag 缺席 = undefined =
  // 零行为变更。
  runEventsVersion?: number
}

// 本地窄型（result wire 消息读面；writer 支类型自明，避免与 sdkTypes 循环）
type SdkResultLike = {
  subtype?: string
  result?: string
  is_error?: boolean
  [key: string]: unknown
}

// ── 本地转写件（shell 域 mcpBridge ①②③ 面同型，cli 公共域 ↛ 壳）─────

/** 本地 JSON-RPC 响应窄型（引擎 McpToolResult 同形：content 块数组 / 结构化段 / meta 段）。 */
type ToolsCallResult = {
  content?: unknown
  structuredContent?: Record<string, unknown>
  _meta?: Record<string, unknown>
}

/**
 * MCP client 桥（shell 域 atlascode/adapters/mcpBridge.ts ① 面同型本地
 * 转写：cli 公共域 ↛ 壳）。signal 面裁登记（delta ① 同先例）：本地
 * JSON-RPC 无 abort 通道。
 */
function bridgeMcpToolClientLocal(
  client: McpJsonRpcClient,
): MCPServerConnection['client'] {
  return {
    async callTool(toolName, args, _signal) {
      const result = (await client.request('tools/call', {
        name: toolName,
        arguments: args,
      })) as ToolsCallResult | undefined
      return {
        content: result?.content ?? [],
        ...(result?.structuredContent
          ? { structuredContent: result.structuredContent }
          : {}),
        ...(result?._meta ? { _meta: result._meta } : {}),
      }
    },
  }
}

/**
 * MCP 引擎连接构造（shell 域 mcpBridge ② 面同型本地转写）：manager
 * connected 态 → 引擎 MCPServerConnection[]（描述符经 mcp 域
 * fetchToolsForClient 预取 = LRU 缓存 + drop 失效面）。
 */
async function buildMcpEngineConnectionsLocal(
  manager: McpConnectionManager,
): Promise<MCPServerConnection[]> {
  const out: MCPServerConnection[] = []
  for (const conn of manager.list()) {
    if (conn.type !== 'connected') continue
    const tools = await fetchToolsForClient(conn)
    out.push({
      name: conn.name,
      client: bridgeMcpToolClientLocal(conn.client),
      tools,
    })
  }
  return out
}

/**
 * MCP 注册表同步（shell 域 mcpBridge ③ 面同型本地转写）：manager 4 态 →
 * 引擎 mcpClientRegistry（connected = listResources / readResource 实填；
 * pending 占位；failed / disabled 不进注册表 = 文案分歧面同先例登记）。
 */
function syncMcpClientRegistryLocal(
  manager: McpConnectionManager,
): void {
  const clients: McpClientEntry[] = []
  for (const conn of manager.list()) {
    if (conn.type !== 'connected') continue
    // 闭包绑定 manager 连接对象（fetchResourcesForClient 读其 type /
    // capabilities / client 面；drop 后降级 [] 面同先例）
    const connection = conn
    clients.push({
      name: connection.name,
      type: 'connected',
      capabilities: { resources: connection.capabilities.resources },
      listResources: async () => {
        const entries = await fetchResourcesForClient(connection)
        // server 字段 attach 面 = 引擎工具侧再 attach（同先例），本处剥除
        return entries.map(({ server: _server, ...item }) => item)
      },
      readResource: async (uri: string) => {
        const result = (await connection.client.request('resources/read', {
          uri,
        })) as { contents?: McpResourceContent[] } | undefined
        return { contents: result?.contents ?? [] }
      },
    })
  }
  for (const name of manager.getPendingServerNames()) {
    clients.push({ name, type: 'pending' })
  }
  setMcpClientRegistry({ clients })
}

/** AD-49（0.1.48 A-② MCP）：MCP_CONNECTION_NONBLOCKING 非阻塞门判定。
 * 真值（'1'/'true'/'yes'/'on'，大小写不敏感）= headless `-p` 跳过 connect
 * allSettled 等待（慢服务器留 pending 占位、进程不阻塞启动）；缺省/未设/假值
 * = 现阻塞行为逐字不变（不默认翻非阻塞）。 */
function isMcpConnectionNonBlocking(): boolean {
  const v = (process.env.MCP_CONNECTION_NONBLOCKING ?? '').trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'yes' || v === 'on'
}

/** AD-49（0.1.48 A-② MCP）：--mcp-config 源解析（CLI 层 dynamic 源补源；
 * §8.68 R2 域内 2 源裁定不变，dynamic 源 = CLI 层接线）。每项 = JSON 字符串
 * 或文件路径（TUI parseMcpConfig 同序：先 JSON.parse，失败当文件路径 readFile）；
 * 取 `.mcpServers` record 逐台 merge（后项覆盖前项）。坏项 / 无 mcpServers 支
 * 静默跳过（不沉全果，同 buildMcpServerConfigs 逐台 parse 语义）。env 展开 /
 * reserved-name = TUI 车道专属面（headless 裁登记，不随迁）。enterprise-policy
 * 原「TUI 车道专属」裁定随 0.1.81 K2 #6 工单废止——三连接车道统一策略先行
 * （connectMcpStartup connect 前过滤，见下）。 */
async function parseMcpConfigItemsLocal(
  items: string[],
): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {}
  for (const item of items) {
    const trimmed = item.trim()
    if (!trimmed) continue
    let object: unknown = null
    try {
      object = JSON.parse(trimmed)
    } catch {
      try {
        const raw = await readFile(resolve(trimmed), 'utf8')
        object = JSON.parse(raw)
      } catch {
        object = null
      }
    }
    const record = (object as { mcpServers?: Record<string, unknown> } | null)
      ?.mcpServers
    if (record && typeof record === 'object') {
      for (const [name, serverConfig] of Object.entries(record)) {
        out[name] = serverConfig
      }
    }
  }
  return out
}

/**
 * AD-49（0.1.48 A-② MCP）：headless 启动 MCP 连接编排（从 runHeadless 内联块
 * 抽出 = 注入 manager 可零 spawn 单测；§8.71.1.4 组合根 initMcpConnections
 * ①②③ 无壳形态）。
 *
 * 源区分：settings/.mcp.json（buildMcpServerConfigs 最小 2 源，30s 预算）+
 * --mcp-config dynamic 源（CLI 层补源，5s 连接预算；§8.68 R2 域内 2 源裁定不变，
 * dynamic 源 = CLI 层接线）；MCP_CONNECTION_NONBLOCKING = 非阻塞门（true 时
 * 跳过 connect allSettled 等待，慢服务器留 pending 占位、进程不阻塞启动；缺省
 * 未设 = 现阻塞行为逐字不变）。
 *
 * 判别单测面（tests/unit/cli-print-mcp-nonblocking）：注入 fake manager 断言
 * ① 非阻塞门 / ② dynamic 源 5s 预算 / ③ 非 dynamic 源 30s 零回归。
 */
export async function connectMcpStartup(args: {
  manager: McpConnectionManager
  discoveryInput: McpDiscoveryInput
  mcpConfig?: string[]
  strictMcpConfig?: boolean
}): Promise<{
  mcpConnections: MCPServerConnection[]
  mcpTools: ReturnType<typeof createMcpTools>
  nonBlocking: boolean
}> {
  const { manager, discoveryInput, mcpConfig, strictMcpConfig } = args
  // ① settings/.mcp.json 2 源（域内 buildMcpServerConfigs，30s 缺省预算）
  const baseConfigs = await buildMcpServerConfigs(discoveryInput)
  // ② --mcp-config dynamic 源（CLI 层补源；5s 连接预算）
  const dynamicConfigs = mcpConfig?.length
    ? await buildMcpServerConfigs({
        settingsServers: await parseMcpConfigItemsLocal(mcpConfig),
        projectMcpJsonPath: null,
      })
    : {}
  const dynamicNames = new Set(Object.keys(dynamicConfigs))
  // ③ strict = 仅 dynamic 源（忽略 settings/.mcp.json）；否则 merge（dynamic
  //    同名覆盖 settings，TUI 车道后项覆盖前项同序）
  const allConfigs = strictMcpConfig
    ? dynamicConfigs
    : { ...baseConfigs, ...dynamicConfigs }
  // 0.1.81 K2 #6：企业策略先行——connect 前过滤（注入窗优先，未注册回落
  // merged settings 面；--mcp-config dynamic 源同受策略面）。被封者
  // markBlocked 登记 failed 态（blockedByPolicy 可查）零 spawn。
  const policy: McpPolicyInput | null =
    getMcpPolicyInput() ??
    getMcpPolicyFromSettings(getSettingsWithErrors().settings)
  const { allowed, blocked } = filterMcpServersByPolicy(allConfigs, policy)
  for (const b of blocked) {
    manager.markBlocked(b.name, allConfigs[b.name]!, b.reason)
  }
  // ④ 连接预算路由：dynamic 源 5s / 其余源缺省（30s 逐字零回归）
  const connectAll = () =>
    Promise.allSettled(
      Object.entries(allowed).map(([name, config]) =>
        manager.connect(
          name,
          config,
          dynamicNames.has(name) ? { connectionTimeoutMs: 5000 } : undefined,
        ),
      ),
    )
  // ⑤ 非阻塞门（MCP_CONNECTION_NONBLOCKING）：true = 不 await（慢服务器留
  //    pending 占位、进程不阻塞）；缺省 = await（现行为逐字不变）
  const nonBlocking = isMcpConnectionNonBlocking()
  if (nonBlocking) {
    void connectAll()
    logForDebugging(
      `[headless] mcp: non-blocking (MCP_CONNECTION_NONBLOCKING), ${String(
        Object.keys(allConfigs).length,
      )} server(s) connecting in background`,
    )
  } else {
    const mcpResults = await connectAll()
    const mcpOk = mcpResults.filter(r => r.status === 'fulfilled').length
    logForDebugging(mcpConnectLine(mcpOk, mcpResults.length - mcpOk))
    // W-ISS-C C2 格 7（#16，0.1.136）：spawn/connect 失败 stderr 显形（逐台
    // 一行）。警告谓词二态：blockedByPolicy（③ 策略封禁，markBlocked 置位）
    // 出 policy 句（error 串剥前缀提 reason）；其余 failed 态出 failed 句。
    // connected/pending/disabled 不告警；run 完成语义零变（不因 dead server
    // 阻断）。non-blocking 支（⑤ 上支）失败异步晚到无同步点 = 登记不扩。
    for (const conn of manager.list()) {
      if (conn.type !== 'failed') continue
      if (conn.blockedByPolicy) {
        const reason =
          conn.error?.replace(
            /^MCP server ".*" blocked by enterprise policy: /,
            '',
          ) ?? 'enterprise policy'
        process.stderr.write(
          `warning: MCP server '${conn.name}' blocked by policy (${reason}) — its tools are unavailable\n`,
        )
      } else {
        process.stderr.write(
          `warning: MCP server '${conn.name}' failed to start (${conn.error ?? 'connection failed'}) — its tools are unavailable\n`,
        )
      }
    }
  }
  const mcpConnections = await buildMcpEngineConnectionsLocal(manager)
  const mcpTools = createMcpTools(mcpConnections)
  syncMcpClientRegistryLocal(manager)
  return { mcpConnections, mcpTools, nonBlocking }
}

// ── W-ISS-C C2 格 6（#15，0.1.136）：--agents 解析 + agent 查找（headless
// fail-loud 车道）────────────────────────────────────────────────────

/**
 * --agents JSON 解析（print.ts 内联最小实现）。形：{ "<name>": { description,
 * prompt } }。坏 JSON / 非对象 / 条目缺 string description+prompt → stderr
 * `Error: ...` + exit 1（#15 fail-loud 销项：原行为 = 静默 no-op）。
 * 成功 → engine AgentDefinition[]（source 'user'；getSystemPrompt 闭包捕获）。
 * 导出 = 判别单测面（tests/unit/wissc-c2-headless.test.ts）。
 */
export function parseHeadlessAgentsJson(
  agentsJson: string,
): AgentDefinition[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(agentsJson)
  } catch (error) {
    process.stderr.write(
      `Error: invalid --agents JSON: ${error instanceof Error ? error.message : String(error)}\n`,
    )
    process.exit(1)
  }
  if (
    parsed === null ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed)
  ) {
    process.stderr.write(
      'Error: --agents must be a JSON object mapping agent names to {description, prompt}\n',
    )
    process.exit(1)
  }
  const definitions: AgentDefinition[] = []
  for (const [name, value] of Object.entries(
    parsed as Record<string, unknown>,
  )) {
    const def = (value ?? {}) as Record<string, unknown>
    // 键名双形式（S1 波 #243 同语义：description 为主，whenToUse 兼容）
    const description = def.description ?? def.whenToUse
    if (typeof description !== 'string' || typeof def.prompt !== 'string' || def.prompt.length === 0) {
      process.stderr.write(
        `Error: --agents entry '${name}' must have string 'description' and non-empty 'prompt' fields\n`,
      )
      process.exit(1)
    }
    const prompt = def.prompt
    definitions.push({
      agentType: name,
      source: 'user',
      whenToUse: description,
      getSystemPrompt: () => prompt,
    })
  }
  return definitions
}

/**
 * headless agent 系统提示词解析（#15）：agentName = --agent 优先，回落
 * settings agent（TUI 合并序同形）；查找序 cliAgents（--agents，flag 胜，
 * TUI builtIn→plugin→user 后写覆盖序的用户侧）→ built-ins。未知名 →
 * stderr `Error: agent '<name>' not found (available: ...)` + exit 1。
 * 命中 → agent 系统提示词（TUI buildEffectiveSystemPrompt 合成序：agent >
 * custom(--system-prompt) > base 块；appendSystemPrompt 恒追加——见消费点）。
 * 未指定 agent → undefined（prompt 选择回落 resolveHeadlessSystemPrompt 原行为）。
 */
async function resolveHeadlessAgentPrompt(
  options: HeadlessOptions,
): Promise<string | undefined> {
  const cliAgents = options.agents !== undefined
    ? parseHeadlessAgentsJson(options.agents)
    : []
  const agentName = options.agent ?? getInitialSettings().agent
  if (!agentName) return undefined
  const found =
    cliAgents.find(a => a.agentType === agentName) ??
    getBuiltInAgents().find(a => a.agentType === agentName)
  if (!found) {
    const available = [...getBuiltInAgents(), ...cliAgents]
      .map(a => a.agentType)
      .join(', ')
    process.stderr.write(
      `Error: agent '${agentName}' not found (available agents: ${available || '(none)'})\n`,
    )
    process.exit(1)
  }
  const prompt = await found.getSystemPrompt({})
  return prompt.length > 0 ? prompt : undefined
}

// ── 本地 IO / 消息构造 ───────────────────────────────────────────────

/** 本地转写（旧仓 utils/uuid.ts validateUuid 同语义）：UUID 形态校验。 */
function validateUuidLocal(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  )
}

/** 本地转写（旧仓 utils/generators.ts fromArray 同语义）：数组 → AsyncIterable。 */
async function* fromArray<T>(items: readonly T[]): AsyncGenerator<T> {
  for (const item of items) {
    yield item
  }
}

/** headless 用户消息构造（旧 createUserMessage 最小面：type/role/content/uuid/timestamp 不变量）。 */
function makeUserMessage(text: string, uuid: string = randomUUID()): Message {
  return {
    type: 'user',
    role: 'user',
    message: { role: 'user', content: text },
    uuid,
    timestamp: String(Date.now()),
  }
}

/**
 * 会话上下文投影（W3，安全审查 finding-1 修）：近 12 消息的文本块串接
 * （role 前缀；6KB 尾截有界）——headless Auto 分类器的 transcript/provenance
 * 证据面（user 意图 + 先前动作）。容错抽取：content 字符串或块数组皆收。
 */
function buildTranscriptProjection(messages: ReadonlyArray<Message>): string {
  const lines: string[] = []
  for (const m of messages.slice(-12)) {
    const content = (m as { message?: { content?: unknown } }).message?.content
    let text = ''
    if (typeof content === 'string') {
      text = content
    } else if (Array.isArray(content)) {
      text = content
        .map((b) =>
          b !== null && typeof b === 'object' && (b as { type?: string }).type === 'text'
            ? String((b as { text?: unknown }).text ?? '')
            : '',
        )
        .filter((t) => t !== '')
        .join('\n')
    }
    if (text === '') continue
    const role = (m as { role?: string }).role ?? 'unknown'
    lines.push(`[${role}] ${text}`)
  }
  const joined = lines.join('\n')
  return joined.length > 6000 ? joined.slice(-6000) : joined
}

// headless 系统提示词面（base 环境块 + 注入防线 + --system/append 选择逻辑）
// 抽 ./headlessPrompt（N11 合并语义判别单测面；user-e2e 1606 §7 项 3/4）

/** SDK user 消息 wire 面 → 纯文本抽取（content = string | 块数组，text 块拼接）。 */
function extractUserText(message: SdkUserMessage): string {
  const content = message.message?.content
  if (typeof content === 'string') {
    return content
  }
  if (Array.isArray(content)) {
    return content
      .map((block: { type?: string; text?: string }) =>
        block.type === 'text' && typeof block.text === 'string'
          ? block.text
          : '',
      )
      .join('')
  }
  return ''
}

/**
 * 本地结构化 IO 构造（旧 getStructuredIO L4651 随迁；RemoteIO 支裁——
 * sdkUrl 云传输 = 域外裁〔remote 族波〕；W-opt 可信波 S1（C-3，#299）：
 * 字段 + throw 支全裁，零行为变化）。
 * 字符串 prompt = 首回合直消费（makeUserMessage 进 messages，不经 stdin 环）；
 * 多回合 stdin 流由 AsyncIterable 入参承载。
 *
 * 0.1.146 ② racy false-fire 修形（f4 定谳 2026-12-07）：返回 mode 旗
 * consumesRealStdin —— string 入参 = stdin 零消费（fromArray([]) 空流，
 * C1-d `-p × approval-channel` 形 stdin 归审批道独占），AsyncIterable =
 * 引擎真消费 stdin。E1 宿主亡②（stdin EOF → abort）以本旗合取守卫：
 * 空流 drainPump 即时完结非宿主亡信号，原先「EOF 判定 vs runTurn 置位
 * turnRunning」竞态整体消除（结构守卫，非调度面补丁）。
 */
function createStructuredIO(
  inputPrompt: string | AsyncIterable<string>,
  options: { replayUserMessages?: boolean },
): { structuredIO: StructuredIO; consumesRealStdin: boolean } {
  const consumesRealStdin = typeof inputPrompt !== 'string'
  const inputStream =
    typeof inputPrompt === 'string' ? fromArray([]) : inputPrompt
  return {
    structuredIO: new StructuredIO(inputStream, options.replayUserMessages),
    consumesRealStdin,
  }
}

// ── canUseTool 工厂（旧 getCanUseToolFn L3922 3 支随迁）──────────────

export function getCanUseToolFn(
  permissionPromptToolName: string | undefined,
  structuredIO: StructuredIO,
  getMcpTools: () => Tools,
  onPermissionPrompt?: (details: RequiresActionDetails) => void,
): CanUseToolFn {
  if (permissionPromptToolName === 'stdio' || !permissionPromptToolName) {
    // stdio / 无 prompt 工具支：SDK host can_use_tool control_request 路由
    // （无 onPermissionPrompt 观察回调时静默）
    return structuredIO.createCanUseTool(onPermissionPrompt)
  }
  // MCP 具名 prompt 工具支（旧仓 lazy lookup + 契约校验）：新仓 MCP 工具
  // 包装器无旧 PermissionPromptTool 契约（.call 4 参 / mapToolResult /
  // inputJSONSchema）→ mcp 波前向接缝（支内 throw 明示，非假绿；lookup
  // 时机 = 首次调用，同旧仓 lazy 语义）
  return async (
    _tool,
    _input,
    _toolUseContext,
    _assistantMessage,
    _toolUseID,
    _forceDecision,
  ) => {
    const mcpTools = getMcpTools()
    const permissionPromptTool = mcpTools.find(
      t => t.name === permissionPromptToolName,
    )
    if (!permissionPromptTool) {
      const error = `Error: MCP tool ${permissionPromptToolName} (passed via --permission-prompt-tool) not found. Available MCP tools: ${
        mcpTools.map(t => t.name).join(', ') || 'none'
      }`
      process.stderr.write(`${error}\n`)
      throw new Error(error)
    }
    // 前向接缝（mcp 波）：MCP 工具 → PermissionPromptTool 适配未落
    throw new Error(
      `Error: MCP permission-prompt-tool ${permissionPromptToolName} adapter is not yet available (forward seam: mcp wave)`,
    )
  }
}

// ── 控制请求分派（S-C4 handlers/* 前向接缝 + initialize 最小支）────

export function handleControlRequestLocal(
  request: SDKControlRequest,
  structuredIO: StructuredIO,
  sessionId: string,
): void {
  switch (request.request.subtype) {
    case 'initialize': {
      // 最小本地支（旧 handleInitializeRequest 170L 的 MVP：MCP-SDK
      // in-process server 概念裁 → capabilities 空面 + 版本应答）
      void structuredIO.write({
        type: 'control_response',
        response: {
          subtype: 'success',
          request_id: request.request_id,
          response: {
            protocol_version: '1.0',
            capabilities: {},
            server_name: 'atlascode',
            session_id: sessionId,
          },
        },
      })
      return
    }
    case 'mcp_set_servers':
    case 'rewind_files':
    case 'set_permission_mode': {
      // S-C4 handlers/* 前向接缝：log + error 回应（host 不悬挂）
      logForDebugging(
        `[headless] control_request ${request.request.subtype} unhandled (S-C4 handler seam)`,
      )
      void structuredIO.write({
        type: 'control_response',
        response: {
          subtype: 'error',
          request_id: request.request_id,
          error: `control_request subtype '${String(
            request.request.subtype,
          )}' not yet supported (S-C4 forward seam)`,
        },
      })
      return
    }
    default:
      logForDebugging(
        `[headless] unknown control_request subtype: ${String(
          request.request.subtype,
        )}`,
      )
      // W46-CR CR2（工单 v1.0 @b2114fb0 §1；SDD §CR2 锚 96eb0cad）：未知
      // 子类型显式 error control_response（原 request_id 回带，mcp_set_servers
      // 分支同形）——原 default 只 log 不响应 = 宿主挂死风险销项。流内响应
      // 非进程退出（§5-③）；interrupt/回合停止语义不变（宿主停止 = abort/
      // reapRider 进程组终止，非 control_request 车道）；stdin 行分发零改。
      void structuredIO.write({
        type: 'control_response',
        response: {
          subtype: 'error',
          request_id: request.request_id,
          error: 'unsupported_control_subtype',
        },
      })
  }
}

/**
 * headless 终态 result.result 文本提取（W3-3d G-α 修波，自 runHeadless 内
 * finalAssistantText 闭包提为可测顶层面）：末位 assistant 消息优先，双形状
 * 提取 text 块——
 *   - 嵌套形（引擎 queryOneRound 实产形：content 在 m.message.content，无
 *     顶层 content——loop.ts AssistantMessage 构造序）
 *   - 扁平形（顶层 content 字符串/块数组——旧仓 transcript 回放形）
 * G-α 真跑发现源：原闭包只读顶层 m.content → 引擎产物消息恒 undefined →
 * result.result 恒 ""（-p text 面 stdout 空 / stream-json result.result 空）；
 * 双形状提取由 tests/unit/cli-headless-result-text.test.ts（H-1..H-4）锁定。
 */
export function extractFinalAssistantText(loopResult: Pick<AgentLoopResult, 'messages'>): string {
  const contentOf = (m: AgentLoopResult['messages'][number]): unknown => {
    const msg = m.message as { content?: unknown } | undefined
    return m.content !== undefined ? m.content : msg?.content
  }
  for (let i = loopResult.messages.length - 1; i >= 0; i--) {
    const m = loopResult.messages[i]
    if (m.role === 'assistant') {
      const content = contentOf(m)
      if (typeof content === 'string') return content
      if (Array.isArray(content)) {
        const text = content
          .filter(
            (block: { type?: string; text?: string }) =>
              block.type === 'text' && typeof block.text === 'string',
          )
          .map((block: { text: string }) => block.text)
          .join('')
        if (text) return text
      }
    }
  }
  return ''
}

/**
 * W-PRT-1 格 1（0.1.140）：headless result stop_reason 提取（权威 schema
 * 必填 nullable）。extractFinalAssistantText 同型反向定位（末位 assistant
 * 优先，只降不升不扫描更早消息）：取用形双查 `m.stop_reason ??
 * m.message?.stop_reason ?? null`（aggregateResultUsage 嵌套/顶层双查
 * 先例同形）；非 string 值 / 无 assistant 消息 → null（schema nullable
 * 满足）。
 */
export function extractFinalAssistantStopReason(
  loopResult: AgentLoopResult,
): string | null {
  for (let i = loopResult.messages.length - 1; i >= 0; i--) {
    const m = loopResult.messages[i] as {
      role?: string
      stop_reason?: unknown
      message?: { stop_reason?: unknown }
    }
    if (m.role !== 'assistant') continue
    const reason = m.stop_reason ?? m.message?.stop_reason ?? null
    return typeof reason === 'string' ? reason : null
  }
  return null
}

// ── 0.1.120 件 1：headless result usage 纯聚合 + 件 2 total_cost_usd ──
// 落点终裁 (a)（工单 §7-2 + 呈批书 L6，f4 §10 @7ecf0fa4 批复）：
// buildResultMessage / deferred 站点处从 loopResult.messages 内 assistant
// message.usage 聚合（API 权威字段，W-RC1 §7 同源直证）；零 engine 触碰。
// 三站点一致性断言锚 = 本单一 helper（禁三处各算）；error_during_execution
// 站点 usage/total_cost_usd 双缺席（钉 iv：执行失败无消耗 = 无事件）。

/** result 事件 usage wire 形（Claude 形 snake_case 四 token 字段）。 */
export interface ResultUsageWire {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

/**
 * W-PRT-1 格 1（0.1.140）：modelUsage wire 形（权威 ModelUsageSchema
 * camelCase 七字段，coreSchemas.ts :17-27）。码注义务②：三零字段 =
 * 未接面占位 0（schema 必填），非零值语义（contextWindow/maxOutputTokens
 * 非零上限、webSearchRequests 非零计数）。码注义务①：modelUsage 覆盖 =
 * string-model 消息集，可与 usage 不等（model 非 string 消息跳桶）。
 */
export interface ModelUsageWire {
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheCreationInputTokens: number
  webSearchRequests: number
  contextWindow: number
  maxOutputTokens: number
}

/**
 * 单一聚合 helper（件 1 + 件 2 共源）：
 * - 件 1 usage：单谓词 `type === 'assistant' && usage 在场` 才累加——
 *   synthetic/压缩边界/进度/attachment 消息天然无 usage 字段即自然跳过
 *   （零类型枚举外推）。usage 取用形 = 嵌套 message.usage 为主、顶层
 *   usage fallback（loop.ts roundUsage 同形先例）；缺失字段 ?? 0。usage
 *   wire 恒在（零 usage 消息 = 全 0，件 1 恒在矩阵）。
 * - 件 2 total_cost_usd（条件在）：usage×pricing 累计——per-message 模型
 *   名（message.model）经 src/cost/pricing.ts resolvePricing（内置表 <
 *   settings cost.pricingOverrides；K1-B① 归一）。任一 usage 消息模型
 *   unknown/半字段 override → totalCostUsd 缺席（禁伪造 0，fail-closed）；
 *   零 usage 消息 → 缺席（无消耗 = 无事件，与 error 站点双缺席同族）；
 *   显式 0 = 合法 0。cache token 零计入（两价表低估面，L7 终裁）。
 */
export function aggregateResultUsage(
  messages: ReadonlyArray<unknown>,
  pricingOverrides?: PricingOverrides,
): {
  usage: ResultUsageWire
  modelUsage: Record<string, ModelUsageWire>
  totalCostUsd?: number
} {
  const usage: ResultUsageWire = {
    input_tokens: 0,
    output_tokens: 0,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  }
  // W-PRT-1 格 1（0.1.140）：per-model 桶（权威 ModelUsageSchema camelCase
  // 七字段）。覆盖面 = string-model 消息集，可与 usage 不等（model 非
  // string 消息跳桶，主聚合零扰）；modelUsage 空消息集 → 空 record。
  const modelUsage: Record<string, ModelUsageWire> = {}
  let costKnown = true
  let costEvents = 0
  let totalCostUsd = 0
  for (const raw of messages) {
    const m = raw as {
      type?: string
      usage?: Record<string, unknown>
      model?: unknown
      message?: { usage?: Record<string, unknown>; model?: unknown }
    }
    if (m?.type !== 'assistant') continue
    // 取用形 = 嵌套 message.usage 为主、顶层 usage fallback（loop.ts 同形）
    const u = m.message?.usage ?? m.usage
    if (!u) continue
    const inTok = (u.input_tokens as number | undefined) ?? 0
    const outTok = (u.output_tokens as number | undefined) ?? 0
    const cacheRead = (u.cache_read_input_tokens as number | undefined) ?? 0
    const cacheCreation = (u.cache_creation_input_tokens as number | undefined) ?? 0
    usage.input_tokens += inTok
    usage.output_tokens += outTok
    usage.cache_read_input_tokens += cacheRead
    usage.cache_creation_input_tokens += cacheCreation
    const model = m.message?.model ?? m.model
    // W-PRT-1 格 1：per-model 桶累加（四 token 真值；三零字段钉 0，见
    // ModelUsageWire 码注义务①②——跳桶面 = model 非 string 消息）。
    if (typeof model === 'string') {
      const bucket = (modelUsage[model] ??= {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadInputTokens: 0,
        cacheCreationInputTokens: 0,
        // 三零字段 = 未接面占位 0（schema 必填），非零值语义
        //（contextWindow/maxOutputTokens 非零上限、webSearchRequests
        // 非零计数）。
        webSearchRequests: 0,
        contextWindow: 0,
        maxOutputTokens: 0,
      })
      bucket.inputTokens += inTok
      bucket.outputTokens += outTok
      bucket.cacheReadInputTokens += cacheRead
      bucket.cacheCreationInputTokens += cacheCreation
    }
    // 件 2：per-message 模型计价（fail-closed：任一 unknown → 整体缺席）
    const pricing =
      typeof model === 'string' ? resolvePricing(model, pricingOverrides) : undefined
    if (!pricing) {
      costKnown = false
      continue
    }
    costEvents++
    totalCostUsd += computeCostUsd(
      {
        input_tokens: inTok,
        output_tokens: outTok,
        cache_read_input_tokens: cacheRead,
        cache_creation_input_tokens: cacheCreation,
      },
      pricing,
    )
  }
  return {
    usage,
    modelUsage,
    // 无事件（零 usage 消息）或缺席事件（unknown）→ 字段缺席；显式 0 价
    // 路径 costEvents > 0 → 在场（合法 0 与缺席异质）。
    ...(costKnown && costEvents > 0 ? { totalCostUsd } : {}),
  }
}

// ── AD-45 0.1.52 ②③：headless 挂起协议可测顶层面（零磁盘纯函数 + 单
// executeToolUse 调用；extractFinalAssistantText 同型可测顶层面先例）──

/**
 * AD-45 ③ 挂起态检测（last-wins + 自清除）。
 *
 * 挂起态 = 会话内存在 `deferred_tool_use` system 挂起标记（loop 轮末全量序列
 * record 落盘，--resume 回放重现）且**其后无该 tool_use 的 tool_result**
 * （重评解决后标记自清除）。last-wins：取最后一个标记（多次挂起 = 末次
 * 挂起态权威）。无标记（正常会话 / 中轮 crash 悬空 tool_use）→ undefined =
 * 零回归（重评仅由显式挂起标记门控，crash 态不触发——工单零回归约束 3）。
 */
export function findDeferredToolUseState(
  conversation: Message[],
): DeferredToolUsePayload | undefined {
  let markerIdx = -1
  let marker: Message | undefined
  for (let i = conversation.length - 1; i >= 0; i--) {
    const m = conversation[i]
    if (m.type === 'system' && m.subtype === 'deferred_tool_use') {
      markerIdx = i
      marker = m
      break
    }
  }
  if (!marker) return undefined
  const toolUseId = marker.tool_use_id
  const toolName = marker.tool_name
  if (typeof toolUseId !== 'string' || typeof toolName !== 'string') {
    return undefined
  }
  const deferReason =
    typeof marker.defer_reason === 'string' ? marker.defer_reason : undefined
  // 自清除：标记其后出现该 tool_use 的 tool_result = 已解决（正常 resume
  // 重评 / 后续回放逐字恒等——重评仅针对未解决的挂起态）
  const resolved = conversation
    .slice(markerIdx + 1)
    .some((m) => {
      const content = (m.message as { content?: unknown } | undefined)?.content
      return (
        Array.isArray(content) &&
        content.some(
          (b: { type?: string; tool_use_id?: string }) =>
            b?.type === 'tool_result' && b?.tool_use_id === toolUseId,
        )
      )
    })
  if (resolved) return undefined
  return { toolUseId, toolName, deferReason }
}

/**
 * AD-45 ③ --resume 重评消费支（顶层可测面，本支零 LLM 调用）。
 *
 * 重评 = 对挂起态的 tool_use 重执行 executeToolUse 全链（pre-hook 重跑 +
 * 权限门重跑——挂起期间 hook/门状态变化不丢，重评取当时最新裁决）：
 *  - 再 defer → 幂等再挂起（工具不执行、不产 tool_result，新挂起标记
 *    追加 last-wins；下次 --resume 再入本支）
 *  - allow → 工具执行 + tool_result 追加（挂起解除，LLM 续跑）
 *  - deny/ask（门裁定）→ 既有 is_error 决策流逐字（executeToolUse 原样
 *    产 is_error block，本支零行为改动）
 *
 * tool_use 重建：会话内定位持有该 tool_use 的 assistant 消息（input =
 * 原始调用入参）；标记在场而 assistant 消息缺席（极端回放截断）→ 标记
 * 字段最小重建（空 input，schema/validateInput 面自判）。
 *
 * 执行 context 桥（0.1.52 生产 lane 回归修，R6 headless 等价）：signal /
 * toolContext 参 = 调用点（print.ts 重评支）透传 loopDeps 同值面——executeToolUse
 * 合并 { ...toolContext, signal, checkPermission }（engine 运行字段优先，
 * toolExecution.ts 同语义）。缺省 = 窄 spine 最小 context（旧形调用零行为
 * 差）；注入面缺席时文件面工具（Read/Glob/Grep `context.abortController.signal`
 * 非可选链读点 / Write getAppState 族）抛 TypeError——本波 prod lane 红面
 * 根因（判别单测 = tests/unit/cli-headless-defer.test.ts 回归修族）。
 */
export async function reEvaluateDeferredToolCalls(params: {
  conversation: Message[]
  toolUseId: string
  tools: Tools
  toolHooks?: ToolHooks
  checkPermission?: PermissionGate
  /** 中止信号（调用点 = loopDeps.signal；executeToolUse PipelineDeps 同槽）。 */
  signal?: AbortSignal
  /**
   * 工具调用 context 桥（调用点 = loopDeps.toolContext，R6 同型跨域面；
   * headless = makeCtx() 面（abortController + 活 TPC getAppState +
   * options.isNonInteractiveSession））。
   */
  toolContext?: object
  observeToolActivity?: AgentLoopDeps['observeToolActivity']
}): Promise<{
  suspended: boolean
  deferred?: DeferredToolUsePayload
  messages: Message[]
}> {
  const { conversation, toolUseId, tools, toolHooks, checkPermission, signal, toolContext,
    observeToolActivity } = params

  let tu: ToolUseBlock | undefined
  let assistantMsg: AssistantMessage | undefined
  for (let i = conversation.length - 1; i >= 0; i--) {
    const m = conversation[i]
    if (m.role !== 'assistant') continue
    const content = (m.message as { content?: unknown } | undefined)?.content
    if (!Array.isArray(content)) continue
    const block = content.find(
      (b: { type?: string; id?: string }) =>
        b?.type === 'tool_use' && b?.id === toolUseId,
    ) as ToolUseBlock | undefined
    if (block) {
      tu = block
      assistantMsg = m as unknown as AssistantMessage
      break
    }
  }
  if (!tu) {
    const marker = conversation.find(
      (m) =>
        m.type === 'system' &&
        m.subtype === 'deferred_tool_use' &&
        m.tool_use_id === toolUseId,
    )
    tu = {
      type: 'tool_use',
      id: toolUseId,
      name: typeof marker?.tool_name === 'string' ? (marker?.tool_name as string) : 'unknown',
      input: {},
    }
  }
  if (!assistantMsg) {
    // 最小 assistant 消息重建（executeToolUse 第 2 参透传工具 call context；
    // 回放截断层无原始消息时兜底，schema 校验/钩子面消费 tu 本体）
    assistantMsg = {
      type: 'assistant',
      role: 'assistant',
      uuid: randomUUID(),
      timestamp: new Date().toISOString(),
      message: { role: 'assistant', content: [tu] },
    } as unknown as AssistantMessage
  }

  const outcome = await executeToolUse(tu, assistantMsg, {
    tools,
    observeToolActivity,
    hooks: toolHooks,
    checkPermission,
    // 执行 context 桥（回归修）：同常路径 runToolBatch 透传面（loop.ts L415-425
    // 同槽）——缺席 = 文件面工具 context 缺面崩溃（prod lane 红面根因）
    signal,
    toolContext,
  })

  if (outcome.deferred) {
    // 再 defer → 幂等再挂起（新标记 last-wins；本支零 LLM 调用、干净退出，
    // 挂起标记 record 由调用点（驱动主体 transcript record 支）落盘）
    const payload: DeferredToolUsePayload = {
      toolUseId,
      toolName: tu.name,
      deferReason: outcome.deferReason,
    }
    const marker = makeDeferredToolUseMarker(payload)
    return {
      suspended: true,
      deferred: payload,
      messages: [...conversation, marker],
    }
  }

  // allow / deny / ask：tool_result 追加（成功支 + 错误短路支 block 恒在场——
  // executeToolUse 不变量；is_error 支 = 既有决策流逐字恒等）→ 挂起解除
  const now = new Date().toISOString()
  const resultMsg: Message = {
    type: 'user',
    role: 'user',
    uuid: randomUUID(),
    timestamp: now,
    message: { role: 'user', content: [outcome.block as ToolResultBlockParam] },
    toolUseResult: outcome.toolUseResult,
  }
  return { suspended: false, messages: [...conversation, resultMsg] }
}

/**
 * AD-45 缺口#2 修（0.1.54，prod lane r3 GATE-OPEN 打回）：deferred_tool_use 挂起
 * marker 装载面回捞（headless --resume 专用，可测顶层面，同 findDeferredToolUseState /
 * reEvaluateDeferredToolCalls 族）。
 *
 * 背景（定因三角三证齐，e2e r3 红面）：挂起 marker 以「链内消息（叶 assistant）的
 * child」形态落盘（loop.ts roundMessages 轮末追加 marker + record 序贯 parent 链 →
 * marker.parentUuid = 前序消息），而 loadTranscriptFile 叶计算排除 system 叶
 * （load.ts「system 不应锚定会话链」）+ buildConversationChain 仅沿 parentUuid 单向
 * （leaf→root）走链 → marker 结构性排除出链 → findDeferredToolUseState（仅扫链）恒
 * undefined → --resume 重评支生产不可达（resume 退化为新 LLM 回合，r3 stage2/3
 * num_turns=1 非设计 0 幂等零 LLM）。
 *
 * 本面（方向 A 装载面最小修）：把 parent 在链内、且未解决（全 transcript 无该
 * tool_use 的 tool_result）的 deferred_tool_use marker 按其 parent 在链内位置插回其
 * 后（文档序，保 last-wins + 自清除语义）。零回归约束 3：无 marker 正常会话 = 原数组
 * 引用零追加（byParent 空 → return chain）；已解决 marker（对应 tool_result 在场）不
 * 追加（防重复重评）。headless 专用（TUI 走 sessionRestore 独立路径；引擎
 * buildConversationChain / 叶计算零改动，本面仅在 loadResumedMessages 装载后回捞）。
 *
 * 判别单测 = tests/unit/cli-headless-defer-marker-recovery.test.ts（真实写 session
 * 文件 → loadTranscriptFile → buildConversationChain → 本面 → 断言 marker 在场
 * conversation + findDeferredToolUseState 回挂起面；gate 判据对齐 e2e r3 红面 + 负证）。
 */
export function recoverDeferredToolUseMarkers<T extends {
  uuid: string
  type: string
  subtype?: string
  parentUuid?: string | null
  tool_use_id?: string
  message?: { content?: unknown }
}>(messages: Map<string, T>, chain: T[]): T[] {
  const chainUuids = new Set<string>()
  for (const m of chain) chainUuids.add(m.uuid)
  // 全 transcript 的 tool_result tool_use_id 集（判 marker 是否已解决，order-independent）
  const resolvedToolUseIds = new Set<string>()
  for (const m of messages.values()) {
    const content = m.message?.content
    if (Array.isArray(content)) {
      for (const b of content) {
        const rec = b as { type?: string; tool_use_id?: string } | null
        if (rec?.type === 'tool_result' && typeof rec.tool_use_id === 'string') {
          resolvedToolUseIds.add(rec.tool_use_id)
        }
      }
    }
  }
  // 收集 parent 在链内 + 未解决的 marker，按 parent 分组（文档序回捞）
  const byParent = new Map<string, T[]>()
  for (const m of messages.values()) {
    if (m.type !== 'system' || m.subtype !== 'deferred_tool_use') continue
    // 已在链内（parent 链推进经该 marker，如后续消息 parent 链穿过它）→ 不重复回捞
    if (chainUuids.has(m.uuid)) continue
    const pu = m.parentUuid
    if (!pu || !chainUuids.has(pu)) continue
    if (typeof m.tool_use_id === 'string' && resolvedToolUseIds.has(m.tool_use_id)) continue
    const arr = byParent.get(pu)
    if (arr) arr.push(m)
    else byParent.set(pu, [m])
  }
  if (byParent.size === 0) return chain
  // 插回：每个链消息后追加其 marker 子（文档序，保 last-wins + 自清除语义）
  const out: T[] = []
  for (const m of chain) {
    out.push(m)
    const kids = byParent.get(m.uuid)
    if (kids) for (const k of kids) out.push(k)
  }
  return out
}

// ── 驱动主体 ─────────────────────────────────────────────────────────

/**
 * P4（0.1.37 ④，trace 分析 P4 [MED]「无 TPC = allow」薄骨架默认硬化）：
 * headless lane TPC 解析（fail-closed）——TPC 在场 = 原引用透传；缺失时
 * 显式注入 dontAsk 语义 TPC（createDontAskTpc：无交互应答者 = 确定性
 * deny，deepseek 'never' 策略模式）+ warn 级启动日志（headless lane 自家
 * sink 通道真可观测；gate 侧 engine 缺失 TPC warn = shared logging port
 * 前向接缝（C-4 占位 no-op），port 定案后自动活）。
 */
export function resolveHeadlessTpc(
  tpc: ToolPermissionContext | undefined,
): ToolPermissionContext {
  if (tpc) return tpc
  logForDebugging(
    '[headless] TPC 缺失 — 以 dontAsk 语义 TPC fail-closed 运行（P4）',
    { level: 'warn' },
  )
  return createDontAskTpc()
}

function canPersistBoundUserMessage(options: HeadlessOptions): boolean {
  return !options.disablePersistence && !isSessionPersistenceDisabled() &&
    !isEnvTruthy(process.env.ATLAS_SKIP_PROMPT_HISTORY) &&
    (process.env.NODE_ENV !== 'test' || isEnvTruthy(process.env.TEST_ENABLE_SESSION_PERSISTENCE)) &&
    getSettingsWithErrors().settings.cleanupPeriodDays !== 0
}

export async function runHeadless(
  inputPrompt: string | AsyncIterable<string>,
  options: HeadlessOptions,
): Promise<void> {
  if (options.turnActivityHistoryVersion !== undefined && !isTurnActivityHistoryScopeValid(inputPrompt, options)) {
    rejectTurnActivityHistory()
    return
  }
  if (options.webUserMessageId === undefined) return runHeadlessTurn(inputPrompt, options)
  if (!isWebUserMessageScopeValid(inputPrompt, options) || !canPersistBoundUserMessage(options)) {
    rejectWebUserMessage()
    return
  }
  try {
    checkWebTurnFlags(options, true)
  } catch {
    rejectWebUserMessage()
    return
  }

  let reserved: Awaited<ReturnType<typeof reserveWebUserMessage>>
  try {
    reserved = await reserveWebUserMessage(options.webUserMessageId, typeof options.resume === 'string' ? options.resume : undefined)
  } catch (error) {
    rejectWebUserMessage(error instanceof WebUserMessageError ? error.reason : 'web_user_message_session_unavailable')
    return
  }
  try {
    await runHeadlessTurn(inputPrompt, options, reserved)
  } catch (error) {
    if (!(error instanceof WebUserMessageError)) throw error
    rejectWebUserMessage(error.reason)
  } finally {
    await reserved.release()
  }
}

async function runHeadlessTurn(
  inputPrompt: string | AsyncIterable<string>,
  options: HeadlessOptions,
  webUserMessage?: Awaited<ReturnType<typeof reserveWebUserMessage>>,
): Promise<void> {
  const argvPromptEnabled = options.argvPromptVersion !== undefined
  if (argvPromptEnabled && !isArgvPromptScopeValid(inputPrompt, options)) {
    rejectArgvPrompt()
    return
  }
  const toolActivityEnabled = options.toolActivityVersion !== undefined
  if (toolActivityEnabled && !isToolActivityScopeValid(inputPrompt, options)) {
    rejectToolActivity()
    return
  }
  const textDeltaEnabled = options.turnTextDeltaVersion !== undefined
  if (textDeltaEnabled && (
    options.turnTextDeltaVersion !== '1' || options.turnRecordVersion !== '1' ||
    typeof inputPrompt !== 'string' || !inputPrompt.trim() ||
    options.outputFormat !== 'stream-json' || !options.verbose ||
    options.rewindFiles !== undefined
  )) {
    process.stderr.write('Error: invalid_turn_text_delta_options\n')
    process.exitCode = 2
    return
  }
  const agentControlEnabled = options.directAgentControlVersion !== undefined
  const agentApprovalEnabled = options.agentApprovalPreviewVersion !== undefined
  if (agentApprovalEnabled && (
    options.agentApprovalPreviewVersion !== '1' || options.directAgentControlVersion !== '1' ||
    options.approvalChannel !== 'stream-json'
  )) {
    process.stderr.write('Error: invalid_agent_approval_preview_options\n')
    process.exitCode = 2
    return
  }
  if (agentControlEnabled && (
    options.directAgentControlVersion !== '1' || options.turnRecordVersion !== '1' ||
    typeof inputPrompt !== 'string' || !inputPrompt.trim() ||
    options.outputFormat !== 'stream-json' || !options.verbose ||
    options.rewindFiles !== undefined || options.webReviewRequest !== undefined
  )) {
    process.stderr.write('Error: invalid_direct_agent_control_options\n')
    process.exitCode = 2
    return
  }
  let historyFork: Awaited<ReturnType<typeof prepareHistoryFork>> | undefined
  if (options.resumeSessionAt !== undefined) {
    if (!options.resume) {
      process.stderr.write('Error: history_node_fork:invalid_options (--resume-session-at requires --resume)\n')
      process.exit(1)
    }
    const sourceId = options.resume
    const targetId = options.customSessionId
    if (
      typeof sourceId !== 'string' || !validateUuidLocal(sourceId) ||
      !targetId || !validateUuidLocal(targetId) || sourceId.toLowerCase() === targetId.toLowerCase() ||
      !validateUuidLocal(options.resumeSessionAt) || options.forkSession !== true ||
      options.continue || options.rewindFiles !== undefined ||
      options.webReviewRequest !== undefined || options.taskExecutionVersion !== undefined ||
      options.disablePersistence || isSessionPersistenceDisabled() ||
      isEnvTruthy(process.env.ATLAS_SKIP_PROMPT_HISTORY) ||
      (process.env.NODE_ENV === 'test' && !isEnvTruthy(process.env.TEST_ENABLE_SESSION_PERSISTENCE)) ||
      getSettingsWithErrors().settings.cleanupPeriodDays === 0
    ) {
      process.stderr.write('Error: history_node_fork:invalid_options\n')
      process.exitCode = 2
      return
    }
    try {
      historyFork = await prepareHistoryFork(sourceId, targetId, options.resumeSessionAt)
    } catch (error) {
      if (!(error instanceof HistoryForkError)) throw error
      process.stderr.write(`Error: ${error.message}\n`)
      process.exitCode = 2
      return
    }
  }
  const reviewRequest = options.webReviewRequest === undefined ? undefined : parseReviewRequest(options.webReviewRequest)
  const bindReviewUserMessage = reviewRequest?.user_message_id_version === 1
  if (options.webReviewRequest !== undefined && (
    !reviewRequest || typeof inputPrompt !== 'string' || !inputPrompt.trim() ||
    options.outputFormat !== 'stream-json' || !options.verbose || options.continue ||
    options.forkSession || options.resumeSessionAt || options.rewindFiles ||
    options.taskExecutionVersion !== undefined
  )) {
    process.stderr.write('Error: invalid --web-review-request or incompatible invocation.\n')
    process.exitCode = 2
    return
  }
  // W-PRT-1 格 1（0.1.140）：headless run 计时锚——result duration_ms 数据源
  //（schema 必填；旧实 runHeadless 零计时面缺席）。函数体首执行点。
  const headlessStartedAt = Date.now()
  const steerEnabled = options.turnSteerVersion !== undefined
  const cancelEnabled = options.turnCancelRecordVersion !== undefined
  if (cancelEnabled && (
    options.turnCancelRecordVersion !== '1' || options.turnRecordVersion !== '1' ||
    typeof inputPrompt !== 'string' || !inputPrompt.trim() ||
    options.outputFormat !== 'stream-json' || !options.verbose ||
    options.rewindFiles || reviewRequest || options.taskExecutionVersion !== undefined
  )) {
    process.stderr.write('Error: invalid_turn_cancel_options\n')
    process.exitCode = 2
    return
  }
  if (steerEnabled && (
    options.turnSteerVersion !== '1' || options.turnRecordVersion !== '1' ||
    typeof inputPrompt !== 'string' || !inputPrompt.trim() ||
    options.outputFormat !== 'stream-json' || !options.verbose ||
    options.rewindFiles || reviewRequest
  )) {
    process.stderr.write('Error: invalid_turn_steer_options\n')
    process.exitCode = 2
    return
  }
  let trackTurn: boolean
  try {
    trackTurn = checkWebTurnFlags(options, typeof inputPrompt === 'string')
  } catch (error) {
    if (toolActivityEnabled) {
      rejectToolActivity()
      return
    }
    if (!steerEnabled && !cancelEnabled && !textDeltaEnabled && !agentControlEnabled) throw error
    const invalidOptions = textDeltaEnabled ? 'invalid_turn_text_delta_options'
      : cancelEnabled ? 'invalid_turn_cancel_options'
      : agentControlEnabled ? 'invalid_direct_agent_control_options' : 'invalid_turn_steer_options'
    process.stderr.write(`Error: ${invalidOptions}\n`)
    process.exitCode = 2
    return
  }
  let scopedResumeSnapshot: Awaited<ReturnType<typeof readResumedMessages>>
  if (webUserMessage && typeof options.resume === 'string') {
    try {
      // Validate the same transcript snapshot used below before claiming tasks or starting MCP.
      scopedResumeSnapshot = await readResumedMessages(options)
      if (!scopedResumeSnapshot || findDeferredToolUseState(scopedResumeSnapshot.conversation)) {
        throw new WebUserMessageError('web_user_message_session_unavailable')
      }
    } catch (error) {
      if (error instanceof WebUserMessageError) throw error
      throw new WebUserMessageError('web_user_message_session_unavailable')
    }
  }
  let webTurn: Awaited<ReturnType<typeof startWebTurn>> | undefined
  const controlInput = steerEnabled || cancelEnabled || agentControlEnabled || argvPromptEnabled
    ? new TurnSteerInput(argvPromptEnabled)
    : undefined
  let cancelCleanupUnverified = false
  const markCancelCleanupUnverified = (): void => { cancelCleanupUnverified = true }
  // N9-debug（user-e2e 1606 §7 项 6）：debug 面真 sink 初始化（幂等；
  // --debug/--debug-to-stderr/--debug-file 经 argv 扫描启用，未启用 = no-op）
  initDebugSink()
  // P0 headless「hooks bootstrap 未注入」回归修：hooks 三窗口 cli 域侧接线
  // （幂等；用户 HOME 有 hooks 配置时 runHooks 不再 fail-fast）
  wireCliHooksDeps()
  // ── 选项校验（旧仓 L495-735 逐字 5 支）──
  // W-MODELCFG-1（0.1.148 候）：--model-metadata-version 启动期校验（契约
  // 「Unrecognized versions fail before the task starts. The flag requires
  // stream-json output」）——版本 ≠1 或缺 stream-json = exit 2（fail before
  // task；stderr 单行，stdout 零字节）。
  if (options.modelMetadataVersion !== undefined) {
    if (options.modelMetadataVersion !== 1) {
      process.stderr.write(
        `Error: unsupported --model-metadata-version '${options.modelMetadataVersion}' (supported: 1)\n`,
      )
      process.exit(2)
    }
    if (options.outputFormat !== 'stream-json') {
      process.stderr.write(
        `Error: --model-metadata-version requires --output-format stream-json\n`,
      )
      process.exit(2)
    }
  }
  // W-TASKSNAPSHOT-1（0.1.154 契约）：--task-snapshot-version 启动期校验
  //（未知版本 / 缺 stream-json / 不安全域 = 推理前 fail-fast exit 2，不回退
  // Todo；stderr 单行，stdout 零字节）。
  if (options.taskSnapshotVersion !== undefined) {
    if (options.taskSnapshotVersion !== 1) {
      process.stderr.write(
        `Error: unsupported --task-snapshot-version '${options.taskSnapshotVersion}' (supported: 1)\n`,
      )
      process.exit(2)
    }
    if (options.outputFormat !== 'stream-json') {
      process.stderr.write(
        `Error: --task-snapshot-version requires --output-format stream-json\n`,
      )
      process.exit(2)
    }
    const { hasUnsafeTaskDomain } = await import('../engine')
    if (hasUnsafeTaskDomain()) {
      process.stderr.write(
        `Error: --task-snapshot-version requires the session-private task list (ATLAS_TASK_LIST_ID / team domains are not supported)\n`,
      )
      process.exit(2)
    }
    const { setTaskSnapshotEventsEnabled, ensureTaskSnapshotEventSubscription } =
      await import('../engine')
    setTaskSnapshotEventsEnabled(true)
    ensureTaskSnapshotEventSubscription()
  }
  // W46-CR CR0：--run-events-version 启动期校验（未知版本 / 缺 stream-json =
  // 推理前 fail-fast exit 2；stderr 单行，stdout 零字节——task-snapshot 同形）。
  // 开启 = runEvents 门置位（新 turn 语义：映射/序列复位，CR-07 独立序列）。
  if (options.runEventsVersion !== undefined) {
    if (options.runEventsVersion !== 1) {
      process.stderr.write(
        `Error: unsupported --run-events-version '${options.runEventsVersion}' (supported: 1)\n`,
      )
      process.exit(2)
    }
    if (options.outputFormat !== 'stream-json') {
      process.stderr.write(
        `Error: --run-events-version requires --output-format stream-json\n`,
      )
      process.exit(2)
    }
    const { setRunEventsEnabled } = await import('../engine')
    setRunEventsEnabled(true)
  }
  // W-CE2-1（契约卡 v1.1 @bc493cb9 §〇 argv 冻结）：--task-execution-* 启动
  // 期校验 + 绑定即认领。五旗标配对/uuid 形（案 A 钉）/版本/stream-json =
  // parseTaskExecutionLaunchFlags 单源（fail-closed exit 2，stderr 单行，
  // stdout 零字节——W-TASKSNAPSHOT-1 校验段同形）；绑定经 claimTask CAS
  //（expectedRevision，409 钉 b 同源）；launch 失败 = stderr 单行
  // `task execution launch failed: <reason>` + exit 1（非异常路径显文，流上
  // 零事件——绑定败于首 drain 前）；成功 = 执行记录落盘 + running 事件入队
  //（drain 站点 flush）。
  {
    const launch = parseTaskExecutionLaunchFlags(options)
    if (launch.ok === false) {
      process.stderr.write(`Error: ${launch.reason}\n`)
      process.exit(2)
    }
    if (launch.req !== undefined) {
      const { bindTaskExecution, emitTaskExecutionEvent, setTaskExecutionEventsEnabled } =
        await import('../engine')
      const cwdRealpath = await import('node:fs/promises').then(fs =>
        fs.realpath(process.cwd()),
      )
      const bind = await bindTaskExecution(resolveProjectConfigKey(cwdRealpath), {
        ...launch.req,
        cwdRealpath,
        // W45-CB CB0-2（§5-② 最小 diff 形=落盘时补）：bind 时捕获执行侧
        // session id 落盘（惰性捕获恒可得，fresh run 即终态 id）——投影时
        // 注入否决（查询异进程 = 误归属查询方 session）。resume+bind 组合
        // 为未定义面（bind 先于 resume 切换，捕获启动 id）——登记回执。
        sessionId: getSessionEnv().getSessionId(),
      })
      if (bind.ok === false) {
        process.stderr.write(`task execution launch failed: ${bind.reason}\n`)
        process.exit(1)
      }
      setTaskExecutionEventsEnabled(true)
      await emitTaskExecutionEvent('running', launch.req.turnId)
    }
  }
  if (options.rewindFiles && !options.resume) {
    process.stderr.write(`Error: --rewind-files requires --resume\n`)
    process.exit(1)
  }
  if (
    options.rewindFiles &&
    typeof inputPrompt === 'string' &&
    inputPrompt.trim() !== ''
  ) {
    process.stderr.write(
      `Error: --rewind-files is a standalone operation and cannot be used with a prompt\n`,
    )
    process.exit(1)
  }

  const hasValidResumeSessionId =
    typeof options.resume === 'string' &&
    (validateUuidLocal(options.resume) || options.resume.endsWith('.jsonl'))
  // W-opt 可信波 S1（C-3，#299）：isUsingSdkUrl 裁除（sdkUrl 字段已裁，原值恒 false，零行为变化）
  if (!inputPrompt && !hasValidResumeSessionId) {
    process.stderr.write(
      `Error: Input must be provided either through stdin or as a prompt argument when using --print\n`,
    )
    process.exit(1)
  }
  if (options.outputFormat === 'stream-json' && !options.verbose) {
    process.stderr.write(
      `Error: When using --print, --output-format=stream-json requires --verbose\n`,
    )
    process.exit(1)
  }

  const { structuredIO, consumesRealStdin } = createStructuredIO(inputPrompt, {
    replayUserMessages: options.replayUserMessages,
  })
  if (options.outputFormat === 'stream-json') installStreamJsonStdoutGuard()

  let reviewEvidence: ReviewWriteEvidence | undefined
  let reviewConversation: Message[] | undefined
  let reviewResumeIdentity: Stats | undefined
  let reviewUserMessage: { id: string; verify: () => Promise<boolean> } | undefined
  let reviewModelRequested = false
  let reviewReceiptSent = false
  const emitReviewReceipt = async (receipt: ReturnType<typeof reviewReceipt>, userMessageId?: string): Promise<void> => {
    if (reviewReceiptSent) return
    reviewReceiptSent = true
    if (reviewEvidence) reviewEvidence.settled = true
    const event = userMessageId ? { ...receipt, user_message_id: userMessageId } : receipt
    await structuredIO.write(event as unknown as StdoutMessage)
  }
  const emitFinishedReview = async (succeeded: boolean): Promise<void> => {
    if (!reviewRequest || !reviewEvidence || reviewReceiptSent) return
    const earned = reviewModelRequested ? reviewUserMessage : undefined
    // Settle the writer immediately. Read back the user line before hashing the
    // final review target so proof collection cannot stale the file evidence.
    reviewEvidence.settled = true
    const userMessageId = earned && await earned.verify() ? earned.id : undefined
    await emitReviewReceipt(finishReview(reviewRequest, reviewEvidence, succeeded), userMessageId)
  }
  if (reviewRequest) {
    let rejected = bindReviewUserMessage && (
      !canPersistBoundUserMessage(options) || options.replayUserMessages === true ||
      (options.resume ?? options.customSessionId) !== reviewRequest.session_id ||
      (options.customSessionId !== undefined && options.customSessionId !== reviewRequest.session_id)
    )
    if (!rejected && options.resume !== undefined) {
      if (options.resume !== reviewRequest.session_id) {
        rejected = true
      } else {
        try {
          const snapshot = bindReviewUserMessage
            ? await readResumedMessages(options, true)
            : scopedResumeSnapshot
          reviewResumeIdentity = snapshot?.scopedResume?.identity
          reviewConversation = await loadResumedMessages(options, snapshot)
          rejected = reviewConversation.length === 0 || !!findDeferredToolUseState(reviewConversation)
        } catch {
          rejected = true
        }
      }
    }
    const prepared = rejected
      ? { receipt: reviewReceipt(reviewRequest, 'failed', null, null) }
      : await prepareReview(reviewRequest, getSessionEnv().getSessionId(), process.cwd())
    if ('receipt' in prepared) {
      await emitReviewReceipt(prepared.receipt)
      process.exitCode = 1
      return
    }
    reviewEvidence = prepared.evidence
  }

  // W-ISS-C C1 格 1（#8①，issue #8）：--model 未知 ref fail-fast（组装前判，
  // 无模型形亦可判——工单判据环境条款）。合法集 = provider ref（normalizeRef
  // 同形前缀查 + resolveModel 命中）∪ 角色别名 {premium,fast,small}（parse.ts:776
  // + main.tsx:917 help 明文广告面）；角色未配 = 定向报错（非 unknown 形）。
  // modelToRole 别名直映射裁定（工单格 1 Main 采）：--model <alias> → role 直判
  // 该 alias + sessionModel 不 pin 别名字面（见 role 判定处）——免「role 仍判
  // 'small' 而 sessionModel 指不可解析字面」语义分叉。
  // W-ALLOWLIST-1（工单 §3 配置读取时点，v1.2 精确化）：启动快照点位 = 本处
  // （--settings/flag 合并已在 cli/entryInit.ts 落定、严格先于下方 strictModelRef
  // 首次模型解析）。createModelPolicyGate 一次性冻结 availableModels + 三角色池
  // 解析后 modelId 集（含 ATLAS_<ROLE>_MODEL 环境臂当时值）；判定输入后续不逐
  // 请求重读。availableModels 未设 = undefined（全链零门 = 0.1.149 行为逐字）。
  const modelPolicyGate: ModelPolicyGate | undefined = createModelPolicyGate()
  // W-ALLOWLIST-1（安全审查 6 findings 修形）：实例门挂载——args 门之外的
  // 全部辅助推理通道（compact summarize / reactiveCompact / WebFetch / goal
  // 评估器 / 子代理 / swarm inProcessRunner）经同一 provider 单例发请求，
  // 实例门统一封堵。TUI 进程恒不挂载；出口（try/catch 公共尾）卸载。
  if (modelPolicyGate) {
    getModelProvider().setModelPolicyGate(modelPolicyGate)
  }
  const strictModelRef: ModelRefStrictResolution | undefined = options.model
    ? resolveModelRefStrict(options.model)
    : undefined
  if (strictModelRef?.kind === 'unconfigured-role') {
    process.stderr.write(
      `Error: role '${strictModelRef.role}' is not configured (modelRoles.${strictModelRef.role})\n`,
    )
    process.exit(1)
  }
  if (strictModelRef?.kind === 'unknown') {
    process.stderr.write(
      `Error: unknown model ref '${options.model}' (no provider entry in settings.json providers table)\n`,
    )
    process.exit(1)
  }

  if (historyFork) {
    try {
      const reservation = await claimHistoryForkTarget(historyFork)
      const { flushSessionStorage, processResumedConversation } = await import('../engine')
      await processResumedConversation({
        messages: historyFork.messages,
        sessionId: historyFork.sourceId,
      }, { forkSession: true, sessionIdOverride: options.customSessionId })
      await flushSessionStorage()
      await verifyHistoryForkTarget(historyFork, reservation)
    } catch (error) {
      const failure = error instanceof HistoryForkError && error.message === 'history_node_fork:target_exists'
        ? error
        : new HistoryForkError('target_unavailable')
      process.stderr.write(`Error: ${failure.message}\n`)
      process.exitCode = 2
      return
    }
  }

  // 0.1.129 C1（呈批书 §1，批复 @af5684e9）：stream-json 审批通道（opt-in）。
  // write 面 = structuredIO.write（单写者出队泵，ndjson 行直出 stdout——
  // wire 面恒写，不经 writeMessage 的 verbose 门）；决策行源 = process.stdin
  //（C1-d pending-gated：仅 approval_request 已发未决窗口内读取，-p string
  // prompt 模式 structuredIO.input = 空数组、stdin 零消费 → 通道独占无冲突；
  // C1-g 互斥/限定校验在 parse.ts 启动期 fail-closed）。
  // W-P40-1 首卡 AC-06：--ask-channel 在场时构造 StreamJsonLineHub（单源
  // stdin 按 type 分派——approval_response/approval_decide_and_save → 审批
  // 通道视图，ask_user_response → 答案通道视图；未知行 fail-closed 丢弃）。
  // 审批面零触碰：StreamJsonApprovalChannel 代码零改，仅输入源换成 hub
  // 过滤视图（新组合 = 本卡新增面；单审批通道在役 = 无 hub 直连逐字不变）。
  const lineHub =
    controlInput ?? (options.askChannel === 'stream-json'
      ? new StreamJsonLineHub(process.stdin, line =>
          process.stderr.write(`${line}\n`),
        )
      : undefined)
  const rawApprovalChannel =
    options.approvalChannel === 'stream-json'
      ? new StreamJsonApprovalChannel({
          write: message =>
            structuredIO.write(message as unknown as StdoutMessage),
          input:
            lineHub !== undefined
              ? lineHub.view(['approval_response', 'approval_decide_and_save'])
              : process.stdin,
          // W-APPROVALRULES-1 W4（0.1.156 候）：decide_and_save 处理面
          //（offer 校验 + 持久规则事务保存；失败码八枚举——落钉 A 独立
          // 事件 + 运行继续，审批决策不受保存失败拖累）。
          decideAndSave: handleDecideAndSave,
          // W47-CD CD0b：决策期重哈希（workspaceRoot 绑定默认实现——arm
          // path_display 投影基准与装配一致；注入面缺席 = 不校验）。
          rehashTarget: pathDisplay =>
            rehashTargetDefault(pathDisplay, process.cwd()),
        })
      : undefined
  const rawAskChannel =
    options.askChannel === 'stream-json'
      ? new StreamJsonAskChannel({
          sourceClosed: () => lineHub?.closed ?? false,
          observe: async (...args) => { await webTurn?.observe(...args) },
          write: message =>
            structuredIO.write(message as unknown as StdoutMessage),
          input: lineHub!.view(['ask_user_response']),
        })
      : undefined

  // ── MCP 启动消费（组合根 initMcpConnections ①②③ 无壳形态）──
  const mcpManager = getMcpConnectionManager()
  const settings = getSettingsWithErrors()
  // 0.1.120 件 2：settings cost.pricingOverrides → USD 计费 override 源
  // （L7 优先序 内置表 < override；schema 定义面见 engine/config/types.ts）。
  const pricingOverrides = (
    settings.settings as { cost?: { pricingOverrides?: PricingOverrides } }
  ).cost?.pricingOverrides
  const discoveryInput =
    getMcpDiscoveryInput() ??
    ({
      settingsServers: (
        settings.settings as { mcpServers?: Record<string, unknown> }
      ).mcpServers,
      projectMcpJsonPath: join(process.cwd(), '.mcp.json'),
    })
  // AD-49（0.1.48 A-② MCP）：MCP 启动编排抽 connectMcpStartup（注入 manager
  // 可零 spawn 单测；--mcp-config dynamic 源 5s 预算 + 非阻塞门 + strict）。
  // #240（cli-debug P3）：基线行 ③ MCP 连接汇总（常路径诊断面）随编排内聚。
  const { mcpTools } = await connectMcpStartup({
    manager: mcpManager,
    discoveryInput,
    mcpConfig: options.mcpConfig,
    strictMcpConfig: options.strictMcpConfig,
  })

  // ── 权限上下文 + 工具池 + loop deps（组合根 createAgentLoopDeps，
  // W3-3b §8.74.15：①②③④⑤ 经构建器单入口，headless 行内组装块替换）──
  const hasPromptRoute = options.permissionPromptToolName === 'stdio'
  // W-ISS-C C1 格 2（#8②+#12，issue #8/#12）：未设 --model → 读 settings
  // defaultRole（∈ 三角色校验；未设/非法 = 'premium' 不变——零回归锚 §5-2）。
  // 格 1 别名直映射（Main 采）：纯别名（非 provider 命中）→ role 直判该 alias；
  // 其余合法 ref → modelToRole 既有语义逐字不变（role 判定 = 已配角色值匹配面）。
  const role: ModelRole = options.model
    ? strictModelRef?.kind === 'role'
      ? strictModelRef.role
      : modelToRole(options.model)
    : resolveDefaultRole(
        (settings.settings as { defaultRole?: string }).defaultRole,
      )
  const roleModel = getRoleModel(role)
  // #240（cli-debug P3）：基线行 ② 模型解析（sessionModel = --model 池头
  // 语义；未设 = 角色池头缺省）
  logForDebugging(modelLine(role, options.model ?? roleModel))
  // W-ISS-C C2 格 6（#15）：--agent/--agents fail-loud 解析（组装前判——
  // 坏 JSON/未知 agent 名在此 exit 1，无模型形亦可判，工单判据环境条款）
  const headlessAgentPrompt = await resolveHeadlessAgentPrompt(options)
  const bundle = await createAgentLoopDeps({
    allowedToolsCli: options.allowedTools ?? [],
    disallowedToolsCli: options.disallowedTools ?? [],
    baseToolsCli: options.baseTools,
    // P1-C 权限面：--dangerously-skip-permissions 语义 = bypassPermissions 模式
    //（旧仓逐字：flag 本身仅置 allowDangerouslySkipPermissions 可用性面，
    // 模式面须显式派生；用户显式 --permission-mode 优先）。root/sudo 安全门
    // 在 parse 层（setup.ts 同型）。
    permissionMode:
      options.permissionMode ??
      (options.dangerouslySkipPermissions ? 'bypassPermissions' : 'default'),
    allowDangerouslySkipPermissions:
      options.dangerouslySkipPermissions ?? false,
    addDirs: options.addDirs ?? [],
    // headless 无 prompt 路由（非 SDK host）：ask 决策转干净 auto-deny
    // （permissions.ts headless 支，旧仓同语义）
    shouldAvoidPermissionPrompts: !hasPromptRoute,
    // mcpTools = 本层本地转写面（mcpBridge ② 同型 local bridge，先入为主
    // 去重）；构建器 port ②（MCP 连接快照）headless 独立运行 = 壳 wire 未
    // 注册 → 构建器侧零 MCP，本面自供 = 旧行为逐字
    // P1-C（0405 core-2/fixture 族）收口：基础工具本体注入位——不注入则
    // headless 池仅 Agent+Snip（0405 任务族 6/6 FAIL 根因：模型无文件/Shell
    // 面，纯文本回合「声称完成」result=success 而磁盘 ground truth 证伪；
    // 定性证据=记录代理保真捕获 + 模型自述 + 直连网关 tool_calls 探测）。
    toolRegistryDeps: {
      mcpTools,
      env: process.env,
      // 惰性 getter：此处（runHeadless 内、全模块初始化后）求值 34 件基础工具本体
      baseTools: getBaseToolEntities(),
    },
    // W3-3b（§8.74.15）：角色车道 + 7 槽配置面（单组合根；role 由 --model
    // 派生，未设 = 'premium' 缺省不变）
    role,
    // 会话主模型 pin（--model 池头语义；未设 = 角色池原行为）
    // W-ISS-C C1 格 1 别名直映射（Main 采）：纯别名形不 pin 别名字面为
    // sessionModel（getRoleModels 池头 normalizeRef 不解析别名 → 不可解析池头），
    // 走该角色池原序（pool head 语义保持）。provider 命中形（含别名撞 provider
    // 名）照旧 pin 字面。
    sessionModel: strictModelRef?.kind === 'role' ? undefined : options.model,
    disablePersistence: options.disablePersistence,
    // D-5b（S-4）：headless 5 选项 + --effort → LLM 调用真消费面（引擎链）。
    // systemPrompt 选择（./headlessPrompt，N11 修正语义）：--system-prompt
    // 整替；仅 --append-system-prompt = base 环境块 + append 合并（旧整替
    // 致弱模型失 agent 身份接地）；未设 = base 块（P1-C 0405 收口）。
    // W-ISS-C C2 格 6（#15）：--agent 命中时 agent 系统提示词最高优先（TUI
    // buildEffectiveSystemPrompt 序：agent > custom > base），append 恒追加；
    // 未命中/未指定 = 原路径逐字（零回归锚）。
    systemPrompt: headlessAgentPrompt
      ? asSystemPrompt([
          headlessAgentPrompt,
          ...(options.appendSystemPrompt ? [options.appendSystemPrompt] : []),
        ])
      : resolveHeadlessSystemPrompt(options),
    thinkingConfig: options.thinkingConfig,
    // responseFormat = --json-schema 经 modelprovider toResponseFormat（结构化
    // 输出 response_format；未设 --json-schema → undefined = 非结构化）。
    responseFormat: options.jsonSchema
      ? toResponseFormat({ type: 'json_schema', schema: options.jsonSchema })
      : undefined,
    effortValue: options.effort,
    fallbackModel: options.fallbackModel,
    // 0.1.59 C 簇（CC 2.1.166）：--fallback-models（≤3 ref 有序表）真透传
    // 引擎链（queryAgentLoop 轮内 catch 消费；缺省 = 零行为变更）。
    fallbackModels: options.fallbackModels,
    // W-ALLOWLIST-1：策略门注入（headless 车道显式；TUI 不经 runHeadless =
    // 引擎/Provider 全消费点 undefined = 0.1.149 行为逐字，工单 §2-4/⑤）。
    modelPolicyGate,
  })
  const { toolPermissionContext: initialTpc, tools, warnings } = bundle
  if (warnings.length > 0) {
    process.stderr.write(warnings.join('\n') + '\n')
  }

  // 活 TPC ref（allow 支 permission updates 活更新；工具面 1c getAppState
  // 活读不变量——旧 appState.toolPermissionContext 活态语义等价）
  // P4（0.1.37 ④）：headless lane fail-closed——TPC 缺失时显式注入 dontAsk
  // 语义 TPC（不回落「无 TPC = allow」薄骨架兼容默认，静默全放行风险）
  const tpcRef: { current: ToolPermissionContext } = {
    current: resolveHeadlessTpc(initialTpc),
  }

  // ── canUseTool + 权限门（ask 支 SDK prompt 路由）──
  const onPermissionPrompt = (details: RequiresActionDetails): void => {
    // 旧仓 notifySessionStateChanged('requires_action', details) 裁（session
    // 域前向接缝）；log 观测面保留
    logForDebugging(
      `[headless] permission prompt: ${details.tool_name} — ${details.action_description}`,
    )
  }
  const abortController = createAbortController()
  const approvalChannel = controlInput && rawApprovalChannel
    ? { requestApproval: serializeTurnControl(
        (input: Parameters<StreamJsonApprovalChannel['requestApproval']>[0]) =>
          rawApprovalChannel.requestApproval(input),
        abortController.signal,
        () => new ApprovalStreamClosedError(),
      ) }
    : rawApprovalChannel
  const askChannel = controlInput && rawAskChannel
    ? { requestAnswers: serializeTurnControl(
        (input: Parameters<StreamJsonAskChannel['requestAnswers']>[0]) =>
          rawAskChannel.requestAnswers(input),
        abortController.signal,
        () => new AskStreamClosedError(),
      ) }
    : rawAskChannel
  // S-C5 修波 B1：-p 支 SIGINT = abort 在途 query（旧 print.ts L961 sigintHandler
  // 核心支逐字：abort 后 agent loop 经 deps.signal 干净 unwind → runHeadless
  // 返回 → 进程自然退出）。旧 sigintHandler 附 gracefulShutdown(0)（持久化 +
  // force-exit）= 残留守〔进程生命周期/壳波〕，本支只落 abort 核心支。
  // dispatch.ts 主面 SIGINT handler 对 -p 早退不抢占（其头注本支核销后为真）。
  const abortTurn = (): void => {
    if (!abortController.signal.aborted) {
      abortController.abort()
    }
  }
  process.on('SIGINT', abortTurn)
  // 0.1.94 W-D-B 段 M（f4 §14 硬条件 1，fail-visible 前移构建期）：todos
  // port 组装——本地 Map 内存载体（SDK lane 无全量 store 可挂，闭包载体
  // 即单源）。组装失败 = 构建期显式 throw（禁静默降级到窄 updater，否则
  // 旧 fail-silent 换形复辟）；SdkToolUseContext.todosPort required =
  // 类型级 fail-loud，构造点缺字段 tsc 红。
  const todosStore = new Map<string, TodoList>()
  const todosPort: TodoWriteTodosPort = {
    readTodos: key => todosStore.get(key) ?? [],
    writeTodos: (key, todos) => {
      todosStore.set(key, todos)
    },
  }
  if (!(todosPort && todosStore instanceof Map)) {
    throw new Error(
      'todos port assembly failed in src/cli/print.ts makeCtx — SDK lane ' +
        'TodoWrite requires a live todos port (f4 §14 hard condition 1: ' +
        'no silent fallback to the narrow setAppState updater). Fix the ' +
        'assembly above this guard in makeCtx.',
    )
  }
  // W-AB3 ②支（0.1.109，f4 §8 批复 @8ab690ca + §8b 改形批复 @feced92a）：
  // headless 文件态域链修——run 级单实例 bounded duck cache（cli 域
  // headlessFileStateCache，插入序 LRU 上限 100 条，TUI FileStateCache
  // 同参先例）。关键细节（lock-face §1）：makeCtx 是工厂（canUseTool 内
  // 与 loopDeps.toolContext 各调一次），cache 必须外提为 run 级常量——两处
  // context 对象引用同一实例，Read 落键 → Edit/Write/NotebookEdit 取键链活
  // （engine 四文件工具 readFileState 可选链复活；门体零触碰）。
  const readFileStateCache = createHeadlessFileStateCache()
  const makeCtx = (): SdkToolUseContext => ({
    abortController,
    getAppState: () => ({ toolPermissionContext: tpcRef.current }),
    setAppState: updater => {
      tpcRef.current =
        updater({ toolPermissionContext: tpcRef.current }).toolPermissionContext
    },
    options: { isNonInteractiveSession: true },
    todosPort,
    readFileState: readFileStateCache,
  })
  const canUseTool = getCanUseToolFn(
    options.permissionPromptToolName,
    structuredIO,
    () => mcpTools,
    hasPromptRoute ? onPermissionPrompt : undefined,
  )

  // ── W-ISS-B 格 3（issue #9）：权限拒绝记账 ──
  // 收集点 = PermissionGate wrapper 层 verdict.allowed === false 全量记账
  //（审计建议 3：三拒绝源——headless auto-deny / 审批通道 denied·expired·
  // EOF / SDK prompt 路由 behavior deny——为样例锚非完备枚举，wrapper 层
  // 收口防漏）。形面 = 在树唯一权威 SDKPermissionDenialSchema（kernel/
  // entrypoints/sdk/coreSchemas.ts）三元组 snake_case {tool_name,
  // tool_use_id, tool_input} + reason 附加键（zod 默认 strip：emit/raw-JSON
  // 消费面可达、权威 parse 消费面被 strip = 非缺陷，语义钉 emit 面）。
  // tool_use_id 缺省回落 ''（显文钉值防歧义）；tool_input 非对象退化边 →
  // 保守空对象形（权威 schema tool_input = record，实路径 effectiveInput
  // 恒对象形）。result 面恒在（零拒绝 = []，见 buildResultMessage）。
  const permissionDenials: Array<{
    tool_name: string
    tool_use_id: string
    tool_input: Record<string, unknown>
    reason?: string
  }> = []

  // W3（0.1.156 候）：autoDecide = 显式 Auto 模式（run 级常量；routePermissionVerdict
  // 闭包读取——ask 层交分类器，审批通道/SDK prompt 路由封禁）。
  const autoDecide = options.permissionMode === 'auto'
  const activePermissionGate = (): PermissionGate => createPermissionGate(tpcRef.current, {
    getAppState: () => ({ toolPermissionContext: tpcRef.current }),
  })
  const routePermissionVerdict: PermissionGate = async (tool, input) => {
    // 单次重建门（createPermissionGate 决策体单一事实源；构建点读
    // tpcRef.current = 活 TPC，工具面 getAppState 活读）
    const verdict = await activePermissionGate()(tool, input)
    // W-0138B（0.1.157 候）：approval_denied 事件（SDD §2.3）——引擎侧硬
    // 拒回执。发射点 = gate 裁定原始态（本站点唯一无歧义：审批通道 deny /
    // auto 分类器 deny / SDK prompt deny 均为下游车道改写后的新 verdict，
    // 不经此处；mapDenyEvent 判别 1a/1a-p rule-deny→hard_rule、1d 裸形
    // dr 缺失→tool_self、mode/hook/classifier 等其他 dr 变体→null 范围外
    // 不出）。stream-json 门内 emission；禁挂 permission_mode_failed（独立
    // subtype，落钉 2b——本写点不触碰该 subtype 保证）。
    const denyEvent = mapDenyEvent(verdict)
    if (denyEvent !== null && options.outputFormat === 'stream-json') {
      await structuredIO.write({
        type: 'system',
        subtype: 'approval_denied',
        v: 1,
        workspace_id: computeWorkspaceId(process.cwd()),
        session_id: getSessionEnv().getSessionId(),
        tool_name: (tool as { name: string }).name,
        reason: denyEvent.reason,
        source: denyEvent.source,
      } as unknown as StdoutMessage)
    }
    // W3：前置腿（策略/工具禁用/路径限制/硬拒绝）已在 gate 内先于 ask
    // 发生（SDD §2.3「始终优先」）；ask 层交分类器。
    // W-P40-5（工单 v1.2 @a3a9fe9e §7 终裁 + §8 两必改）：AskUserQuestion
    // 前置单支——通道在场胜过模式短路（Fork A-(a)：bypass 治权限问询、
    // --ask-channel 治问题路由，两个不同同意粒度）；通道缺席 + 显式模式
    // （auto/bypass）→ 显式 unavailable deny 形（Fork B-(i)——零 answers:{}
    // 空答残留，C2 销项）。分类器结构性移出问题路由（Fork C：「问用户」
    // 非分类器可代决——auto 模式 AskUserQuestion 恒在此结算，A03 计数
    // 结构性 0）。**模式短路 deny 不发 approval_denied**（必改 1=(a) 形：
    // B 卡 scope={hard_rule,tool_self} 双值冻结，第三类越 scope 禁默混；
    // 本支 deny 于 emission 站点之后 return = 结构性零事件，reason 仅呈
    // 工具结果面 + permission_denials 记账）。路由序实勘（SDD §1）：原
    // :1847 分支在 autoDecide/bypass 下不可达——前置提升为唯一可达修形。
    // 显式模式判别单源（security review #2）：显式 --permission-mode 优先
    // （?? 链同 parse.ts :272 组合形），dangerouslySkipPermissions 仅在
    // 未显式给 mode 时折入 bypass——autoDecide（:1769 permissionMode===
    // 'auto'）与 bypass 判别同族，禁双旗错序。
    const effectiveMode =
      options.permissionMode ??
      (options.dangerouslySkipPermissions ? 'bypassPermissions' : 'default')
    const askRouting = await routeAskUserQuestion({
      toolName: (tool as { name: string }).name,
      input,
      askChannel,
      mode:
        effectiveMode === 'auto'
          ? 'auto'
          : effectiveMode === 'bypassPermissions'
            ? 'bypass'
            : 'default',
      verdictAsk: verdict.ask,
      sessionId: getSessionEnv().getSessionId(),
      hardDenied: verdict.allowed === false && !verdict.ask,
    })
    if (askRouting.route === 'channel') {
      return { allowed: true, updatedInput: askRouting.updatedInput }
    }
    if (askRouting.route === 'deny') {
      return { allowed: false, reason: askRouting.reason }
    }
    // W-P40-7：approval 分支体原位提取（零变重构——臂构造/决策映射单源，
    // default 路行为保真；前置支 settle 与既有分支共用同一结算函数，预注③
    // 禁第二套臂构造）。闭包捕获本裁决调用的 tool/input/verdict。
    const settleApprovalViaChannel = async (): Promise<
      | { allowed: true; updatedInput?: unknown; writeBinding?: { expectedPreSha256: string } }
      | { allowed: false; reason: string }
    > => {
      // 0.1.129 C1-b（呈批书 §1）：审批通道分支先于 SDK prompt 路由（C1-g
      // 补注册分支优先序——flag 显式 opt-in 优先）。决策映射：approved→allow
      // / denied→deny / expired→deny(reason=expired) / EOF(closed)→deny
      //（fail-closed 零悬挂——C1-e 超时唯一权威 = kernel，本通道零独立超时）。
      const toolName = (tool as { name: string }).name
      const scopedAgent = agentApprovalEnabled && toolName === 'Agent'
      const agentBinding = scopedAgent ? webTurn?.binding : undefined
      const agentWorkspace = agentBinding ? await readAgentApprovalWorkspace(agentBinding) : undefined
      const agentReview = agentBinding && agentWorkspace ? buildAgentApprovalPreview(input, agentBinding) : undefined
      // W-P40-3 AC-05：plan 臂组装（kind==='plan' 时——tool input.plan 提交
      // 版为 content 源 + planDomain 只读窥视身份面 peekPlanSlug〔禁铸造〕；
      // 组装异常臂整弃 = 键缺席，digest 面 unavailable/unknown fail-closed
      // 兜底，P-8 禁半形臂）。
      let planArm: PlanArm | undefined
      if (classifyApprovalKind(toolName) === 'plan') {
        try {
          const slug = peekPlanSlug()
          planArm = buildPlanArm((input ?? {}) as Record<string, unknown>, {
            slug,
            file:
              slug !== undefined
                ? join(getPlansDirectory(), `${slug}.md`)
                : undefined,
          })
        } catch (armError) {
          logForDebugging(
            `[plan-arm] arm assembly skipped: ${armError instanceof Error ? armError.message : String(armError)}`,
          )
          planArm = undefined
        }
      }
      // W47-CD CD0（0.1.174 候）：file_preview 臂组装（toolName ∈ {Write,
      // Edit} 时——content 源 = tool input（Write content / Edit old→new 经
      // 引擎 applyEditToFile 同源替换）；组装异常臂整弃 = 键缺席，digest 面
      // buildApprovalDigest fail-closed 兜底（Write/Edit 恒 unavailable/
      // sensitive），P-8 禁半形臂。装配单源 = 此处（裁定①；NotebookEdit
      // v1 fail-closed 不加臂）。workspaceRoot = process.cwd()（headless
      // 工作区根——path_display 投影基准）。
      let filePreviewArm: FilePreviewArm | undefined
      if (toolName === 'Write' || toolName === 'Edit') {
        try {
          filePreviewArm = buildFilePreviewArm(
            toolName,
            (input ?? {}) as Record<string, unknown>,
            { workspaceRoot: process.cwd() },
          )
        } catch (armError) {
          logForDebugging(
            `[file-preview-arm] arm assembly skipped: ${armError instanceof Error ? armError.message : String(armError)}`,
          )
          filePreviewArm = undefined
        }
      }
      // W4：Always 候选组装（仅 default 模式合格工具面；channel 内
      // digest.state==='complete' fail-closed 门兜底——组装失败不阻断审批）。
      let ruleOffer: RuleOffer | undefined
      if (!scopedAgent) {
        try {
          ruleOffer = await assembleRuleOffer({
            toolName,
            toolInput: (input ?? {}) as Record<string, unknown>,
            sessionId: getSessionEnv().getSessionId(),
          })
        } catch (offerError) {
          logForDebugging(
            `[approval-rules] offer assembly skipped: ${offerError instanceof Error ? offerError.message : String(offerError)}`,
          )
        }
      }
      try {
        const decision = await approvalChannel.requestApproval({
          toolName,
          input: (input ?? {}) as Record<string, unknown>,
          // 惰性取（sessionId 常量声明在下游；审批事件在回合内必然已初始化）
          sessionId: getSessionEnv().getSessionId(),
          ruleOffer,
          planArm,
          // W47-CD CD0：file_preview 臂（Write/Edit 组装面；缺席 = fail-closed
          // 兜底形——Write/Edit 恒 unavailable/sensitive，approved 经通用门映射 deny）
          filePreviewArm,
          ...(scopedAgent ? { agentPreview: agentReview?.arm ?? false } : {}),
          // W-0138B（§2.2 映射 primary）：dr 缺失→ordinary_ask / rule ask→
          // explicit_ask / safetyCheck→safety_check / 在场其他→unknown。
          reason: mapAskReason(verdict),
        })
        if (decision === 'approved') {
          if (scopedAgent) {
            const workspace = agentBinding ? await readAgentApprovalWorkspace(agentBinding) : undefined
            const current = agentBinding ? buildAgentApprovalPreview(input, agentBinding) : undefined
            if (abortController.signal.aborted || !agentBinding || !agentReview || !current ||
                !workspace || workspace !== agentWorkspace ||
                agentBinding.session_id !== getSessionEnv().getSessionId() ||
                current.arm.input_sha256 !== agentReview.arm.input_sha256 ||
                current.arm.model_role !== agentReview.arm.model_role ||
                current.arm.model_source !== agentReview.arm.model_source ||
                current.arm.agent_type !== agentReview.arm.agent_type) {
              return { allowed: false, reason: 'Agent approval context changed' }
            }
            return { allowed: true, updatedInput: agentReview.snapshot }
          }
          // W47-CD CD0/CD1a：approved 文件决策 → 写入绑定（SDD §CD0c-3——
          // writeBinding 随 GateVerdict 下行，写入期 CAS 消费；complete 态
          // 且 pre_sha256 可用才设——'absent' 哨兵 = 新文件绑定同样有效）。
          if (
            filePreviewArm !== undefined &&
            filePreviewArm.content_state === 'complete'
          ) {
            return {
              allowed: true,
              writeBinding: { expectedPreSha256: filePreviewArm.pre_sha256 },
            }
          }
          return { allowed: true }
        }
        return {
          allowed: false,
          reason:
            decision === 'expired'
              ? 'approval expired'
              : 'approval denied',
        }
      } catch (error) {
        if (error instanceof ApprovalStreamClosedError) {
          return {
            allowed: false,
            reason: 'approval stream closed before decision',
          }
        }
        throw error
      }
    }
    // W-P40-7：ExitPlanMode 计划审批前置单支（工单 v1.0 @57f323c5 §2/§6；
    // planRouting 路由核单源 + settleApprovalViaChannel 结算单源）。触发
    // 判据 = classifyApprovalKind==='plan'（EXIT_PLAN_MODE 族单源）×
    // approvalChannel 对象在场（预注②——旗标在场不构成充分条件）× 显式
    // 模式（预注①——default 落穿既有序零变）。CP0-F1/F2 销项：显式模式
    // 下分类器/bypass 直通结构性不再到达 ExitPlanMode——通道在场 = 宿主
    // 计划回路（approval_request kind=plan + 臂全形），通道缺席 = deny
    // plan_review_unavailable（独立常量不入 ApprovalDigestReason；本
    // return 于 emission 站点后 = 结构性零 approval_denied 事件）。
    const planRouting = routePlanApproval({
      toolName: (tool as { name: string }).name,
      approvalChannelPresent: approvalChannel !== undefined,
      mode:
        effectiveMode === 'auto'
          ? 'auto'
          : effectiveMode === 'bypassPermissions'
            ? 'bypass'
            : 'default',
      hardDenied: verdict.allowed === false && !verdict.ask,
    })
    if (planRouting.route === 'deny') {
      return { allowed: false, reason: planRouting.reason }
    }
    if (planRouting.route === 'settle') {
      return await settleApprovalViaChannel()
    }
    if (verdict.ask && autoDecide) {
      const toolName = (tool as { name: string }).name
      // 安全审查 finding-1 修：会话上下文投影（近 12 消息文本块，6KB 有界
      // 尾截——用户意图 + 先前动作对分类器可见；resumed/multi-turn 均生效，
      // conversation 为 run 级 let 闭包活读）。
      const transcriptContext = buildTranscriptProjection(conversation)
      const classifierVerdict = await classifyForHeadlessAuto({
        toolName,
        toolInput:
          input !== null && typeof input === 'object' && !Array.isArray(input)
            ? (input as Record<string, unknown>)
            : {},
        signal: abortController.signal,
        transcriptContext,
      })
      // A03 记录实际分类次数（run 级计数器；debug 行 = 证据面）
      logForDebugging(
        `[auto-mode] classifier verdict: ${classifierVerdict.outcome} (${classifierVerdict.reason}); total calls=${getHeadlessClassifierCallCount()}`,
      )
      // 仅明确 allow 可通过；deny/超时/异常/不可解析 → 拒绝（gate 站点在
      // 工具执行前——deny 即目标工具零执行，结构性保证）。
      if (classifierVerdict.outcome === 'allow') {
        return { allowed: true }
      }
      // W44-CS CS2b（0.1.171 候）：分类器故障三分类随 deny verdict 下行——
      // permission_denials 记账面 additive auto_failure_kind 投影（B 形裁
      // 定 @56309e06 工单 §5-⑦；正常拒绝无 failureKind → verdict 无该键）。
      return {
        allowed: false,
        reason: `auto classifier: ${classifierVerdict.reason}`,
        ...(classifierVerdict.outcome === 'deny' &&
        classifierVerdict.failureKind !== undefined
          ? { autoFailureKind: classifierVerdict.failureKind }
          : {}),
      }
    }
    // W4（0.1.156 候）：持久规则匹配前置腿（契约 §3——default 模式普通可
    // 记忆 ask；命中窄规则 = 逐字参数自动放行；五值显式模式/分类器车道不触）。
    if (verdict.ask && !autoDecide && options.permissionMode === undefined) {
      const toolName = (tool as { name: string }).name
      const matchedRule = await matchSavedRuleForCall({
        toolName,
        toolInput:
          input !== null && typeof input === 'object' && !Array.isArray(input)
            ? (input as Record<string, unknown>)
            : {},
        sessionId: getSessionEnv().getSessionId(),
      })
      if (matchedRule !== undefined) {
        logForDebugging(
          `[approval-rules] pre-leg match: ${matchedRule.rule_id} (${matchedRule.scope})`,
        )
        return { allowed: true }
      }
    }
    // W-P40-5：原 :1847 ask 通道分支已前置提升至 auto 分类器分支之前
    // （askRouting 单源）；W-P40-7：approval 通道分支体已原位提取至
    // settleApprovalViaChannel（前置支 settle 与本分支共用单源结算——
    // default 守卫零变，行为保真）。
    if (verdict.ask && approvalChannel && !autoDecide) {
      return await settleApprovalViaChannel()
    }
    if (verdict.ask && hasPromptRoute && !autoDecide) {
      // SDK prompt 路由：ask 决断 → structuredIO can_use_tool control_request
      // （PermissionGate 签名 gap：tool_use_id / agent_id wire 字段缺席，
      // 前向接缝登记见文件头）
      const sTool: SdkToolView = { name: (tool as { name: string }).name }
      const decision: PermissionDecision = await canUseTool(
        sTool,
        (input ?? {}) as Record<string, unknown>,
        makeCtx(),
        {} as AssistantMessage,
        '',
      )
      if (decision.behavior === 'allow') {
        return { allowed: true, updatedInput: decision.updatedInput }
      }
      if (decision.behavior === 'deny') {
        return { allowed: false, reason: decision.message }
      }
    }
    return verdict
  }

  // wrapper（格 3 收口）：路由裁定后记账——allowed===false 全量入册（含
  // 直拒面最终 return verdict 分支），verdict 本体逐字透传（行为零变更）。
  const checkPermission: PermissionGate = async (tool, input, callContext) => {
    if (cancelEnabled && abortController.signal.aborted) return { allowed: false, reason: 'turn_cancelled' }
    // W2（0.1.156 候）：0.1.154 首工具惰性回执已裁——v1 站点上移至 loop
    // 装配前（上方 permission_mode/permission_mode_failed  emission；零
    // 工具轮也发）。本 gate 只保留裁定 + 记账职责。
    // W3：autoDecide 闭包常量（run 级）——gate 保持 PermissionGate 签名。
    const verdict = await routePermissionVerdict(tool, input)
    if (cancelEnabled && abortController.signal.aborted) return { allowed: false, reason: 'turn_cancelled' }
    if (cancelEnabled && verdict.allowed &&
        tool.call !== AskUserQuestionTool.call &&
        (tool.call !== BashTool.call || tool.timeoutMs !== undefined)) {
      markCancelCleanupUnverified()
    }
    if (verdict.allowed === false) {
      permissionDenials.push({
        tool_name: (tool as { name: string }).name,
        tool_use_id: callContext?.toolUseId ?? '',
        tool_input:
          !(agentApprovalEnabled && tool.name === 'Agent') &&
          input !== null && typeof input === 'object' && !Array.isArray(input)
            ? (input as Record<string, unknown>)
            : {},
        ...(verdict.reason !== undefined ? { reason: verdict.reason } : {}),
        // W44-CS CS2b（0.1.171 候）：Auto 分类器故障三分类 additive——
        // 仅分类器故障 deny 携带（正常拒绝/规则拒零该键，B 形裁定）。
        ...(verdict.autoFailureKind !== undefined
          ? { auto_failure_kind: verdict.autoFailureKind }
          : {}),
      })
    }
    return verdict
  }

  // ── 初始消息（session 域 resume 面 + 首 prompt）──
  let conversation: Message[] = historyFork?.messages ?? reviewConversation ?? []
  if (!historyFork && reviewConversation === undefined && (typeof options.resume === 'string' || options.continue)) {
    try {
      conversation = await loadResumedMessages(options, scopedResumeSnapshot)
    } catch (error) {
      if (webUserMessage) throw new WebUserMessageError('web_user_message_session_unavailable')
      throw error
    }
  }
  // P0-B（0405 core-2）：sessionId 捕获必须在 resume 块之后——loadResumedMessages
  // 内 processResumedConversation 会 switchSession(resumedId)（engine session env
  // 切到被 resume 的会话），先捕获则 result/control 事件的 session_id 仍是启动随机
  // ID（r2 ID 漂移的残留面；转录写指针已由 resetSessionFilePointer 回挂，仅剩此常量）。
  const sessionId = getSessionEnv().getSessionId()
  if (trackTurn) {
    try {
      webTurn = await startWebTurn(options, sessionId, event =>
        structuredIO.write(event as unknown as StdoutMessage))
    } catch (error) {
      if (webUserMessage) throw new WebUserMessageError('web_user_message_session_unavailable')
      throw error
    }
  }
  const turnSteer = steerEnabled && webTurn
    ? new TurnSteer(webTurn.binding, abortController.signal, event =>
        structuredIO.write(event as unknown as StdoutMessage))
    : undefined
  const turnCancel = cancelEnabled && webTurn
    ? new TurnCancel(webTurn.binding, event =>
        structuredIO.write(event as unknown as StdoutMessage))
    : undefined
  let activityHistory: Awaited<ReturnType<typeof startTurnActivityHistory>>
  const sendActivity = (event: Record<string, unknown>): Promise<void> => {
    activityHistory?.observe(event)
    return structuredIO.write(event as unknown as StdoutMessage)
  }
  const directAgents = agentControlEnabled && webTurn
    ? new DirectAgentControl(webTurn.binding, abortController.signal, sendActivity)
    : undefined
  const toolActivity = toolActivityEnabled && webTurn
    ? createToolActivity(webTurn.binding, process.cwd(), sendActivity)
    : undefined
  const cancelTurnControl = (): void => {
    controlInput?.cancel()
    turnSteer?.finish('turn_cancelled')
  }
  // #240（cli-debug P3）：基线行 ① session 启动（resume 块后捕获 =
  // switch 后 ID，与 result 事件 session_id 同语义）
  logForDebugging(
    headlessStartLine(sessionId, {
      resume: options.resume,
      continue: options.continue,
      model: options.model,
    }),
  )

  // W-APPROVALRULES-1 W2（0.1.156 候）：permission_mode 回执 v1（冻结契约
  // §6）——首个推理或工具动作前 await 写出一次；零工具轮也发（站点在 loop
  // 装配前，0.1.154 首工具惰性站点已裁）；resume 读最终 session_id（本站点
  // 在 resume 块后）、fork 新 ID；v/workspace_id（workspaceIdentity 单源：
  // 真实工作区根 + 用户隔离，跨进程稳定）；requested=本轮解析后请求（auto
  // 可寻址——parse.ts headless choices 超集）；stream-json 通道面恒写不经
  // verbose 门。Auto fail-closed：显式 Auto 不可用 → 推理/MCP/工具副作用前
  // 结构化失败（permission_mode_failed 独立事件）+ 非零退出，禁静默降级
  //（落钉 E 显文：不触任务工具族/TodoWrite 回落）。
  // W3：A03 分类计数器复位（run 级单点）——全输出格式（计数器为 run 级，
  // 与事件 emission 门无关）。
  resetHeadlessClassifierCallCount()
  const requestedMode = options.permissionMode ?? 'default'
  if (requestedMode === 'auto') {
    // Auto fail-closed（安全审查 finding-2 修）：**全输出格式**统一判定——
    // text/json 车道同样禁静默降级；事件 emission 保持 stream-json 门内。
    const autoVerdict = resolvePermissions({
      requested: 'auto',
      policyForcePromptMode: readPolicyForcePromptMode(),
      workspaceTrusted: await readPersistedWorkspaceTrust(process.cwd()),
      modelSupported: readModelFace().modelSupported,
      classifierAvailable: isHeadlessClassifierAvailable(),
      scopeUnambiguous: true,
    })
    if (autoVerdict.available === false) {
      const reason = autoVerdict.reason ?? 'scope_denied'
      if (options.outputFormat === 'stream-json') {
        await structuredIO.write({
          type: 'system',
          subtype: 'permission_mode_failed',
          v: 1,
          workspace_id: computeWorkspaceId(process.cwd()),
          session_id: sessionId,
          requested: 'auto',
          reason,
        } as unknown as StdoutMessage)
      }
      // 非零退出（fallback-model 守卫同形先例：pre-loop fatal 直接出口；
      // write 底座 = writeToStdoutLocal 同步直出，exit 前已落盘）。
      process.stderr.write(
        `[permissions] auto mode unavailable: ${reason} (see: atlascode permissions capabilities --json --version-contract 1)\n`,
      )
      process.exit(1)
    }
  }
  if (options.outputFormat === 'stream-json') {
    const workspaceId = computeWorkspaceId(process.cwd())
    const effectiveReceipt =
      requestedMode === 'auto'
        ? 'auto'
        : (options.permissionMode ??
          (options.dangerouslySkipPermissions ? 'bypassPermissions' : 'default'))
    await structuredIO.write({
      type: 'system',
      subtype: 'permission_mode',
      v: 1,
      workspace_id: workspaceId,
      session_id: sessionId,
      requested: requestedMode,
      effective: effectiveReceipt,
    } as unknown as StdoutMessage)
  }
  if (!webUserMessage && !bindReviewUserMessage && typeof inputPrompt === 'string' && inputPrompt.trim() !== '') {
    conversation.push(makeUserMessage(inputPrompt))
  }

  // ── loop deps（组合根产物 + headless 覆写面，W3-3b §8.74.15）──
  const modelProvider: ModelProvider = getModelProvider()
  // D-5b（S-4）：--fallback-model === --model 守卫（旧 main.tsx L1180-1183 语义：
  // fallback 不得等于主模型）。headless 主模型 = options.model（role 由其派生）；
  // 未设 --model 时 role='premium' 缺省、无主模型可比，守卫空转（与旧仓一致）。
  // role/roleModel 上移 ①②③ 块（builder 配置面消费，单一计算点）。
  if (
    options.fallbackModel &&
    options.model &&
    options.fallbackModel === options.model
  ) {
    process.stderr.write(
      `Error: Fallback model cannot be the same as the main model. ` +
        `Please specify a different model for --fallback-model.\n`,
    )
    process.exit(1)
  }
  const compactDeps: CompactDeps = {
    summarize: async (msgs, prompt) => {
      const resp = await modelProvider.chat({
        messages: [...msgs, prompt],
        role: 'small',
        // 0.1.92 W-opt-3 C-1（KV-cache 保真摘要，DSH 语义）：摘要请求 = 末轮
        // 主车道 routed request 真前缀——system/tools 与主车道同源对齐（
        // bundle.deps.systemPrompt = 主车道 deps.systemPrompt 同一构造源；
        // tools = bundle 解构的同一变量，queryAgentLoop 主车道同参源）。
        // 同模型时 KV-cache 前缀复用成立；差模型（role 'small' 链保留，
        // f4 锁面裁定）时仅为摘要 input tokens 增量（system+tools 在场，
        // 登记面见工单 §3）。指令仍为末位 user 消息后置形（prompt 未动）。
        systemPrompt: bundle.deps.systemPrompt,
        tools,
        signal: abortController.signal,
      })
      return (
        resp.message.content
          .filter(
            (block: { type?: string; text?: string }) =>
              block.type === 'text' && typeof block.text === 'string',
          )
          .map((block: { text: string }) => block.text)
          .join('')
      )
    },
    // token 计数注入（modelprovider 门面 countTokens；未注入 = fail-safe
    // 不压缩面——本处实注入，压缩阈值真判）
    countTokens: msgs => modelProvider.countTokens('small', undefined, msgs),
    // 0.1.91 C-6 锁面裁定①：keepRecent 车道对齐 TUI（AUTOCOMPACT_KEEP_RECENT
    // N=3，agentLoopDeps 同参单一事实源）——保留段只影响 messagesToKeep，不进
    // 摘要主体（成本≈0），与阈值判定/压缩频率无关（风暴面零增量）。
    keepRecent: AUTOCOMPACT_KEEP_RECENT,
  }
  const loopDeps: AgentLoopDeps = {
    // 组合根产物（①③④⑤ + 7 槽配置面 + transcript disablePersistence 门，
    // builder 配置面——单组合根，行内组装块零残留）
    ...bundle.deps,
    // abortController 创建在 canUseTool 块（序依赖）：构建后赋值
    signal: abortController.signal,
    ...(turnSteer ? {
      turnSteer: {
        take: () => turnSteer.take(makeUserMessage),
        isCurrent: () => turnSteer.canApply(),
        applied: messages => turnSteer.applied(messages),
      },
    } : {}),
    // 0.1.93b RF-T2 站点⑤ per-round flush（f4 §11/§12 批复 @98c7e34d）：
    // afterRound = loop round_end 后逐轮 awaited 钩子——回合内入队的 SDK 事件
    // （task_notification bookend 族）不再滞留至回合末 writeTurnOutputs 站点②。
    // 惰性箭头规避 TDZ（drainToOutput 定义于下方 L1338s，晚于本字面量）；
    // 拒绝沿 await 传播（fail-visible，f4 §12 附带条件①，禁吞）。
    // 保序：drainSdkEvents splice 全清 + afterRound await 于回合 N 末 = 事件
    // 先于回合 N+1 LLM 调用与回合末消息写；站点①②③④ flush 不动（站点②
    // 变空队列幂等 no-op）。TUI lane 不注入面维持（f4 §12 附带条件②）。
    afterRound: () => drainToOutput(),
    // SDK prompt 路由门（createPermissionGate 单次重建 + canUseTool ask 路由，
    // 构建点读活 TPC）——覆写构建器 ③ 缺省体
    checkPermission,
    observeToolActivity: toolActivity?.main,
    // 工具执行 context 桥（0.1.52 生产 lane 回归修，R6 headless 等价）：
    // 常路径 runToolBatch 透传（loop.ts 同槽）→ tool.call 第 2 参 = 全 context
    // （abortController + 活 TPC getAppState + isNonInteractiveSession 面）——
    // 文件面工具（Read/Glob/Grep 非可选链读点 / Write getAppState 族）零崩溃。
    // 单实例 = 活 TPC getter 调用时读 tpcRef.current（活态语义不变）；
    // abortController 单跑单例稳定。makeCtx 定义在 canUseTool 块（上方），
    // 闭包依赖 abortController/tpcRef 均已构建（序合法）。
    toolContext: {
      ...makeCtx(),
      ...(cancelEnabled ? { onUnverifiedBashCleanup: markCancelCleanupUnverified } : {}),
      ...(directAgents ? { directAgentControl: directAgents } : {}),
      ...(directAgents && toolActivity ? {
        directAgentReadTools: {
          tools: selectDirectAgentReadTools(tools),
          observe: toolActivity.direct,
          // Only read tools receive the live permissions view and their own cancellation signal.
          context: (signal: AbortSignal) => ({
            abortController: { signal },
            getAppState: () => ({ toolPermissionContext: tpcRef.current }),
          }),
          // Background children must never contend with the root for the approval stdin stream.
          permission: (signal: AbortSignal): PermissionGate => async (tool, input) => {
            if (signal.aborted) return { allowed: false, reason: 'agent_cancelled' }
            const verdict = await activePermissionGate()(tool, input)
            if (signal.aborted) return { allowed: false, reason: 'agent_cancelled' }
            return verdict.ask ? { allowed: false, reason: 'background_read_requires_allow' } : verdict
          },
          hooks: { toolHooks: bundle.deps.hooks?.toolHooks },
          modelPolicyGate: bundle.deps.modelPolicyGate,
        },
      } : {}),
    },
  }

  // autoCompact 构建（0.1.91 C-6 激活：countTokens 实注入 = 压缩阈值真判；
  // 修前最小面 {contextWindow, compact} 无 countTokens → shouldAutoCompact
  // fail-safe false（autoCompact.ts）→ -p 长会话结构性不压缩 = 0.1.90 生产
  // lane 勘误 2。countTokens 车道 = 'small'（与 compactDeps.summarize 同源，
  // -p 主车道角色）；keepRecent 车道对齐见 compactDeps 锁面裁定①。
  // 其余 AutoCompactDeps optional 面（maxOutputTokens/pct/window/
  // thinkingBudgetTokens/querySource）= 有意差登记（对齐表见
  // tests/unit/wave0191-headless-autocompact.test.ts 头注），归序 2 波。
  // enabled = 锁面修订裁定（cd2062cc）本波接线 fail-closed：激活活压缩车道
  // 而 kill-switch 不接 = fail-open config gate（用户显式关闭仍被压缩，非
  // 阈值调优差）——TUI agentLoopDeps 同链（env 胜 settings 既有纪律随
  // merge 面继承）。
  const mergedAutoCompact = mergeAutoCompactOverrides(
    getAutoCompactEnvOverrides(),
    getInitialSettings().autoCompactWindow,
    roleModel,
  )
  const autoCompact: AutoCompactDeps = {
    contextWindow:
      (roleModel ? getProviderContextWindow(roleModel) : undefined) ??
      200_000,
    countTokens: msgs => modelProvider.countTokens('small', undefined, msgs),
    enabled: mergedAutoCompact.autoCompactDisabled ? false : undefined,
    compact: (msgs: Message[]): Promise<CompactionResult> =>
      compactConversation(msgs, compactDeps),
  }

  // turnRunning = cron scheduler isLoading 面（旧仓 running 标志同义：回合
  // 执行期 fire 延迟到下一 tick，队列环顶 recheck 拾起）。
  let turnRunning = false
  let cancelWindowOpen = false
  let firstTurnFinishedBeforeAbort = false
  let turnNo = 0
  let currentAssistantText = ''
  const runTurn = (turnMessages: Message[]): Promise<AgentLoopResult> => {
    turnRunning = true
    turnNo += 1
    const n = turnNo
    if (cancelEnabled && n === 1) cancelWindowOpen = true
    // #240（cli-debug P3）：基线行 ④a/④b 回合开始/结束（全回合经 runTurn
    // 单入口 = 首轮 + drain 环顶全覆盖；工具面 = 该 turn tool_use 块名）
    logForDebugging(turnStartLine(n, turnMessages.length))
    const preview = textDeltaEnabled && webTurn
      ? createTurnTextDelta(webTurn.binding, event =>
          structuredIO.write(event as unknown as StdoutMessage))
      : undefined
    const turnDeps: AgentLoopDeps = preview ? {
      ...loopDeps,
      requireStreamStop: true,
      emit(event) {
        if (event.type === 'stream_delta' && event.delta.type === 'text_delta' && !abortController.signal.aborted) {
          preview.push(event.delta.text)
        } else if (event.type === 'round_end' && !event.result.empty) {
          const text = extractFinalAssistantText({ messages: [event.assistantMessage] })
          if (text) currentAssistantText = text
        }
      },
    } : loopDeps
    const reviewDeps: AgentLoopDeps = bindReviewUserMessage ? {
      ...turnDeps,
      onModelRequest: () => { reviewModelRequested = true },
    } : turnDeps
    return queryAgentLoop(reviewDeps, {
      messages: turnMessages,
      tools,
      context: {
        autoCompact,
        // f4 gate 打回修复①：缺省有界（loop 内部同 DEFAULT 兜底——context
        // 面显式解析，评估/显示面禁消费 undefined）
        maxTurns: options.maxTurns ?? DEFAULT_AGENT_LOOP_MAX_TURNS,
      },
    })
      .then(r => {
        logForDebugging(turnEndLine(n, r))
        return r
      })
      .finally(() => {
        preview?.finish()
        turnRunning = false
      })
  }

  const sealTurnResult = (): void => {
    toolActivity?.finish()
    if (!cancelWindowOpen) return
    if (abortController.signal.aborted) throw new Error('turn_cancelled')
    // The root model can finish while owned children still hold the result open.
    cancelWindowOpen = false
    firstTurnFinishedBeforeAbort = true
  }

  const writeMessage = async (message: StdoutMessage): Promise<void> => {
    if (options.outputFormat === 'stream-json' && options.verbose) {
      await structuredIO.write(message)
    }
  }

  // ── W-MODELCFG-1（0.1.148 候）：modelMetadata 构造（--model-metadata-version
  // 1 opt-in 门面；三 result 站点共用）。observedRefs = assistant 消息 .model
  // （网关实发 modelId）→ 角色池 canonical ref 映射，未命中用 raw——契约红线
  // 「Never infer an observed model from the configured default or the argument
  // alone」：只映射实际出现在 assistant 消息上的值。first-observed 序去重。
  // fallback 三态 = loopFallbackStore 读（undefined = loop 未武装 → 'unknown'）。
  const buildModelExecutionMetadata = (
    conversationMessages: Message[],
  ): ModelExecutionMetadata => {
    const observedRefs: string[] = []
    for (const m of conversationMessages) {
      if (m.role !== 'assistant') continue
      const model =
        (m as unknown as { message?: { model?: unknown } }).message?.model ??
        (m as unknown as { model?: unknown }).model
      if (typeof model !== 'string' || model.length === 0) continue
      let ref: string | undefined
      for (const role of ['premium', 'fast', 'small'] as const) {
        for (const r of getRoleModels(role)) {
          const resolved = resolveModel(r)
          if (resolved && resolved.modelId === model) {
            ref = resolved.modelRef
            break
          }
        }
        if (ref) break
      }
      const canonical = ref ?? model
      if (!observedRefs.includes(canonical)) observedRefs.push(canonical)
    }
    return {
      schemaVersion: 1,
      requestedRef: options.model ?? null,
      observedRefs,
      fallback: getLastLoopFallback() ?? 'unknown',
    }
  }

  const buildResultMessage = (
    loopResult: AgentLoopResult,
    isError: boolean,
  ): SDKMessage => {
    const resultText = textDeltaEnabled ? currentAssistantText : extractFinalAssistantText(loopResult)
    // 0.1.120 件 1/件 2：usage 恒在 + total_cost_usd 条件在（缺席 = 字段
    // 不出现非 null）。overrides 源 = settings cost.pricingOverrides（L7
    // 呈批放置位，顶层新键 additive）。
    const aggregated = aggregateResultUsage(
      loopResult.messages,
      pricingOverrides,
    )
    // W-PRT-1 格 1（0.1.140）：schema 对齐 additive 四键——duration_ms 实测
    //（headlessStartedAt 入口锚）/ duration_api_ms 恒 0（API 请求耗时未聚合
    //（engine 请求计时面缺席），0 = 未测非零耗；真值锚归 engine 面独立
    // 候选）/ stop_reason（末 assistant 双查，nullable）/ modelUsage
    //（per-model 桶）。error_max_turns 形补 errors: []（截断态非错误事件；
    // schema 必填最小 additive；错误事件语义归 inline catch 支格 2）。
    return {
      type: 'result',
      subtype: loopResult.terminated ? 'success' : 'error_max_turns',
      duration_ms: Date.now() - headlessStartedAt,
      duration_api_ms: 0,
      session_id: sessionId,
      is_error: isError || !loopResult.terminated,
      num_turns: loopResult.turns,
      result: resultText,
      stop_reason: textDeltaEnabled ? loopResult.lastRound?.stopReason ?? null : extractFinalAssistantStopReason(loopResult),
      usage: aggregated.usage,
      modelUsage: aggregated.modelUsage,
      // W-ISS-B 格 3（issue #9）：permission_denials 恒在（零拒绝 = []，非
      // 缺席）——在树权威 SDKResultSuccess/ErrorSchema 已声明必填；元素形 =
      // SDKPermissionDenialSchema 三元组 + reason 附加键（语义钉 emit/
      // raw-JSON 面，权威 parse 面 strip）。既有字段逐字零变（additive-only）。
      permission_denials: permissionDenials,
      ...(aggregated.totalCostUsd !== undefined
        ? { total_cost_usd: aggregated.totalCostUsd }
        : {}),
      ...(loopResult.terminated ? {} : { errors: [] }),
      // W-MODELCFG-1（0.1.148 候）：modelMetadata opt-in additive（flag 缺席 =
      // 字段不出现，legacy 严格解码面零触碰）。
      ...(options.modelMetadataVersion === 1
        ? { modelMetadata: buildModelExecutionMetadata(loopResult.messages) }
        : {}),
      uuid: randomUUID(),
    } as SDKMessage
  }

  const drainToOutput = async (): Promise<void> => {
    // drain 站点公共体：SDK 事件先于后续消息上流（旧仓 4 站点逐字语义）
    for (const event of drainSdkEvents()) {
      await structuredIO.write(event as unknown as StdoutMessage)
    }
  }

  const assistantWireContent = (content: unknown[]): unknown[] => {
    if (!agentApprovalEnabled) return content
    return content.map(block => {
      const value = block as { type?: string; name?: string } | null
      return value?.type === 'tool_use' && value.name === 'Agent' ? { ...value, input: {} } : block
    })
  }

  const writeTurnOutputs = async (
    loopResult: AgentLoopResult,
  ): Promise<SDKMessage> => {
    // drain 站点 ②：末 assistant 消息前 flush（task 进度实时上流）
    await drainToOutput()
    // P1-C（0405 收口三件）：stream-json assistant 事件面 = 各轮 assistant
    // 消息全量上流。旧实仅 lastRound 上流——中间工具回合（tool_use 块）在
    // stream-json 不可见，harness toolUses 计数 / triage「零 tool_use 事件」
    // 证据面部分归此缺口（0405 fixture 族 tools=0 记录含此盲区成分）。
    // 实时（loop 内逐轮上流）= 引擎 loop 回调面，前向接缝登记。
    for (const m of loopResult.messages) {
      if (m.role !== 'assistant') continue
      const content = (
        m as unknown as { message?: { content?: unknown[] } }
      ).message?.content
      if (!content || content.length === 0) continue
      await writeMessage({
        type: 'assistant',
        session_id: sessionId,
        message: {
          role: 'assistant',
          content: assistantWireContent(content),
        },
        uuid: randomUUID(),
      } as unknown as StdoutMessage)
    }
    const resultMessage = buildResultMessage(loopResult, false)
    // W-TASKSNAPSHOT-1 切片2：最终 result 前权威快照（终局即使 revision 同
    // 也发；读取失败发显式 error 事件禁旧表/空表冒充——落钉 j）。
    const { emitTaskSnapshotEvent } = await import('../engine')
    await emitTaskSnapshotEvent(true)
    // W-CE2-1：execution 终态回执（审计登记 a——final_status=执行终态非任务
    // 状态，零 task store 写；revision_after=观测值；defer 挂起路径零终态，
    // 执行记录停留 running 由重绑续跑）。旗标缺席/未绑定 = no-op。
    {
      const { finalizeTaskExecution } = await import('../engine')
      await finalizeTaskExecution(loopResult.terminated ? 'completed' : 'failed')
    }
    // drain 站点 ①：result 消息前 flush（SDK 事件先于 result 上流）
    await directAgents?.drain()
    await drainToOutput()
    sealTurnResult()
    await writeMessage(resultMessage)
    if (!abortController.signal.aborted || firstTurnFinishedBeforeAbort) {
      await webTurn?.finish(loopResult.terminated ? 'completed' : 'failed')
    }
    return resultMessage
  }

  // ── AD-45 0.1.52 ②③：defer 挂起 result（subtype 'deferred'，SDK result
  // subtype 开放串加性值）——首挂（defer 轮后）与幂等再挂（--resume 重评再
  // defer）共用：assistant 消息上流（挂起轮 tool_use 块 = harness 证据面）+
  // 挂起 result（非 success/error_max_turns 常面）+ drain。 ──
  const writeDeferredSuspendResult = async (
    p: DeferredToolUsePayload,
    numTurns: number,
    /** 挂起轮/会话全量消息（assistant 块上流 = harness 证据面，writeTurnOutputs 同形）。 */
    conversationMessages: Message[],
  ): Promise<SDKMessage> => {
    await directAgents?.drain()
    await drainToOutput()
    sealTurnResult()
    for (const m of conversationMessages) {
      if (m.role !== 'assistant') continue
      const content = (
        m as unknown as { message?: { content?: unknown[] } }
      ).message?.content
      if (!content || content.length === 0) continue
      await writeMessage({
        type: 'assistant',
        session_id: sessionId,
        message: { role: 'assistant', content: assistantWireContent(content) },
        uuid: randomUUID(),
      } as unknown as StdoutMessage)
    }
    await drainToOutput()
    // 0.1.120 件 1/件 2：deferred 站点同 helper 同形（usage 恒在 + cost 条件在）。
    const aggregatedDeferred = aggregateResultUsage(
      conversationMessages,
      pricingOverrides,
    )
    const resultMessage = {
      type: 'result',
      subtype: 'deferred',
      // W-PRT-1 格 3（0.1.140）：deferred 构造同步接四键（键集与 success/
      // error 形一致——审计注记 6 裁定「补 0」；deferred = SDK result
      // subtype 开放串加性值（:1804 显文），schema union 不扩（格 3 裁定），
      // 字段级断言覆盖不入 union safeParse）。
      duration_ms: Date.now() - headlessStartedAt,
      duration_api_ms: 0,
      session_id: sessionId,
      is_error: false,
      num_turns: numTurns,
      result:
        `Deferred tool call ${p.toolName} (${p.toolUseId}) by PreToolUse hook` +
        (p.deferReason ? `: ${p.deferReason}` : '') +
        `. Session suspended — resume with: atlas -p --resume ${sessionId}`,
      stop_reason: extractFinalAssistantStopReason({
        messages: conversationMessages,
      } as AgentLoopResult),
      usage: aggregatedDeferred.usage,
      modelUsage: aggregatedDeferred.modelUsage,
      ...(aggregatedDeferred.totalCostUsd !== undefined
        ? { total_cost_usd: aggregatedDeferred.totalCostUsd }
        : {}),
      // W-MODELCFG-1（0.1.148 候）：deferred 站点同形 opt-in additive（含失败
      // result 路径条款覆盖——deferred result 亦为 terminal result 形）。
      ...(options.modelMetadataVersion === 1
        ? { modelMetadata: buildModelExecutionMetadata(conversationMessages) }
        : {}),
      uuid: randomUUID(),
    } as SDKMessage
    await writeMessage(resultMessage)
    return resultMessage
  }

  // ── stdin drain pump（启动即开跑）────────────────────────────────
  // structuredIO.read() 生成器须持续驱动：SDK host 的 control_response
  // （权限 prompt 应答）可在任意时点到达——含第 1 回合执行期间（权限
  // 门 ask 支挂起等应答）。pump = 后台 for-await 消费体：user 消息进
  // 顺序队列（driver 每回合结果后按序消费 = 旧命令队列顺序语义），
  // control_request 即时分派（S-C4 接缝 / initialize 最小支）。
  const queuedUserTurns: string[] = []
  let stdinClosed = false
  const drainPump = (async () => {
    for await (const turn of structuredIO.structuredInput) {
      if (turn.type === 'user') {
        const text = extractUserText(turn as SdkUserMessage)
        if (text) {
          queuedUserTurns.push(text)
        }
      } else if (turn.type === 'control_request') {
        handleControlRequestLocal(turn as SDKControlRequest, structuredIO, sessionId)
      }
    }
    stdinClosed = true
    // E1 宿主亡定级②（2026-12-07 孤儿引擎死 socket 自旋缺陷）：control
    // 通道（approval-channel 车道 stdin 为宿主保留，正常形态宿主在 result
    // 后才 end stdin）EOF 落在回合执行期 = 宿主关断/亡 → abort 当前回合，
    // 经 loopDeps.signal 中止 queryAgentLoop → 走既有优雅退出链。守卫：
    // 非 approval-channel 车道 stdin 非控制通道（可能启动即 EOF，如
    // /dev/null / 管道喂入），零触碰（回归面 = 0.1.143 #13 修形腿）。
    // 0.1.146 修形（f4 定谳）：再合取 consumesRealStdin —— `-p` string
    // prompt 形 structuredInput = fromArray([]) 空流，drainPump 启动即空
    // 完结，EOF 判定与 runTurn 同步前缀 turnRunning 置位竞态（实测 turn
    // start +1ms 误 abort，宿主健在）= racy false-fire 真回归（AtlasWeb
    // 泵面）。空流完结非宿主亡信号，mode 旗合取整体消除竞态。
    if (
      turnRunning &&
      (approvalChannel || askChannel) &&
      consumesRealStdin &&
      !abortController.signal.aborted
    ) {
      logForDebugging(
        '[headless] control channel closed mid-turn (host gone) — aborting turn',
      )
      abortController.abort()
    }
  })()

  // E1 宿主亡定级③：stdout 写对端亡（EPIPE 族 error 事件）= 输出无人消费
  // = 宿主亡 → abort 当前回合快速退（自旋环本体已由 crashBackstop no-op
  // listener 拆断——本 handler 与其叠加共存，只负责 abort 语义面）。双触发
  // 守卫：aborted 已置即幂等跳过（EOF 支 / EPIPE 支 / SIGINT 互斥触达）。
  process.stdout.on('error', () => {
    if ((cancelEnabled ? cancelWindowOpen : turnRunning) && !abortController.signal.aborted) {
      logForDebugging(
        '[headless] stdout peer closed (host gone) — aborting turn',
      )
      abortController.abort()
    }
  })

  // ── cron 消费点（S-C4 §8.71.1.4；旧仓 L2515-2544 同形回填）────────
  // onFire 语义旧 enqueue+run() 逐字转写：进顺序队列；回合执行期 = 队列
  // 环顶 recheck 拾起（旧 "post-run recheck" 语义），idle 阻塞 drainPump
  // 等待期 = idleWake 即时唤醒（旧 run() idle 支语义）。旧 inputClosed
  // 守卫逐字（host 输入关断后不再入队）。dir = scheduler 域 env
  // getProjectRoot（缺省 .git 上探，组合根可注）→ file-backed durable
  // 路径 <project>/.atlas/scheduled_tasks.json（真契约面；裁登记见头注）。
  let idleWake: (() => void) | null = null
  const waitIdle = (): Promise<void> =>
    new Promise(resolve => {
      idleWake = resolve
    })
  const cronScheduler: CronScheduler = createCronScheduler({
    onFire: prompt => {
      if (stdinClosed || reviewRequest || textDeltaEnabled || cancelEnabled || agentControlEnabled) return
      // S1 裁登记：旧仓此处 enqueue 带 isMeta:true + workload:WORKLOAD_CRON
      //（transcript 可见性 / 计费 QoS），新仓两字段裁（见头注 S-C5 S1 登记）。
      queuedUserTurns.push(prompt)
      idleWake?.()
    },
    isLoading: () => turnRunning || stdinClosed,
    getJitterConfig: () => getCronJitterConfig(),
    dir: getSchedulerEnv().getProjectRoot(),
  })
  cronScheduler.start()

  // 0.1.93 W-D-A f4 RED #3（2026-11-08 打回单）：组生命周期 headless 退出
  // 兜底旗标——正常/错误两退出支凡发过 teammate shutdown request，函数尾
  //（debug sink 落盘后）强制收进程；⑤ hard 判据「无孤儿循环」fail-closed。
  let teammateDrainRequested = 0

  // The host sends SIGTERM to stop a single-prompt turn. Abort the engine so
  // tools in their own process groups are reaped before the CLI exits.
  let terminating = false
  const terminateTurn = (): void => {
    terminating = true
    process.exitCode = 143
    abortTurn()
    if (!controlInput && (rawApprovalChannel || rawAskChannel)) process.stdin.destroy()
  }
  if (typeof inputPrompt === 'string') process.on('SIGTERM', terminateTurn)
  try {
    // W-ALLOWLIST-1（工单 §2-2）：生效主选拒绝不可绕行——显式引用（provider 形
    // = strictModelRef.model；角色别名 = 该角色 getRoleModels 池头含 env 臂）、
    // 生效默认（defaultRole 角色池头含 env 臂）被拒 → 首次推理前任务级终态
    //（throw → catch 站点 errors 恰单元素 ["policy_denied"] + 非零退出），
    // 即使池中还有允许项也不得偷换。检查点位在主 try 内 = catch 站点可写终态
    //（strict fail-fast 块在 try 前走 process.exit 形，语义不同域）。
    // 判定输入 = 启动快照门（上方 modelPolicyGate）；门未生效 = 零检查零行为
    // 变更。主选不可解析 = 不拒（原 unknown_reference/池空错误路径保留）。
    {
      const effectivePrimary =
        options.model
          ? strictModelRef?.kind === 'provider'
            ? strictModelRef.model
            : strictModelRef?.kind === 'role'
              ? resolveModel(getRoleModels(strictModelRef.role)[0] ?? '')
              : undefined
          : resolveModel(getRoleModels(role)[0] ?? '')
      if (modelPolicyGate && effectivePrimary && !modelPolicyGate.isAllowed(effectivePrimary)) {
        throw new ModelPolicyDeniedError()
      }
    }
    // ── AD-45 0.1.52 ③：--resume 重评消费支（挂起态 = 显式挂起标记门控）──
    // 正常会话 / 中轮 crash 悬空 tool_use / 已解决标记 = undefined → 零回归
    // （重评仅由本波挂起标记触发，crash 态不触发 = 工单零回归约束 3）。
    // 重评 = 重执行该 tool 的 PreToolUse hook（hook + 门重跑）：再 defer =
    // 幂等再挂（本支零 LLM 调用，干净退出）/ allow = 工具执行 + tool_result
    // （挂起解除，LLM 续跑）/ deny·ask = 既有 is_error 决策流逐字。
    const deferredState = findDeferredToolUseState(conversation)
    if (cancelEnabled && (deferredState || Object.keys(getHooksConfigFromSnapshot()).length > 0)) {
      markCancelCleanupUnverified()
    }
    if (controlInput) {
      if (abortController.signal.aborted) throw new Error('turn_cancelled')
      abortController.signal.addEventListener('abort', cancelTurnControl, { once: true })
      if (webUserMessage && cancelEnabled) cancelWindowOpen = true
      controlInput.start(value => {
        if (value.type === 'turn_cancel_request') {
          const active = cancelWindowOpen && !abortController.signal.aborted && !controlInput.closed
          turnCancel?.receive(value, active, abortTurn)
        } else if (value.type === 'direct_agent_control') {
          directAgents?.receive(value)
        } else {
          turnSteer?.receive(value)
        }
      }, cancelEnabled ? () => {
        if (!firstTurnFinishedBeforeAbort) abortTurn()
      } : undefined)
      await turnSteer?.ready()
      await directAgents?.ready()
      if (!controlInput.closed) await turnCancel?.ready()
    }
    let reSuspended = false
    if (deferredState) {
      const re = await reEvaluateDeferredToolCalls({
        conversation,
        toolUseId: deferredState.toolUseId,
        tools,
        toolHooks: loopDeps.hooks?.toolHooks,
        checkPermission,
        // 执行 context 桥（回归修）：与常路径同值面（loopDeps.signal /
        // loopDeps.toolContext = makeCtx()）——重评支工具执行零 context 缺面
        // 崩溃（prod lane 红面根因，判别单测 cli-headless-defer 回归修族）
        signal: loopDeps.signal,
        toolContext: loopDeps.toolContext,
        observeToolActivity: loopDeps.observeToolActivity,
      })
      conversation = re.messages
      // 挂起面 / tool_result 持久化（transcript 全量序列 record，loop 轮末 record 同形）
      if (loopDeps.transcript) {
        void loopDeps.transcript.record(conversation)
      }
      if (re.suspended && re.deferred) {
        turnSteer?.finish(abortController.signal.aborted ? 'turn_cancelled' : 'turn_settled')
        await writeDeferredSuspendResult(re.deferred, 0, conversation)
        reSuspended = true
      }
    }

    let loopResult: AgentLoopResult
    if (reSuspended) {
      // 幂等再挂起：干净退出（本支零 LLM 调用、不启动新回合；挂起标记已 record，
      // 下次 --resume 再经消费支重评）
      queuedUserTurns.length = 0
      stdinClosed = true
      cronScheduler.stop()
      await drainToOutput()
    } else {
      // ── 执行 + 输出（旧 runHeadlessStreaming 流式环 → 新引擎阻塞环 + 输出面）──
      if (webUserMessage && typeof inputPrompt === 'string') {
        if (sessionId !== webUserMessage.sessionId) throw new WebUserMessageError('web_user_message_session_unavailable')
        conversation.push(makeUserMessage(inputPrompt, webUserMessage.id))
        const transcript = await webUserMessage.save(conversation, inputPrompt, abortController.signal)
        if (options.turnActivityHistoryVersion === '1' && webTurn) {
          activityHistory = await startTurnActivityHistory(webTurn.binding, webUserMessage.id, transcript)
        }
        await structuredIO.write({
          type: 'user_message_saved',
          v: 1,
          session_id: sessionId,
          user_message_id: webUserMessage.id,
          ...(webTurn ? {
            workspace_id: webTurn.binding.workspace_id,
            turn_id: webTurn.binding.turn_id,
            run_id: webTurn.binding.run_id,
          } : {}),
        })
        abortController.signal.throwIfAborted()
      }
      if (reviewRequest && reviewEvidence) {
        if (bindReviewUserMessage && typeof inputPrompt === 'string') {
          abortController.signal.throwIfAborted()
          try {
            const reserved = await reserveWebUserMessage(randomUUID(),
              typeof options.resume === 'string' ? options.resume : undefined, reviewResumeIdentity)
            const id = reserved.id
            conversation.push(makeUserMessage(inputPrompt, id))
            const transcript = await reserved.save(conversation, inputPrompt, abortController.signal)
            reviewUserMessage = { id, verify: () => reserved.verify(transcript, inputPrompt) }
          } catch {
            abortController.signal.throwIfAborted()
            throw new Error('review_user_message_persist_failed')
          }
          abortController.signal.throwIfAborted()
        }
        const observed = readReviewFileHash(reviewEvidence.path)
        if (observed !== reviewRequest.expected_sha256) {
          await emitReviewReceipt(reviewReceipt(reviewRequest, observed === null ? 'failed' : 'stale', observed, observed))
          throw new Error('Review target changed before the model started')
        }
        loopResult = await reviewWriteScope.run(reviewEvidence, () => runTurn(conversation))
        await emitFinishedReview(loopResult.terminated && !loopResult.emptyTerminated &&
          !loopResult.deferred && !abortController.signal.aborted)
      } else {
        loopResult = await runTurn(conversation)
      }
      conversation = loopResult.messages
      turnSteer?.finish(abortController.signal.aborted
        ? 'turn_cancelled'
        : (loopResult.terminated && !loopResult.emptyTerminated) || loopResult.deferred
          ? 'turn_settled'
          : 'turn_failed')
      if (loopResult.deferred) {
        // ── AD-45 0.1.52 ②：defer 挂起（pre-hook 'defer' 裁定）──
        // 挂起 result（subtype 'deferred'，非常面 result）+ 干净退出：
        // 排队 prompt 不启动新回合（重评 = 下次 --resume 消费支）。
        const firstResult = await writeDeferredSuspendResult(
          loopResult.deferred,
          loopResult.turns,
          conversation,
        )
        switch (options.outputFormat) {
          case 'json': {
            if (options.verbose) {
              process.stdout.write(JSON.stringify(conversation) + '\n')
            } else {
              process.stdout.write(JSON.stringify(firstResult) + '\n')
            }
            break
          }
          case 'stream-json':
            // 逐消息已上流（writeMessage 支）
            break
          default: {
            process.stdout.write(
              String((firstResult as SdkResultLike).result ?? '') + '\n',
            )
            break
          }
        }
        queuedUserTurns.length = 0
        stdinClosed = true
      } else {
        const firstResult = await writeTurnOutputs(loopResult)

        // ── 输出三态 writer（旧仓 L820-860 逐字语义）──
        switch (options.outputFormat) {
          case 'json': {
            if (options.verbose) {
              // 全量消息数组（json + verbose 独需面；stream-json / text 只读终消息）
              process.stdout.write(JSON.stringify(conversation) + '\n')
            } else {
              process.stdout.write(JSON.stringify(firstResult) + '\n')
            }
            break
          }
          case 'stream-json':
            // 逐消息已上流（writeMessage 支）
            break
          default: {
            const result = firstResult as SdkResultLike
            switch (result.subtype) {
              case 'success':
                process.stdout.write(
                  result.result?.endsWith('\n')
                    ? (result.result as string)
                    : (result.result ?? '') + '\n',
                )
                break
              case 'error_during_execution':
                process.stdout.write(`Execution error`)
                break
              case 'error_max_turns':
                // f4 gate 打回修复①：缺省解析（非 "(undefined)" 字面）
                process.stdout.write(
                  `Error: Reached max turns (${String(options.maxTurns ?? DEFAULT_AGENT_LOOP_MAX_TURNS)})`,
                )
                break
              default:
                break
            }
          }
        }
      }
    }

    // ── stdin 多回合 drain + cron idle-wake 环（drain 站点 ③ = 环顶）──
    // 旧 run() "post-run recheck" 语义：回合执行期 / 等待期 fire 的 prompt
    // 均进顺序队列，环顶按序 drain；idle 等待等「pump 完成（stdin 关断）」
    // 或「cron fire 唤醒」（idle 期 fire 须即时 drain，旧 run() idle 支
    // 语义等价）。
    while (true) {
      while (queuedUserTurns.length > 0) {
        // drain 站点 ③：回合 drain 环顶 flush（进度先于 task_notification）
        await drainToOutput()
        const userText = queuedUserTurns.shift()!
        conversation.push(makeUserMessage(userText))
        loopResult = await runTurn(conversation)
        conversation = loopResult.messages
        const nextResult = await writeTurnOutputs(loopResult)
        if (options.outputFormat === 'json' || !options.outputFormat) {
          process.stdout.write(
            options.outputFormat === 'json'
              ? JSON.stringify(nextResult) + '\n'
              : ((nextResult as SdkResultLike).result ?? '') +
                (((nextResult as SdkResultLike).result ?? '').endsWith('\n')
                  ? ''
                  : '\n'),
          )
        }
      }
      if (stdinClosed) break
      await Promise.race([drainPump, waitIdle()])
    }

    // ── host 输入耗尽：cron 计时器关断（旧 L3781 inputClosed 支 stop 语义；
    //    1s timer 不拆会挂进程）+ drain 站点 ④（idle 前 flush，idle
    //    session_state_changed 事件先于阻塞下回合上流）──
    cronScheduler.stop()
    await drainToOutput()
    // 0.1.66 Q3-2 a1 R4：主回合 + stdin drain 完成后，进程退出前 drain 所有
    // pending 后台 agent（对标上游 -p 语义 = 不静默 kill fire-and-forget promise）。
    // SIGINT abort 时立即返回（用户中止，不再等）；单个 agent 失败不阻断（allSettled）。
    await drainPendingBackgroundAgents(abortController.signal)
    // 0.1.93 W-D-A f4 gate 打回修复②（2026-11-08）：headless 终态 graceful
    // shutdown in-process teammates——runner 为 fire-and-forget 循环，不
    // drain 则 keep-alive 轮询挂住进程退出（⑤ shutdown 残留根因）。
    // RED #3 改形（同日 f4 打回单）：旧「15s 超时放弃返回」fail-open 废除，
    // 改四段升级阶梯 graceful request → bounded wait → forced abort →
    // hard kill（见 inProcessTeammateTask.ts 头注）；组合根未接线
    //（SessionContextPort 缺席）或零 running teammate = 零开销跳过。
    {
      const sessionPort = getSessionContextPort()
      if (sessionPort) {
        // SessionSnapshot.tasks（shared TaskStateBase）↔ task 域 TaskStateBase
        // 双型结构适配（compose.ts setContext 窄视图 cast 同型先例）
        const drain = await gracefulShutdownInProcessTeammates({
          getAppState: () => sessionPort.get(),
          setAppState: f =>
            sessionPort.set(
              f as unknown as Parameters<typeof sessionPort.set>[0],
            ),
        } as unknown as Parameters<typeof gracefulShutdownInProcessTeammates>[0])
        teammateDrainRequested = drain.requested
        if (drain.requested > 0) {
          logForDebugging(
            `[headless] teammate shutdown ladder: requested=${drain.requested} drained=${drain.drained} forced=${drain.forced} hardTerminated=${drain.hardTerminated}`,
          )
        }
      }
    }
    // K3-B1（0.1.82，上游 300 对齐）：退出前触发 SessionEnd hooks（engine
    // 面，fail-open + 1.5s 预算）——后台命令/agent drain 完后、进程退出前
    // 最后收尾面；SIGINT abort unwind 也经此支（reason 同 TUI 正常退出）。
    await runHeadlessSessionEndHooks('prompt_input_exit')
  } catch (error) {
    if (cancelWindowOpen) {
      cancelWindowOpen = false
      firstTurnFinishedBeforeAbort = !abortController.signal.aborted
    }
    turnSteer?.finish(abortController.signal.aborted ? 'turn_cancelled' : 'turn_failed')
    cronScheduler.stop()
    if (reviewRequest && reviewEvidence && !reviewReceiptSent) {
      try {
        await emitFinishedReview(false)
      } catch {
        // The existing result path also handles an unavailable stdout peer.
      }
    }
    // #240（cli-debug P3）：基线行 ⑤ 运行错误（level=error 过级别门）
    logForDebugging(headlessErrorLine(error), { level: 'error' })
    // 旧仓错误 result 消息逐字面（error_during_execution + is_error +
    // 零值 usage 面；getInMemoryErrors 族裁登记——新仓 errorUtils 域缺席）
    // W-CE2-1：错误 result 写出前终态化 + flush 排队事件（绑定 running +
    // 终态 task_execution 族——错误支也保事件上流，禁队列死掉）。
    {
      const { finalizeTaskExecution } = await import('../engine')
      await finalizeTaskExecution('failed')
    }
    if (directAgents) {
      abortTurn()
      await directAgents.drain()
    }
    toolActivity?.finish()
    try {
      await drainToOutput()
    } catch {
      // 事件 flush 失败不掩盖错误 result 本体
    }
    try {
      await structuredIO.write({
        type: 'result',
        subtype: 'error_during_execution',
        duration_ms: 0,
        duration_api_ms: 0,
        is_error: true,
        num_turns: 0,
        stop_reason: null,
        // W-PRT-1 格 2（0.1.140）：schema 对齐两键 additive——modelUsage {}
        // 执行失败无消耗（0.1.120 钉 iv「无事件 = 无消耗」同族；钉 iv 源级
        // 断言 700 字窗禁小写用一词面——本注释避写该字面 = 零破直证）。
        // permission_denials = 变量引用真值形（permissionDenials 函数体级
        // 声明，catch 时点已定格，信息保真严格 ≥ []；审计建议 1 采，撤销
        // 出稿 [] 字面）。
        modelUsage: {},
        permission_denials: permissionDenials,
        session_id: sessionId,
        uuid: randomUUID(),
        // W-ALLOWLIST-1（工单 §3 结果协议 v1.2）：策略拒绝 = errors 恰单元素
        // ["policy_denied"]（禁 errors:[String(error)] 惯性带 raw message）；
        // 其余错误面逐字不变。文案本体安全（ModelPolicyDeniedError 零白名单/
        // 候选池/凭据/原始配置泄漏——文本模式安全原因同源）。
        errors: error instanceof ModelPolicyDeniedError ? ['policy_denied'] : [String(error)],
        // W-MODELCFG-1（0.1.148 候）：error_during_execution 站点同形 opt-in
        // additive（契约「including execution failure results that reach the
        // terminal result path」；无 assistant 消息 → observedRefs []，
        // fallback = store 未武装 'unknown'）。
        ...(options.modelMetadataVersion === 1
          ? { modelMetadata: buildModelExecutionMetadata([]) }
          : {}),
      } as unknown as StdoutMessage)
      if (!abortController.signal.aborted || firstTurnFinishedBeforeAbort) await webTurn?.finish('failed')
    } catch {
      // 错误 result 也写不出 → 继续关断
    }
    abortController.abort()
    // 0.1.93 W-D-A f4 RED #3（2026-11-08 打回单）：错误退出支同接线升级
    // 阶梯 drain——⑤「无孤儿循环」覆盖全部 headless 退出路径（错误支同样
    // 有 fire-and-forget 成员 keep-alive 挂进程的面）。
    {
      const sessionPort = getSessionContextPort()
      if (sessionPort) {
        try {
          const drain = await gracefulShutdownInProcessTeammates({
            getAppState: () => sessionPort.get(),
            setAppState: f =>
              sessionPort.set(
                f as unknown as Parameters<typeof sessionPort.set>[0],
              ),
          } as unknown as Parameters<typeof gracefulShutdownInProcessTeammates>[0])
          teammateDrainRequested = drain.requested
          if (drain.requested > 0) {
            logForDebugging(
              `[headless] teammate shutdown ladder (error path): requested=${drain.requested} drained=${drain.drained} forced=${drain.forced} hardTerminated=${drain.hardTerminated}`,
            )
          }
        } catch {
          // 错误支 drain 失败不遮蔽原错误——继续关断
          markCancelCleanupUnverified()
        }
      }
    }
    // K3-B1（0.1.82）：错误退出同样触发 SessionEnd hooks（TUI gracefulShutdown
    // 全 reason 覆盖的对齐；fail-open 不改写 exitCode）
    await runHeadlessSessionEndHooks('other')
    process.exitCode = terminating ? 143 : 1
  } finally {
    process.off('SIGTERM', terminateTurn)
    process.off('SIGINT', abortTurn)
    abortController.signal.removeEventListener('abort', cancelTurnControl)
    controlInput?.close()
    if (cancelEnabled || argvPromptEnabled) process.stdin.destroy()
    directAgents?.close()
    await activityHistory?.close()
  }
  // W-ALLOWLIST-1：实例门出口卸载（try/catch 两支公共尾；挂载点见快照点位
  // 注释。此后进程继续走 MCP 终结/debug sink——无推理通道，卸载安全）。
  if (modelPolicyGate) {
    getModelProvider().setModelPolicyGate(undefined)
  }
  // N9-debug：debug 面异步写队列等齐（防进程退出丢尾行；成功/错误支后位）
  // 0.1.93 W-D-A f4 RED #3：兜底退出旗标先记日志再落盘（flushDebugSink 前）。
  if (teammateDrainRequested > 0) {
    logForDebugging(
      `[headless] teammate lifecycle exit guard: forcing process exit after drain (requested=${teammateDrainRequested})`,
    )
  }
  // W-MCP-1 格 1（0.1.139）：headless 出口 MCP 终结序——run 汇流后（成功/
  // error_during_execution 两支公共尾）、teammate 强退块前、flushDebugSink
  // 前（closeAll 日志入 sink）。MCP child 三 pipe 未关 = 事件循环 handle
  // 钉住 → headless 正常完成不退（R7c/G7c exit=124 病根）；pending 态
  // in-flight child 经格 2 旁账在此统一回收。早期 setup-error 九枚
  // process.exit(1) 强退零事件循环依赖不扩（工单 §1 枚举显文）。
  // failsafe timer 仅罩 MCP 终结段：closeAll settle 后 clearTimeout
  // （try/finally 形）——无条件臂会以 t0+budget 的 forceExit(0) 抢先
  // teammate grace 定时 → exit code 掩蔽（W-D-A RED #3 不变量回归，禁面）；
  // 空面（N=0）不臂。budget = max(2000, 750×N)，N = 出口时 connected 数 +
  // pending 数（RED 实测 wall 校准回票显文）。
  {
    const mcpExitCount =
      mcpManager.list().filter(c => c.type === 'connected').length +
      mcpManager.getPendingServerNames().length
    if (mcpExitCount > 0) {
      markCancelCleanupUnverified()
      const mcpTeardownBudgetMs = Math.max(2_000, 750 * mcpExitCount)
      const mcpTeardownTimer = setTimeout(() => {
        logForDebugging(
          `[headless] MCP teardown failsafe: closeAll exceeded ${mcpTeardownBudgetMs}ms, forcing exit 0`,
        )
        process.exit(0)
      }, mcpTeardownBudgetMs)
      mcpTeardownTimer.unref()
      try {
        await mcpManager.closeAll()
      } finally {
        clearTimeout(mcpTeardownTimer)
      }
    }
  }
  await flushDebugSink()
  if (turnCancel?.requestId && !cancelCleanupUnverified && teammateDrainRequested === 0 &&
      !hasPendingBackgroundAgents() && turnCancel.isCurrentWorkspace()) {
    await webTurn?.finish({ requestId: turnCancel.requestId })
  }
  // 0.1.93 W-D-A f4 RED #3（2026-11-08 打回单）：组生命周期 headless 强制
  // 退出兜底——升级阶梯（graceful → forced abort → hard kill）把成员状态
  // 收进终态后，仍可能残留不响应 abort 的孤儿事件循环持有者（RED #3 直证
  // lead 进程 TEAM-OK 后 2h15m 不退出）；⑤ hard 判据「无孤儿循环」
  // fail-closed：有组 run 的 headless 终态不再依赖自然退出。有界 grace
  // 2s 让 abort 后的 runner 轮末收尾/微任务落盘，随后按 exitCode 收进程。
  if (teammateDrainRequested > 0) {
    await new Promise(resolve => setTimeout(resolve, 2_000))
    process.exit(process.exitCode ?? 0)
  }
}

// ── session 域 resume 面（旧 loadInitialMessages 核心支 + 裁登记）────

async function readResumedMessages(
  options: HeadlessOptions,
  requireReviewScope = false,
) {
  // 裁登记：sessionStartHooks 初始消息 / agent 恢复 / turnInterruptionState
  // = hooks 波 / 壳波前向接缝（登记不随迁）
  const {
    buildConversationChain,
    getProjectDir,
    getProjectsDir,
    getTranscriptPathForSession,
    loadTranscriptFile,
    MAX_TRANSCRIPT_READ_BYTES,
  } = await import('../engine')
  let filePath: string
  let resumedId: string | undefined
  if (typeof options.resume === 'string') {
    resumedId = options.resume
    filePath = options.resume.endsWith('.jsonl')
      ? options.resume
      : getTranscriptPathForSession(options.resume)
  } else {
    // --continue：最新 session 枚举（S-C4 回填，S-C3 前向接缝核销）：
    // project 目录 mtime 最新 .jsonl = 最近会话（纯 fs stat，不解析内容）；
    // 无会话 / 目录缺失 → 全新会话（旧语义：continue 无会话 = fresh）。
    const latestId = await findLatestSessionId(
      getProjectDir(getSessionEnv().getOriginalCwd()),
    )
    if (!latestId) {
      logForDebugging(
        '[headless] --continue without a prior session; starting fresh',
      )
      return undefined
    }
    resumedId = latestId
    filePath = getTranscriptPathForSession(latestId)
  }
  let scopedResume: { workspace: string; identity: Stats } | undefined
  const userMessageId = options.webUserMessageId?.toLowerCase()
  if (userMessageId || requireReviewScope) {
    const workspace = await realpath(getSessionEnv().getOriginalCwd())
    const projects = await realpath(getProjectsDir())
    const directory = join(projects, basename(dirname(filePath)))
    if (workspace !== await realpath(process.cwd()) || !(await lstat(directory)).isDirectory() ||
        directory !== await realpath(dirname(filePath))) {
      throw new Error('scoped_session_unavailable')
    }
    filePath = join(directory, basename(filePath))
    const identity = await lstat(filePath)
    if (!identity.isFile()) throw new Error('scoped_session_unavailable')
    scopedResume = { workspace, identity }
  }
  let duplicateUserMessageId = false
  const loaded = await loadTranscriptFile(filePath, scopedResume ? {
    maxBytes: MAX_TRANSCRIPT_READ_BYTES,
    expectIno: scopedResume.identity.ino,
    precompactSkip: 'force-full',
    completeRecordsOnly: requireReviewScope,
    onEntryUuid: userMessageId ? uuid => {
      if (uuid.toLowerCase() === userMessageId) duplicateUserMessageId = true
    } : undefined,
  } : undefined)
  const leafUuid = [...loaded.leafUuids].pop()
  const leafMessage = leafUuid ? loaded.messages.get(leafUuid) : undefined
  if (!leafMessage) {
    if (scopedResume) throw new Error('scoped_session_unavailable')
    return undefined
  }
  const chain = buildConversationChain(loaded.messages, leafMessage)
  // AD-45 缺口#2 修（0.1.54，prod lane r3 打回）：挂起 marker 以「叶 assistant 的
  // child」形态落盘，叶计算排除 system 叶 + 单向 parent 走链 → 结构性排除出链 →
  // findDeferredToolUseState 恒 undefined → 重评支生产不可达。装载面回捞（见
  // recoverDeferredToolUseMarkers 头注）：把未解决 marker 插回 parent 之后；无 marker
  // 正常会话 = 原链零改动（零回归约束 3）。
  const conversation = recoverDeferredToolUseMarkers(loaded.messages, chain)
  if (scopedResume) {
    const rows = conversation.filter(row => row.type === 'user' || row.type === 'assistant' ||
      (row.type === 'system' && row.subtype === 'deferred_tool_use'))
    const current = await lstat(filePath)
    const previous = scopedResume.identity
    if (!rows.some(row => row.type === 'user' || row.type === 'assistant') ||
        current.dev !== previous.dev || current.ino !== previous.ino ||
        current.size !== previous.size || current.mtimeMs !== previous.mtimeMs) {
      throw new Error('scoped_session_unavailable')
    }
    const checkedCwds = new Set<string>()
    for (const row of rows) {
      if (row.sessionId !== resumedId || row.isSidechain || row.teamName || row.agentId || !isAbsolute(row.cwd ?? '')) {
        throw new Error('scoped_session_unavailable')
      }
      if (checkedCwds.has(row.cwd)) continue
      const subpath = relative(scopedResume.workspace, await realpath(row.cwd))
      if (subpath === '..' || subpath.startsWith(`..${sep}`) || isAbsolute(subpath)) {
        throw new Error('scoped_session_unavailable')
      }
      checkedCwds.add(row.cwd)
    }
  }
  if (duplicateUserMessageId) throw new WebUserMessageError('duplicate_web_user_message_id')
  return { conversation, resumedId, filePath, scopedResume }
}

async function loadResumedMessages(
  options: HeadlessOptions,
  snapshot?: Awaited<ReturnType<typeof readResumedMessages>>,
): Promise<Message[]> {
  const loaded = snapshot ?? await readResumedMessages(options)
  if (!loaded) return []
  const { conversation, resumedId, filePath, scopedResume } = loaded
  if (scopedResume) {
    const current = await lstat(filePath)
    const previous = scopedResume.identity
    if (filePath !== await realpath(filePath) || current.dev !== previous.dev || current.ino !== previous.ino ||
        current.size !== previous.size || current.mtimeMs !== previous.mtimeMs) {
      throw new Error('scoped_session_unavailable')
    }
  }
  const { processResumedConversation } = await import('../engine')
  // P0-B（0405 core-2）：headless 车道 session ID 采纳缺失——不调 switchSession 时
  // 转录写入新 session 文件，--resume 多轮契约断（r2 session_id 漂移：0405 checkpoint
  // r2=ok 但 id 失配 FAIL；2026-10-01 复现 r1 d4aaa9ea… → r2 e0b1d950…）。
  // engine processResumedConversation = E-wave-end 组合根前向接缝调用点（TUI 走
  // sessionRestore.ts 变体，headless 一直未接线）：switchSession(resumedId) +
  // resetSessionFilePointer（转录写指针回挂被 resume 文件）+ 元数据恢复。
  // forkSession（W-ISS-C C2 格 5，#14，0.1.136）：--fork-session 在场 =
  // engine fork 分支（fresh startup session ID + contentReplacements 播种 +
  // 元数据恢复剥 worktreeSession/goal）；缺席 = false 原行为（switchSession
  // + resetSessionFilePointer）。文件缺失/空转录走上方 early-return，
  // 行为不变（fresh session，优雅降级）。
  await processResumedConversation(
    {
      // 边界类型差（shared Message.timestamp: string|number vs engine session
      // Message.timestamp: string）：restore 仅透传 messages（非 fork 分支不消费），
      // 按目标签名回注
      messages: conversation as unknown as Parameters<
        typeof processResumedConversation
      >[0]['messages'],
      sessionId: resumedId,
    },
    // W-D1-RIDER（0.1.158 候）：fork 形 sessionIdOverride = --session-id
    // 预派 id（engine fork 分支采纳 + 转录播种；缺席 = fresh-id fork 现役
    // 零动锚 R-T01/R-T06——本调用点两 lane 原恒传 resumedId=父 id，fork
    // 分支原不消费故无害；新增 forced-id 采纳后必须分义，否则 switch 到
    // 父 id = fork 写穿父转录）；非 fork 形 = resumedId（resume 语义零变）。
    {
      forkSession: options.forkSession ?? false,
      sessionIdOverride:
        options.forkSession === true ? options.customSessionId : resumedId,
    },
  )
  return conversation as unknown as Message[]
}

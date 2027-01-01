/**
 * engine/tools/agent 门面（§8.25 E-2 T-5b AgentTool 核心）。
 *
 * 落盘：AgentTool（一等 Tool）+ runAgent（复用 queryAgentLoop）+ spawn 深度门 +
 * 工具面解析 + 终态收集 + 兜底 general-purpose 定义。T-5c 补 loadAgentsDir /
 * builtInAgents / forkSubagent；T-5d 补 coordinator 提示词。
 */
export { AgentTool, describeDirectBackgroundAgent } from './AgentTool'
// 0.1.93 W-D-A（f4 批复五(a)）：spawn 触发点 seam（组合根接线面；PRT-2）
export {
  setTeammateSpawnTrigger,
  resetTeammateSpawnTrigger,
  requireTeammateSpawnTrigger,
  type TeammateSpawnTrigger,
  type TeammateSpawnTriggerConfig,
  type TeammateSpawnTriggerResult,
} from './teammateSpawnPort'
export { runAgent, runAsyncAgentLifecycle, wrapPermissionGateForBackground, type RunAgentArgs, type RunAgentResult, type RunAsyncAgentLifecycleArgs } from './runAgent'
export {
  GENERAL_PURPOSE_AGENT,
  isBuiltInAgent,
  isCustomAgent,
  type AgentDefinition,
} from './agentDefinition'
export { getBuiltInAgents } from './builtInAgents'
export {
  parseAgentFromMarkdown,
  getActiveAgentsFromList,
  loadAgentDefinitions,
  type InjectedAgentFile,
} from './loadAgentsDir'
export {
  isForkSubagentEnabled,
  FORK_AGENT,
  buildForkedMessages,
  buildChildMessage,
  isInForkChild,
  buildWorktreeNotice,
  FORK_SUBAGENT_TYPE,
  FORK_BOILERPLATE_TAG,
  FORK_DIRECTIVE_PREFIX,
} from './forkSubagent'
export {
  computeChildSpawnDepth,
  filterToolsForAgent,
  resolveAgentTools,
  countToolUses,
  finalizeAgentTool,
  type AgentToolResult,
  type ResolvedAgentTools,
} from './agentToolUtils'
export { AGENT_TOOL_NAME, MAX_WORKER_SPAWN_DEPTH } from './constants'
export { getPrompt, formatAgentLine } from './prompt'
// 0.1.66 Q3-2 a1：后台 agent promise 追踪器（R4 drain 面）
export {
  trackBackgroundAgent,
  drainPendingBackgroundAgents,
  hasPendingBackgroundAgents,
  resetBackgroundAgentTracker,
} from './backgroundTracker'

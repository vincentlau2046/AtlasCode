/**
 * engine/tasks 门面（§8.56 S-D2 依赖闭包层，STR-1 显式名块——无通配
 * re-export；任务列表 disk JSON 存储域 + Todo 型面，Task 四件套 +
 * TodoWrite 消费面）。
 *
 * 裁面/类型面 delta 登记见 tasks.ts + todoTypes.ts 头注（zod→TS 型
 * 转录 / lockfile namespace 面 / 3 参 jsonStringify / getTeamsDir 域内本地
 * / uniq 域内本地 / shared 门面重指 / getAgentStatuses 团队文件读面
 * 归 shell·swarm 波等）。
 */
export {
  setLeaderTeamName,
  clearLeaderTeamName,
  onTasksUpdated,
  notifyTasksUpdated,
  TASK_STATUSES,
  isTaskStatus,
  type Task,
  type TaskStatus,
  resetTaskList,
  isTodoV2Enabled,
  getTaskListId,
  sanitizePathComponent,
  getTasksDir,
  getTaskPath,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  listTasks,
  // W-P40-2 AC-07：CLI 写面 revision 计数器 + CAS 动词（工单 v1.0
  // @05563dae 必改 1——写侧独立命名空间计数器，D5 digest 双面并存）。
  readTaskListRevision,
  createTaskWithRevision,
  updateTaskWithRevision,
  type CreateTaskWithRevisionResult,
  // W-P40-4 C5-(i)：create CAS 冲突形（'conflict' 判别 union 支）。
  type CreateTaskRevisionConflict,
  type UpdateTaskWithRevisionOutcome,
  // C 桶 ③ shell·swarm 波 S-E2d 扩面：TeamCreate call 面（任务列表目录
  // 创建，resetTaskList 后位）首消费者
  ensureTasksDir,
  blockTask,
  type ClaimTaskResult,
  type ClaimTaskOptions,
  claimTask,
  type TeamMember,
  type AgentStatus,
  getAgentStatuses,
  type UnassignTasksResult,
  unassignTeammateTasks,
  DEFAULT_TASKS_MODE_TASK_LIST_ID,
} from './tasks'
// W-TASKSNAPSHOT-1 切片2/3：task_snapshot 事件发射面 + opt-in 状态
//（print.ts runHeadless 消费；发射器 = tasksUpdated 总线订阅 + sdkEventQueue）
export {
  emitTaskSnapshotEvent,
  ensureTaskSnapshotEventSubscription,
  hasUnsafeTaskDomain,
  resetTaskSnapshotEmitterForTesting,
} from './snapshotEmitter'
export {
  isTaskSnapshotEventsEnabled,
  setTaskSnapshotEventsEnabled,
} from './snapshotState'
// W-CE2-1：task_execution 引擎腿（绑定即认领 + 执行记录 + 事件族）
export {
  bindTaskExecution,
  emitTaskExecutionEvent,
  finalizeTaskExecution,
  setTaskExecutionEventsEnabled,
} from './execution.js'
export type { TodoStatus, TodoItem, TodoList } from './todoTypes'

/**
 * task_execution 引擎腿（W-CE2-1 v1.1 @bc493cb9——契约卡 §一冻结六项 + 两钉
 * + §〇 §0 重核回执 argv 冻结；schema v1 = docs/2026-12-23-ce2-task-execution-schema-v1.md）。
 *
 * 面：绑定即认领（bindTaskExecution = 现役 claimTask 列锁内核 + expectedRevision
 * CAS options 增列，零第二套任务调度器）+ 执行记录落盘（$CONFIG/tasks/{列键}/
 * executions/{execution_id}.json，tmp+rename 原子替换）+ 事件族发射
 * （enqueueSdkEvent 通道，task_snapshot 先例同形）+ 查询记录读取面
 * （tasksExecutionsCore 经此消费，宿主禁直读——形制钉 (a)）。
 *
 * 显文（审计登记 a）：execution 终态**禁自动写 task status**——finalize 仅
 * 更新执行记录与发射事件；revision_after = 观测值非联动值；任务状态迁移
 * 仍仅显式 TaskUpdate。
 * 显文（审计登记 b）：executions/ 子目录与 tasks list 读核零交互——
 * listRead readdir `.json` 过滤天然排除子目录；本目录只增 executions/
 * 单层，不改任务文件布局。
 */
import { readdir, readFile, writeFile, rename, mkdir } from 'fs/promises'
import { join } from 'path'
import { enqueueSdkEvent } from '../coordinator/tasks/sdkEventQueue.js'
import {
  claimTask,
  getTasksDir,
  readTaskListRevision,
  sanitizePathComponent,
} from './tasks.js'

export const TASK_EXECUTION_VERSION = 1

/** uuid 八段 hex 形（案 A fail-closed 钉——宿主生成 id 的唯一合法形）。 */
export function isValidUuidForm(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  )
}

export type TaskExecutionRecord = {
  v: 1
  executionId: string
  taskId: string
  taskListId: string
  cwdRealpath: string
  owner: string
  status: 'running' | 'completed' | 'failed'
  turnId: string
  /** 执行侧 session id（W45-CB CB0-2 additive optional——bind 时捕获落盘；
   *  投影时注入否决：查询为异进程，getSessionId() 是查询方 session，注入即
   *  误归属。旧形记录无此键，投影随缺席省略 = 字节面不破）。 */
  sessionId?: string
  sequence: number
  createdAt: string
  updatedAt: string
  result?: { final_status: 'completed' | 'failed'; revision_after: number }
  interactive?: {
    outcome?: 'completed' | 'failed' | 'interrupted'
    /** Fixed TUI diagnostic code. Never stores provider or tool error text. */
    failureReason?: 'start_failed' | 'deferred_tool' | 'empty_response' | 'turn_limit' | 'turn_error'
  }
}

export type BindTaskExecutionRequest = {
  executionId: string
  taskId: string
  expectedRevision: number
  turnId: string
  /** 宿主保证的 cwd realpath（print.ts 传 realpath(process.cwd())；缺省 = 列键）。 */
  cwdRealpath?: string
  /** 执行侧 session id（W45-CB CB0-2——print.ts bind 站点传
   *  getSessionEnv().getSessionId()（惰性捕获恒可得，fresh run 即终态 id）；
   *  重绑路径 req ?? existing 保持。additive optional，旧调用面零改动。） */
  sessionId?: string
}

export type BindTaskExecutionOutcome =
  | { ok: true; record: TaskExecutionRecord }
  | {
      ok: false
      reason:
        | 'task_not_found'
        | 'already_claimed'
        | 'already_resolved'
        | 'blocked'
        | 'revision_conflict'
    }

export function getExecutionsDir(taskListId: string): string {
  return join(getTasksDir(taskListId), 'executions')
}

function getExecutionRecordPath(taskListId: string, executionId: string): string {
  return join(getExecutionsDir(taskListId), `${sanitizePathComponent(executionId)}.json`)
}

/** 执行记录读（缺席 = undefined；损坏 = 抛——查询面 corrupt_record fail-closed 消费）。 */
export async function readExecutionRecord(
  taskListId: string,
  executionId: string,
): Promise<TaskExecutionRecord | undefined> {
  let raw: string
  try {
    raw = await readFile(getExecutionRecordPath(taskListId, executionId), 'utf-8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw e
  }
  return parseExecutionRecord(raw)
}

function parseExecutionRecord(raw: string): TaskExecutionRecord {
  const parsed = JSON.parse(raw) as Record<string, unknown>
  if (
    parsed['v'] !== 1 ||
    typeof parsed['executionId'] !== 'string' ||
    typeof parsed['taskId'] !== 'string' ||
    typeof parsed['taskListId'] !== 'string' ||
    typeof parsed['owner'] !== 'string' ||
    typeof parsed['status'] !== 'string' ||
    typeof parsed['sequence'] !== 'number'
  ) {
    throw new Error('corrupt execution record shape')
  }
  return parsed as unknown as TaskExecutionRecord
}

/** 执行记录原子写（列计数器 tmp+rename 同族）。 */
async function writeExecutionRecord(
  taskListId: string,
  record: TaskExecutionRecord,
): Promise<void> {
  const dir = getExecutionsDir(taskListId)
  await mkdir(dir, { recursive: true })
  const path = getExecutionRecordPath(taskListId, record.executionId)
  const tmpPath = `${path}.tmp`
  await writeFile(tmpPath, JSON.stringify(record))
  await rename(tmpPath, path)
}

/** Interactive execution records share storage and projection with headless v1 records. */
export async function writeInteractiveExecutionRecord(storageId: string, record: TaskExecutionRecord): Promise<void> {
  await writeExecutionRecord(storageId, record)
}

/** 执行记录列表（created_at 升序，同毫秒按 execution_id 定序；损坏 fail-closed 抛）。 */
export async function listExecutionRecords(
  taskListId: string,
): Promise<TaskExecutionRecord[]> {
  const dir = getExecutionsDir(taskListId)
  let entries: string[]
  try {
    entries = await readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
  const records: TaskExecutionRecord[] = []
  for (const entry of entries) {
    if (!entry.endsWith('.json')) continue
    records.push(parseExecutionRecord(await readFile(join(dir, entry), 'utf-8')))
  }
  return records.sort((a, b) => {
    const byTime = a.createdAt.localeCompare(b.createdAt)
    return byTime !== 0 ? byTime : a.executionId.localeCompare(b.executionId)
  })
}

/** 绑定即认领（列锁内 claimTask + CAS；同 owner 重入幂等——重绑/重连路径）。 */
export async function bindTaskExecution(
  taskListId: string,
  req: BindTaskExecutionRequest,
): Promise<BindTaskExecutionOutcome> {
  const claim = await claimTask(taskListId, req.taskId, req.executionId, {
    expectedRevision: req.expectedRevision,
  })
  if (!claim.success) {
    return {
      ok: false,
      reason:
        claim.reason === 'agent_busy' ? 'already_claimed' : claim.reason!,
    }
  }
  const now = new Date().toISOString()
  const existing = await readExecutionRecord(taskListId, req.executionId)
  const record: TaskExecutionRecord = {
    v: 1,
    executionId: req.executionId,
    taskId: req.taskId,
    taskListId,
    cwdRealpath: req.cwdRealpath ?? existing?.cwdRealpath ?? '',
    owner: req.executionId,
    status: 'running',
    turnId: req.turnId,
    ...(req.sessionId !== undefined || existing?.sessionId !== undefined
      ? { sessionId: req.sessionId ?? existing?.sessionId }
      : {}),
    sequence: existing?.sequence ?? 0,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await writeExecutionRecord(taskListId, record)
  active = { taskListId, record }
  return { ok: true, record }
}

// ── 事件族（emitTaskExecutionEvent / finalizeTaskExecution；发射通道 =
// enqueueSdkEvent headless 门 + print.ts drainToOutput 站点，task_snapshot
// 先例同形；旗标缺席 = 零发射零副作用——CE2-12 腿）。

type ActiveExecution = {
  taskListId: string
  record: TaskExecutionRecord
}

let active: ActiveExecution | undefined
let eventsEnabled = false

export function isTaskExecutionEventsEnabled(): boolean {
  return eventsEnabled
}

export function setTaskExecutionEventsEnabled(enabled: boolean): void {
  eventsEnabled = enabled
}

/** 测试/新进程复位（模块级 active + 事件开关对称面——resetTaskSnapshotEmitterForTesting 先例）。 */
export function resetTaskExecutionForTesting(): void {
  active = undefined
  eventsEnabled = false
}

async function advanceSequence(status: 'running' | 'completed' | 'failed', turnId: string): Promise<number> {
  if (!active) return 0
  const now = new Date().toISOString()
  active.record = {
    ...active.record,
    status,
    turnId,
    sequence: active.record.sequence + 1,
    updatedAt: now,
  }
  await writeExecutionRecord(active.taskListId, active.record)
  return active.record.sequence
}

/** 回合事件发射（turn_id 逐字回带案 A；sequence 单调持久）。 */
export async function emitTaskExecutionEvent(
  status: 'running' | 'completed' | 'failed',
  turnId: string,
): Promise<void> {
  if (!eventsEnabled || !active) return
  const sequence = await advanceSequence(status, turnId)
  enqueueSdkEvent({
    type: 'system',
    subtype: 'task_execution',
    v: TASK_EXECUTION_VERSION,
    execution_id: active.record.executionId,
    turn_id: turnId,
    sequence,
    status,
    ts: new Date().toISOString(),
  })
}

/**
 * 终态化（终态回执四字段 + task_execution_result 事件）。
 * 审计登记 a：**零 task store 写**——任务状态迁移仍仅显式 TaskUpdate；
 * revision_after = 观测值非联动值。
 */
export async function finalizeTaskExecution(
  finalStatus: 'completed' | 'failed',
): Promise<void> {
  if (!eventsEnabled || !active) return
  const revisionAfter = await readTaskListRevision(active.taskListId)
  await advanceSequence(finalStatus, active.record.turnId)
  active.record = {
    ...active.record,
    result: { final_status: finalStatus, revision_after: revisionAfter },
  }
  await writeExecutionRecord(active.taskListId, active.record)
  enqueueSdkEvent({
    type: 'system',
    subtype: 'task_execution_result',
    v: TASK_EXECUTION_VERSION,
    execution_id: active.record.executionId,
    task_id: active.record.taskId,
    final_status: finalStatus,
    revision_after: revisionAfter,
  })
}

/** 查询面投影（tasksExecutionsCore 消费——snake_case wire 形，schema §4）。 */
export function projectExecutionRecord(record: TaskExecutionRecord): Record<string, unknown> {
  return {
    v: record.v,
    execution_id: record.executionId,
    task_id: record.taskId,
    task_list_id: record.taskListId,
    cwd_realpath: record.cwdRealpath,
    owner: record.owner,
    status: record.status,
    turn_id: record.turnId,
    ...(record.sessionId !== undefined ? { session_id: record.sessionId } : {}),
    sequence: record.sequence,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
    ...(record.result !== undefined ? { result: record.result } : {}),
  }
}

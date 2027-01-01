import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import { getSessionId } from 'src/bootstrap'
import { listExecutionRecords, readExecutionRecord, writeInteractiveExecutionRecord, type AgentLoopResult, type TaskExecutionRecord } from 'src/engine'
import {
  claimInteractiveTask, getTaskListId, notifyTasksUpdated, sanitizePathComponent, settleInteractiveTask,
} from '../../kernel/utils/tasks.js'

export type TaskTurnRequest = {
  listId: string
  taskId: string
  sessionId: string
  cwd: string
  revision: number
  subject: string
  description: string
}

type TaskTurnOutcome = 'completed' | 'failed' | 'interrupted'
type TaskTurnFailure = NonNullable<TaskExecutionRecord['interactive']>['failureReason']

const liveExecutions = new Set<string>()

export function resolveTaskTurnConclusion(
  result: Pick<AgentLoopResult, 'terminated' | 'emptyTerminated' | 'deferred'> | undefined,
  interrupted: boolean,
  errored: boolean,
): { outcome: TaskTurnOutcome; failureReason?: TaskTurnFailure } {
  if (interrupted) return { outcome: 'interrupted' }
  if (result?.deferred) return { outcome: 'failed', failureReason: 'deferred_tool' }
  if (result?.emptyTerminated) return { outcome: 'failed', failureReason: 'empty_response' }
  if (result?.terminated) return { outcome: 'completed' }
  if (result) return { outcome: 'failed', failureReason: 'turn_limit' }
  return errored ? { outcome: 'failed', failureReason: 'turn_error' } : { outcome: 'failed' }
}

async function finishRecordedTurn(
  record: TaskExecutionRecord,
  outcome: TaskTurnOutcome,
  failureReason?: TaskTurnFailure,
): Promise<void> {
  const storageId = sanitizePathComponent(record.taskListId)
  try {
    await settleInteractiveTask(record.taskListId, record.taskId, record.executionId, async revision => {
      const saved = await readExecutionRecord(storageId, record.executionId)
      if (!saved?.interactive || saved.sessionId !== record.sessionId || saved.turnId !== record.turnId ||
          saved.taskListId !== record.taskListId || saved.taskId !== record.taskId || saved.owner !== record.owner) {
        throw new Error('Execution record is missing or belongs to another task.')
      }
      if (saved.status !== 'running') return
      const status = outcome === 'completed' ? 'completed' : 'failed'
      await writeInteractiveExecutionRecord(storageId, {
        ...saved,
        status,
        interactive: { outcome, ...(outcome === 'failed' && failureReason !== undefined ? { failureReason } : {}) },
        sequence: saved.sequence + 1,
        updatedAt: new Date().toISOString(),
        result: { final_status: status, revision_after: revision },
      })
    })
  } finally {
    liveExecutions.delete(record.executionId)
    notifyTasksUpdated()
  }
}

export async function startTaskTurn(request: TaskTurnRequest) {
  const cwd = await realpath(process.cwd())
  if (request.sessionId !== getSessionId() || request.listId !== getTaskListId() || request.cwd !== cwd) {
    throw new Error('Session or task list changed. Reopen /tasklist.')
  }
  const executionId = randomUUID()
  const time = new Date().toISOString()
  const record: TaskExecutionRecord = {
    v: 1, executionId, taskId: request.taskId, taskListId: request.listId,
    cwdRealpath: cwd, owner: executionId, status: 'running', turnId: randomUUID(),
    sessionId: request.sessionId, sequence: 0, createdAt: time, updatedAt: time, interactive: {},
  }
  let recorded = false
  try {
    const task = await claimInteractiveTask(request.listId, request.taskId, executionId, request.revision, async current => {
      if (request.sessionId !== getSessionId() || request.listId !== getTaskListId() || cwd !== await realpath(process.cwd())) {
        throw new Error('Session or task list changed. Reopen /tasklist.')
      }
      if (request.subject !== current.subject || request.description !== current.description) {
        throw new Error('Task changed. Review it again.')
      }
      await writeInteractiveExecutionRecord(sanitizePathComponent(request.listId), record)
      recorded = true
    })
    liveExecutions.add(executionId)
    return {
      task,
      finish: (outcome: TaskTurnOutcome, failureReason?: TaskTurnFailure) => finishRecordedTurn(record, outcome, failureReason),
    }
  } catch (error) {
    if (recorded) {
      try {
        await finishRecordedTurn(record, 'failed', 'start_failed')
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], `Task #${request.taskId} could not start and its execution needs verification.`)
      }
    }
    throw error
  }
}

export async function listInteractiveTaskTurns(listId: string): Promise<TaskExecutionRecord[]> {
  const records = await listExecutionRecords(sanitizePathComponent(listId))
  return records.filter(record => record.taskListId === listId && record.interactive)
}

export function isLiveTaskTurn(record: TaskExecutionRecord): boolean {
  return liveExecutions.has(record.executionId)
}

export async function releaseFinishedTaskTurn(listId: string, taskId: string, executionId: string): Promise<void> {
  const record = await readExecutionRecord(sanitizePathComponent(listId), executionId)
  if (!record?.interactive?.outcome || record.status === 'running' || record.taskListId !== listId || record.taskId !== taskId) {
    throw new Error('This claim has no verified execution result.')
  }
  await finishRecordedTurn(record, record.interactive.outcome)
}

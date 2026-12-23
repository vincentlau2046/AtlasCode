/**
 * taskExecutionLaunch — headless `--task-execution-*` 旗标族解析/校验核
 * （W-CE2-1 v1.1 @bc493cb9 §〇 §0 重核回执 argv 冻结：五旗标**同现同缺**，
 * 部分在场 = usage 拒；uuid 八段 hex 形 fail-closed（案 A 钉）；版本 = 1 唯一
 * 支持值；stream-json 强制；expected_revision = 正 safe integer）。
 *
 * 纯函数零副作用（print.ts runHeadless 启动期校验段消费；单测直驱）。
 */
import { isValidUuidForm } from '../../engine/tasks/execution.js'

export type TaskExecutionLaunchRequest = {
  version: 1
  executionId: string
  taskId: string
  expectedRevision: number
  turnId: string
}

export type TaskExecutionLaunchOptions = {
  taskExecutionVersion?: number
  taskExecutionId?: string
  taskExecutionTaskId?: string
  taskExecutionExpectedRevision?: number
  taskExecutionTurnId?: string
  outputFormat?: string
}

export type ParsedTaskExecutionLaunch =
  | { ok: true; req?: TaskExecutionLaunchRequest }
  | { ok: false; reason: string }

export function parseTaskExecutionLaunchFlags(
  options: TaskExecutionLaunchOptions,
): ParsedTaskExecutionLaunch {
  const {
    taskExecutionVersion: version,
    taskExecutionId: executionId,
    taskExecutionTaskId: taskId,
    taskExecutionExpectedRevision: expectedRevision,
    taskExecutionTurnId: turnId,
    outputFormat,
  } = options
  const anyPresent =
    version !== undefined ||
    executionId !== undefined ||
    taskId !== undefined ||
    expectedRevision !== undefined ||
    turnId !== undefined
  // 全缺 = 旗标面零触（照常启动，零执行绑定语义）。
  if (!anyPresent) return { ok: true }
  if (version === undefined) {
    return { ok: false, reason: '--task-execution-* binding flags require --task-execution-version' }
  }
  if (version !== 1) {
    return { ok: false, reason: `unsupported --task-execution-version '${version}' (supported: 1)` }
  }
  if (
    executionId === undefined ||
    taskId === undefined ||
    expectedRevision === undefined ||
    turnId === undefined
  ) {
    return {
      ok: false,
      reason:
        '--task-execution-version requires --task-execution-id, --task-execution-task-id, --task-execution-expected-revision and --task-execution-turn-id together',
    }
  }
  if (outputFormat !== 'stream-json') {
    return { ok: false, reason: '--task-execution-version requires --output-format stream-json' }
  }
  if (!isValidUuidForm(executionId)) {
    return { ok: false, reason: '--task-execution-id must be a uuid' }
  }
  if (!isValidUuidForm(turnId)) {
    return { ok: false, reason: '--task-execution-turn-id must be a uuid' }
  }
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision <= 0
  ) {
    return { ok: false, reason: '--task-execution-expected-revision must be a positive integer' }
  }
  if (taskId === '') {
    return { ok: false, reason: '--task-execution-task-id must not be empty' }
  }
  return {
    ok: true,
    req: { version: 1, executionId, taskId, expectedRevision, turnId },
  }
}

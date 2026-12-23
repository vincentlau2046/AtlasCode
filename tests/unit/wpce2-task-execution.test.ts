/**
 * wpce2-task-execution — W-CE2-1 引擎腿 `task_execution_version=1` 判别单测
 * （契约卡 v1.1 @bc493cb9 §一冻结六项+两钉 + §〇 §0 重核回执 argv 冻结 +
 * schema v1 docs/2026-12-23-ce2-task-execution-schema-v1.md）。
 *
 * 腿映射：CE2-1 uuid 形校验（案 A fail-closed 钉）/ CE2-2 claimTask CAS
 * expectedRevision（409 钉 b 同源）/ CE2-3 绑定即认领 owner=execution_id /
 * CE2-4 revision_conflict 409 / CE2-5 teammate 域互斥双向（AC-6）/
 * CE2-6 同 execution 重绑幂等（重连续跑）/ CE2-7 reason 传播（not_found /
 * blocked）/ CE2-8 终态禁自动写 task status（审计登记 a——状态迁移仅显式
 * TaskUpdate；revision_after=观测值非联动值）/ CE2-9 事件族形状+turn_id 逐字
 * 回带+sequence 单调 / CE2-10 终态回执四字段（AC-7）/ CE2-11 sequence 跨进程
 * 持久（重连游标）/ CE2-12 旗标缺席 = 事件零发射 / CE2-13 executions/ 子目录
 * 与 tasks list 读核零交互（审计登记 b 回归腿）/ CE2-14~15 查询面 parse 禁形
 * 族 / CE2-16~17 查询面 run（not_found / corrupt fail-closed / trust 同门 /
 * virgin 空列自然形）/ CE2-18 rc 出口 / CE2-19 launch 旗标配对+形校验（argv
 * 五旗标同现同缺，§〇 冻结）。
 *
 * 零网络零真网关——ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；trust 文件经 deps
 * 注入（wp40w6 同形）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  claimTask,
  createTaskWithRevision,
  getTasksDir,
  readTaskListRevision,
} from '../../src/engine/tasks/tasks.js'
import { readProjectTaskList } from '../../src/engine/tasks/listRead.js'
import {
  bindTaskExecution,
  emitTaskExecutionEvent,
  finalizeTaskExecution,
  getExecutionsDir,
  isValidUuidForm,
  listExecutionRecords,
  readExecutionRecord,
  resetTaskExecutionForTesting,
  setTaskExecutionEventsEnabled,
} from '../../src/engine/tasks/execution.js'
import { drainSdkEvents } from '../../src/engine/coordinator/tasks/sdkEventQueue.js'
import {
  parseTasksExecutionsArgs,
  reportTasksExecutionsOutcome,
  runTasksExecutionsGet,
  runTasksExecutionsList,
  TASKS_EXECUTIONS_USAGE,
} from '../../src/cli/handlers/tasksExecutionsCore'
import { parseTaskExecutionLaunchFlags } from '../../src/cli/handlers/taskExecutionLaunch'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore.js'
import {
  resetHooksBootstrapEnv,
  setHooksBootstrapEnv,
} from '../../src/hooks/bootstrap-env'
import { setIsInteractive } from '../../src/bootstrap/index.js'

const UUID_A = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const UUID_B = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e'
const UUID_C = 'c3d4e5f6-a7b8-4c9d-8e0f-2a3b4c5d6e7f'

let configDir: string
let trustFile: string
let workspace: string
let workspaceB: string
let prevConfigDir: string | undefined

beforeEach(() => {
  configDir = mkdtempSync(join(tmpdir(), 'ce2-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspace = mkdtempSync(join(tmpdir(), 'ce2-ws-'))
  workspaceB = mkdtempSync(join(tmpdir(), 'ce2-ws-b-'))
  prevConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  setHooksBootstrapEnv({
    getSessionId: () => 'test-headless',
    getCwd: () => workspace,
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
  setTaskExecutionEventsEnabled(true)
  // sdkEventQueue 发射门（enqueueSdkEvent headless 门）——非交互态真体置位
  setIsInteractive(false)
})

afterEach(() => {
  resetTaskExecutionForTesting()
  setIsInteractive(true)
  resetHooksBootstrapEnv()
  if (prevConfigDir === undefined) {
    delete process.env.ATLAS_CONFIG_DIR
  } else {
    process.env.ATLAS_CONFIG_DIR = prevConfigDir
  }
  rmSync(configDir, { recursive: true, force: true })
  rmSync(workspace, { recursive: true, force: true })
  rmSync(workspaceB, { recursive: true, force: true })
})

/** trust 经 deps 注入（wp40w6 同形——getGlobalClaudeFile memoized 禁真全局面）。 */
function seedTrust(cwd: string): { file: string } {
  const key = resolveProjectConfigKey(cwd)
  let projects: Record<string, unknown> = {}
  try {
    projects = (JSON.parse(readFileSync(trustFile, 'utf-8')) as { projects?: Record<string, unknown> }).projects ?? {}
  } catch {
    projects = {}
  }
  writeFileSync(
    trustFile,
    JSON.stringify({ projects: { ...projects, [key]: { hasTrustDialogAccepted: true } } }),
  )
  return { file: trustFile }
}

function trustDeps(): { file: string } {
  return { file: trustFile }
}

async function seedTask(
  subject: string,
): Promise<{ id: string; revision: number }> {
  seedTrust(workspace)
  const key = resolveProjectConfigKey(workspace)
  // CAS expected = 当前计数器（同列多任务 seed 场景——写事件已推进计数）
  const r = await createTaskWithRevision(
    key,
    { subject, description: '', status: 'pending', blocks: [], blockedBy: [] },
    await readTaskListRevision(key),
  )
  if ('conflict' in r) throw new Error(`seedTask conflict: ${JSON.stringify(r)}`)
  return { id: r.id, revision: r.revision }
}

describe('CE2-1 uuid 形校验（案 A fail-closed 钉）', () => {
  test('标准 uuid 八段 hex 通过；非形拒', () => {
    expect(isValidUuidForm(UUID_A)).toBe(true)
    expect(isValidUuidForm('6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe(true)
    expect(isValidUuidForm('not-a-uuid')).toBe(false)
    expect(isValidUuidForm('')).toBe(false)
    expect(isValidUuidForm('a1b2c3d4e5f64a7b8c9d0e1f2a3b4c5d')).toBe(false)
    expect(isValidUuidForm('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5')).toBe(false)
    expect(isValidUuidForm('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5g')).toBe(false)
  })
})

describe('CE2-2 claimTask CAS expectedRevision（409 钉 b 同源）', () => {
  test('expected 匹配 → success + choke bump；mismatch → revision_conflict；缺席 = 既有行为零变', async () => {
    const t = await seedTask('cas-target')
    // 匹配支：expected = 当前 revision
    const ok = await claimTask(resolveProjectConfigKey(workspace), t.id, 'agent-x', {
      expectedRevision: t.revision,
    })
    expect(ok.success).toBe(true)
    const revAfter = await readTaskListRevision(resolveProjectConfigKey(workspace))
    expect(revAfter).toBe(t.revision + 1)
    // mismatch 支：expected = 陈旧值
    const stale = await claimTask(resolveProjectConfigKey(workspace), t.id, 'agent-y', {
      expectedRevision: t.revision,
    })
    expect(stale.success).toBe(false)
    expect(stale.reason).toBe('revision_conflict')
    // 缺席支：既有语义零变（无 CAS 门）——同 claimant 重入放行
    const legacy = await claimTask(resolveProjectConfigKey(workspace), t.id, 'agent-x')
    expect(legacy.success).toBe(true)
  })
})

describe('CE2-3~6 绑定即认领', () => {
  test('CE2-3 成功：owner=execution_id 落列 + 执行记录 v:1 全字段 + status running（AC-1 引擎侧核）', async () => {
    const t = await seedTask('bind-target')
    const out = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    expect(out.ok).toBe(true)
    if (out.ok !== true) return
    expect(out.record.owner).toBe(UUID_A)
    expect(out.record.status).toBe('running')
    expect(out.record.v).toBe(1)
    expect(out.record.executionId).toBe(UUID_A)
    expect(out.record.taskId).toBe(t.id)
    expect(out.record.turnId).toBe(UUID_B)
    // 落列核：store 内 owner 已置
    const read = await readExecutionRecord(resolveProjectConfigKey(workspace), UUID_A)
    expect(read?.owner).toBe(UUID_A)
    // 记录路径 = $CONFIG/tasks/{列键}/executions/{execution_id}.json
    const dir = getExecutionsDir(resolveProjectConfigKey(workspace))
    expect(readdirSync(dir).sort()).toEqual([`${UUID_A}.json`])
  })

  test('CE2-4 陈旧 expected_revision → revision_conflict（409 钉 b，正常路径）', async () => {
    const t = await seedTask('conflict-target')
    const out = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision + 5,
      turnId: UUID_B,
    })
    expect(out).toEqual({ ok: false, reason: 'revision_conflict' })
    // 零副作用：记录未创建、owner 未置
    expect(readExecutionRecord(resolveProjectConfigKey(workspace), UUID_A)).resolves.toBeUndefined()
  })

  test('CE2-5 teammate 域互斥双向（AC-6）：execution 绑定拒 teammate 持有；teammate 跳过 execution owner', async () => {
    const t = await seedTask('mutex-target')
    // 正向：teammate 先持 → bind fail-closed already_claimed
    await claimTask(resolveProjectConfigKey(workspace), t.id, 'teammate-runner-1')
    const bindOut = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: (await readTaskListRevision(resolveProjectConfigKey(workspace))),
      turnId: UUID_B,
    })
    expect(bindOut).toEqual({ ok: false, reason: 'already_claimed' })
    // 反向：execution 先持 → teammate claimTask already_claimed
    const t2 = await seedTask('mutex-target-2')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t2.id,
      expectedRevision: t2.revision,
      turnId: UUID_B,
    })
    const teammateClaim = await claimTask(resolveProjectConfigKey(workspace), t2.id, 'teammate-runner-1')
    expect(teammateClaim.success).toBe(false)
    expect(teammateClaim.reason).toBe('already_claimed')
  })

  test('CE2-6 同 execution 重绑幂等：新 turn_id + 新 expected（当前值）→ success，记录保留 sequence 续跑', async () => {
    const t = await seedTask('rebind-target')
    const first = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    expect(first.ok).toBe(true)
    if (first.ok !== true) return
    await emitTaskExecutionEvent('running', UUID_B)
    const seqOnDisk = (await readExecutionRecord(resolveProjectConfigKey(workspace), UUID_A))!
      .sequence
    expect(seqOnDisk).toBe(1)
    const cur = await readTaskListRevision(resolveProjectConfigKey(workspace))
    const second = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: cur,
      turnId: UUID_C,
    })
    expect(second.ok).toBe(true)
    if (second.ok !== true) return
    expect(second.record.turnId).toBe(UUID_C)
    // sequence 持记录（CE2-11 同源）：重绑不清零
    expect(second.record.sequence).toBe(seqOnDisk)
  })

  test('CE2-7 reason 传播：task_not_found / blocked', async () => {
    const out = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: '9999',
      expectedRevision: 0,
      turnId: UUID_B,
    })
    expect(out).toEqual({ ok: false, reason: 'task_not_found' })
    // blocked 支：owner 判定先于 blocked（claimTask 判据序）——以 execution
    // 本人先持任务，再挂未解依赖 → bind 走到 blocked 支
    const a = await seedTask('dep-a')
    const b = await seedTask('dep-b')
    await claimTask(resolveProjectConfigKey(workspace), b.id, UUID_A)
    const { updateTaskWithRevision } = await import('../../src/engine/tasks/tasks.js')
    await updateTaskWithRevision(
      resolveProjectConfigKey(workspace),
      b.id,
      { blockedBy: [a.id] },
      await readTaskListRevision(resolveProjectConfigKey(workspace)),
    )
    const out2 = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: b.id,
      expectedRevision: await readTaskListRevision(resolveProjectConfigKey(workspace)),
      turnId: UUID_B,
    })
    expect(out2).toEqual({ ok: false, reason: 'blocked' })
  })
})

describe('CE2-8~12 事件族与终态', () => {
  test('CE2-8 终态禁自动写 task status（审计登记 a）：任务状态零联动 + revision 零推进', async () => {
    const t = await seedTask('no-linkage-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    const revBefore = await readTaskListRevision(resolveProjectConfigKey(workspace))
    drainSdkEvents() // 清 running 事件
    await finalizeTaskExecution('completed')
    // 观测：任务文件 owner/status 零变（仍是 open + owner=execution_id——
    // 状态迁移仅显式 TaskUpdate；引擎终态零写）
    const raw = readFileSync(
      join(getTasksDir(resolveProjectConfigKey(workspace)), `${t.id}.json`),
      'utf-8',
    )
    const task = JSON.parse(raw) as { status: string; owner: string }
    expect(task.status).not.toBe('completed')
    expect(task.owner).toBe(UUID_A)
    const revAfter = await readTaskListRevision(resolveProjectConfigKey(workspace))
    expect(revAfter).toBe(revBefore)
  })

  test('CE2-9 事件族形状 + turn_id 逐字回带 + sequence 从 1 单调（AC-3）', async () => {
    const t = await seedTask('event-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    drainSdkEvents()
    await emitTaskExecutionEvent('running', UUID_B)
    await emitTaskExecutionEvent('completed', UUID_B)
    const events = drainSdkEvents().filter(e => (e as { subtype?: string }).subtype === 'task_execution')
    expect(events.length).toBe(2)
    const first = events[0] as Record<string, unknown>
    const second = events[1] as Record<string, unknown>
    expect(first.subtype).toBe('task_execution')
    expect(first.type).toBe('system')
    expect(first.v).toBe(1)
    expect(first.execution_id).toBe(UUID_A)
    expect(first.turn_id).toBe(UUID_B) // 逐字回带
    expect(first.status).toBe('running')
    expect(first.sequence).toBe(1)
    expect(typeof first.ts).toBe('string')
    expect(second.sequence).toBe(2)
    expect(second.status).toBe('completed')
  })

  test('CE2-10 终态回执四字段 {execution_id, task_id, final_status, revision_after}（AC-7）', async () => {
    const t = await seedTask('receipt-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    drainSdkEvents()
    await finalizeTaskExecution('failed')
    const resultEvents = drainSdkEvents().filter(
      e => (e as { subtype?: string }).subtype === 'task_execution_result',
    )
    expect(resultEvents.length).toBe(1)
    const ev = resultEvents[0] as Record<string, unknown>
    expect(ev.execution_id).toBe(UUID_A)
    expect(ev.task_id).toBe(t.id)
    expect(ev.final_status).toBe('failed')
    expect(typeof ev.revision_after).toBe('number')
    expect(ev.v).toBe(1)
    // 记录终态化
    const record = await readExecutionRecord(resolveProjectConfigKey(workspace), UUID_A)
    expect(record?.status).toBe('failed')
    expect(record?.result).toEqual({
      final_status: 'failed',
      revision_after: ev.revision_after,
    })
  })

  test('CE2-11 sequence 跨进程持久：重绑后发射 sequence 续跑不重置（重连游标去重基座）', async () => {
    const t = await seedTask('seq-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    await emitTaskExecutionEvent('running', UUID_B)
    await emitTaskExecutionEvent('completed', UUID_B)
    // 模拟新进程：状态复位后重绑（记录在盘）
    resetTaskExecutionForTesting()
    setTaskExecutionEventsEnabled(true)
    const cur = await readTaskListRevision(resolveProjectConfigKey(workspace))
    const reb = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: cur,
      turnId: UUID_C,
    })
    expect(reb.ok).toBe(true)
    drainSdkEvents()
    await emitTaskExecutionEvent('running', UUID_C)
    const events = drainSdkEvents().filter(e => (e as { subtype?: string }).subtype === 'task_execution')
    expect((events[0] as Record<string, unknown>).sequence).toBe(3)
    expect((events[0] as Record<string, unknown>).turn_id).toBe(UUID_C)
  })

  test('CE2-12 旗标缺席（事件未启用）= 发射零副作用', async () => {
    setTaskExecutionEventsEnabled(false)
    const t = await seedTask('disabled-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    drainSdkEvents()
    await emitTaskExecutionEvent('running', UUID_B)
    await finalizeTaskExecution('completed')
    const events = drainSdkEvents().filter(
      e => (e as { subtype?: string }).subtype?.startsWith('task_execution'),
    )
    expect(events.length).toBe(0)
  })
})

describe('CE2-13 executions/ 子目录与 tasks list 读核零交互（审计登记 b）', () => {
  test('执行记录在档 → tasks list 项目列读零污染（count/revision/一致性全不变）', async () => {
    const t = await seedTask('zero-interact-target')
    const before = await readProjectTaskList(resolveProjectConfigKey(workspace))
    expect(before.kind).toBe('result')
    if (before.kind !== 'result') return
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    await emitTaskExecutionEvent('running', UUID_B)
    await finalizeTaskExecution('completed')
    const after = await readProjectTaskList(resolveProjectConfigKey(workspace))
    expect(after.kind).toBe('result')
    if (after.kind !== 'result') return
    // revision：bind 的 claim 本身是写事件（计数 +1 属预期）；emit/finalize
    // 零写任务店 → 读核 revision 稳定在 bind 后值（显文 a 零联动）
    const revAfterBind = await readTaskListRevision(resolveProjectConfigKey(workspace))
    expect(after.revision).toBe(revAfterBind)
    expect(after.tasks.length).toBe(before.tasks.length)
    expect(after.tasks[0]!.task_id).toBe(t.id)
    // listExecutionRecords 读 executions/ 独立面
    const records = await listExecutionRecords(resolveProjectConfigKey(workspace))
    expect(records.length).toBe(1)
    expect(records[0]!.executionId).toBe(UUID_A)
  })
})

describe('CE2-14~15 查询面 parse（D6 rc2 禁形族）', () => {
  test('CE2-14 get 形：合法/缺 --json/缺 contract/错版本/位置参数数/未知旗标/--cwd 值消费', () => {
    expect(parseTasksExecutionsArgs(['executions', 'get', UUID_A, '--json', '--version-contract', '1'])).toEqual({
      ok: true,
      verb: 'get',
      executionId: UUID_A,
      cwd: process.cwd(),
    })
    expect(parseTasksExecutionsArgs(['executions', 'get', UUID_A, '--version-contract', '1']).ok).toBe(false)
    expect(parseTasksExecutionsArgs(['executions', 'get', UUID_A, '--json']).ok).toBe(false)
    expect(parseTasksExecutionsArgs(['executions', 'get', UUID_A, '--json', '--version-contract', '2']).ok).toBe(false)
    expect(parseTasksExecutionsArgs(['executions', 'get', '--json', '--version-contract', '1']).ok).toBe(false)
    expect(
      parseTasksExecutionsArgs(['executions', 'get', UUID_A, 'extra', '--json', '--version-contract', '1']).ok,
    ).toBe(false)
    expect(parseTasksExecutionsArgs(['executions', 'get', UUID_A, '--json', '--write', '--version-contract', '1']).ok).toBe(false)
    const withCwd = parseTasksExecutionsArgs([
      'executions', 'get', UUID_A, '--json', '--version-contract', '1', '--cwd', workspace,
    ])
    expect(withCwd).toEqual({ ok: true, verb: 'get', executionId: UUID_A, cwd: workspace })
    expect(TASKS_EXECUTIONS_USAGE.startsWith('usage: atlas tasks executions')).toBe(true)
  })

  test('CE2-15 list 形：合法/位置参数拒/verb 拒', () => {
    expect(parseTasksExecutionsArgs(['executions', 'list', '--json', '--version-contract', '1'])).toEqual({
      ok: true,
      verb: 'list',
      cwd: process.cwd(),
    })
    expect(parseTasksExecutionsArgs(['executions', 'list', UUID_A, '--json', '--version-contract', '1']).ok).toBe(false)
    expect(parseTasksExecutionsArgs(['executions', 'upsert', '--json', '--version-contract', '1']).ok).toBe(false)
    expect(parseTasksExecutionsArgs([]).ok).toBe(false)
  })
})

describe('CE2-16~18 查询面 run + rc 出口', () => {
  test('CE2-16 get：virgin not_found / 在档回执 {v:1,execution} / 损坏记录 fail-closed / trust 同门', async () => {
    // virgin（trust 已 seed，列空 → 记录缺席）
    seedTrust(workspace)
    const virgin = await runTasksExecutionsGet({ cwd: workspace, executionId: UUID_A }, trustDeps())
    expect(virgin).toMatchObject({ ok: false, code: 'not_found' })
    // 在档
    const t = await seedTask('query-target')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    const ok = await runTasksExecutionsGet({ cwd: workspace, executionId: UUID_A }, trustDeps())
    expect(ok.ok).toBe(true)
    if (ok.ok === true) {
      expect(ok.receipt.v).toBe(1)
      expect((ok.receipt.execution as Record<string, unknown>).execution_id).toBe(UUID_A)
    }
    // 损坏记录 fail-closed
    writeFileSync(
      join(getExecutionsDir(resolveProjectConfigKey(workspace)), 'corrupt.json'),
      '{not json',
    )
    const corrupt = await runTasksExecutionsGet({ cwd: workspace, executionId: 'corrupt' }, trustDeps())
    expect(corrupt).toMatchObject({ ok: false, code: 'corrupt_record' })
    // trust 同门：workspaceB 未在 trust 文件 → scope_denied
    const untrusted = await runTasksExecutionsGet(
      { cwd: workspaceB, executionId: UUID_A },
      trustDeps(),
    )
    expect(untrusted).toMatchObject({ ok: false, code: 'scope_denied' })
  })

  test('CE2-17 list：virgin 空列自然形 {v:1,executions:[]} / 在档按 created_at 升序', async () => {
    seedTrust(workspace)
    const virgin = await runTasksExecutionsList({ cwd: workspace }, trustDeps())
    expect(virgin).toEqual({ ok: true, receipt: { v: 1, executions: [] } })
    const t1 = await seedTask('list-target-a')
    const t2 = await seedTask('list-target-b')
    const bindA = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t1.id,
      // t2 seed 已推进计数——CAS expected 取当前值
      expectedRevision: await readTaskListRevision(resolveProjectConfigKey(workspace)),
      turnId: UUID_B,
    })
    expect(bindA.ok).toBe(true)
    const bindC = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_C,
      taskId: t2.id,
      // t1 bind 已推进计数——CAS expected 取当前值
      expectedRevision: await readTaskListRevision(resolveProjectConfigKey(workspace)),
      turnId: UUID_B,
    })
    expect(bindC).toEqual({ ok: true, record: expect.objectContaining({ executionId: UUID_C }) })
    const ok = await runTasksExecutionsList({ cwd: workspace }, trustDeps())
    expect(ok.ok).toBe(true)
    if (ok.ok === true) {
      const list = ok.receipt.executions as Array<Record<string, unknown>>
      expect(list.length).toBe(2)
      expect(list.map(r => r.execution_id)).toEqual([UUID_A, UUID_C])
    }
  })

  test('CE2-18 rc 出口：ok → rc0 恰一行 JSON；业务失败 → {v:1,error} rc0', () => {
    const lines: string[] = []
    const rc1 = reportTasksExecutionsOutcome(
      { ok: true, receipt: { v: 1, executions: [] } },
      { stdout: l => lines.push(l), stderr: () => {} },
    )
    expect(rc1).toBe(0)
    expect(lines).toEqual([JSON.stringify({ v: 1, executions: [] })])
    const rc2 = reportTasksExecutionsOutcome(
      { ok: false, code: 'not_found' },
      { stdout: l => lines.push(l), stderr: () => {} },
    )
    expect(rc2).toBe(0)
    expect(lines[1]).toBe(JSON.stringify({ v: 1, error: 'not_found' }))
  })
})

describe('CE2-19 launch 旗标配对+形校验（argv 五旗标同现同缺，§〇 冻结）', () => {
  const base = {
    taskExecutionVersion: 1,
    taskExecutionId: UUID_A,
    taskExecutionTaskId: '1',
    taskExecutionExpectedRevision: 3,
    taskExecutionTurnId: UUID_B,
    outputFormat: 'stream-json',
  }
  test('全五在场 + stream-json → ok 请求形', () => {
    const out = parseTaskExecutionLaunchFlags(base)
    expect(out).toEqual({
      ok: true,
      req: {
        version: 1,
        executionId: UUID_A,
        taskId: '1',
        expectedRevision: 3,
        turnId: UUID_B,
      },
    })
  })
  test('版本非 1 / 缺 stream-json / 部分在场 / 非 uuid / 非正整数 → 拒（fail-closed 形）', () => {
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionVersion: 2 }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, outputFormat: 'text' }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionTurnId: undefined }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionId: undefined }).ok).toBe(false)
    expect(
      parseTaskExecutionLaunchFlags({ ...base, taskExecutionVersion: undefined, taskExecutionId: undefined, taskExecutionTaskId: undefined, taskExecutionExpectedRevision: undefined, taskExecutionTurnId: undefined }).ok,
    ).toBe(true) // 全缺 = 旗标面零触（照常启动）
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionId: 'not-uuid' }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionTurnId: 'also-not' }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionExpectedRevision: 0 }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionExpectedRevision: -1 }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionExpectedRevision: 1.5 }).ok).toBe(false)
    expect(parseTaskExecutionLaunchFlags({ ...base, taskExecutionTaskId: '' }).ok).toBe(false)
  })
})

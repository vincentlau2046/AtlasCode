/**
 * W-P40-4 Task 写面契约钉形——choke 全写者 bump + create CAS + 列契约腿
 * （工单 v1.2 @ccd55759 §7 终裁 + SDD @52ede2d3 §3–§5；T-14–T17 + R-1~R-9）。
 *
 * 腿面：
 *   R-1~R-6  engine choke 逐写者 bump 腿（create/update/claim 双路/级联/
 *            blocks/unassign——写即 bump 零 diff 门，D3）
 *   R-7/R-8  kernel（TUI 面）choke 腿 + drift 检测器（义务 a：同目录
 *            双副本读/写/损坏 fail-closed 对齐）
 *   R-9      updateTaskWithRevision no-op 支零写事件不 bump（AC-07 幂等
 *            腿回归——与 choke 无条件写 bump 同构非矛盾，禁修形）
 *   T-14     两列隔离（CLI 项目列 ↔ 宿主会话列互不可见）
 *   T-15     CLI×engine 交叉写 CAS（choke 后 engine 写必进计数——RED 取证
 *            形：choke 改造前本腿应红）
 *   T-16     create 重放 CAS（回执丢失重放 → revision_conflict；并发同名
 *            合法新建两项——T-16 后半腿诚实承担形）
 *   T-17     拒写会话列禁形（--session-id = unknown flag argparse 拒绝）
 *
 * 零网络零真网关——ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；Hook 面注入缝
 * （CLI 腿 headless bootstrap 同 AC-07 形）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  blockTask,
  claimTask,
  createTask,
  createTaskWithRevision,
  deleteTask,
  getTasksDir,
  listTasks,
  readTaskListRevision,
  unassignTeammateTasks,
  updateTask,
  updateTaskWithRevision,
} from '../../src/engine/tasks/tasks.js'
import {
  claimTask as kernelClaimTask,
  createTask as kernelCreateTask,
  getTasksDir as kernelGetTasksDir,
  readTaskListRevision as kernelReadTaskListRevision,
  updateTask as kernelUpdateTask,
} from '../../src/kernel/utils/tasks.js'
import {
  parseTasksWriteArgs,
  runTasksCreate,
  runTasksUpdate,
} from '../../src/cli/handlers/tasksWriteCore'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore.js'
import {
  resetHooksBootstrapEnv,
  setHooksBootstrapEnv,
} from '../../src/hooks/bootstrap-env'

let configDir: string
let trustFile: string
let workspaceA: string
let prevConfigDir: string | undefined

beforeEach(() => {
  configDir = mkdtempSync(join(tmpdir(), 'w4-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspaceA = mkdtempSync(join(tmpdir(), 'w4-ws-'))
  prevConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  setHooksBootstrapEnv({
    getSessionId: () => 'test-headless',
    getCwd: () => process.cwd(),
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
})

afterEach(() => {
  resetHooksBootstrapEnv()
  if (prevConfigDir === undefined) {
    delete process.env.ATLAS_CONFIG_DIR
  } else {
    process.env.ATLAS_CONFIG_DIR = prevConfigDir
  }
  rmSync(configDir, { recursive: true, force: true })
  rmSync(workspaceA, { recursive: true, force: true })
})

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
  // trust 文件经 deps 注入（AC-07 同形——getGlobalClaudeFile memoized，
  // 禁真全局配置面）
  return { file: trustFile }
}

let listSeq = 0
function freshListId(prefix: string): string {
  listSeq++
  return `${prefix}-${listSeq}-${Date.now()}`
}

function makeTaskData(subject: string) {
  return {
    subject,
    description: '',
    status: 'pending' as const,
    blocks: [] as string[],
    blockedBy: [] as string[],
  }
}

describe('W-P40-4 choke：engine 侧逐写者 bump 腿（R-1~R-6）', () => {
  test('R-1 createTask 写即 bump（零 diff 门）', async () => {
    const id = freshListId('r1')
    expect(await readTaskListRevision(id)).toBe(0)
    await createTask(id, makeTaskData('a'))
    expect(await readTaskListRevision(id)).toBe(1)
    await createTask(id, makeTaskData('b'))
    expect(await readTaskListRevision(id)).toBe(2)
  })

  test('R-2 updateTask 写即 bump（含语义 no-op 覆写——D3 写事件计数）', async () => {
    const id = freshListId('r2')
    const taskId = await createTask(id, makeTaskData('a'))
    const before = await readTaskListRevision(id)
    // 同值覆写（语义 no-op）仍 bump——「列被写过」诚实进计数。
    await updateTask(id, taskId, { status: 'pending' })
    expect(await readTaskListRevision(id)).toBe(before + 1)
    await updateTask(id, taskId, { status: 'completed' })
    expect(await readTaskListRevision(id)).toBe(before + 2)
  })

  test('R-3 claimTask 双路 bump（plain 列锁形 + busyCheck L2 unsafe 形）', async () => {
    const idA = freshListId('r3a')
    const idB = freshListId('r3b')
    const tidA = await createTask(idA, makeTaskData('a'))
    const tidB = await createTask(idB, makeTaskData('b'))
    const beforeA = await readTaskListRevision(idA)
    const plain = await claimTask(idA, tidA, 'agent-1')
    expect(plain.success).toBe(true)
    expect(await readTaskListRevision(idA)).toBe(beforeA + 1)
    const beforeB = await readTaskListRevision(idB)
    const busy = await claimTask(idB, tidB, 'agent-2', { checkAgentBusy: true })
    expect(busy.success).toBe(true)
    expect(await readTaskListRevision(idB)).toBe(beforeB + 1)
  })

  test('R-4 deleteTask：主任务 unlink 不 bump + 级联清理 updateTask 每次 bump', async () => {
    const id = freshListId('r4')
    const a = await createTask(id, makeTaskData('a'))
    const b = await createTask(id, makeTaskData('b'))
    await blockTask(id, a, b) // a blocks b
    const before = await readTaskListRevision(id)
    await deleteTask(id, b) // unlink b（不 bump）+ 级联清 a.blocks（+1）
    expect(await readTaskListRevision(id)).toBe(before + 1)
    const remaining = await listTasks(id)
    expect(remaining.map(t => t.id).sort()).toEqual([a].sort())
    expect(remaining[0]!.blocks).toEqual([])
  })

  test('R-5 blockTask 双方向写各 bump（共 +2）', async () => {
    const id = freshListId('r5')
    const a = await createTask(id, makeTaskData('a'))
    const b = await createTask(id, makeTaskData('b'))
    const before = await readTaskListRevision(id)
    expect(await blockTask(id, a, b)).toBe(true)
    expect(await readTaskListRevision(id)).toBe(before + 2)
  })

  test('R-6 unassignTeammateTasks 每 unassign bump', async () => {
    const id = freshListId('r6')
    const a = await createTask(id, makeTaskData('a'))
    const b = await createTask(id, makeTaskData('b'))
    await updateTask(id, a, { owner: 'tm-1' })
    await updateTask(id, b, { owner: 'tm-1' })
    const before = await readTaskListRevision(id)
    const result = await unassignTeammateTasks(id, 'tm-1', 'TM One', 'shutdown')
    expect(result.unassignedTasks.map(t => t.id).sort()).toEqual([a, b].sort())
    expect(await readTaskListRevision(id)).toBe(before + 2)
  })
})

describe('W-P40-4 choke：kernel 侧 + drift 检测器（R-7/R-8，义务 a）', () => {
  test('R-7 kernel createTask/updateTask bump（TUI 面 choke）', async () => {
    const id = freshListId('r7')
    expect(await kernelReadTaskListRevision(id)).toBe(0)
    const tid = await kernelCreateTask(id, makeTaskData('a'))
    expect(await kernelReadTaskListRevision(id)).toBe(1)
    await kernelUpdateTask(id, tid, { status: 'completed' })
    expect(await kernelReadTaskListRevision(id)).toBe(2)
  })

  test('R-8 kernel claimTask 双路 bump（plain + busyCheck）', async () => {
    const idA = freshListId('r8a')
    const idB = freshListId('r8b')
    const tidA = await kernelCreateTask(idA, makeTaskData('a'))
    const tidB = await kernelCreateTask(idB, makeTaskData('b'))
    const beforeA = await kernelReadTaskListRevision(idA)
    const plain = await kernelClaimTask(idA, tidA, 'agent-1')
    expect(plain.success).toBe(true)
    expect(await kernelReadTaskListRevision(idA)).toBe(beforeA + 1)
    const beforeB = await kernelReadTaskListRevision(idB)
    const busy = await kernelClaimTask(idB, tidB, 'agent-2', { checkAgentBusy: true })
    expect(busy.success).toBe(true)
    expect(await kernelReadTaskListRevision(idB)).toBe(beforeB + 1)
  })

  test('drift 检测器：同目录双副本读/写/损坏 fail-closed 对齐（sanitize 恒等键同列）', async () => {
    const id = freshListId('drift')
    // 同列性：engine 与 kernel 对 sanitize 恒等键解析到同一目录。
    expect(kernelGetTasksDir(id)).toBe(getTasksDir(id))
    // 跨副本读对齐（缺席 = 双 0）
    expect(await kernelReadTaskListRevision(id)).toBe(
      await readTaskListRevision(id),
    )
    // engine 写 → kernel 读同值（同 .revision 文件）
    await createTask(id, makeTaskData('a'))
    expect(await kernelReadTaskListRevision(id)).toBe(1)
    // kernel 写 → engine 读同值
    const tid = await kernelCreateTask(id, makeTaskData('b'))
    await kernelUpdateTask(id, tid, { status: 'completed' })
    expect(await readTaskListRevision(id)).toBe(3)
    // 损坏 fail-closed 对齐（双副本同抛——禁 0 回退）
    const revPath = join(getTasksDir(id), '.revision')
    writeFileSync(revPath, 'not-a-number')
    await expect(readTaskListRevision(id)).rejects.toThrow(/corrupt/)
    await expect(kernelReadTaskListRevision(id)).rejects.toThrow(/corrupt/)
  })
})

describe('W-P40-4：R-9 幂等零写事件 + CLI×engine 交叉写 CAS（T-15）', () => {
  test('R-9 updateTaskWithRevision no-op 支零写事件不 bump（AC-07 幂等腿回归）', async () => {
    const id = freshListId('r9')
    const created = await createTaskWithRevision(id, makeTaskData('a'))
    if (!('id' in created)) throw new Error('unexpected conflict')
    const before = await readTaskListRevision(id)
    const outcome = await updateTaskWithRevision(
      id,
      created.id,
      { status: 'pending' }, // 已是 pending = 目标态已达
      created.revision,
    )
    expect(outcome.ok).toBe(true)
    if (outcome.ok) {
      expect(outcome.changed).toBe(false)
      expect(outcome.revision).toBe(before)
    }
    expect(await readTaskListRevision(id)).toBe(before)
  })

  test('T-15 CLI×engine 交叉写：engine choke 写进计数 → CLI 陈旧 expected 必 conflict', async () => {
    const deps = seedTrust(workspaceA)
    const base = {
      cwd: workspaceA,
      subject: 'x',
      expectedRevision: 0,
    } as const
    // CLI create（expected 0 = 首列）→ rev 1
    const c1 = await runTasksCreate({ ...base, subject: 'first' }, deps)
    expect(c1.ok).toBe(true)
    const projectKey = resolveProjectConfigKey(workspaceA)
    // engine 侧裸写（taskUpdateTool:332 同款 choke 路径）——choke 后必 bump
    const engineTasks = await listTasks(projectKey)
    const staleExpected = (c1.ok && 'revision' in c1.receipt ? (c1.receipt.revision as number) : 0)
    await updateTask(projectKey, engineTasks[0]!.id, { description: 'engine touched' })
    // CLI update 携陈旧 expected → 冲突（choke 前此腿红：engine 写不进计数）
    const outcome = await runTasksUpdate({
      cwd: workspaceA,
      taskId: engineTasks[0]!.id,
      expectedRevision: staleExpected,
      description: 'cli after engine',
    }, deps)
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) {
      expect(outcome.code).toBe('revision_conflict')
      expect(outcome.currentRevision).toBe(staleExpected + 1)
    }
  })
})

describe('W-P40-4：create 重放 CAS（T-16）+ 列契约禁形/隔离（T-14/T-17）', () => {
  test('T-16 create 重放：回执丢失重放 → revision_conflict；fresh expected 重试 → 两项并存', async () => {
    const deps = seedTrust(workspaceA)
    // 首建（expected 0）→ ok
    const first = await runTasksCreate({ cwd: workspaceA, subject: 'same-subject', expectedRevision: 0 }, deps)
    expect(first.ok).toBe(true)
    // 回执丢失重放（同 expected 0）→ conflict（零写入零 bump）
    const replay = await runTasksCreate({ cwd: workspaceA, subject: 'same-subject', expectedRevision: 0 }, deps)
    expect(replay.ok).toBe(false)
    if (!replay.ok) {
      expect(replay.code).toBe('revision_conflict')
      expect(replay.currentRevision).toBe(1)
    }
    // 禁自动重试红线：客户端以冲突回执 current_revision 手动重试 → 合法
    // 第二个同名任务（并发同名合法新建不可分辨——T-16 后半腿诚实承担）
    const second = await runTasksCreate({ cwd: workspaceA, subject: 'same-subject', expectedRevision: 1 }, deps)
    expect(second.ok).toBe(true)
    const projectKey = resolveProjectConfigKey(workspaceA)
    const tasks = await listTasks(projectKey)
    expect(tasks.filter(t => t.subject === 'same-subject')).toHaveLength(2)
  })

  test('T-16 create parse：缺 --expected-revision = invalid（D4 CLI 必选）', () => {
    const missing = parseTasksWriteArgs([
      'create', '--json', '--version-contract', '1', '--cwd', '/tmp/x', '--subject', 's',
    ])
    expect(missing.ok).toBe(false)
    expect(missing.reason).toContain('--expected-revision')
  })

  test('T-17 拒写会话列禁形：--session-id = unknown flag（argparse 拒绝）', () => {
    const rejected = parseTasksWriteArgs([
      'create', '--json', '--version-contract', '1', '--cwd', '/tmp/x',
      '--subject', 's', '--expected-revision', '0', '--session-id', 'sess-1',
    ])
    expect(rejected.ok).toBe(false)
    expect(rejected.reason).toContain('unknown flag --session-id')
  })

  test('T-14 两列隔离：CLI 项目列写入对宿主会话列零可见', async () => {
    const deps = seedTrust(workspaceA)
    const created = await runTasksCreate({ cwd: workspaceA, subject: 'cli-only', expectedRevision: 0 }, deps)
    expect(created.ok).toBe(true)
    const projectKey = resolveProjectConfigKey(workspaceA)
    // 项目列有任务
    expect(await listTasks(projectKey)).toHaveLength(1)
    // 会话私有列（宿主 TaskListPanel 读侧 f(session_id) 同形键）零可见
    const sessionColumn = 'sess-w4-host-panel'
    expect(getTasksDir(sessionColumn)).not.toBe(getTasksDir(projectKey))
    expect(await listTasks(sessionColumn)).toEqual([])
  })
})

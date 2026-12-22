/**
 * W-P40-2 AC-07 task 写面最小子集（工单 v1.0 @05563dae §3 核验腿矩阵
 * T-01–T12 = 验收腿本体）。
 *
 * 零网络零真网关——trust config 文件 + ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；
 * Hook 面注入缝（T-09 fake runner）；rc2 判别经 parse 面断言。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, statSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  parseTasksWriteArgs,
  runTasksCreate,
  runTasksUpdate,
  type TasksWriteCoreDeps,
} from '../../src/cli/handlers/tasksWriteCore'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore.js'
import {
  getTask,
  getTasksDir,
  readTaskListRevision,
} from '../../src/engine'
import { readTaskSnapshotFromDir } from '../../src/engine/tasks/snapshot.js'
import {
  resetHooksBootstrapEnv,
  setHooksBootstrapEnv,
} from '../../src/hooks/bootstrap-env'

let configDir: string
let trustFile: string
let workspaceA: string
let workspaceB: string
let prevConfigDir: string | undefined

beforeEach(() => {
  configDir = mkdtempSync(join(tmpdir(), 'ac07-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspaceA = mkdtempSync(join(tmpdir(), 'ac07-ws-a-'))
  workspaceB = mkdtempSync(join(tmpdir(), 'ac07-ws-b-'))
  prevConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  // headless hooks bootstrap 注入（dispatch 层同形——CLI 写面一次性进程无
  // 钩子运行时上下文；真实 runner 的信任门按 isNonInteractive 官方语义跳过）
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
  rmSync(workspaceB, { recursive: true, force: true })
})

/** 信任 workspace（trust-gate 通过腿）；trusted=false 留空 = 未信任腿。 */
function seedTrust(cwd: string, trusted: boolean): void {
  if (!trusted) return
  const key = resolveProjectConfigKey(cwd)
  // 合并写（覆写会丢先前 workspace 的信任条目——T-10 双 workspace 腿依赖并存）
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
}

function deps(extra: TasksWriteCoreDeps = {}): TasksWriteCoreDeps {
  return { file: trustFile, ...extra }
}

describe('W-P40 AC-07 参数面（rc2 判别）', () => {
  test('P-1 缺 --json / 未知 version-contract / 未知旗标 / 缺 subject / 坏 expected-revision / 非法 status', () => {
    const base = ['--json', '--version-contract', '1', '--cwd', workspaceA]
    expect(parseTasksWriteArgs(['create', '--version-contract', '1', '--cwd', workspaceA, '--subject', 'x']).ok).toBe(false)
    // W-P40-4 C5-(i)：create --expected-revision 必选（D4）——sanity 合法参
    // 全给含 expected；缺 expected = invalid（同缺 subject 族）。
    expect(parseTasksWriteArgs(['create', ...base, '--subject', 'x', '--expected-revision', '0']).ok).toBe(true) // sanity（合法参全给 → 放行）
    expect(parseTasksWriteArgs(['create', ...base, '--subject', 'x']).ok).toBe(false) // 缺 --expected-revision → 拒（C5-(i) 必选）
    expect(parseTasksWriteArgs(['create', '--json', '--version-contract', '2', '--cwd', workspaceA, '--subject', 'x']).ok).toBe(false)
    expect(parseTasksWriteArgs(['create', ...base.slice(1), '--subject', 'x', '--frobnicate']).ok).toBe(false)
    expect(parseTasksWriteArgs(['create', ...base.slice(1)]).ok).toBe(false)
    expect(
      parseTasksWriteArgs(['update', ...base.slice(1), '--task-id', '1', '--expected-revision', 'abc']).ok,
    ).toBe(false)
    expect(
      parseTasksWriteArgs(['update', ...base.slice(1), '--task-id', '1', '--expected-revision', '1', '--status', 'deleted']).ok,
    ).toBe(false)
  })
})

describe('W-P40 AC-07 核验腿矩阵', () => {
  test('T-01 create 基线：回执形 + 0.1.154 投影器读侧可见（互证）+ 计数器首写 rev 1', async () => {
    seedTrust(workspaceA, true)
    const outcome = await runTasksCreate(
      { cwd: workspaceA, subject: 'Implement parser' },
      deps(),
    )
    expect(outcome.ok).toBe(true)
    if (outcome.ok !== true) return
    expect(outcome.receipt['v']).toBe(1)
    expect(outcome.receipt['task_id']).toBe('1')
    expect(outcome.receipt['revision']).toBe(1)
    expect(outcome.receipt['status']).toBe('pending')
    expect(outcome.receipt['subject']).toBe('Implement parser')
    expect(outcome.receipt['description']).toBe('')
    expect(outcome.receipt['blocks']).toEqual([])
    expect(outcome.receipt['blockedBy']).toEqual([])
    expect('owner' in outcome.receipt).toBe(false)
    // 计数器首写形（trustRevision 对齐：缺席 = 0，首写 = 1）
    expect(await readTaskListRevision(resolveProjectConfigKey(workspaceA))).toBe(1)
    // 0.1.154 投影器读侧互证（同投影核心 readTaskSnapshotFromDir；outcome
    // 形 = {kind:'result', result:{tasks,…}}）
    const snapshot = await readTaskSnapshotFromDir(
      getTasksDir(resolveProjectConfigKey(workspaceA)),
      '00000000-0000-4000-8000-000000000000',
    )
    expect(snapshot.kind === 'result' && snapshot.result.tasks.length === 1).toBe(true)
    if (snapshot.kind === 'result') {
      expect(snapshot.result.tasks[0]!.subject).toBe('Implement parser')
    }
  })

  test('T-02 create trust-gated：未信任工作区 rc0 scope_denied 零写入（六计数哨兵沿用——tasks 目录零创建）', async () => {
    seedTrust(workspaceA, false)
    const outcome = await runTasksCreate(
      { cwd: workspaceA, subject: 'should not land' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('scope_denied')
    // 零写入：tasks 目录不存在（列目录零创建）
    let tasksRootExists = false
    try {
      statSync(join(configDir, 'tasks'))
      tasksRootExists = true
    } catch {
      tasksRootExists = false
    }
    expect(tasksRootExists).toBe(false)
  })

  test('T-03 create 语义违规：空 subject 拒绝（parse 面）+ blocked-by 悬空 invalid_request 零写入', async () => {
    seedTrust(workspaceA, true)
    expect(
      parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', '  ']).ok,
    ).toBe(false)
    const outcome = await runTasksCreate(
      { cwd: workspaceA, subject: 'x', blockedBy: ['999'] },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('invalid_request')
    // 零写入：悬空整单拒（D3 同形）——列零任务
    expect(await readTaskListRevision(resolveProjectConfigKey(workspaceA))).toBe(0)
  })

  test('T-04 update 基线：pending→in_progress→completed revision 单调 + 回执形', async () => {
    seedTrust(workspaceA, true)
    const created = await runTasksCreate({ cwd: workspaceA, subject: 't' }, deps())
    if (created.ok !== true) throw new Error('create failed')
    const u1 = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 1, status: 'in_progress' },
      deps(),
    )
    expect(u1.ok).toBe(true)
    if (u1.ok !== true) return
    expect(u1.receipt['revision']).toBe(2)
    expect(u1.receipt['result']).toBe('updated')
    const u2 = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 2, status: 'completed' },
      deps(),
    )
    expect(u2.ok).toBe(true)
    if (u2.ok !== true) return
    expect(u2.receipt['revision']).toBe(3)
    const task = await getTask(resolveProjectConfigKey(workspaceA), '1')
    expect(task?.status).toBe('completed')
  })

  test('T-05 revision_conflict：过期 expected → conflict + current_revision + 零写入', async () => {
    seedTrust(workspaceA, true)
    await runTasksCreate({ cwd: workspaceA, subject: 't' }, deps())
    const taskPath = join(getTasksDir(resolveProjectConfigKey(workspaceA)), '1.json')
    const before = readFileSync(taskPath, 'utf-8')
    const outcome = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 0, status: 'in_progress' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('revision_conflict')
    expect(outcome.currentRevision).toBe(1)
    expect(readFileSync(taskPath, 'utf-8')).toBe(before)
    expect(await readTaskListRevision(resolveProjectConfigKey(workspaceA))).toBe(1)
  })

  test('T-06 幂等回放：expected_revision + 已达态 → revision 不变（operation_id 仅审计 echo）', async () => {
    seedTrust(workspaceA, true)
    await runTasksCreate({ cwd: workspaceA, subject: 't' }, deps())
    await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 1, status: 'in_progress' },
      deps(),
    )
    // 重放：同 operation_id + expected=current + 目标态已达
    const replay = await runTasksUpdate(
      {
        cwd: workspaceA,
        taskId: '1',
        expectedRevision: 2,
        status: 'in_progress',
        operationId: 'op-1',
      },
      deps(),
    )
    expect(replay.ok).toBe(true)
    if (replay.ok !== true) return
    expect(replay.receipt['revision']).toBe(2)
    expect(replay.receipt['result']).toBe('updated')
    expect(replay.receipt['operation_id']).toBe('op-1')
    expect(await readTaskListRevision(resolveProjectConfigKey(workspaceA))).toBe(2)
  })

  test('T-07 blockedBy 依赖：存在性核验 + 四项依赖构型（1←2←3、4 回归 2+3）', async () => {
    seedTrust(workspaceA, true)
    const d = deps()
    await runTasksCreate({ cwd: workspaceA, subject: '1' }, d)
    await runTasksCreate({ cwd: workspaceA, subject: '2', blockedBy: ['1'] }, d)
    await runTasksCreate({ cwd: workspaceA, subject: '3', blockedBy: ['2'] }, d)
    const four = await runTasksCreate(
      { cwd: workspaceA, subject: '4', blockedBy: ['2', '3'] },
      d,
    )
    expect(four.ok).toBe(true)
    const listId = resolveProjectConfigKey(workspaceA)
    const t4 = await getTask(listId, '4')
    expect(t4?.blockedBy).toEqual(['2', '3'])
    // 2 完成但 3 未完成 → 4 仍阻塞（依赖决定非状态——blockedBy 依存在性 + 3 未 completed）
    // 计数器 = 列级（4 次 create 后 = 4；CAS 对面是列计数器非任务私有值）
    await runTasksUpdate(
      { cwd: workspaceA, taskId: '2', expectedRevision: 4, status: 'completed' },
      d,
    )
    const t2 = await getTask(listId, '2')
    const t3 = await getTask(listId, '3')
    expect(t2?.status).toBe('completed')
    expect(t3?.status).toBe('pending')
    const isReady = async (id: string): Promise<boolean> => {
      const t = await getTask(listId, id)
      if (t === null) return false
      for (const depId of t.blockedBy) {
        const dep = await getTask(listId, depId)
        if (dep === null || dep.status !== 'completed') return false
      }
      return true
    }
    expect(await isReady('4')).toBe(false)
  })

  test('T-08 owner 透传：存储与回执逐字（认领语义面另卡）', async () => {
    seedTrust(workspaceA, true)
    const outcome = await runTasksCreate(
      { cwd: workspaceA, subject: 't', owner: 'agent-7' },
      deps(),
    )
    expect(outcome.ok).toBe(true)
    if (outcome.ok !== true) return
    expect(outcome.receipt['owner']).toBe('agent-7')
    const task = await getTask(resolveProjectConfigKey(workspaceA), '1')
    expect(task?.owner).toBe('agent-7')
    // update 透传
    const u = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 1, owner: 'agent-9' },
      deps(),
    )
    expect(u.ok).toBe(true)
    const taskAfter = await getTask(resolveProjectConfigKey(workspaceA), '1')
    expect(taskAfter?.owner).toBe('agent-9')
  })

  test('T-09 Hook 拒绝：create = 引擎工具同形回滚 + rc0 hook_rejected 显文；update completed = 不回滚 + 显文', async () => {
    seedTrust(workspaceA, true)
    const createOutcome = await runTasksCreate(
      { cwd: workspaceA, subject: 'hooked' },
      deps({
        runCreated: (async () => ({
          results: [],
          blockingError: { blockingError: 'no hooks for you', hookName: 'TaskCreated' },
        })) as never,
      }),
    )
    expect(createOutcome.ok).toBe(false)
    if (createOutcome.ok !== false) return
    expect(createOutcome.code).toBe('hook_rejected')
    expect(createOutcome.message).toContain('TaskCreated hook feedback')
    expect(createOutcome.message).toContain('no hooks for you')
    // 回滚（引擎语义零变）：任务不存在
    expect(await getTask(resolveProjectConfigKey(workspaceA), '1')).toBeNull()
    // update 支：completed hook 阻塞 → 不回滚 + 显文
    const created = await runTasksCreate(
      { cwd: workspaceA, subject: 'plain' },
      deps({
        runCreated: (async () => ({ results: [], blockingError: null })) as never,
      }),
    )
    if (created.ok !== true) throw new Error('create failed')
    // 回滚后 highwater 语义：新任务 id 取回执（非字面 '1'——计数器单调不减）
    const createdId = created.receipt['task_id'] as string
    const createdRev = created.receipt['revision'] as number
    const updateOutcome = await runTasksUpdate(
      { cwd: workspaceA, taskId: createdId, expectedRevision: createdRev, status: 'completed' },
      deps({
        runCreated: (async () => ({ results: [], blockingError: null })) as never,
        runCompleted: (async () => ({
          results: [],
          blockingError: { blockingError: 'completion denied', hookName: 'TaskCompleted' },
        })) as never,
      }),
    )
    expect(updateOutcome.ok).toBe(false)
    if (updateOutcome.ok !== false) return
    expect(updateOutcome.code).toBe('hook_rejected')
    expect(updateOutcome.message).toContain('completion denied')
    // 不回滚（引擎工具同形）：任务保持 completed
    const t = await getTask(resolveProjectConfigKey(workspaceA), createdId)
    expect(t?.status).toBe('completed')
  })

  test('T-10 跨端隔离：他 workspace 的 task_id → update task_not_found 零跨端写', async () => {
    seedTrust(workspaceA, true)
    seedTrust(workspaceB, true)
    await runTasksCreate({ cwd: workspaceA, subject: 'in A' }, deps())
    const pathA = join(getTasksDir(resolveProjectConfigKey(workspaceA)), '1.json')
    const before = readFileSync(pathA, 'utf-8')
    const outcome = await runTasksUpdate(
      { cwd: workspaceB, taskId: '1', expectedRevision: 1, status: 'completed' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('task_not_found')
    expect(readFileSync(pathA, 'utf-8')).toBe(before)
  })

  test('T-11 private 不可用形：session-private 列任务对 CLI 写面不可达（task_not_found）', async () => {
    seedTrust(workspaceA, true)
    // session-private 列（D4 派生形 tasks/<session-id>/）种子任务
    const privateDir = join(configDir, 'tasks', 'sess-abc-123')
    mkdirSync(privateDir, { recursive: true })
    writeFileSync(
      join(privateDir, '1.json'),
      JSON.stringify({
        id: '1',
        subject: 'private task',
        description: '',
        status: 'pending',
        blocks: [],
        blockedBy: [],
      }),
    )
    const outcome = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 1, status: 'completed' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('task_not_found')
    // private 列零触碰
    const raw = JSON.parse(readFileSync(join(privateDir, '1.json'), 'utf-8'))
    expect(raw['status']).toBe('pending')
  })

  test('T-12 哨兵：trust config mtime 零变 + 无关任务记录零触碰 + 零网络（结构面：核心无 fetch/net import）', async () => {
    seedTrust(workspaceA, true)
    const trustMtimeBefore = statSync(trustFile).mtimeMs
    await runTasksCreate({ cwd: workspaceA, subject: 'keeper' }, deps())
    await runTasksCreate({ cwd: workspaceA, subject: 'another' }, deps())
    // 无关任务记录零触碰（keeper 文件字节级不变）
    const keeperBefore = readFileSync(
      join(getTasksDir(resolveProjectConfigKey(workspaceA)), '1.json'),
      'utf-8',
    )
    await runTasksUpdate(
      { cwd: workspaceA, taskId: '2', expectedRevision: 2, status: 'in_progress' },
      deps(),
    )
    expect(
      readFileSync(join(getTasksDir(resolveProjectConfigKey(workspaceA)), '1.json'), 'utf-8'),
    ).toBe(keeperBefore)
    // trust config mtime 规约：写面零触碰 trust 配置
    expect(statSync(trustFile).mtimeMs).toBe(trustMtimeBefore)
    // 零推理（结构面）：tasksWriteCore 无网络面 import（grep 级守恒——核心仅
    // engine tasks 域 + hooks runner + trust 查询，无 fetch/net/推理车道）。
    const coreSource = readFileSync(
      join(import.meta.dir, '../../src/cli/handlers/tasksWriteCore.ts'),
      'utf-8',
    )
    expect(coreSource.includes('fetch(')).toBe(false)
    expect(coreSource.includes('queryAgentLoop')).toBe(false)
  })

  test('T-13 列目录单射映射（安全 review #1）：sanitize 碰撞对（a-b vs a/b）独立列零互踩', async () => {
    const base = mkdtempSync(join(tmpdir(), 'ac07-coll-'))
    try {
      const wsDash = join(base, 'a-b')
      const wsSlash = join(base, 'a', 'b')
      mkdirSync(wsSlash, { recursive: true })
      seedTrust(wsDash, true)
      seedTrust(wsSlash, true)
      const d = deps()
      const c1 = await runTasksCreate({ cwd: wsDash, subject: 'in dash' }, d)
      const c2 = await runTasksCreate({ cwd: wsSlash, subject: 'in slash' }, d)
      expect(c1.ok).toBe(true)
      expect(c2.ok).toBe(true)
      const keyDash = resolveProjectConfigKey(wsDash)
      const keySlash = resolveProjectConfigKey(wsSlash)
      expect(keyDash).not.toBe(keySlash)
      // 有损 sanitize 碰撞对 → 目录名哈希形单射互异（零同列）
      expect(getTasksDir(keyDash)).not.toBe(getTasksDir(keySlash))
      // 跨列零互踩：dash 列 update 不触 slash 列
      const u = await runTasksUpdate(
        { cwd: wsDash, taskId: '1', expectedRevision: 1, status: 'in_progress' },
        d,
      )
      expect(u.ok).toBe(true)
      expect((await getTask(keyDash, '1'))?.subject).toBe('in dash')
      expect((await getTask(keyDash, '1'))?.status).toBe('in_progress')
      expect((await getTask(keySlash, '1'))?.subject).toBe('in slash')
      expect((await getTask(keySlash, '1'))?.status).toBe('pending')
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  })

  test('T-14 update 空 subject 拒绝（安全 review #3）：parse rc2 判别 + 直调 invalid_request + 快照面无毒化', async () => {
    seedTrust(workspaceA, true)
    expect(
      parseTasksWriteArgs([
        'update', '--json', '--version-contract', '1', '--cwd', workspaceA,
        '--task-id', '1', '--expected-revision', '1', '--subject', '   ',
      ]).ok,
    ).toBe(false)
    const created = await runTasksCreate({ cwd: workspaceA, subject: 't' }, deps())
    if (created.ok !== true) throw new Error('create failed')
    const outcome = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 1, subject: '' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('invalid_request')
    // 零写入 + 读侧投影面仍一致（无毒化）
    expect(await readTaskListRevision(resolveProjectConfigKey(workspaceA))).toBe(1)
    const snapshot = await readTaskSnapshotFromDir(
      getTasksDir(resolveProjectConfigKey(workspaceA)),
      '00000000-0000-4000-8000-000000000000',
    )
    expect(snapshot.kind).toBe('result')
  })

  test('T-15 revision 损坏 fail-closed（安全 review #6）：损坏计数器 → storage_error 零写入 + expected=0 不被放行', async () => {
    seedTrust(workspaceA, true)
    await runTasksCreate({ cwd: workspaceA, subject: 't' }, deps())
    const listDir = getTasksDir(resolveProjectConfigKey(workspaceA))
    const taskPath = join(listDir, '1.json')
    const before = readFileSync(taskPath, 'utf-8')
    writeFileSync(join(listDir, '.revision'), 'garbage!')
    const outcome = await runTasksUpdate(
      { cwd: workspaceA, taskId: '1', expectedRevision: 0, status: 'in_progress' },
      deps(),
    )
    expect(outcome.ok).toBe(false)
    if (outcome.ok !== false) return
    expect(outcome.code).toBe('storage_error')
    // 零写入（任务文件字节级不变）
    expect(readFileSync(taskPath, 'utf-8')).toBe(before)
  })
})

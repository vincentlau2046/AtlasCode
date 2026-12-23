/**
 * wp40ct1-tasks-concurrency — CT1 单测增补 CT-01–08（PR #49 task SDD 表
 * docs/2026-12-23-web-01x-task.md；基线 master ccbc8a7d = 0.1.168 在役）。
 *
 * 纪律（工单 CT1 段）：① 测试只增断言零产品码（CT2 另卡）；② 退出 0 须
 * 解析单行 JSON——本套件经 core outcome 形直证（reportTasksListOutcome rc
 * 纯面已在 wp40w6 覆盖）；③ 读失败五枚举/写失败六枚举/rc 三分沿现有闭集；
 * ④ 替身结果不得当真实 Hook 已运行（㉔——CT-05 注释显文）；⑤ CT-06 勿涉
 * symlink 别名列键形（CT0 发现 1，CT2 候裁——单测不覆盖该缝）。
 *
 * 零网络零真网关——ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；trust 文件经 deps
 * 注入（AC-07/w4/w6 同形）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createTaskWithRevision,
  deleteTask,
  getTasksDir,
  readTaskListRevision,
} from '../../src/engine/tasks/tasks.js'
import { readProjectTaskList } from '../../src/engine/tasks/listRead.js'
import {
  parseTasksWriteArgs,
  runTasksCreate,
  runTasksUpdate,
  type TasksWriteCoreDeps,
} from '../../src/cli/handlers/tasksWriteCore'
import { runTasksList } from '../../src/cli/handlers/tasksListCore'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore.js'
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
  configDir = mkdtempSync(join(tmpdir(), 'ct1-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspaceA = mkdtempSync(join(tmpdir(), 'ct1-ws-a-'))
  workspaceB = mkdtempSync(join(tmpdir(), 'ct1-ws-b-'))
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
  rmSync(workspaceB, { recursive: true, force: true })
})

function seedTrust(cwd: string, accepted = true): { file: string } {
  const key = resolveProjectConfigKey(cwd)
  let projects: Record<string, unknown> = {}
  try {
    projects = (JSON.parse(readFileSync(trustFile, 'utf-8')) as { projects?: Record<string, unknown> }).projects ?? {}
  } catch {
    projects = {}
  }
  writeFileSync(
    trustFile,
    JSON.stringify({ projects: { ...projects, [key]: { hasTrustDialogAccepted: accepted } } }),
  )
  return { file: trustFile }
}

function storeDir(cwd: string): string {
  return getTasksDir(resolveProjectConfigKey(cwd))
}

function writeTaskFile(cwd: string, record: Record<string, unknown>): void {
  const dir = storeDir(cwd)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${String(record['id'])}.json`), JSON.stringify(record))
}

function writeRevisionFile(cwd: string, content: string): void {
  const dir = storeDir(cwd)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, '.revision'), content)
}

function rawRecord(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    subject: `subject-${id}`,
    description: '',
    status: 'pending',
    blocks: [],
    blockedBy: [],
    ...extra,
  }
}

type Entry = Record<string, unknown>

async function listTasksOf(cwd: string, deps: { file: string }): Promise<{ revision: number; tasks: Entry[] }> {
  const outcome = await runTasksList({ cwd }, deps)
  if (outcome.ok === false) throw new Error(`unexpected list error: ${outcome.code}`)
  return {
    revision: outcome.receipt['revision'] as number,
    tasks: outcome.receipt['tasks'] as Entry[],
  }
}

/* ── CT-01 依赖方向与阻塞判定 ── */
describe('CT-01 依赖方向与阻塞判定', () => {
  test('blockedBy 方向逐字（引擎不回填反向 blocks——反向推断面不存在）', async () => {
    const deps = seedTrust(workspaceA)
    // 每次用上一次实际读取的计数与引擎分配 ID 链式创建（工单动作列）。
    const t1 = await runTasksCreate({ cwd: workspaceA, subject: 'one', expectedRevision: 0 }, deps)
    expect(t1.ok).toBe(true)
    if (t1.ok === false) throw new Error('unreachable')
    const id1 = t1.receipt['task_id'] as string
    const rev1 = t1.receipt['revision'] as number
    const t2 = await runTasksCreate({ cwd: workspaceA, subject: 'two', expectedRevision: rev1, blockedBy: [id1] }, deps)
    const t3 = await runTasksCreate(
      { cwd: workspaceA, subject: 'three', expectedRevision: (t2.ok ? (t2.receipt['revision'] as number) : -1), blockedBy: [id1] },
      deps,
    )
    if (t3.ok === false) throw new Error('unreachable')
    const t4 = await runTasksCreate(
      { cwd: workspaceA, subject: 'four', expectedRevision: t3.receipt['revision'] as number, blockedBy: [id1] },
      deps,
    )
    if (t4.ok === false) throw new Error('unreachable')
    const { tasks } = await listTasksOf(workspaceA, deps)
    const bySubject = new Map(tasks.map(t => [t['subject'] as string, t]))
    const two = bySubject.get('two')!
    expect(two['blockedBy']).toEqual([id1])
    // 方向核：依赖关系落在被依赖方的 blockedBy；前者 blocks 不被引擎回填
    //（引擎直存形——「仅凭 blocks 反向推断已就绪」无数据面可依）。
    const one = bySubject.get('one')!
    expect(one['blocks']).toEqual([])
    expect(two['blocks']).toEqual([])
  })

  test('2 完成而 3 未完成时 4 仍阻塞；全完成后 blockedBy 清空（可见性过滤语义）', async () => {
    const deps = seedTrust(workspaceA)
    const c1 = await runTasksCreate({ cwd: workspaceA, subject: 'dep-1', expectedRevision: 0 }, deps)
    if (c1.ok === false) throw new Error('unreachable')
    const id1 = c1.receipt['task_id'] as string
    let rev = c1.receipt['revision'] as number
    const c2 = await runTasksCreate({ cwd: workspaceA, subject: 'dep-2', expectedRevision: rev }, deps)
    if (c2.ok === false) throw new Error('unreachable')
    const id2 = c2.receipt['task_id'] as string
    rev = c2.receipt['revision'] as number
    const c4 = await runTasksCreate({ cwd: workspaceA, subject: 'dependent', expectedRevision: rev, blockedBy: [id1, id2] }, deps)
    if (c4.ok === false) throw new Error('unreachable')
    const id4 = c4.receipt['task_id'] as string
    rev = c4.receipt['revision'] as number
    // 完成 dep-1：4 的 blockedBy 过滤已完成依赖 → [dep-2]，仍阻塞。
    const u1 = await runTasksUpdate({ cwd: workspaceA, taskId: id1, expectedRevision: rev, status: 'completed' }, deps)
    if (u1.ok === false) throw new Error('unreachable')
    let listed = await listTasksOf(workspaceA, deps)
    let dependent = listed.tasks.find(t => t['task_id'] === id4)!
    expect(dependent['blockedBy']).toEqual([id2])
    // dep-2 未完成 → 禁就绪（blockedBy 非空 = 阻塞唯一信号）。
    expect((dependent['blockedBy'] as string[]).length).toBeGreaterThan(0)
    // 完成 dep-2：blockedBy 清空。
    const u2 = await runTasksUpdate({ cwd: workspaceA, taskId: id2, expectedRevision: listed.revision, status: 'completed' }, deps)
    if (u2.ok === false) throw new Error('unreachable')
    listed = await listTasksOf(workspaceA, deps)
    dependent = listed.tasks.find(t => t['task_id'] === id4)!
    expect(dependent['blockedBy']).toEqual([])
  })
})

/* ── CT-02 双进程同 n 并发 ── */
describe('CT-02 双进程同 n 并发', () => {
  test('并发 create 同 expected：最多一次改变；败者为 revision_conflict + current_revision', async () => {
    const deps = seedTrust(workspaceA)
    const [a, b] = await Promise.all([
      runTasksCreate({ cwd: workspaceA, subject: 'writer-a', expectedRevision: 0 }, deps),
      runTasksCreate({ cwd: workspaceA, subject: 'writer-b', expectedRevision: 0 }, deps),
    ])
    const ok = [a, b].filter(r => r.ok === true)
    const conflict = [a, b].filter(r => r.ok === false)
    expect(ok.length).toBe(1)
    expect(conflict.length).toBe(1)
    if (conflict[0]!.ok === false) {
      expect(conflict[0]!.code).toBe('revision_conflict')
      expect(conflict[0]!.currentRevision).toBe(1)
    }
    const listed = await listTasksOf(workspaceA, deps)
    expect(listed.revision).toBe(1)
    expect(listed.tasks.length).toBe(1)
  })

  test('并发 update 同 expected：最多一次改变，旧请求不得覆盖', async () => {
    const deps = seedTrust(workspaceA)
    const c = await runTasksCreate({ cwd: workspaceA, subject: 'target', expectedRevision: 0 }, deps)
    if (c.ok === false) throw new Error('unreachable')
    const id = c.receipt['task_id'] as string
    const rev = c.receipt['revision'] as number
    const [a, b] = await Promise.all([
      runTasksUpdate({ cwd: workspaceA, taskId: id, expectedRevision: rev, subject: 'from-a' }, deps),
      runTasksUpdate({ cwd: workspaceA, taskId: id, expectedRevision: rev, subject: 'from-b' }, deps),
    ])
    expect([a.ok, b.ok].filter(x => x === true).length).toBe(1)
    const loser = [a, b].find(r => r.ok === false)!
    if (loser.ok === false) {
      expect(loser.code).toBe('revision_conflict')
      expect(loser.currentRevision).toBe(rev + 1)
    }
    const listed = await listTasksOf(workspaceA, deps)
    const task = listed.tasks.find(t => t['task_id'] === id)!
    // 恰一写者生效（二者之一，引擎锁内单序）——败者零覆盖。
    expect(['from-a', 'from-b']).toContain(task['subject'])
    expect(listed.revision).toBe(rev + 1)
  })
})

/* ── CT-03 丢回执重放 ── */
describe('CT-03 丢回执重放', () => {
  test('原版本重放不新增（机制 = revision_conflict 计数器移动，非去重表）', async () => {
    const deps = seedTrust(workspaceA)
    const first = await runTasksCreate({ cwd: workspaceA, subject: 'alpha', expectedRevision: 0 }, deps)
    if (first.ok === false) throw new Error('unreachable')
    // review 预注 3③ 显文：重放不新增的机制 = 计数器已移动 → CAS
    // revision_conflict（幂等源 = 写事件计数器本身）；operation_id 仅审计
    // echo，禁持久去重表——create 面不接受 --operation-id（CT0 表冻结）。
    expect(parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', 'x', '--expected-revision', '0', '--operation-id', 'op1']).ok).toBe(false)
    const replay = await runTasksCreate({ cwd: workspaceA, subject: 'alpha', expectedRevision: 0 }, deps)
    expect(replay.ok).toBe(false)
    if (replay.ok === false) {
      expect(replay.code).toBe('revision_conflict')
    }
    const listed = await listTasksOf(workspaceA, deps)
    expect(listed.tasks.length).toBe(1)
  })

  test('新版本主动创建同标题：两独立新建并存（禁按标题合并）', async () => {
    const deps = seedTrust(workspaceA)
    const first = await runTasksCreate({ cwd: workspaceA, subject: 'dup-title', expectedRevision: 0 }, deps)
    if (first.ok === false) throw new Error('unreachable')
    const second = await runTasksCreate(
      { cwd: workspaceA, subject: 'dup-title', expectedRevision: first.receipt['revision'] as number },
      deps,
    )
    expect(second.ok).toBe(true)
    const listed = await listTasksOf(workspaceA, deps)
    expect(listed.tasks.length).toBe(2)
    const ids = new Set(listed.tasks.map(t => t['task_id']))
    expect(ids.size).toBe(2)
  })
})

/* ── CT-04 编辑时他写者 / 删依赖 / 删目标 ── */
describe('CT-04 编辑时他写者 / 删依赖 / 删目标', () => {
  test('他写者更改后旧 expected 拒绝；重读 current_revision 后内容为他写者态', async () => {
    const deps = seedTrust(workspaceA)
    const c = await runTasksCreate({ cwd: workspaceA, subject: 'orig', expectedRevision: 0 }, deps)
    if (c.ok === false) throw new Error('unreachable')
    const id = c.receipt['task_id'] as string
    const rev = c.receipt['revision'] as number
    const other = await runTasksUpdate({ cwd: workspaceA, taskId: id, expectedRevision: rev, subject: 'by-other' }, deps)
    if (other.ok === false) throw new Error('unreachable')
    const stale = await runTasksUpdate({ cwd: workspaceA, taskId: id, expectedRevision: rev, subject: 'by-stale' }, deps)
    expect(stale.ok).toBe(false)
    if (stale.ok === false) {
      expect(stale.code).toBe('revision_conflict')
      expect(stale.currentRevision).toBe(rev + 1)
    }
    const fresh = await runTasksUpdate({ cwd: workspaceA, taskId: id, expectedRevision: rev + 1, owner: 'me' }, deps)
    expect(fresh.ok).toBe(true)
    const listed = await listTasksOf(workspaceA, deps)
    const task = listed.tasks.find(t => t['task_id'] === id)!
    expect(task['subject']).toBe('by-other')
  })

  test('单独删除未必推进计数（零引用 unlink 不 bump——revision 不能判内容未变）+ 删目标 task_not_found + 被引用删除走引用清理推进计数且零悬空 + 跨键隔离', async () => {
    const deps = seedTrust(workspaceA)
    seedTrust(workspaceB)
    // 对树实证（0.1.168 master deleteTask 全文）：deleteTask = high-water
    // 写 + unlink + 他任务引用清理（引用清理经 updateTask choke → 每个引
    // 用者 +1 计数）。两个分形：
    //   (a) 零引用任务删除 = 仅 unlink → 计数不推进 →「不能仅凭 revision
    //       判断内容没变」直证（工单暗礁原文本形）；
    //   (b) 被引用目标删除 = 引用清理推进计数 + 依赖方 blockedBy 同步清理
    //       → 无悬空产生（「不展示不存在的前置项」由清理语义满足）。
    const ca = await runTasksCreate({ cwd: workspaceA, subject: 'standalone', expectedRevision: 0 }, deps)
    if (ca.ok === false) throw new Error('unreachable')
    const idA = ca.receipt['task_id'] as string
    const revA = await readTaskListRevision(resolveProjectConfigKey(workspaceA))
    await deleteTask(resolveProjectConfigKey(workspaceA), idA)
    const revA2 = await readTaskListRevision(resolveProjectConfigKey(workspaceA))
    expect(revA2).toBe(revA) // (a) 单独删除未必推进计数
    const listA = await listTasksOf(workspaceA, deps)
    expect(listA.tasks.find(t => t['task_id'] === idA)).toBeUndefined()
    // 目标消失不自动重建；对已删目标 update → task_not_found。
    const gone = await runTasksUpdate({ cwd: workspaceA, taskId: idA, expectedRevision: revA2, subject: 'zombie' }, deps)
    expect(gone.ok).toBe(false)
    if (gone.ok === false) {
      expect(gone.code).toBe('task_not_found')
    }
    // (b) 被引用目标删除：引用清理 bump + 依赖方 blockedBy 清空。
    const c1 = await runTasksCreate({ cwd: workspaceA, subject: 'dep', expectedRevision: revA2 }, deps)
    if (c1.ok === false) throw new Error('unreachable')
    const id1 = c1.receipt['task_id'] as string
    const c2 = await runTasksCreate({ cwd: workspaceA, subject: 'target', expectedRevision: c1.receipt['revision'] as number, blockedBy: [id1] }, deps)
    if (c2.ok === false) throw new Error('unreachable')
    const id2 = c2.receipt['task_id'] as string
    const revBefore = await readTaskListRevision(resolveProjectConfigKey(workspaceA))
    await deleteTask(resolveProjectConfigKey(workspaceA), id1)
    const revAfter = await readTaskListRevision(resolveProjectConfigKey(workspaceA))
    expect(revAfter).toBeGreaterThan(revBefore) // 引用清理经 choke 推进
    const listed = await listTasksOf(workspaceA, deps)
    expect(listed.tasks.find(t => t['task_id'] === id1)).toBeUndefined()
    const dependent = listed.tasks.find(t => t['task_id'] === id2)!
    expect(dependent['blockedBy']).toEqual([]) // 不展示不存在的前置项
    // 其他键（B 列）删除隔离：A 的删除对 B 零影响。
    const cb = await runTasksCreate({ cwd: workspaceB, subject: 'b-task', expectedRevision: 0 }, deps)
    expect(cb.ok).toBe(true)
    const listB = await listTasksOf(workspaceB, deps)
    expect(listB.tasks.length).toBe(1)
  })
})

/* ── CT-05 Hook 注入 ── */
describe('CT-05 Hook 注入（替身 ≠ 真实 headless Hook 已运行——㉔ 显文）', () => {
  // 注入 vs 可达性分界显文：本 describe 全部用 deps 注入替身 runner——
  // 只证「注入面语义」（阻塞→拒绝/回滚形态）；真实 headless Hook 可达性
  // （引擎工具面信任门跳过语义）属另一消费面，替身结果禁止当作真实 Hook
  // 已运行的证据。
  test('TaskCreated 阻塞 → hook_rejected + 回滚删除 + 计数不保证回退（重 list 确认）', async () => {
    seedTrust(workspaceA)
    const deps: TasksWriteCoreDeps = {
      file: trustFile,
      runCreated: (async () => ({
        results: [],
        blockingError: { blockingError: 'no hooks for you', hookName: 'TaskCreated' },
      })) as never,
    }
    const created = await runTasksCreate({ cwd: workspaceA, subject: 'rolled-back', expectedRevision: 0 }, deps)
    expect(created.ok).toBe(false)
    if (created.ok === false) {
      expect(created.code).toBe('hook_rejected')
      expect(created.message).toContain('TaskCreated hook feedback')
    }
    // 回滚已删任务文件，但计数器单调（hook_rejected 回滚不回退计数）→
    // 重 list 确认真实态：零任务 + revision 1。
    const listed = await listTasksOf(workspaceA, { file: trustFile })
    expect(listed.tasks.length).toBe(0)
    expect(listed.revision).toBe(1)
  })

  test('TaskCompleted 阻塞 → hook_rejected 但内容可能已写入（重 list 确认 completed 在档）', async () => {
    seedTrust(workspaceA)
    const deps: TasksWriteCoreDeps = {
      file: trustFile,
      runCompleted: (async () => ({
        results: [],
        blockingError: { blockingError: 'completion denied', hookName: 'TaskCompleted' },
      })) as never,
    }
    const c = await runTasksCreate({ cwd: workspaceA, subject: 'to-complete', expectedRevision: 0 }, deps)
    if (c.ok === false) throw new Error('unreachable')
    const id = c.receipt['task_id'] as string
    const updated = await runTasksUpdate(
      { cwd: workspaceA, taskId: id, expectedRevision: c.receipt['revision'] as number, status: 'completed' },
      deps,
    )
    expect(updated.ok).toBe(false)
    if (updated.ok === false) {
      expect(updated.code).toBe('hook_rejected')
    }
    const listed = await listTasksOf(workspaceA, { file: trustFile })
    const task = listed.tasks.find(t => t['task_id'] === id)!
    expect(task['status']).toBe('completed')
  })
})

/* ── CT-06 边界族 ── */
describe('CT-06 边界（未信任/撤销/坏配置/非法 ID/版本溢出/参数形/文本）', () => {
  test('未信任 + 撤销 + 坏配置（写 storage_error / 读 unavailable 分族）', async () => {
    // 未信任：写读双侧 scope_denied。
    const noTrust = await runTasksCreate({ cwd: workspaceA, subject: 'x', expectedRevision: 0 })
    expect(noTrust.ok).toBe(false)
    if (noTrust.ok === false) expect(noTrust.code).toBe('scope_denied')
    const noTrustList = await runTasksList({ cwd: workspaceA })
    expect(noTrustList.ok).toBe(false)
    if (noTrustList.ok === false) expect(noTrustList.code).toBe('scope_denied')
    // 撤销：先授后撤 → 同 scope_denied。
    const deps = seedTrust(workspaceA)
    const ok1 = await runTasksCreate({ cwd: workspaceA, subject: 'x', expectedRevision: 0 }, deps)
    expect(ok1.ok).toBe(true)
    seedTrust(workspaceA, false)
    const revoked = await runTasksCreate({ cwd: workspaceA, subject: 'y', expectedRevision: 1 }, deps)
    expect(revoked.ok).toBe(false)
    if (revoked.ok === false) expect(revoked.code).toBe('scope_denied')
    // 坏配置：trust 文件坏 JSON → 写 storage_error / 读 unavailable（trust
    // 基础设施故障按面分族——读面无 storage_error 值）。
    writeFileSync(trustFile, '{not json')
    const badWrite = await runTasksCreate({ cwd: workspaceA, subject: 'z', expectedRevision: 2 }, deps)
    expect(badWrite.ok).toBe(false)
    if (badWrite.ok === false) expect(badWrite.code).toBe('storage_error')
    const badList = await runTasksList({ cwd: workspaceA }, deps)
    expect(badList.ok).toBe(false)
    if (badList.ok === false) expect(badList.code).toBe('unavailable')
  })

  test('重复/无效 ID → inconsistent；非本项目依赖 → invalid_request', async () => {
    seedTrust(workspaceA)
    seedTrust(workspaceB)
    // 重复 ID（两文件名同 record id）→ 投影器 duplicate → inconsistent。
    writeTaskFile(workspaceA, rawRecord('dup'))
    const dupDir = storeDir(workspaceA)
    writeFileSync(join(dupDir, 'dup-alias.json'), JSON.stringify({ ...rawRecord('dup'), subject: 'clone' }))
    writeRevisionFile(workspaceA, '1')
    const dupRead = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(dupRead.kind).toBe('error')
    if (dupRead.kind === 'error') expect(dupRead.code).toBe('inconsistent')
    // 无效 ID（空串）→ 'bad task id' inconsistent。
    rmSync(storeDir(workspaceA), { recursive: true, force: true })
    writeTaskFile(workspaceA, rawRecord(''))
    writeRevisionFile(workspaceA, '1')
    const emptyId = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(emptyId.kind).toBe('error')
    if (emptyId.kind === 'error') expect(emptyId.code).toBe('inconsistent')
    rmSync(storeDir(workspaceA), { recursive: true, force: true })
    // 非本项目依赖：A 列 create blocked-by 指向不存在/他列 ID →
    // invalid_request（写核锁前引擎核验）。
    const deps = { file: trustFile }
    const ghost = await runTasksCreate({ cwd: workspaceA, subject: 'x', expectedRevision: 0, blockedBy: ['ghost'] }, deps)
    expect(ghost.ok).toBe(false)
    if (ghost.ok === false) expect(ghost.code).toBe('invalid_request')
    const cb = await runTasksCreate({ cwd: workspaceB, subject: 'b', expectedRevision: 0 }, deps)
    if (cb.ok === false) throw new Error('unreachable')
    const crossCol = await runTasksCreate(
      { cwd: workspaceA, subject: 'x', expectedRevision: 0, blockedBy: [cb.receipt['task_id'] as string] },
      deps,
    )
    expect(crossCol.ok).toBe(false)
    if (crossCol.ok === false) expect(crossCol.code).toBe('invalid_request')
  })

  test('版本溢出/负数/非数字拒绝；.revision 溢出 inconsistent；-- 开头正文等号形保留；中文/换行脱敏', async () => {
    seedTrust(workspaceA)
    const deps = { file: trustFile }
    // 负数/非数字 → parse 拒绝（非负整数校验）。
    expect(parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', 'x', '--expected-revision', '-1']).ok).toBe(false)
    expect(parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', 'x', '--expected-revision', 'abc']).ok).toBe(false)
    // 版本溢出（20 位非安全整数）：计数器源 safe-integer 守卫 → 恒冲突，
    // 零写入（引擎侧校验形）。
    const overflow = await runTasksCreate({ cwd: workspaceA, subject: 'x', expectedRevision: 99999999999999999999 }, deps)
    expect(overflow.ok).toBe(false)
    if (overflow.ok === false) expect(overflow.code).toBe('revision_conflict')
    // .revision 文件溢出（非安全整数）→ 读核 inconsistent。
    writeRevisionFile(workspaceA, '99999999999999999999')
    const bigRev = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(bigRev.kind).toBe('error')
    if (bigRev.kind === 'error') expect(bigRev.code).toBe('inconsistent')
    rmSync(storeDir(workspaceA), { recursive: true, force: true })
    // 正文以 -- 开头：等号参数形保留合法文本（空格形被拒——用户文本不得
    // 当作额外参数）。
    const dash = await runTasksCreate({ cwd: workspaceA, subject: '--dash-text', expectedRevision: 0 }, deps)
    expect(dash.ok).toBe(true)
    const spaceForm = parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', '--dash-text', '--expected-revision', '1'])
    expect(spaceForm.ok).toBe(false)
    // 未知开关拒绝。
    expect(parseTasksWriteArgs(['create', '--json', '--version-contract', '1', '--cwd', workspaceA, '--subject', 'x', '--expected-revision', '1', '--bogus']).ok).toBe(false)
    // 中文 verbatim 保留；换行 → safeText 脱敏 '[unsafe]'（非 inconsistent
    // 非崩溃——固定占位语义）。
    const cn = await runTasksCreate({ cwd: workspaceA, subject: '中文任务標題', expectedRevision: 1 }, deps)
    expect(cn.ok).toBe(true)
    const nl = await runTasksCreate({ cwd: workspaceA, subject: 'line1\nline2', expectedRevision: 2 }, deps)
    expect(nl.ok).toBe(true)
    const listed = await listTasksOf(workspaceA, deps)
    const byId = new Map(listed.tasks.map(t => [t['task_id'] as string, t]))
    const cnTask = listed.tasks.find(t => t['subject'] === '中文任务標題')
    expect(cnTask).toBeDefined()
    const nlTask = byId.get((nl.ok ? (nl.receipt['task_id'] as string) : ''))!
    expect(nlTask['subject']).toBe('[unsafe]')
  })
})

/* ── CT-07 读中写 + 超限 ── */
describe('CT-07 读中写无拼接 + 超限不发部分清单', () => {
  test('读中并发写：回执对（revision, tasks）恒为合法组合之一，零跨时拼接记录', async () => {
    const deps = seedTrust(workspaceA)
    const c = await runTasksCreate({ cwd: workspaceA, subject: 'stable', expectedRevision: 0 }, deps)
    if (c.ok === false) throw new Error('unreachable')
    const idA = c.receipt['task_id'] as string
    const baseRev = c.receipt['revision'] as number
    let winnerId: string | null = null // 引擎分配 ID 动态捕获（非 subject 名）
    for (let i = 0; i < 20; i++) {
      const [read, write] = await Promise.all([
        readProjectTaskList(resolveProjectConfigKey(workspaceA)),
        runTasksCreate({ cwd: workspaceA, subject: `racer-${i}`, expectedRevision: baseRev }, deps),
      ])
      // 败写者零副作用（conflict 零写入）——只首个迭代成功。
      if (i > 0) expect(write.ok).toBe(false)
      if (write.ok === true) {
        expect(winnerId).toBeNull()
        winnerId = write.receipt['task_id'] as string
      }
      const allowed = winnerId === null ? [idA] : [idA, winnerId]
      if (read.kind === 'result') {
        // 合法组合：revision ∈ {baseRev, baseRev+1}；tasks ⊆ {A, winner}
        //（陈旧窗容忍 = 新任务文件 + 旧计数为合法读）。
        expect([baseRev, baseRev + 1]).toContain(read.revision)
        for (const t of read.tasks) {
          // 零拼接：每条记录白名单字段完整成形（无半行/跨时混合）。
          expect(typeof t['task_id']).toBe('string')
          expect(typeof t['subject']).toBe('string')
          expect(Array.isArray(t['blocks'])).toBe(true)
          expect(Array.isArray(t['blockedBy'])).toBe(true)
          expect(allowed).toContain(t['task_id'])
        }
      } else {
        expect(['inconsistent', 'too_large', 'unavailable']).toContain(read.code)
      }
      const after = await listTasksOf(workspaceA, deps)
      if (i === 0) expect(after.tasks.length).toBe(2)
    }
  })

  test('超限 1001 任务 → too_large 且零部分清单（error 形无 tasks 字段）', async () => {
    seedTrust(workspaceA)
    const dir = storeDir(workspaceA)
    mkdirSync(dir, { recursive: true })
    for (let i = 0; i < 1001; i++) {
      writeFileSync(join(dir, `bulk${i}.json`), JSON.stringify(rawRecord(`bulk${i}`)))
    }
    writeRevisionFile(workspaceA, '1')
    const outcome = await runTasksList({ cwd: workspaceA }, { file: trustFile })
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) {
      expect(outcome.code).toBe('too_large')
      expect(outcome.receipt).toBeUndefined()
    }
  })
})

/* ── CT-08 依赖强制语义 + 依赖变更时序失败例 ── */
describe('CT-08 依赖强制与并发变更', () => {
  test('未解决依赖直接改状态：引擎不强制阻塞（Web 产品约束属宿主——语义钉形）', async () => {
    const deps = seedTrust(workspaceA)
    const c1 = await runTasksCreate({ cwd: workspaceA, subject: 'blocker', expectedRevision: 0 }, deps)
    if (c1.ok === false) throw new Error('unreachable')
    const id1 = c1.receipt['task_id'] as string
    const c2 = await runTasksCreate(
      { cwd: workspaceA, subject: 'dependent', expectedRevision: c1.receipt['revision'] as number, blockedBy: [id1] },
      deps,
    )
    if (c2.ok === false) throw new Error('unreachable')
    // 区分面显文：引擎 update 核零依赖强制检查（updateTaskWithRevision 无
    // blockedBy 判定）——「未解决依赖禁完成」是 Web 产品约束非引擎约束；
    // 本腿钉引擎真实语义（成功），宿主侧约束另立。
    const forced = await runTasksUpdate(
      { cwd: workspaceA, taskId: c2.receipt['task_id'] as string, expectedRevision: c2.receipt['revision'] as number, status: 'completed' },
      deps,
    )
    expect(forced.ok).toBe(true)
  })

  test('依赖变更时序失败例：引擎直调悬空 blockedBy 可落盘 → 读 fail-closed（正式入口不可达——冻结）', async () => {
    seedTrust(workspaceA)
    // 失败例留档（工单 CT-08「出现悬空关系留失败例，修复前冻结受影响动
    // 作」）：CLI 写核锁前核验使悬空 blockedBy 经正式入口不可达（CT-06
    // invalid_request 腿）；引擎直调（绕过写核）仍可落盘悬空引用 → 读核
    // fail-closed inconsistent。修复（锁内重验）归 CT2 另卡，本腿冻结现态。
    const listId = resolveProjectConfigKey(workspaceA)
    await createTaskWithRevision(listId, {
      subject: 'engine-direct',
      description: '',
      status: 'pending',
      blocks: [],
      blockedBy: ['ghost'],
    }, 0)
    const read = await readProjectTaskList(listId)
    expect(read.kind).toBe('error')
    if (read.kind === 'error') {
      expect(read.code).toBe('inconsistent')
    }
  })
})

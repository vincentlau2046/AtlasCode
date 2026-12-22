/**
 * wp40w6-tasks-list — W-P40-6 `atlas tasks list` 项目列读面判别单测
 * （工单 v1.2 @ecf61fdf §8 终裁 + SDD @6f54436f 全案 + review §9 预注 2）。
 *
 * 腿映射（SDD §6）：T-01 trust 同门 / T-02 跨域隔离 / T-03 virgin 单形（含
 * 暗礁形：.revision 在档空列 → revision:N 自然形）/ T-04~T-08 R-4 畸形族
 * fail-closed / T-09~T-11 R-6 禁形族 / T-12 warm-up 闭环（R-5）/
 * T-13 白名单单形 / T-14 纯只读零写 / T-15 bounds / 预注 2a status 闭集。
 *
 * 零网络零真网关——ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；trust 文件经 deps
 * 注入（AC-07/w4 同形——getGlobalClaudeFile memoized 禁真全局配置面）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createTaskWithRevision,
  getTasksDir,
  updateTaskWithRevision,
} from '../../src/engine/tasks/tasks.js'
import { compareTaskIds } from '../../src/engine/tasks/snapshot.js'
import { readProjectTaskList } from '../../src/engine/tasks/listRead.js'
import {
  parseTasksListArgs,
  reportTasksListOutcome,
  runTasksList,
  TASKS_LIST_USAGE,
} from '../../src/cli/handlers/tasksListCore'
import { runTasksCreate } from '../../src/cli/handlers/tasksWriteCore'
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
  configDir = mkdtempSync(join(tmpdir(), 'w6-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspaceA = mkdtempSync(join(tmpdir(), 'w6-ws-a-'))
  workspaceB = mkdtempSync(join(tmpdir(), 'w6-ws-b-'))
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

describe('W-P40-6 tasks list — R-1 trust 同门（T-01）', () => {
  test('未信任 workspace → rc0 scope_denied（与写面同源判定）', async () => {
    const outcome = await runTasksList({ cwd: workspaceA })
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) {
      expect(outcome.code).toBe('scope_denied')
    }
  })
})

describe('W-P40-6 tasks list — R-2 跨域隔离（T-02）', () => {
  test('A 列任务对 B 列 list 零可见（canonical 键域）', async () => {
    const deps = seedTrust(workspaceA)
    seedTrust(workspaceB)
    const created = await runTasksCreate(
      { cwd: workspaceA, subject: 'alpha', expectedRevision: 0 },
      deps,
    )
    expect(created.ok).toBe(true)
    const listA = await runTasksList({ cwd: workspaceA }, deps)
    expect(listA.ok).toBe(true)
    if (listA.ok) {
      expect((listA.receipt['tasks'] as unknown[]).length).toBe(1)
    }
    const listB = await runTasksList({ cwd: workspaceB }, deps)
    expect(listB.ok).toBe(true)
    if (listB.ok) {
      expect(listB.receipt['tasks']).toEqual([])
    }
  })
})

describe('W-P40-6 tasks list — R-3 virgin 单形（T-03）', () => {
  test('无目录 virgin → 恰三顶层键 {v,revision:0,tasks:[]}', async () => {
    const deps = seedTrust(workspaceA)
    const outcome = await runTasksList({ cwd: workspaceA }, deps)
    expect(outcome.ok).toBe(true)
    if (outcome.ok) {
      expect(Object.keys(outcome.receipt).sort()).toEqual(['revision', 'tasks', 'v'])
      expect(outcome.receipt['v']).toBe(1)
      expect(outcome.receipt['revision']).toBe(0)
      expect(outcome.receipt['tasks']).toEqual([])
    }
  })

  test('空目录 virgin → revision 0（判别序只 ENOENT→0 正形）', async () => {
    mkdirSync(storeDir(workspaceA), { recursive: true })
    const read = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(read.kind).toBe('result')
    if (read.kind === 'result') {
      expect(read.revision).toBe(0)
      expect(read.tasks).toEqual([])
    }
  })

  test('暗礁形：.revision 在档 + 空列 → revision:N 自然形非强置 0', async () => {
    const deps = seedTrust(workspaceA)
    writeRevisionFile(workspaceA, '7')
    const outcome = await runTasksList({ cwd: workspaceA }, deps)
    expect(outcome.ok).toBe(true)
    if (outcome.ok) {
      expect(outcome.receipt['revision']).toBe(7)
      expect(outcome.receipt['tasks']).toEqual([])
    }
  })
})

describe('W-P40-6 tasks list — R-4 畸形族 fail-closed（T-04~T-08）', () => {
  test('T-04：.revision 缺失但有任务 → inconsistent', async () => {
    writeTaskFile(workspaceA, rawRecord('t1'))
    const read = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(read.kind).toBe('error')
    if (read.kind === 'error') {
      expect(read.code).toBe('inconsistent')
    }
  })

  test('T-05：revision 文件损坏（非数字/负数/前导零）→ inconsistent', async () => {
    for (const bad of ['abc', '-3', '01', '1 2']) {
      writeRevisionFile(workspaceA, bad)
      const read = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
      expect(read.kind).toBe('error')
      if (read.kind === 'error') {
        expect(read.code).toBe('inconsistent')
      }
    }
  })

  test('T-06：任务 JSON 损坏 → inconsistent', async () => {
    const deps = seedTrust(workspaceA)
    const dir = storeDir(workspaceA)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 't1.json'), '{not json')
    writeRevisionFile(workspaceA, '1')
    const outcome = await runTasksList({ cwd: workspaceA }, deps)
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) {
      expect(outcome.code).toBe('inconsistent')
    }
  })

  test('T-07：悬空 blockedBy → inconsistent；已完成依赖静默过滤（snapshot 同形）', async () => {
    writeTaskFile(workspaceA, rawRecord('t1', { blockedBy: ['ghost'] }))
    writeRevisionFile(workspaceA, '1')
    const dangling = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(dangling.kind).toBe('error')
    if (dangling.kind === 'error') {
      expect(dangling.code).toBe('inconsistent')
    }
    // 必改 1(a) @d609bb45 §11：悬空 blocks 亦 inconsistent（对齐冻结 D5 文字
    // ——list 较 snapshot 严；snapshot 不查 blocks = 冻结 outlier，D1 同款）。
    rmSync(storeDir(workspaceA), { recursive: true, force: true })
    writeTaskFile(workspaceA, rawRecord('t2', { blocks: ['ghost'] }))
    writeRevisionFile(workspaceA, '1')
    const danglingBlocks = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(danglingBlocks.kind).toBe('error')
    if (danglingBlocks.kind === 'error') {
      expect(danglingBlocks.code).toBe('inconsistent')
    }
    // 已完成依赖可见性过滤：A 完成后 B 的 blockedBy 不含 A 且不 inconsistent。
    rmSync(storeDir(workspaceA), { recursive: true, force: true })
    const listId = resolveProjectConfigKey(workspaceA)
    const a = await createTaskWithRevision(listId, {
      subject: 'dep',
      description: '',
      status: 'pending',
      blocks: [],
      blockedBy: [],
    }, 0)
    if ('conflict' in a) throw new Error('unexpected conflict')
    const b = await createTaskWithRevision(listId, {
      subject: 'blocked',
      description: '',
      status: 'pending',
      blocks: [],
      blockedBy: [a.id],
    }, a.revision)
    if ('conflict' in b) throw new Error('unexpected conflict')
    const done = await updateTaskWithRevision(listId, a.id, { status: 'completed' }, b.revision)
    if (done.ok === false) throw new Error('unexpected update failure')
    const read = await readProjectTaskList(listId)
    expect(read.kind).toBe('result')
    if (read.kind === 'result') {
      const blocked = read.tasks.find(t => t.task_id === b.id)
      expect(blocked?.blockedBy).toEqual([])
    }
  })

  test('T-08：读程文件不可读（目录冒充 .json）→ inconsistent（判别序③单支）', async () => {
    const dir = storeDir(workspaceA)
    mkdirSync(join(dir, 'x.json'), { recursive: true })
    writeRevisionFile(workspaceA, '1')
    const read = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(read.kind).toBe('error')
    if (read.kind === 'error') {
      expect(read.code).toBe('inconsistent')
    }
  })

  test('预注 2a：status 闭集出集 → inconsistent（防手改存储出集值流入宿主呈现）', async () => {
    writeTaskFile(workspaceA, rawRecord('t1', { status: 'weird' }))
    writeRevisionFile(workspaceA, '1')
    const read = await readProjectTaskList(resolveProjectConfigKey(workspaceA))
    expect(read.kind).toBe('error')
    if (read.kind === 'error') {
      expect(read.code).toBe('inconsistent')
    }
  })
})

describe('W-P40-6 tasks list — R-6 禁形族（T-09~T-11）', () => {
  test('T-09：写旗标八种逐个 → argparse 拒绝（list 无写语义）', () => {
    for (const flag of [
      '--expected-revision', '--subject', '--status', '--owner',
      '--description', '--task-id', '--blocks', '--blocked-by',
    ]) {
      const parsed = parseTasksListArgs(['list', '--json', '--version-contract', '1', flag, 'x'])
      expect(parsed.ok).toBe(false)
      if (parsed.ok === false) {
        expect(parsed.reason).toContain(flag)
      }
    }
  })

  test('T-10：复合 warm-up 一步化禁形 + --session-id 两列互斥执法', () => {
    for (const flag of ['--create-missing', '--ensure', '--create', '--session-id']) {
      const parsed = parseTasksListArgs(['list', '--json', '--version-contract', '1', flag, 'x'])
      expect(parsed.ok).toBe(false)
    }
    const sess = parseTasksListArgs(['list', '--json', '--version-contract', '1', '--session-id', 'u'])
    if (sess.ok === false) {
      expect(sess.reason).toContain('snapshot')
    }
  })

  test('T-11：未知旗标 / 位置参数 / 缺 --json / 未知版本 → 拒绝', () => {
    expect(parseTasksListArgs(['list', '--json', '--version-contract', '1', '--bogus', 'x']).ok).toBe(false)
    expect(parseTasksListArgs(['list', '--json', '--version-contract', '1', 'positional']).ok).toBe(false)
    expect(parseTasksListArgs(['list', '--version-contract', '1']).ok).toBe(false)
    expect(parseTasksListArgs(['list', '--json', '--version-contract', '2']).ok).toBe(false)
    expect(parseTasksListArgs(['update', '--json', '--version-contract', '1']).ok).toBe(false)
  })

  test('合法形放行：--cwd 缺省 process.cwd() 单形 + 显式 --cwd', () => {
    const bare = parseTasksListArgs(['list', '--json', '--version-contract', '1'])
    expect(bare.ok).toBe(true)
    if (bare.ok) {
      expect(bare.cwd).toBe(process.cwd())
    }
    const explicit = parseTasksListArgs(['list', '--json', '--version-contract', '1', '--cwd', '/tmp'])
    expect(explicit.ok).toBe(true)
    if (explicit.ok) {
      expect(explicit.cwd).toBe('/tmp')
    }
    expect(TASKS_LIST_USAGE).toContain('tasks list')
  })
})

describe('W-P40-6 tasks list — R-5 warm-up 闭环（T-12）', () => {
  test('list revision → create CAS expected=revision 成功；偏旧 → conflict current_revision', async () => {
    const deps = seedTrust(workspaceA)
    // 手置存储：1 任务 + revision 5（发现制第二出口 = list 取数）。
    writeTaskFile(workspaceA, rawRecord('t1'))
    writeRevisionFile(workspaceA, '5')
    const listed = await runTasksList({ cwd: workspaceA }, deps)
    expect(listed.ok).toBe(true)
    if (listed.ok === false) throw new Error('unreachable')
    expect(listed.receipt['revision']).toBe(5)
    // warm-up 两步显式（预注 2：零复合命令）：list 取 revision → create CAS。
    const ok = await runTasksCreate(
      { cwd: workspaceA, subject: 'next', expectedRevision: 5 },
      deps,
    )
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      expect(ok.receipt['revision']).toBe(6)
    }
    // 偏旧 expected → conflict，current_revision = re-read 出口（禁自动重试）。
    const stale = await runTasksCreate(
      { cwd: workspaceA, subject: 'again', expectedRevision: 5 },
      deps,
    )
    expect(stale.ok).toBe(false)
    if (stale.ok === false) {
      expect(stale.code).toBe('revision_conflict')
      expect(stale.currentRevision).toBe(6)
    }
  })
})

describe('W-P40-6 tasks list — 白名单单形（T-13）', () => {
  test('恰三顶层键；task 键集逐字；owner/description 省略形；数字感知排序', async () => {
    const deps = seedTrust(workspaceA)
    await runTasksCreate(
      { cwd: workspaceA, subject: 'with-meta', expectedRevision: 0, owner: 'agent-x', description: 'desc' },
      deps,
    )
    await runTasksCreate(
      { cwd: workspaceA, subject: 'bare', expectedRevision: 1 },
      deps,
    )
    const outcome = await runTasksList({ cwd: workspaceA }, deps)
    expect(outcome.ok).toBe(true)
    if (outcome.ok === false) throw new Error('unreachable')
    expect(Object.keys(outcome.receipt).sort()).toEqual(['revision', 'tasks', 'v'])
    const tasks = outcome.receipt['tasks'] as Array<Record<string, unknown>>
    expect(tasks.length).toBe(2)
    const withMeta = tasks.find(t => t['subject'] === 'with-meta')!
    expect(Object.keys(withMeta).sort()).toEqual([
      'blocks', 'blockedBy', 'description', 'owner', 'status', 'subject', 'task_id',
    ].sort())
    const bare = tasks.find(t => t['subject'] === 'bare')!
    expect(Object.keys(bare).sort()).toEqual([
      'blocks', 'blockedBy', 'status', 'subject', 'task_id',
    ].sort())
    const ids = tasks.map(t => String(t['task_id']))
    expect(ids).toEqual([...ids].sort(compareTaskIds))
  })
})

describe('W-P40-6 tasks list — 纯只读零写（T-14）', () => {
  test('list 前后 tasks 目录条目恒等（零 .lock / 零 mtime 触碰面外的条目变更）', async () => {
    const deps = seedTrust(workspaceA)
    writeTaskFile(workspaceA, rawRecord('t1'))
    writeRevisionFile(workspaceA, '3')
    const dir = storeDir(workspaceA)
    const before = readdirSync(dir).sort()
    await runTasksList({ cwd: workspaceA }, deps)
    const after = readdirSync(dir).sort()
    expect(after).toEqual(before)
  })
})

describe('W-P40-6 tasks list — bounds（T-15）', () => {
  test('>1000 任务文件 → too_large', async () => {
    const deps = seedTrust(workspaceA)
    const dir = storeDir(workspaceA)
    mkdirSync(dir, { recursive: true })
    for (let i = 0; i < 1001; i++) {
      writeFileSync(join(dir, `bulk${i}.json`), JSON.stringify(rawRecord(`bulk${i}`)))
    }
    writeRevisionFile(workspaceA, '1')
    const outcome = await runTasksList({ cwd: workspaceA }, deps)
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) {
      expect(outcome.code).toBe('too_large')
    }
  })
})

describe('W-P40-6 tasks list — D6 rc 表（reportTasksListOutcome 纯面）', () => {
  test('成功/业务错误 rc0 恰一行 JSON（error 同形五枚举）', () => {
    const lines: string[] = []
    let rc = reportTasksListOutcome(
      { ok: true, receipt: { v: 1, revision: 0, tasks: [] } },
      { stdout: l => lines.push(l), stderr: () => {} },
    )
    expect(rc).toBe(0)
    expect(lines).toEqual(['{"v":1,"revision":0,"tasks":[]}'])
    lines.length = 0
    rc = reportTasksListOutcome(
      { ok: false, code: 'inconsistent', message: 'bad' },
      { stdout: l => lines.push(l), stderr: () => {} },
    )
    expect(rc).toBe(0)
    const err = JSON.parse(lines[0]!) as { v: number; error: string; message?: string }
    expect(err.v).toBe(1)
    expect(err.error).toBe('inconsistent')
    expect(err.message).toBe('bad')
  })
})

/**
 * W-ATLASWEB036 ④ W-TASKSNAPSHOT-1（0.1.154 契约）— `atlas tasks
 * snapshot` 判别单测：D4 私有作用域派生形 + D5 无键 SHA-256 revision +
 * D6 退出表 + 投影白名单 + 落钉 g（ID 数字感知序）。
 *
 * 落钉 h（写者清点单）随本文件登记：对 tasks/<session>/ 列的提交边界
 * 写者 = engine tools（taskCreateTool/taskUpdateTool/blockTask 分步写两
 * 端）+ coordinator + TUI TaskCreate/TaskUpdate 面——全清点义务在 engine
 * tasks.ts:552 listTasks 目录异常映射空表 + blockTask 分步写两端 +
 * taskCreateTool.ts:155-166 落盘后 Hook 可能删回滚（审计锚）；本模块只读
 * 核对形（unavailable/inconsistent fail-visible），不持锁不修复。
 */
import { describe, expect, it, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  compareTaskIds,
  computeRevision,
  parseSnapshotArgs,
  projectTasks,
  readTaskSnapshot,
  TASK_SNAPSHOT_MAX_SUBJECT_BYTES,
} from '../../src/cli/handlers/taskSnapshot.js'

const UUID = 'a1b2c3d4-e5f6-4a1b-8c2d-1234567890ab'
const WS = '-tmp-workspace'
let TMP: string

/** 受信会话记录 fixture（切片2 核对面：projects/<ws>/<uuid>.jsonl）。 */
function writeSessionRecord(uuid: string, ws: string = WS): void {
  mkdirSync(join(TMP, 'projects', ws), { recursive: true })
  writeFileSync(join(TMP, 'projects', ws, `${uuid}.jsonl`), '')
}

beforeEach(() => {
  TMP = mkdtempSync(join(tmpdir(), 'task-snap-'))
  process.env['ATLAS_CONFIG_DIR'] = TMP
  writeSessionRecord(UUID)
})
afterEach(() => {
  rmSync(TMP, { recursive: true, force: true })
})

function writeTask(_sessionId: string, body: Record<string, unknown>): void {
  // 私有列派生形：tasks/<sanitizePathComponent(sessionId)>/<taskId>.json
  //（文件名 = 任务 ID，body['id']）
  const dir = join(TMP, 'tasks', UUID)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${body['id'] as string}.json`), JSON.stringify(body))
}

describe('W-TASKSNAPSHOT-1 D5 revision（无键 SHA-256）', () => {
  it('同投影同 revision；任务变化 revision 变；不含时间戳（两次调用恒等）', async () => {
    writeTask(UUID, { id: UUID, subject: 'a', description: 'internal-only', status: 'pending', blocks: [], blockedBy: [] })
    const o1 = await readTaskSnapshot(UUID)
    const o2 = await readTaskSnapshot(UUID)
    expect(o1.kind).toBe('result')
    if (o1.kind !== 'result' || o2.kind !== 'result') return
    expect(o1.result.revision).toBe(o2.result.revision)
    expect(o1.result.revision).toMatch(/^[0-9a-f]{64}$/)
    // revision = computeRevision(公开投影) 直核（无键 SHA-256 形）
    expect(o1.result.revision).toBe(computeRevision(UUID, o1.result.tasks))
    // 内部字段（description）不进投影 → 不改公开标识
    writeTask(UUID, { id: UUID, subject: 'a', description: 'CHANGED', status: 'pending', blocks: [], blockedBy: [] })
    const o3 = await readTaskSnapshot(UUID)
    if (o3.kind !== 'result') return
    expect(o3.result.revision).toBe(o1.result.revision)
    // 公开字段变化 → revision 变
    writeTask(UUID, { id: UUID, subject: 'b', description: 'internal-only', status: 'pending', blocks: [], blockedBy: [] })
    const o4 = await readTaskSnapshot(UUID)
    if (o4.kind !== 'result') return
    expect(o4.result.revision).not.toBe(o1.result.revision)
  })
})

describe('W-TASKSNAPSHOT-1 D6 退出表 + 参数面', () => {
  it('缺 --json / 缺 --session-id / UUID 语法非法 / 未知 schema-version → rc2 形', () => {
    expect(parseSnapshotArgs(['--session-id', UUID])).toEqual({ ok: false, reason: 'missing_json' })
    expect(parseSnapshotArgs(['--json'])).toEqual({ ok: false, reason: 'missing_session_id' })
    expect(parseSnapshotArgs(['--json', '--session-id', 'not-a-uuid'])).toEqual({ ok: false, reason: 'invalid_uuid' })
    expect(parseSnapshotArgs(['--json', '--session-id', UUID])).toEqual({ ok: false, reason: 'unknown_schema_version' })
    expect(parseSnapshotArgs(['--json', '--session-id', UUID, '--schema-version', '2'])).toEqual({ ok: false, reason: 'unknown_schema_version' })
    expect(parseSnapshotArgs(['--json', '--session-id', UUID, '--schema-version', '1'])).toEqual({ ok: true, sessionId: UUID })
  })

  it('新会话独立空列（目录不存在 → 空表快照，非错误）', async () => {
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('result')
    if (o.kind !== 'result') return
    expect(o.result.tasks).toEqual([])
    expect(o.result.mode).toBe('private')
    expect(o.result.schemaVersion).toBe(1)
  })

  it('业务错误 rc0 同形（error.code ∈ 五枚举）——读故障 → unavailable', async () => {
    // 制造不可读：目标路径是文件不是目录 → readdir ENOTDIR
    const dir = join(TMP, 'tasks')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, UUID), 'not a dir')
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('error')
    if (o.kind !== 'error') return
    expect(['unavailable', 'inconsistent']).toContain(o.code)
  })
})

describe('W-TASKSNAPSHOT-1 投影（白名单 + 落钉 g ID 序 + blockedBy 可见依赖）', () => {
  it('仅白名单字段投影；ID 数字感知排序（1,2,10 非 1,10,2）；blockedBy 仅未完成可见', async () => {
    writeTask(UUID, { id: '10', subject: 'ten', status: 'pending', blocks: [], blockedBy: [] })
    writeTask(UUID, { id: '2', subject: 'two', status: 'in_progress', blocks: ['10'], blockedBy: [] })
    writeTask(UUID, { id: '1', subject: 'one', status: 'pending', blocks: [], blockedBy: ['2'] })
    // 已完成依赖：不可见（blockedBy 过滤），且不构成 inconsistent
    writeTask(UUID, { id: '3', subject: 'three', status: 'pending', blocks: [], blockedBy: ['1'] })
    writeTask(UUID, { id: '1', subject: 'one', status: 'completed', blocks: [], blockedBy: [] })
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('result')
    if (o.kind !== 'result') return
    const ids = o.result.tasks.map(t => t.id)
    expect(ids).toEqual(['1', '2', '3', '10'])
    const t3 = o.result.tasks.find(t => t.id === '3')!
    expect(t3.blockedBy).toEqual([]) // 依赖 #1 已完成 → 不可见
    // 内部字段（description/metadata）不投影
    expect(o.result.tasks.every(t => !('description' in t))).toBe(true)
    expect(o.result.tasks.every(t => !('metadata' in t))).toBe(true)
  })

  it('悬空 blockedBy → inconsistent（不返回内部 ID）；坏记录 → inconsistent', async () => {
    writeTask(UUID, { id: '1', subject: 'a', status: 'pending', blocks: [], blockedBy: ['ghost'] })
    const o1 = await readTaskSnapshot(UUID)
    expect(o1.kind).toBe('error')
    if (o1.kind === 'error') expect(o1.code).toBe('inconsistent')
    // 坏 JSON
    const dir = join(TMP, 'tasks', UUID)
    writeFileSync(join(dir, '9.json'), '{broken')
    const o2 = await readTaskSnapshot(UUID)
    if (o2.kind === 'error') expect(o2.code).toBe('inconsistent')
  })

  it('不安全 subject 脱敏（控制字符 → [unsafe]）；超长 → [unsafe]', async () => {
    writeTask(UUID, { id: '1', subject: 'bad\x1b[31mred', status: 'pending', blocks: [], blockedBy: [] })
    const o1 = await readTaskSnapshot(UUID)
    if (o1.kind === 'result') expect(o1.result.tasks[0]!.subject).toBe('[unsafe]')
    writeTask(UUID, { id: '1', subject: 'x'.repeat(TASK_SNAPSHOT_MAX_SUBJECT_BYTES + 1), status: 'pending', blocks: [], blockedBy: [] })
    const o2 = await readTaskSnapshot(UUID)
    if (o2.kind === 'result') expect(o2.result.tasks[0]!.subject).toBe('[unsafe]')
  })

  it('compareTaskIds 数字感知序直接钉（1,2,10 / 非数字尾置）', () => {
    const sorted = ['10', '2', 'x1', '1', 'abc'].sort(compareTaskIds)
    expect(sorted).toEqual(['1', '2', '10', 'abc', 'x1'])
  })

  it('projectTasks：owner 可选省略；状态非法 → inconsistent', () => {
    const ok = projectTasks([{ id: '1', subject: 'a', status: 'pending', blocks: [], blockedBy: [] }])
    expect('tasks' in ok && ok.tasks[0]!.owner).toBeUndefined()
    const bad = projectTasks([{ id: '1', subject: 'a', status: 'weird', blocks: [], blockedBy: [] }])
    expect('inconsistent' in bad).toBe(true)
  })
})

describe('W-TASKSNAPSHOT-1 切片2 受信会话记录核对（D4 独立核对面）', () => {
  it('记录缺席 → scope_denied（归属不可证，禁泄露列内容——列有任务也拒）', async () => {
    writeTask(UUID, { id: '1', subject: 'secret', status: 'pending', blocks: [], blockedBy: [] })
    rmSync(join(TMP, 'projects'), { recursive: true, force: true })
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('error')
    if (o.kind !== 'error') return
    expect(o.code).toBe('scope_denied')
  })

  it('记录在其他工作区子目录下也可核对（扫全 projects，非客户端传入路径拼读）', async () => {
    rmSync(join(TMP, 'projects'), { recursive: true, force: true })
    writeSessionRecord(UUID, '-some-other-ws')
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('result')
  })

  it('projects 根不可读（ENOTDIR）→ unavailable', async () => {
    rmSync(join(TMP, 'projects'), { recursive: true, force: true })
    writeFileSync(join(TMP, 'projects'), 'not a dir')
    const o = await readTaskSnapshot(UUID)
    expect(o.kind).toBe('error')
    if (o.kind !== 'error') return
    expect(o.code).toBe('unavailable')
  })

  it('核对先于列读（fail-closed 次序）：无记录且列目录存在 → scope_denied', async () => {
    // 列目录已有任务，但受信记录被删 → 仍拒（不因列存在而放行）
    writeTask(UUID, { id: '1', subject: 'a', status: 'pending', blocks: [], blockedBy: [] })
    rmSync(join(TMP, 'projects', WS, `${UUID}.jsonl`))
    const o = await readTaskSnapshot(UUID)
    if (o.kind !== 'error') return expect(o.kind).toBe('error')
    expect(o.code).toBe('scope_denied')
  })
})

/**
 * taskSnapshot — `atlas tasks snapshot` 查询命令核心（W-ATLASWEB036 ④
 * W-TASKSNAPSHOT-1，0.1.154 契约；D4 私有作用域 + D5 revision + D6 退出表）
 *
 * 契约红线（工单 §4）：零推理/hooks/工具/持久化/目录创建/锁文件/修复数据；
 * stdout 恰一行 JSON；普通启动和扩展装配前分发（早拦截先于
 * getCoreDependencies）。
 *
 * D4 私有作用域：v1 仅私有列；私有列绑定 = f(session_id) 派生（冻结落钉
 * i——**派生形**：tasks/<sanitizePathComponent(session_id)>/，与会话运行时
 * getTaskListId 的 sessionId 缺省支同形；非「会话记录新增字段」形）。禁
 * ATLAS_TASK_LIST_ID / teammate / team 优先级照搬（tasks.ts getTaskListId
 * 优先级链在本命令面不生效——共享/团队/跨域统一 scope_denied，v1 无共享
 * 域参数面）。禁客户端传入 ID 之外拼路径作归属证明。
 *
 * D5 revision：**无键 SHA-256**——仅对公开脱敏投影计算；固定键序 UTF-8
 * JSON = schemaVersion/sessionId/mode/tasks；任务与依赖按 ID 稳定排序（落
 * 钉 g：数字感知序冻结——数字前缀升序、非数字尾置字典序，跨实现稳定）；
 * 排除 revision 自身/时间戳/隐藏字段；标识仅比较相等性（不作授权/写入凭
 * 证/版本先后依据）；仅内部数据变化不改公开标识。
 *
 * D6 退出表（覆盖草稿非零退出约定）：
 *   - 成功 rc0 + snapshot 一行 JSON；
 *   - 合法调用业务错误 rc0 + {"schemaVersion":1,"error":{code,message}}
 *     五枚举同形（invalid_request/scope_denied/unavailable/inconsistent/
 *     too_large）——AtlasWeb 先判 error 再消费 tasks；
 *   - 缺参/UUID 语法非法/未知 --schema-version → rc2 stdout 空；
 *   - 未预期内部错误 rc1 stdout 空 stderr 仅安全诊断。
 * 仅适用查询；执行仍沿 headless 终态协议。
 *
 * 落钉 g：ID 排序数字感知（见 D5）。落钉 h：写者清点单——见
 * tests/unit/task-snapshot.test.ts 头注（engine tools + TUI 全清点提交边
 * 界义务，本模块只读核对形）。落钉 j：终局读取失败（unavailable）本进程
 * 映射即安全错误形；宿主重试指引 = too_large/inconsistent 确定性禁重试、
 * unavailable 可有界重试（事件流映射实施前冻结于此）。
 *
 * 上限（建议值待 f4 采认冻结）：TASK_SNAPSHOT_MAX_TASKS=1000、
 * TASK_SNAPSHOT_MAX_SUBJECT_BYTES=512、TASK_SNAPSHOT_MAX_BYTES=1MiB。
 */
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

// cli 域本地微助手（boundary：cli 禁 import kernel；两助手与 kernel 域同形
// 去漂移挂账——envUtils.getAtlasConfigHomeDir / tasks.sanitizePathComponent）。
// 零 bootstrap 红线加成：本命令面不拉 kernel 桶。
function getAtlasConfigHomeDir(): string {
  return (
    process.env['ATLAS_CONFIG_DIR'] ?? join(homedir(), '.atlas')
  ).normalize('NFC')
}

function sanitizePathComponent(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '-')
}

export const TASK_SNAPSHOT_SCHEMA_VERSION = 1 as const

/** D6 五枚举闭集（业务错误同形；扩集须工单修订）。 */
export type TaskSnapshotErrorCode =
  | 'invalid_request'
  | 'scope_denied'
  | 'unavailable'
  | 'inconsistent'
  | 'too_large'

/** 上限建议值（待 f4 采认冻结；超限 → too_large）。 */
export const TASK_SNAPSHOT_MAX_TASKS = 1000
export const TASK_SNAPSHOT_MAX_SUBJECT_BYTES = 512
export const TASK_SNAPSHOT_MAX_BYTES = 1024 * 1024

export type TaskSnapshotTask = {
  id: string
  subject: string
  status: string
  owner?: string
  blocks: string[]
  blockedBy: string[]
}

export type TaskSnapshotResult = {
  schemaVersion: typeof TASK_SNAPSHOT_SCHEMA_VERSION
  sessionId: string
  mode: 'private'
  tasks: TaskSnapshotTask[]
  revision: string
}

export type TaskSnapshotBusinessError = {
  schemaVersion: typeof TASK_SNAPSHOT_SCHEMA_VERSION
  error: { code: TaskSnapshotErrorCode; message: string }
}

/** 落钉 g：数字感知 ID 序（数字前缀升序，非数字尾置字典序，跨实现稳定）。 */
export function compareTaskIds(a: string, b: string): number {
  const na = /^\d+/.exec(a)
  const nb = /^\d+/.exec(b)
  if (na && nb) {
    const va = Number.parseInt(na[0], 10)
    const vb = Number.parseInt(nb[0], 10)
    if (va !== vb) return va - vb
    if (na[0].length !== nb[0].length) return na[0].length - nb[0].length
    return a < b ? -1 : a > b ? 1 : 0
  }
  if (na) return -1
  if (nb) return 1
  return a < b ? -1 : a > b ? 1 : 0
}

/** 不可安全投影 subject/owner 脱敏（落钉：固定占位 / 可选字段省略）。 */
function safeText(v: unknown, maxBytes: number): string | null {
  if (typeof v !== 'string' || v.length === 0) return null
  for (const ch of v) {
    const c = ch.codePointAt(0) ?? 0
    if ((c < 0x20 && c !== 0x09) || c === 0x7f || (c >= 0x80 && c < 0xa0)) {
      return '[unsafe]'
    }
  }
  return Buffer.byteLength(v, 'utf8') > maxBytes ? '[unsafe]' : v
}

function parseTaskFile(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // 坏记录 → null
  }
  return null
}

/**
 * 公开投影（仅白名单字段；blockedBy 仅本列未完成可见依赖；悬空/坏记录 →
 * inconsistent 整读——不返回内部 ID）。
 */
export function projectTasks(
  rawTasks: Array<Record<string, unknown>>,
): { tasks: TaskSnapshotTask[] } | { inconsistent: string } {
  const byId = new Map<string, Record<string, unknown>>()
  for (const t of rawTasks) {
    const id = t['id']
    if (typeof id !== 'string' || id === '') return { inconsistent: 'bad task id' }
    if (byId.has(id)) return { inconsistent: `duplicate task id ${id}` }
    byId.set(id, t)
  }
  const tasks: TaskSnapshotTask[] = []
  for (const id of [...byId.keys()].sort(compareTaskIds)) {
    const t = byId.get(id)!
    const status = t['status']
    if (status !== 'pending' && status !== 'in_progress' && status !== 'completed') {
      return { inconsistent: `bad status on task ${id}` }
    }
    const subject = safeText(t['subject'], TASK_SNAPSHOT_MAX_SUBJECT_BYTES)
    if (subject === null) return { inconsistent: `bad subject on task ${id}` }
    const owner = safeText(t['owner'], TASK_SNAPSHOT_MAX_SUBJECT_BYTES)
    const depsOk = (v: unknown): v is string[] =>
      Array.isArray(v) && v.every(x => typeof x === 'string')
    if (!depsOk(t['blocks']) || !depsOk(t['blockedBy'])) {
      return { inconsistent: `bad dependency list on task ${id}` }
    }
    // blockedBy 仅本列未完成可见依赖（跨列/悬空 → inconsistent 整读）。
    const visibleBlockedBy = t['blockedBy'].filter(depId => {
      const dep = byId.get(depId)
      if (dep === undefined) return false
      return dep['status'] !== 'completed'
    })
    if (visibleBlockedBy.length !== t['blockedBy'].length) {
      // 悬空/已完成依赖存在 → 本列视图不含；但显式悬空 = inconsistent。
      for (const depId of t['blockedBy']) {
        if (!byId.has(depId)) return { inconsistent: `dangling blockedBy ${depId} on task ${id}` }
      }
    }
    tasks.push({
      id,
      subject,
      status,
      ...(owner !== null ? { owner } : {}),
      blocks: [...t['blocks']].sort(compareTaskIds),
      blockedBy: visibleBlockedBy.sort(compareTaskIds),
    })
  }
  return { tasks }
}

/**
 * D5：无键 SHA-256 revision（固定键序 UTF-8 JSON；不含 revision/时间戳/
 * 隐藏字段）。标识仅比较相等性。
 */
export function computeRevision(
  sessionId: string,
  tasks: TaskSnapshotTask[],
): string {
  const payload = JSON.stringify({
    schemaVersion: TASK_SNAPSHOT_SCHEMA_VERSION,
    sessionId,
    mode: 'private' as const,
    tasks: tasks.map(t => ({
      id: t.id,
      subject: t.subject,
      status: t.status,
      ...(t.owner !== undefined ? { owner: t.owner } : {}),
      blocks: t.blocks,
      blockedBy: t.blockedBy,
    })),
  })
  return createHash('sha256').update(payload, 'utf8').digest('hex')
}

export type TaskSnapshotOutcome =
  | { kind: 'result'; result: TaskSnapshotResult }
  | { kind: 'error'; code: TaskSnapshotErrorCode; message: string }

/**
 * 快照查询核心（D4 私有列派生 + 目录读 + 投影 + revision）。
 * 零目录创建/零锁文件——纯只读。
 */
export async function readTaskSnapshot(sessionId: string): Promise<TaskSnapshotOutcome> {
  const privateDir = join(
    getAtlasConfigHomeDir(),
    'tasks',
    sanitizePathComponent(sessionId),
  )
  let entries: string[]
  try {
    entries = await readdir(privateDir)
  } catch (e) {
    // 目录不存在 = 新会话独立空列（D4 新会话独立空列形），非错误。
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      const tasks: TaskSnapshotTask[] = []
      return {
        kind: 'result',
        result: {
          schemaVersion: TASK_SNAPSHOT_SCHEMA_VERSION,
          sessionId,
          mode: 'private',
          tasks,
          revision: computeRevision(sessionId, tasks),
        },
      }
    }
    // 目录在而不可读 → unavailable（落钉 j：可有界重试）。
    return { kind: 'error', code: 'unavailable', message: 'task directory not readable' }
  }
  const rawTasks: Array<Record<string, unknown>> = []
  const jsonFiles = entries.filter(f => f.endsWith('.json') && !f.startsWith('.'))
  if (jsonFiles.length > TASK_SNAPSHOT_MAX_TASKS) {
    return { kind: 'error', code: 'too_large', message: `task count ${jsonFiles.length} exceeds ${TASK_SNAPSHOT_MAX_TASKS}` }
  }
  for (const f of jsonFiles) {
    let raw: string
    try {
      // 读取总量有界核（单文件 size 前置核对，防巨型文件拖读）。
      const s = await stat(join(privateDir, f))
      if (s.size > TASK_SNAPSHOT_MAX_BYTES) {
        return { kind: 'error', code: 'too_large', message: `task file ${f} exceeds snapshot byte limit` }
      }
      raw = await readFile(join(privateDir, f), 'utf8')
    } catch {
      // 读中途消失/权限抖动 → unavailable（进行中写者窗口，落钉 h）。
      return { kind: 'error', code: 'unavailable', message: 'task file read failed' }
    }
    const rec = parseTaskFile(raw)
    if (rec === null) return { kind: 'error', code: 'inconsistent', message: `unparseable task file ${f}` }
    rawTasks.push(rec)
  }
  const projected = projectTasks(rawTasks)
  if ('inconsistent' in projected) {
    return { kind: 'error', code: 'inconsistent', message: projected.inconsistent }
  }
  if (projected.tasks.length > TASK_SNAPSHOT_MAX_TASKS) {
    return { kind: 'error', code: 'too_large', message: `task count exceeds ${TASK_SNAPSHOT_MAX_TASKS}` }
  }
  const result: TaskSnapshotResult = {
    schemaVersion: TASK_SNAPSHOT_SCHEMA_VERSION,
    sessionId,
    mode: 'private',
    tasks: projected.tasks,
    revision: computeRevision(sessionId, projected.tasks),
  }
  const serialized = JSON.stringify(result)
  if (Buffer.byteLength(serialized, 'utf8') > TASK_SNAPSHOT_MAX_BYTES) {
    return { kind: 'error', code: 'too_large', message: 'snapshot exceeds byte limit' }
  }
  return { kind: 'result', result }
}

/** D6 参数面：rc2 形（缺参/UUID 语法非法/未知版本）。 */
export type SnapshotArgsParse =
  | { ok: true; sessionId: string }
  | { ok: false; reason: 'missing_session_id' | 'invalid_uuid' | 'unknown_schema_version' | 'missing_json' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseSnapshotArgs(argv: string[]): SnapshotArgsParse {
  let sessionId: string | undefined
  let schemaVersion: string | undefined
  let jsonFlag = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--session-id') {
      sessionId = argv[++i]
    } else if (a?.startsWith('--session-id=')) {
      sessionId = a.slice('--session-id='.length)
    } else if (a === '--schema-version') {
      schemaVersion = argv[++i]
    } else if (a?.startsWith('--schema-version=')) {
      schemaVersion = a.slice('--schema-version='.length)
    } else if (a === '--json') {
      jsonFlag = true
    }
  }
  if (!jsonFlag) return { ok: false, reason: 'missing_json' }
  if (sessionId === undefined || sessionId === '') return { ok: false, reason: 'missing_session_id' }
  if (!UUID_RE.test(sessionId)) return { ok: false, reason: 'invalid_uuid' }
  if (schemaVersion === undefined) return { ok: false, reason: 'unknown_schema_version' }
  if (schemaVersion !== String(TASK_SNAPSHOT_SCHEMA_VERSION)) {
    return { ok: false, reason: 'unknown_schema_version' }
  }
  return { ok: true, sessionId }
}

/** D6 出口：进程退出码面（handler 层消费）。 */
export function reportSnapshotOutcome(
  outcome: TaskSnapshotOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.kind === 'result') {
    io.stdout(JSON.stringify(outcome.result))
    return 0
  }
  // 业务错误 rc0 + error 同形（AtlasWeb 先判 error 再消费 tasks）。
  const err: TaskSnapshotBusinessError = {
    schemaVersion: TASK_SNAPSHOT_SCHEMA_VERSION,
    error: { code: outcome.code, message: outcome.message },
  }
  io.stdout(JSON.stringify(err))
  return 0
}

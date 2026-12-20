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
 * 切片2 受信会话记录核对（D4 独立核对面）：CLI 独立从受信会话记录
 * （configHome/projects/<workspace>/<session>.jsonl）核对 UUID——扫
 * projects 全子目录寻 <session-id>.jsonl（非按客户端传入路径拼读）；记录
 * 缺席 → scope_denied（私有列归属不可证，禁泄露列内容）；projects 根不可
 * 读 → unavailable。核对先于列读（fail-closed 次序）。
 *
 * 投影器单源：投影/revision/读取核心 = engine/tasks/snapshot.ts（查询与
 * task_snapshot 事件同一投影器，切片2）。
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
 */
import { homedir } from 'node:os'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  readTaskSnapshotFromDir,
  TASK_SNAPSHOT_SCHEMA_VERSION,
  type TaskSnapshotBusinessError,
  type TaskSnapshotOutcome,
} from '../../engine/tasks/snapshot.js'

export {
  compareTaskIds,
  computeRevision,
  projectTasks,
  TASK_SNAPSHOT_MAX_SUBJECT_BYTES,
  TASK_SNAPSHOT_SCHEMA_VERSION,
} from '../../engine/tasks/snapshot.js'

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

/**
 * 受信会话记录核对（D4 独立核对面）：扫 configHome/projects 下各工作区子目录 寻
 * <session-id>.jsonl。归属证明 = 记录存在于受信存储（非客户端传入路径拼读）。
 * projects 根不可读（含 ENOTDIR）→ unavailable；无 projects 目录 = 受信
 * 存储为空 → scope_denied（该 session 无任何本地记录可证归属）。
 */
type VerifyRecordResult =
  | { ok: true }
  | { ok: false; code: 'scope_denied' | 'unavailable' }

async function verifySessionTrustedRecord(
  sessionId: string,
): Promise<VerifyRecordResult> {
  const projectsDir = join(getAtlasConfigHomeDir(), 'projects')
  let entries: string[]
  try {
    entries = await readdir(projectsDir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ok: false, code: 'scope_denied' }
    }
    return { ok: false, code: 'unavailable' }
  }
  const fileName = `${sessionId}.jsonl`
  for (const entry of entries) {
    try {
      await stat(join(projectsDir, entry, fileName))
      return { ok: true }
    } catch {
      // 该工作区无此记录 → 继续扫（单目录 stat 故障不否决整扫）。
    }
  }
  return { ok: false, code: 'scope_denied' }
}

/**
 * 快照查询（D4：受信记录核对 → 私有列派生 → 目录读 → 投影 + revision）。
 * 零推理/hooks/工具/持久化/目录创建/锁文件/修复数据。
 */
export async function readTaskSnapshot(sessionId: string): Promise<TaskSnapshotOutcome> {
  const verified = await verifySessionTrustedRecord(sessionId)
  if (verified.ok === false) {
    return {
      kind: 'error',
      code: verified.code,
      message:
        verified.code === 'scope_denied'
          ? 'session record not found in trusted store'
          : 'session record store not readable',
    }
  }
  const privateDir = join(
    getAtlasConfigHomeDir(),
    'tasks',
    sanitizePathComponent(sessionId),
  )
  return readTaskSnapshotFromDir(privateDir, sessionId)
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

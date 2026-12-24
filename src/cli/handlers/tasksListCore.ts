/**
 * tasksListCore — `atlas tasks list` 项目列读命令核心（W-P40-6，工单 v1.2
 * @ecf61fdf + SDD @6f54436f 全案；写面 tasksWriteCore 同族 D6 rc 形）。
 *
 * 面定形（Form A 逐字冻结，工单 §2 + 预注 4）：
 *   atlas tasks list --json --version-contract 1 [--cwd <dir>]
 * `--cwd` 缺省 = process.cwd() 单形；非存在目录不预检 = virgin 形（D6 裁定，
 * 与 create CAS 首建语义对称）。
 *
 * C3-(a) 两列互斥（执法面 = 旗标面）：**list = 项目列读**
 * （f(cwd canonical)）；**snapshot = 会话私有列读**（f(session_id)）——两
 * 命令两列零交集。list 拒 `--session-id`（rc2，两列互斥结构性执法——旗标
 * 面即列边界）。
 *
 * D1 双义显文（f4 终裁 @ecf61fdf §8）：本面回执 `revision` = **写事件计数
 * 器**（number，与 create/update 写回执 revision 同义同源——warm-up 出口：
 * list 取 revision → create --expected-revision，两步显式，零复合命令）；
 * snapshot 回执 `revision` = D5 内容哈希（string）——两命令同词不同义，
 * 消费端禁混族。
 *
 * R-6 禁形族（argparse 拒绝 → rc2）：① 任何写旗标（list 无写语义——写旗
 * 标 = 调用方混面，fail-fast）；② 复合 warm-up 一步化（--create-missing/
 * --ensure/--create 族——warm-up = 调用方两步显式，零隐藏写）；③
 * `--session-id`（会话列命名空间）；④ 未知名目旗标 / 位置参数（坏参数也不
 * 得落入普通启动）。
 *
 * 失败枚举闭集（读面五枚举族，D3 裁定——scope_denied 字符串值同 trust 族
 * 判定同源；trust 基础设施故障 → unavailable，读面无写面 storage_error 值）：
 *   invalid_request / scope_denied / unavailable / inconsistent / too_large
 *
 * rc 形（D6 家族同文）：成功/业务失败 rc0 恰一行 JSON（{v:1,…} 或
 * {v:1,error:code,…}）；argv 语法违规 rc2 stdout 空；未预期内部异常 rc1。
 */
import {
  queryTrustStatus,
  type TrustCoreDeps,
} from '../permissionsTrustCore.js'
import { resolveProjectConfigKey } from '../../kernel/utils/configWriteCore.js'
import { normalizePathForConfigKey } from '../../kernel/utils/pathKey.js'
import { findCanonicalGitRootLexical } from '../../kernel/utils/git.js'
import {
  readProjectTaskList,
} from '../../engine/tasks/listRead.js'
import { getTasksDir } from '../../engine/tasks/tasks.js'
import { TASK_SNAPSHOT_MAX_BYTES } from '../../engine/tasks/snapshot.js'
import { existsSync } from 'fs'
import { resolve } from 'path'

/**
 * 存储键卡 2 迁移面③（工单 @cbb5d653）：tasks 列键 [realpath]→[字面] 两代
 * 过渡读回退（与 memory 面①②同策、判据腿独立）。链级窗锚=卡 2 发布
 * （2026-12-27T00:00Z）+ 窗常数 30 天；now 参=时钟注入隔离面。写恒当前键
 * （tasksWriteCore 经 resolveProjectConfigKey CT2 realpath 形）——本 seam 仅
 * 读面，旧字面键目录孤儿化保留只读。
 */
export const TASKS_MIGRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
export const TASKS_MIGRATION_ANCHOR_MS = Date.parse('2026-12-27T00:00:00Z')

export function tasksMigrationWindowOpen(now: number = Date.now()): boolean {
  return now - TASKS_MIGRATION_ANCHOR_MS < TASKS_MIGRATION_WINDOW_MS
}

/**
 * 列读键选择（两代 newest-first，有界禁递归）：gen1（realpath 键，当前写
 * 键）目录在场或窗外 → gen1；窗内 gen1 缺席且 gen2（0.1.180 前词法 canonical
 * 键，逐字节复现旧形）在场 → gen2；否则 gen1。副作用零（existsSync 判定）。
 * 非 git cwd：键无 realpath 分歧 → gen1≡gen2。
 */
export function resolveTaskListReadKey(
  cwd: string,
  now: number = Date.now(),
): string {
  const current = resolveProjectConfigKey(cwd)
  if (existsSync(getTasksDir(current)) || !tasksMigrationWindowOpen(now)) {
    return current
  }
  const lexicalGitRoot = findCanonicalGitRootLexical(cwd)
  const legacyKey = normalizePathForConfigKey(lexicalGitRoot ?? resolve(cwd))
  if (legacyKey !== current && existsSync(getTasksDir(legacyKey))) {
    return legacyKey
  }
  return current
}

export const TASKS_LIST_VERSION = '1'

export const TASKS_LIST_USAGE =
  'usage: atlas tasks list --json --version-contract 1 [--cwd <dir>]'

export type ParsedTasksListArgs =
  | { ok: true; cwd: string }
  | { ok: false; reason: string }

/** list 面合法旗标闭集（R-6：集外全拒——写旗标/复合 warm-up/--session-id
 * 均不在集内，逐个 fail-fast）。 */
const LIST_ALLOWED_FLAGS = new Set(['--json', '--version-contract', '--cwd'])

function isFlag(value: string): boolean {
  return value.startsWith('--')
}

/** D6 参数面解析（rc2 形判别；写面 parseTasksWriteArgs 同族手卷形）。 */
export function parseTasksListArgs(argv: string[]): ParsedTasksListArgs {
  if (argv.length === 0 || argv[0] !== 'list') {
    return { ok: false, reason: 'verb must be list' }
  }
  const rest = argv.slice(1)
  if (!rest.includes('--json')) {
    return { ok: false, reason: 'missing --json' }
  }
  const contractIdx = rest.findIndex(
    a => a === '--version-contract' || a.startsWith('--version-contract='),
  )
  if (contractIdx === -1) {
    return { ok: false, reason: 'missing --version-contract' }
  }
  const contractEq = rest[contractIdx]!.startsWith('--version-contract=')
  const contract = contractEq
    ? rest[contractIdx]!.slice('--version-contract='.length)
    : rest[contractIdx + 1]
  if (contract !== TASKS_LIST_VERSION) {
    return {
      ok: false,
      reason: `unsupported --version-contract (expected ${TASKS_LIST_VERSION})`,
    }
  }
  // 值旗标集（其后的非旗标 token = 旗标值，非位置参数）。
  const VALUE_FLAGS = new Set(['--version-contract', '--cwd'])
  for (let i = 0; i < rest.length; i++) {
    const entry = rest[i]!
    if (!isFlag(entry)) {
      return { ok: false, reason: `unexpected positional argument ${entry}` }
    }
    const name = entry.includes('=') ? entry.slice(0, entry.indexOf('=')) : entry
    if (!LIST_ALLOWED_FLAGS.has(name)) {
      if (name === '--session-id') {
        // C3-(a) 两列互斥执法显文：会话列 = tasks snapshot 命名空间。
        return {
          ok: false,
          reason: 'tasks list reads the project column; --session-id belongs to tasks snapshot (columns are disjoint)',
        }
      }
      return { ok: false, reason: `unknown or write flag ${name} (list is read-only)` }
    }
    if (VALUE_FLAGS.has(name) && !entry.includes('=')) {
      i++ // 跳过旗标值 token
    }
  }
  const getString = (name: string): string | undefined => {
    const idx = rest.findIndex(a => a === name || a.startsWith(`${name}=`))
    if (idx === -1) return undefined
    const entry = rest[idx]!
    if (entry.startsWith(`${name}=`)) return entry.slice(name.length + 1)
    const next = rest[idx + 1]
    if (next === undefined || isFlag(next)) return undefined
    return next
  }
  // 预注 4：--cwd 缺省 = process.cwd() 单形（D6 裁定不预检）。
  const cwd = getString('--cwd') ?? process.cwd()
  return { ok: true, cwd }
}

export type TasksListCoreDeps = TrustCoreDeps

export type TasksListErrorCode =
  | 'invalid_request'
  | 'scope_denied'
  | 'unavailable'
  | 'inconsistent'
  | 'too_large'

export type TasksListOutcome =
  | { ok: true; receipt: Record<string, unknown> }
  | { ok: false; code: TasksListErrorCode; message?: string }

/**
 * list 读核（纯只读：trust 同门 → engine 店单源读 → 白名单回执；
 * T-01/02/03/04~08/12/13/15 腿本体）。
 */
export async function runTasksList(
  args: { cwd: string },
  deps: TasksListCoreDeps = {},
): Promise<TasksListOutcome> {
  const trustDeps: TrustCoreDeps = {}
  if (deps.file !== undefined) trustDeps.file = deps.file
  if (deps.readFileText !== undefined) trustDeps.readFileText = deps.readFileText
  const trust = queryTrustStatus(args.cwd, trustDeps)
  if (trust.ok === false) {
    return { ok: false, code: 'unavailable', message: 'trust config not readable' }
  }
  if (trust.status.effective !== true) {
    return { ok: false, code: 'scope_denied' }
  }
  const read = await readProjectTaskList(resolveTaskListReadKey(args.cwd))
  if (read.kind === 'error') {
    return { ok: false, code: read.code, message: read.message }
  }
  const receipt = { v: 1, revision: read.revision, tasks: read.tasks }
  if (Buffer.byteLength(JSON.stringify(receipt), 'utf8') > TASK_SNAPSHOT_MAX_BYTES) {
    return { ok: false, code: 'too_large', message: 'result exceeds byte bound' }
  }
  return { ok: true, receipt }
}

/** D6 出口（进程退出码面；tasksListCli 消费；snapshot reportSnapshotOutcome 同形）。 */
export function reportTasksListOutcome(
  outcome: TasksListOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.ok === true) {
    io.stdout(JSON.stringify(outcome.receipt))
    return 0
  }
  io.stdout(
    JSON.stringify({
      v: 1,
      error: outcome.code,
      ...(outcome.message !== undefined ? { message: outcome.message } : {}),
    }),
  )
  return 0
}

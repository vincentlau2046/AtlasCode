/**
 * tasksExecutionsCore — `atlas tasks executions get|list` 执行记录查询命令
 * 核心（W-CE2-1 v1.1 @bc493cb9 形制钉 (a)：引擎 CLI 查询动词族——宿主经 CLI
 * 代调消费，**禁直读记录文件、禁自行推导列键**，键推导单源在引擎
 * resolveProjectConfigKey；tasks list tasksListCore 同族 D6 rc 形）。
 *
 * 面定形（§〇 argv 冻结）：
 *   atlas tasks executions get <execution_id> --json --version-contract 1 [--cwd <dir>]
 *   atlas tasks executions list               --json --version-contract 1 [--cwd <dir>]
 *
 * rc 形（D6 家族同文）：成功/业务失败 rc0 恰一行 JSON（{v:1,…} 或
 * {v:1,error:code,…}）；argv 语法违规 rc2 stdout 空；未预期内部异常 rc1。
 *
 * 失败枚举闭集：invalid_request / scope_denied / unavailable / not_found /
 * corrupt_record（记录损坏 fail-closed——listRead inconsistent 判别族同向，
 * 禁静默跳行）。
 */
import {
  queryTrustStatus,
  type TrustCoreDeps,
} from '../permissionsTrustCore.js'
import { resolveProjectConfigKey } from '../../kernel/utils/configWriteCore.js'
import {
  listExecutionRecords,
  projectExecutionRecord,
  readExecutionRecord,
} from '../../engine/tasks/execution.js'

export const TASKS_EXECUTIONS_VERSION = '1'

export const TASKS_EXECUTIONS_USAGE =
  'usage: atlas tasks executions get <execution_id> --json --version-contract 1 [--cwd <dir>]\n' +
  '       atlas tasks executions list --json --version-contract 1 [--cwd <dir>]'

const ALLOWED_FLAGS = new Set(['--json', '--version-contract', '--cwd'])
const VALUE_FLAGS = new Set(['--version-contract', '--cwd'])

function isFlag(value: string): boolean {
  return value.startsWith('--')
}

export type ParsedTasksExecutionsArgs =
  | { ok: true; verb: 'get'; executionId: string; cwd: string }
  | { ok: true; verb: 'list'; cwd: string }
  | { ok: false; reason: string }

export function parseTasksExecutionsArgs(argv: string[]): ParsedTasksExecutionsArgs {
  if (argv.length === 0 || argv[0] !== 'executions') {
    return { ok: false, reason: 'verb must be executions' }
  }
  const verb = argv[1]
  if (verb !== 'get' && verb !== 'list') {
    return { ok: false, reason: 'sub-verb must be get or list' }
  }
  const rest = argv.slice(2)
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
  if (contract !== TASKS_EXECUTIONS_VERSION) {
    return {
      ok: false,
      reason: `unsupported --version-contract (expected ${TASKS_EXECUTIONS_VERSION})`,
    }
  }
  const positionals: string[] = []
  for (let i = 0; i < rest.length; i++) {
    const entry = rest[i]!
    if (!isFlag(entry)) {
      positionals.push(entry)
      continue
    }
    const name = entry.includes('=') ? entry.slice(0, entry.indexOf('=')) : entry
    if (!ALLOWED_FLAGS.has(name)) {
      return { ok: false, reason: `unknown flag ${name}` }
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
  const cwd = getString('--cwd') ?? process.cwd()
  if (verb === 'get') {
    if (positionals.length === 0) {
      return { ok: false, reason: 'get requires an <execution_id> positional' }
    }
    if (positionals.length > 1) {
      return { ok: false, reason: 'get takes exactly one <execution_id>' }
    }
    return { ok: true, verb: 'get', executionId: positionals[0]!, cwd }
  }
  if (positionals.length > 0) {
    return { ok: false, reason: 'list takes no positional arguments' }
  }
  return { ok: true, verb: 'list', cwd }
}

export type TasksExecutionsErrorCode =
  | 'invalid_request'
  | 'scope_denied'
  | 'unavailable'
  | 'not_found'
  | 'corrupt_record'

export type TasksExecutionsOutcome =
  | { ok: true; receipt: Record<string, unknown> }
  | { ok: false; code: TasksExecutionsErrorCode; message?: string }

export type TasksExecutionsCoreDeps = TrustCoreDeps

function trustGate(
  cwd: string,
  deps: TasksExecutionsCoreDeps,
): TasksExecutionsOutcome | undefined {
  const trustDeps: TrustCoreDeps = {}
  if (deps.file !== undefined) trustDeps.file = deps.file
  if (deps.readFileText !== undefined) trustDeps.readFileText = deps.readFileText
  const trust = queryTrustStatus(cwd, trustDeps)
  if (trust.ok === false) {
    return { ok: false, code: 'unavailable', message: 'trust config not readable' }
  }
  if (trust.status.effective !== true) {
    return { ok: false, code: 'scope_denied' }
  }
  return undefined
}

/** get 读核（trust 同门 → 单记录读 → 白名单投影；缺席 = not_found）。 */
export async function runTasksExecutionsGet(
  args: { cwd: string; executionId: string },
  deps: TasksExecutionsCoreDeps = {},
): Promise<TasksExecutionsOutcome> {
  const denied = trustGate(args.cwd, deps)
  if (denied !== undefined) return denied
  let record
  try {
    record = await readExecutionRecord(resolveProjectConfigKey(args.cwd), args.executionId)
  } catch {
    return { ok: false, code: 'corrupt_record', message: 'execution record is corrupt' }
  }
  if (record === undefined) {
    return { ok: false, code: 'not_found', message: `execution not found: ${args.executionId}` }
  }
  return { ok: true, receipt: { v: 1, execution: projectExecutionRecord(record) } }
}

/** list 读核（trust 同门 → 目录读 → created_at 升序投影；virgin 空列自然形）。 */
export async function runTasksExecutionsList(
  args: { cwd: string },
  deps: TasksExecutionsCoreDeps = {},
): Promise<TasksExecutionsOutcome> {
  const denied = trustGate(args.cwd, deps)
  if (denied !== undefined) return denied
  let records
  try {
    records = await listExecutionRecords(resolveProjectConfigKey(args.cwd))
  } catch {
    return { ok: false, code: 'corrupt_record', message: 'execution record is corrupt' }
  }
  return {
    ok: true,
    receipt: { v: 1, executions: records.map(projectExecutionRecord) },
  }
}

/** D6 出口（进程退出码面；tasksExecutionsCli 消费；reportTasksListOutcome 同形）。 */
export function reportTasksExecutionsOutcome(
  outcome: TasksExecutionsOutcome,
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

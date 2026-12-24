/**
 * filesCheckpointsCore — `atlas files checkpoints list|preview|restore` 命令核
 *（W47-CD CD1b，工单 docs/2026-12-24-w47-cd-ticket.md v1.0 @1dcffe04 §1；
 * SDD §CD1b 公共 CLI 三命令表，锚 = PR head 96eb0cad）。tasksListCore 同族
 * D6 形 + trust 同门（恢复规则「信任门 tasks 写路径同族」——SDD 冻结面）。
 *
 * 形（SDD 三命令表逐字）：
 *   atlas files checkpoints list --json --version-contract 1 [--cwd <dir>]
 *   atlas files checkpoints preview --checkpoint-id <uuid> --json --version-contract 1 [--cwd <dir>]
 *   atlas files checkpoints restore --checkpoint-id <uuid> --json --version-contract 1 [--cwd <dir>]
 *     stdin（≤64KiB / 5s / EOF）: {"expected_current_sha256":{...},"confirmed":bool,"remove_created":bool}
 *
 * rc 形（D6 家族同文）：成功 rc0 恰一行 JSON；argv 语法违规 rc2（stdout 空，
 * stderr usage）；业务失败 = stdout error JSON（{"v":1,"error":<code>}，rc0）。
 * 引擎核单源 = src/engine/files/checkpoints/checkpoints（禁直读记录文件重推导
 * ——形制 (a) 先例）。
 */
import { queryTrustStatus, type TrustCoreDeps } from '../permissionsTrustCore'
import {
  listCheckpointManifests,
  previewCheckpointRestore,
  restoreCheckpoint,
} from '../../engine/files/checkpoints/checkpoints'

export const FILES_CHECKPOINTS_VERSION = '1'

export const FILES_CHECKPOINTS_USAGE =
  'usage: atlas files checkpoints <list|preview|restore> --json --version-contract 1 [--checkpoint-id <uuid>] [--cwd <dir>]'

/** stdin 上限（SDD 冻结值：≤64KiB）。 */
export const RESTORE_STDIN_MAX_BYTES = 64 * 1024

/** stdin 读窗（SDD 冻结值：5s，EOF 即闭）。 */
export const RESTORE_STDIN_TIMEOUT_MS = 5000

export type FilesCheckpointsErrorCode =
  | 'invalid_request'
  | 'scope_denied'
  | 'unavailable'
  | 'not_found'
  | 'too_large'

export type FilesCheckpointsOutcome =
  | { ok: true; receipt: Record<string, unknown> }
  | { ok: false; code: FilesCheckpointsErrorCode; message?: string }

export type ParsedFilesCheckpointsArgs =
  | {
      ok: true
      verb: 'list' | 'preview' | 'restore'
      checkpointId?: string
      cwd?: string
    }
  | { ok: false; reason: string }

export function parseFilesCheckpointsArgs(argv: string[]): ParsedFilesCheckpointsArgs {
  if (argv.length === 0 || argv[0] !== 'checkpoints') {
    return { ok: false, reason: 'verb must be checkpoints' }
  }
  const rest = argv.slice(1)
  const verb = rest[0]
  if (verb !== 'list' && verb !== 'preview' && verb !== 'restore') {
    return { ok: false, reason: 'verb must be list|preview|restore' }
  }
  if (!rest.includes('--json')) {
    return { ok: false, reason: 'missing --json' }
  }
  const contractIdx = rest.findIndex(
    a => a === '--version-contract' || a.startsWith('--version-contract='),
  )
  if (contractIdx === -1) {
    return { ok: false, reason: 'missing --version-contract' }
  }
  const value =
    rest[contractIdx] === '--version-contract'
      ? rest[contractIdx + 1]
      : rest[contractIdx]!.slice('--version-contract='.length)
  if (value !== FILES_CHECKPOINTS_VERSION) {
    return { ok: false, reason: 'unsupported --version-contract' }
  }
  let checkpointId: string | undefined
  let cwd: string | undefined
  for (let i = 1; i < rest.length; i++) {
    const a = rest[i]!
    if (a === '--checkpoint-id') {
      const v = rest[i + 1]
      if (v === undefined) return { ok: false, reason: 'missing --checkpoint-id value' }
      checkpointId = v
      i++
    } else if (a.startsWith('--checkpoint-id=')) {
      checkpointId = a.slice('--checkpoint-id='.length)
    } else if (a === '--cwd') {
      const v = rest[i + 1]
      if (v === undefined) return { ok: false, reason: 'missing --cwd value' }
      cwd = v
      i++
    } else if (a.startsWith('--cwd=')) {
      cwd = a.slice('--cwd='.length)
    }
  }
  if (verb !== 'list' && checkpointId === undefined) {
    return { ok: false, reason: 'missing --checkpoint-id' }
  }
  return { ok: true, verb, ...(checkpointId !== undefined ? { checkpointId } : {}), ...(cwd !== undefined ? { cwd } : {}) }
}

export type FilesCheckpointsDeps = TrustCoreDeps & {
  /** 测试注入（checkpoint 根目录）。 */
  rootDir?: string
  /** 测试注入（restore stdin 源——缺省 process.stdin）。 */
  readStdin?: () => Promise<string>
  cwd?: string
}

/** trust 同门（tasksListCore 同形——恢复/读面共门）。 */
function gateTrust(
  cwd: string,
  deps: FilesCheckpointsDeps,
): { ok: true } | { ok: false; code: FilesCheckpointsErrorCode; message?: string } {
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
  return { ok: true }
}

/** restore stdin 读取（≤64KiB / 5s / EOF——SDD 三命令表冻结值）。 */
async function readRestoreStdin(read: () => Promise<string>): Promise<
  { ok: true; body: string } | { ok: false; code: FilesCheckpointsErrorCode; message: string }
> {
  try {
    const body = await Promise.race([
      read(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('stdin timeout')), RESTORE_STDIN_TIMEOUT_MS).unref?.(),
      ),
    ])
    if (Buffer.byteLength(body, 'utf8') > RESTORE_STDIN_MAX_BYTES) {
      return { ok: false, code: 'too_large', message: 'stdin exceeds 64KiB' }
    }
    return { ok: true, body }
  } catch (e) {
    return {
      ok: false,
      code: 'invalid_request',
      message: `stdin read failed: ${e instanceof Error ? e.message : String(e)}`,
    }
  }
}

/** 命令核（trust 同门 → engine 核单源 → 白名单回执）。 */
export async function runFilesCheckpoints(
  argv: string[],
  deps: FilesCheckpointsDeps = {},
): Promise<FilesCheckpointsOutcome> {
  const parsed = parseFilesCheckpointsArgs(argv)
  if (parsed.ok === false) {
    return { ok: false, code: 'invalid_request', message: parsed.reason }
  }
  const cwd = parsed.cwd ?? deps.cwd ?? process.cwd()
  const trust = gateTrust(cwd, deps)
  if (trust.ok === false) return trust
  try {
    if (parsed.verb === 'list') {
      const manifests = listCheckpointManifests(cwd, deps.rootDir)
      return {
        ok: true,
        receipt: {
          v: 1,
          items: manifests.map(m => ({
            checkpoint_id: m.checkpoint_id,
            created_at: m.created_at,
            file_count: m.items.length,
            attribution: m.attribution,
            complete: m.complete,
          })),
        },
      }
    }
    if (parsed.verb === 'preview') {
      const preview = previewCheckpointRestore(parsed.checkpointId!, cwd, deps.rootDir)
      return { ok: true, receipt: { v: 1, ...preview } }
    }
    // restore：stdin 承诺面（Web 从 preview 取 expected map）
    const read = deps.readStdin ?? defaultReadStdin
    const stdin = await readRestoreStdin(read)
    if (stdin.ok === false) {
      return { ok: false, code: stdin.code, message: stdin.message }
    }
    let parsedBody: unknown
    try {
      parsedBody = JSON.parse(stdin.body)
    } catch {
      return { ok: false, code: 'invalid_request', message: 'stdin is not valid JSON' }
    }
    if (parsedBody === null || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
      return { ok: false, code: 'invalid_request', message: 'stdin must be a JSON object' }
    }
    const body = parsedBody as {
      expected_current_sha256?: unknown
      confirmed?: unknown
      remove_created?: unknown
    }
    const expectedMap = body.expected_current_sha256
    if (expectedMap === undefined || expectedMap === null || typeof expectedMap !== 'object' || Array.isArray(expectedMap)) {
      return { ok: false, code: 'invalid_request', message: 'missing expected_current_sha256' }
    }
    const result = restoreCheckpoint(
      parsed.checkpointId!,
      cwd,
      {
        expectedCurrentSha256: expectedMap as Record<string, string>,
        confirmed: body.confirmed === true,
        removeCreated: body.remove_created === true,
      },
      deps.rootDir,
    )
    return { ok: true, receipt: { v: 1, ...result } }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('invalid checkpoint')) {
      return { ok: false, code: 'not_found', message: msg }
    }
    return { ok: false, code: 'unavailable', message: msg }
  }
}

/** 缺省 stdin 源（EOF 即闭——5s 窗由 readRestoreStdin race 面）。 */
function defaultReadStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    process.stdin.on('data', (c: Buffer) => chunks.push(c))
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    process.stdin.on('error', reject)
  })
}

/** D6 出口（进程退出码面；filesCheckpointsCli 消费；tasksList 同形）。 */
export function reportFilesCheckpointsOutcome(
  outcome: FilesCheckpointsOutcome,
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

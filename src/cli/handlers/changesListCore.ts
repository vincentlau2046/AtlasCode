/**
 * changesListCore — `atlas changes list --json --version-contract 1 [--cwd <dir>]`
 * 命令核（W47-CD CD2，工单 docs/2026-12-24-w47-cd-ticket.md v1.0 @1dcffe04 §1；
 * SDD §CD2，锚 = PR head 96eb0cad）。tasksListCore 同族 D6 形。
 *
 * 契约（SDD §CD2 冻结面）：
 * - 只读 `git status --porcelain=v2 -z`（execFile argv，GIT_OPTIONAL_LOCKS=0
 *   + `-c core.fsmonitor=false`，禁 shell 拼接——零 stage/clean/commit/checkout
 *   面，CD2-T05 守卫腿；仓配置代码零执行面，CD2-T08 守卫腿）。
 * - 非 Git 目录 → D6 {"v":1,"error":"not_git_repo"}。
 * - item 封闭 source 双值 'tool_checkpoint' | 'git_worktree'——两类分立禁合并
 *  （裁定⑤：D1 双义分立同形理据）。
 * - 检查点类证据从 engine 核单源读（禁手拼 manifest）。
 */
import { execFile } from 'node:child_process'

import {
  listCheckpointManifests,
} from '../../engine/files/checkpoints/checkpoints'

export const CHANGES_VERSION = '1'

export const CHANGES_USAGE =
  'usage: atlas changes list --json --version-contract 1 [--cwd <dir>]'

export type ChangesErrorCode =
  | 'invalid_request'
  | 'not_git_repo'
  | 'unavailable'

export type ChangesOutcome =
  | { ok: true; receipt: { v: 1; items: ChangesItem[] } }
  | { ok: false; code: ChangesErrorCode; message?: string }

export type ChangesItem =
  | {
      source: 'git_worktree'
      path: string
      index_status: string
      worktree_status: string
    }
  | {
      source: 'tool_checkpoint'
      path: string
      checkpoint_id: string
      post_sha256: string
    }

export type ParsedChangesListArgs =
  | { ok: true; cwd?: string }
  | { ok: false; reason: string }

export function parseChangesListArgs(argv: string[]): ParsedChangesListArgs {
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
  const value =
    rest[contractIdx] === '--version-contract'
      ? rest[contractIdx + 1]
      : rest[contractIdx]!.slice('--version-contract='.length)
  if (value !== CHANGES_VERSION) {
    return { ok: false, reason: 'unsupported --version-contract' }
  }
  let cwd: string | undefined
  for (let i = 1; i < rest.length; i++) {
    const a = rest[i]!
    if (a === '--cwd') {
      const v = rest[i + 1]
      if (v === undefined) return { ok: false, reason: 'missing --cwd value' }
      cwd = v
      i++
    } else if (a.startsWith('--cwd=')) {
      cwd = a.slice('--cwd='.length)
    }
  }
  return { ok: true, ...(cwd !== undefined ? { cwd } : {}) }
}

function gitStatusPorcelainV2(cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // execFile argv 形（禁 shell 拼接——SDD §CD2 红线）；GIT_OPTIONAL_LOCKS=0
    // = 只读零副作用（不触 index 锁）；-c core.fsmonitor=false = 仓配置不可
    // 经 fsmonitor 钩子拉起可执行（只读查询不执行仓内配置代码——fail-closed）。
    execFile(
      'git',
      ['-c', 'core.fsmonitor=false', 'status', '--porcelain=v2', '-z'],
      {
        cwd,
        env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
        maxBuffer: 16 * 1024 * 1024,
      },
      (err, stdout, stderr) => {
        if (err !== null) {
          const e = new Error(stderr || err.message) as Error & { code?: number | string }
          e.code = err.code
          reject(e)
          return
        }
        resolve(stdout)
      },
    )
  })
}

/** porcelain v2 -z 记录解析（'1' changed / '2' renamed / '?' untracked；'!' ignored 跳过）。 */
export function parsePorcelainV2Items(raw: string): ChangesItem[] {
  const items: ChangesItem[] = []
  for (const rec of raw.split('\0')) {
    if (rec === '') continue
    const tokens = rec.split(' ')
    if (tokens[0] === '1' && tokens.length >= 9) {
      const xy = tokens[1]!
      const path = tokens.slice(8).join(' ')
      items.push({
        source: 'git_worktree',
        path,
        index_status: xy[0] ?? '.',
        worktree_status: xy[1] ?? '.',
      })
    } else if (tokens[0] === '2' && tokens.length >= 9) {
      const xy = tokens[1]!
      // '2 XY sub mH mI mW hH hI <X><score> path'——X+score 合并 token 后为 path
      const pathStart = /^[A-Z]\d*$/.test(tokens[8] ?? '') ? 9 : 8
      const path = tokens.slice(pathStart).join(' ')
      items.push({
        source: 'git_worktree',
        path,
        index_status: xy[0] ?? '.',
        worktree_status: xy[1] ?? '.',
      })
    } else if (tokens[0] === '?' && tokens.length >= 2) {
      items.push({
        source: 'git_worktree',
        path: tokens.slice(1).join(' '),
        index_status: '?',
        worktree_status: '?',
      })
    }
  }
  return items
}

export type ChangesListDeps = {
  /** 测试注入（checkpoint 根目录）。 */
  rootDir?: string
}

/** list 读核（只读：git status 投影 + engine 检查点核单源读 → 分立 items）。 */
export async function runChangesList(
  args: { cwd: string },
  deps: ChangesListDeps = {},
): Promise<ChangesOutcome> {
  let raw: string
  try {
    raw = await gitStatusPorcelainV2(args.cwd)
  } catch (e) {
    const err = e as Error & { code?: number | string }
    // 非 Git 目录（git exit 128 + 'not a git repository'）→ D6 闭集
    if (err.code === 128) {
      return { ok: false, code: 'not_git_repo' }
    }
    return { ok: false, code: 'unavailable', message: err.message }
  }
  const items = parsePorcelainV2Items(raw)
  // tool_checkpoint 类：engine 核单源读（分立禁合并——source 逐条封闭值）
  for (const m of listCheckpointManifests(args.cwd, deps.rootDir)) {
    for (const item of m.items) {
      if (item.skipped === true) continue
      items.push({
        source: 'tool_checkpoint',
        path: item.path_rel,
        checkpoint_id: m.checkpoint_id,
        post_sha256: item.post_sha256,
      })
    }
  }
  return { ok: true, receipt: { v: 1, items } }
}

/** D6 出口（进程退出码面；changesListCli 消费；tasksList 同形）。 */
export function reportChangesListOutcome(
  outcome: ChangesOutcome,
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

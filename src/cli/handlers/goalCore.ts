/**
 * goalCore — `atlas goal --json --version-contract 1 [--cwd][--session-id]`
 * 命令核（W48-CX CX0a，工单 docs/2026-12-24-w48-cx-ticket.md @02e1ede5 §1；
 * SDD @96eb0cad §CX0a）。tasksListCore 同族 D6 形。
 *
 * 契约（SDD 冻结面）：goal 只读投影——state none|armed|cleared +
 * condition ≤4KiB（超限诚实截断 + truncated:true additive，裁定⑤）+
 * source_scope:'session_persisted' + session_id。读取 = loadTranscriptFile
 * goalStates（engine/session/load.ts :1095-1403，§0-①）按 --session-id +
 * --cwd getProjectDir 直读 transcript，不进进程 env。
 * goal create/pause/resume/clear 跨进程**非目标**（armGoal 一次性进程伪造
 * 成功禁——argv 层拒绝，unsupported 闭集）。
 */
import { join } from 'node:path'

import { getProjectDir } from '../../engine/session/paths.js'
import { loadTranscriptFile } from '../../engine/index.js'

export const GOAL_VERSION = '1'

/** condition 截断上界（SDD ≤4KiB；裁定⑤ additive truncated:true）。 */
export const GOAL_CONDITION_MAX_BYTES = 4 * 1024

export type GoalState = 'none' | 'armed' | 'cleared'

export type GoalReceipt = {
  v: 1
  state: GoalState
  condition: string | null
  truncated?: true
  source_scope: 'session_persisted'
  session_id: string
}

export type GoalOutcome =
  | { ok: true; receipt: GoalReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

export type ParsedGoalArgs =
  | { ok: true; cwd?: string; sessionId: string }
  | { ok: false; reason: string }

const SUPPORTED_FLAGS = new Set(['--json', '--cwd', '--session-id'])
const CHANGE_VERBS = new Set(['create', 'pause', 'resume', 'clear'])

export function parseGoalArgs(argv: string[]): ParsedGoalArgs {
  if (argv.length > 0 && CHANGE_VERBS.has(argv[0]!)) {
    return { ok: false, reason: `goal ${argv[0]} is unsupported (cross-process goal change is a non-goal)` }
  }
  let cwd: string | undefined
  let sessionId: string | undefined
  let sawJson = false
  let contract: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--json') {
      sawJson = true
      continue
    }
    if (a === '--version-contract' || a.startsWith('--version-contract=')) {
      contract =
        a === '--version-contract' ? argv[++i] : a.slice('--version-contract='.length)
      continue
    }
    if (a === '--cwd' || a.startsWith('--cwd=')) {
      const v = a === '--cwd' ? argv[++i] : a.slice('--cwd='.length)
      if (v === undefined) return { ok: false, reason: 'missing --cwd value' }
      cwd = v
      continue
    }
    if (a === '--session-id' || a.startsWith('--session-id=')) {
      const v = a === '--session-id' ? argv[++i] : a.slice('--session-id='.length)
      if (v === undefined) return { ok: false, reason: 'missing --session-id value' }
      sessionId = v
      continue
    }
    if (a.startsWith('--') && !SUPPORTED_FLAGS.has(a)) {
      return { ok: false, reason: `unknown option ${a}` }
    }
    return { ok: false, reason: `unexpected argument ${a}` }
  }
  if (!sawJson) return { ok: false, reason: 'missing --json' }
  if (contract !== GOAL_VERSION) return { ok: false, reason: 'missing or unsupported --version-contract' }
  if (sessionId === undefined) return { ok: false, reason: 'missing --session-id' }
  return { ok: true, ...(cwd !== undefined ? { cwd } : {}), sessionId }
}

export type GoalDeps = {
  /** 测试注入（缺省 = 真 loadTranscriptFile goalStates 收集面）。 */
  collectGoalStates?: (
    projectDir: string,
  ) => Promise<Map<string, { armed: boolean; condition: string } | null>>
}

async function collectViaLoader(
  projectDir: string,
): Promise<Map<string, { armed: boolean; condition: string } | null>> {
  // transcript 文件 = <projectDir>/<sessionId>.jsonl——session_id 由调用方
  // 传入；loader 全量收集（与 TUI resume 同源 §0-①）
  const { readdirSync } = await import('node:fs')
  const states = new Map<string, { armed: boolean; condition: string } | null>()
  let files: string[]
  try {
    files = readdirSync(projectDir).filter(f => f.endsWith('.jsonl'))
  } catch {
    return states // 目录不可读（不存在等）→ 空收集 = none（不炸）
  }
  for (const f of files) {
    try {
      const loaded = await loadTranscriptFile(join(projectDir, f))
      for (const [sid, goal] of loaded.goalStates) states.set(sid, goal)
    } catch {
      // 损坏 transcript 跳过（partial 语义——读面不整体失败）
    }
  }
  return states
}

function projectCondition(raw: string): { condition: string; truncated?: true } {
  if (Buffer.byteLength(raw, 'utf8') <= GOAL_CONDITION_MAX_BYTES) {
    return { condition: raw }
  }
  // 诚实截断（按字节界回退至字符边界）
  let cut = raw
  while (Buffer.byteLength(cut, 'utf8') > GOAL_CONDITION_MAX_BYTES && cut.length > 0) {
    cut = cut.slice(0, -1)
  }
  return { condition: cut, truncated: true }
}

/** goal 读核（只读投影——transcript 直读，零进程 env 触碰）。 */
export async function runGoal(
  args: { sessionId: string; cwd?: string },
  deps: GoalDeps = {},
): Promise<GoalOutcome> {
  const collect = deps.collectGoalStates ?? collectViaLoader
  const projectDir = getProjectDir(args.cwd ?? process.cwd())
  let states: Map<string, { armed: boolean; condition: string } | null>
  try {
    states = await collect(projectDir)
  } catch (e) {
    return { ok: false, code: 'unavailable', message: (e as Error).message }
  }
  const entry = states.get(args.sessionId)
  // last-wins 快照（load.ts :1313：armed=false = cleared 写盘）；缺席 = none
  const state: GoalState =
    entry === undefined ? 'none' : entry === null || entry.armed === false ? 'cleared' : 'armed'
  const condition = state === 'armed' && entry !== null ? projectCondition(entry.condition) : { condition: null }
  return {
    ok: true,
    receipt: {
      v: 1,
      state,
      ...(condition.truncated !== undefined ? { truncated: true } : {}),
      condition: condition.condition,
      source_scope: 'session_persisted',
      session_id: args.sessionId,
    },
  }
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportGoalOutcome(
  outcome: GoalOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.ok === true) {
    io.stdout(JSON.stringify(outcome.receipt))
    return 0
  }
  if (outcome.code === 'invalid_request') return 2
  io.stdout(JSON.stringify({ v: 1, error: outcome.code, ...(outcome.message !== undefined ? { message: outcome.message } : {}) }))
  return 0
}

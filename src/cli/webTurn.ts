import { createHash } from 'node:crypto'
import { lstat, mkdir, open, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { computeWorkspaceId } from '../permissions'
import { getConfigDirName } from '../shared'

export interface WebTurnFlags {
  webTurnId?: string
  webRunId?: string
  askDiagnosticVersion?: string
  askEndVersion?: string
  askConsumedVersion?: string
  turnRecordVersion?: string
  turnCancelRecordVersion?: string
  turnSteerVersion?: string
  turnTextDeltaVersion?: string
  toolActivityVersion?: string
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isWebTurnId = (id: unknown): id is string => typeof id === 'string' && uuid.test(id)

export function checkWebTurnFlags(f: WebTurnFlags & {
  taskExecutionTurnId?: string
  askChannel?: string
  outputFormat?: string
}, single: boolean) {
  const ask = [f.askDiagnosticVersion, f.askEndVersion, f.askConsumedVersion]
  const versions = [...ask, f.turnRecordVersion, f.turnCancelRecordVersion, f.turnTextDeltaVersion,
    f.toolActivityVersion].filter(v => v !== undefined)
  if (!versions.length && f.webTurnId === undefined && f.webRunId === undefined) return false
  if (!single || f.outputFormat !== 'stream-json' || !versions.length ||
      versions.some(v => v !== '1') || !isWebTurnId(f.webTurnId) || !isWebTurnId(f.webRunId) ||
      (f.turnCancelRecordVersion !== undefined && f.turnRecordVersion !== '1') ||
      (f.turnTextDeltaVersion !== undefined && f.turnRecordVersion !== '1') ||
      (f.toolActivityVersion !== undefined && f.turnRecordVersion !== '1') ||
      (f.taskExecutionTurnId !== undefined && f.taskExecutionTurnId !== f.webTurnId) ||
      (ask.some(v => v !== undefined) && f.askChannel !== 'stream-json')) {
    throw new Error('invalid_web_turn_options')
  }
  return true
}

function binding(session_id: string, turn_id: string, run_id: string) {
  if (![session_id, turn_id, run_id].every(isWebTurnId)) throw new Error('invalid_web_turn_identity')
  return { v: 1, workspace_id: computeWorkspaceId(process.cwd()), session_id, turn_id, run_id }
}

type Bind = ReturnType<typeof binding>
export type WebTurnBinding = Bind
const cancelPrefix = 'cancelled:'
type Terminal = 'completed' | 'failed' | { requestId: string }
function paths(bind: Bind) {
  const root = join(process.env.ATLAS_CONFIG_DIR || join(homedir(), getConfigDirName()), 'turns-v1')
  const dir = join(root, createHash('sha256').update(JSON.stringify(bind)).digest('hex'))
  return { root, dir, file: join(dir, 'terminal') }
}

export type AskStage = 'request_emitted' | 'stdin_eof' | 'response_consumed' | 'channel_error'
export async function startWebTurn(flags: WebTurnFlags, session: string,
  send: (event: Record<string, unknown>) => Promise<void>) {
  const bind = binding(session, flags.webTurnId!, flags.webRunId!)
  const record = flags.turnRecordVersion ? paths(bind) : undefined
  if (record) {
    await mkdir(record.root, { recursive: true, mode: 0o700 })
    if (!(await lstat(record.root)).isDirectory()) throw new Error('invalid_turn_storage')
    // Exclusive per-run reservation. Never reuse another invocation's result.
    await mkdir(record.dir, { mode: 0o700 })
  }
  let sequence = 0
  let finished = false
  return {
    binding: bind,
    async observe(ask_id: string, stage: AskStage, elapsed_ms: number, source_already_closed: boolean) {
      const emit = async (subtype: string, data: Record<string, unknown>) => {
        try {
          await send({ type: 'system', subtype, ...bind, ask_id, sequence: ++sequence, ...data })
        } catch {
          process.stderr.write('[web-turn] event unavailable\n')
        }
      }
      if (flags.askDiagnosticVersion) {
        await emit('ask_channel_diagnostic', { event: stage, elapsed_ms, source_already_closed })
      }
      if (stage === 'response_consumed' && flags.askConsumedVersion) {
        await emit('ask_user_settled', { status: 'answered', reason: 'answer_consumed' })
      } else if ((stage === 'stdin_eof' || stage === 'channel_error') && flags.askEndVersion) {
        await emit('ask_user_settled', {
          status: stage === 'stdin_eof' ? 'closed' : 'failed', reason: stage,
        })
      }
    },
    async finish(terminal: Terminal) {
      if (!record || finished) return
      if (typeof terminal !== 'string' && (!flags.turnCancelRecordVersion || !isWebTurnId(terminal.requestId))) return
      finished = true
      try {
        const tmp = join(record.dir, 'pending')
        if (typeof terminal === 'string') {
          await writeFile(tmp, terminal, { flag: 'wx', mode: 0o600 })
        } else {
          const pending = await open(tmp, 'wx', 0o600)
          try {
            await pending.writeFile(cancelPrefix + terminal.requestId)
            await pending.sync()
          } finally {
            await pending.close()
          }
        }
        await rename(tmp, record.file)
      } catch {
        process.stderr.write('[web-turn] terminal record unavailable\n')
      }
    },
  }
}

export async function queryTurns(args: string[]) {
  if (args.length === 2 && args[0] === 'capabilities' && args[1] === '--json') {
    return {
      v: 1, ask_diagnostic: 1, ask_end: 1, ask_consumed: 1, turn_record: 1,
      turn_steer: 1, direct_agent_control: 1, agent_approval_preview: 1,
      turn_cancel_record: 1, turn_text_delta: 1, tool_activity: 1, argv_prompt: 1,
      user_message_id: 1, turn_activity_history: 1,
    }
  }
  if (args[0] === 'activity') {
    const { queryTurnActivityHistory } = await import('./turnActivityHistory')
    return queryTurnActivityHistory(args.slice(1))
  }
  const opt = new Map<string, string>()
  const rest = args.slice(1).filter(x => x !== '--json')
  for (let i = 0; i < rest.length; i += 2) opt.set(rest[i]!, rest[i+1]!)
  const version = opt.get('--version-contract')
  if (args[0] !== 'get' || args.length !== 10 || rest.length !== 8 ||
      opt.size !== 4 || (version !== '1' && version !== '2')) throw new Error('invalid_query')
  const bind = binding(opt.get('--session-id')!, opt.get('--turn-id')!, opt.get('--run-id')!)
  const queryBinding = { ...bind, v: Number(version) }
  const { root, dir, file } = paths(bind)
  try {
    if ((await lstat(root)).isDirectory() && (await lstat(dir)).isDirectory()) {
      const info = await lstat(file)
      if (info.isFile() && info.size <= (version === '2' ? cancelPrefix.length + 36 : 9)) {
        const status = await readFile(file, 'utf8')
        if (status === 'completed' || status === 'failed') return { ...queryBinding, status, terminal: true }
        const request_id = status.slice(cancelPrefix.length)
        if (version === '2' && status.startsWith(cancelPrefix) && isWebTurnId(request_id)) {
          return { ...queryBinding, status: 'cancelled', terminal: true, request_id }
        }
      }
    }
  } catch { /* No evidence. Never infer a cancellation from missing data. */ }
  return { ...queryBinding, status: 'unknown', terminal: false }
}

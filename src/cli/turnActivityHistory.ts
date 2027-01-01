import { constants, writeSync, type Stats } from 'node:fs'
import { lstat, mkdir, open, realpath, type FileHandle } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { z } from 'zod/v4'
import { getProjectsDir } from '../engine'
import { computeWorkspaceId } from '../permissions'
import { isPublicToolActivityPath } from './toolActivity'
import { isWebTurnId, type WebTurnBinding } from './webTurn'
import { hasPersistedWebUserMessage, type WebUserMessageTranscript } from './webUserMessage'

const MAX_JOURNAL_BYTES = 512 * 1024
const NO_FOLLOW = constants.O_NOFOLLOW ?? 0
const NON_BLOCKING = constants.O_NONBLOCK ?? 0
const uuid = z.custom<string>(isWebTurnId)
const header = z.strictObject({
  v: z.literal(1),
  workspace_id: z.string().regex(/^w-[0-9a-f]{16}$/),
  session_id: uuid,
  user_message_id: uuid,
  turn_id: uuid,
  run_id: uuid,
  transcript: z.strictObject({
    dev: z.number().nonnegative(),
    ino: z.number().nonnegative(),
    birthtime_ms: z.number().nonnegative(),
  }),
})
const agentObservation = z.strictObject({
  kind: z.literal('agent'),
  agent_id: z.string().refine(value => value.startsWith('agent-') && isWebTurnId(value.slice(6))),
  name: z.string().min(1).max(280)
    .refine(value => Array.from(value).length <= 140 && !/[\p{Cc}\p{Cf}]/u.test(value)),
  status: z.enum(['running', 'stopping', 'completed', 'failed', 'cancelled']),
})
const toolObservation = z.strictObject({
  kind: z.literal('tool'),
  agent_id: agentObservation.shape.agent_id,
  activity_id: uuid,
  category: z.enum(['read', 'search', 'list']),
  status: z.enum(['requested', 'started', 'succeeded', 'failed', 'not_started', 'deferred']),
  path: z.string().refine(isPublicToolActivityPath).optional(),
})
const observation = z.discriminatedUnion('kind', [agentObservation, toolObservation])
type Header = z.infer<typeof header>
type JournalKey = Pick<Header, 'v' | 'workspace_id' | 'session_id' | 'user_message_id'>
type Observation = z.infer<typeof observation>
type AgentStatus = z.infer<typeof agentObservation>['status']
type ToolStatus = z.infer<typeof toolObservation>['status']
type ToolEvidence = Pick<z.infer<typeof toolObservation>, 'activity_id' | 'category' | 'status' | 'path'>

const isAgentSettled = (status: AgentStatus) => status !== 'running' && status !== 'stopping'
const isToolSettled = (status: ToolStatus) => status !== 'requested' && status !== 'started'

function createActivityProjection() {
  const agents = new Map<string, { name: string; status: AgentStatus; tools: Map<string, ToolEvidence> }>()
  const toolOwners = new Set<string>()
  return {
    apply(event: Observation): boolean {
      const agent = agents.get(event.agent_id)
      if (event.kind === 'agent') {
        if (!agent) {
          if (event.status !== 'running') return false
          agents.set(event.agent_id, { name: event.name, status: 'running', tools: new Map() })
        } else {
          if (agent.name !== event.name || isAgentSettled(agent.status) ||
              event.status === 'running' || event.status === agent.status) return false
          agent.status = event.status
        }
        return true
      }
      if (!agent || isAgentSettled(agent.status) || (event.path !== undefined && event.status !== 'started')) return false
      const current = agent.tools.get(event.activity_id)
      if (!current) {
        if (event.status !== 'requested' || toolOwners.has(event.activity_id)) return false
        toolOwners.add(event.activity_id)
        agent.tools.set(event.activity_id, {
          activity_id: event.activity_id, category: event.category, status: 'requested',
        })
        return true
      }
      if (current.category !== event.category || isToolSettled(current.status)) return false
      const needsStart = event.status === 'succeeded' || event.status === 'failed'
      if (current.status !== (needsStart ? 'started' : 'requested') || event.status === 'requested') return false
      current.status = event.status
      if (event.path !== undefined) current.path = event.path
      return true
    },
    snapshot() {
      return Array.from(agents, ([agent_id, agent]) => ({
        agent_id,
        name: agent.name,
        status: isAgentSettled(agent.status) ? agent.status : 'unknown',
        tools: Array.from(agent.tools.values(), tool => ({
          ...tool, status: isToolSettled(tool.status) ? tool.status : 'unknown',
        })),
      }))
    },
  }
}

function publicObservation(event: Record<string, unknown>, binding: Header): Observation | undefined {
  if (event.type !== 'system' || event.v !== 1 || event.workspace_id !== binding.workspace_id ||
      event.session_id !== binding.session_id || event.turn_id !== binding.turn_id || event.run_id !== binding.run_id) return
  if (event.subtype === 'direct_agent_event' && event.parent_agent_id === null) {
    return agentObservation.safeParse({
      kind: 'agent', agent_id: event.agent_id, name: event.name, status: event.status,
    }).data
  }
  if (event.subtype === 'tool_activity' && event.actor === 'direct_agent') {
    return toolObservation.safeParse({
      kind: 'tool', agent_id: event.agent_id, activity_id: event.activity_id,
      category: event.category, status: event.status, path: event.path,
    }).data
  }
}

function sameFile(left: Pick<Stats, 'dev' | 'ino'>, right: Pick<Stats, 'dev' | 'ino'>): boolean {
  return left.dev === right.dev && left.ino === right.ino
}

function isPrivate(info: Stats): boolean {
  const uid = process.getuid?.()
  return uid === undefined || (info.uid === uid && (info.mode & 0o077) === 0)
}

async function journalPath(key: JournalKey, create: boolean): Promise<string> {
  let directory = await realpath(dirname(getProjectsDir()))
  for (const part of ['turn-activity-v1', key.workspace_id, key.session_id]) {
    directory = join(directory, part)
    if (create) {
      await mkdir(directory, { mode: 0o700 }).catch(error => {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      })
    }
    const info = await lstat(directory)
    if (!info.isDirectory() || !isPrivate(info) || await realpath(directory) !== directory) {
      throw new Error('invalid_activity_storage')
    }
  }
  return join(directory, key.user_message_id.toLowerCase() + '.ndjson')
}

async function checkedJournal(handle: FileHandle, path: string): Promise<Stats> {
  const opened = await handle.stat()
  const named = await lstat(path)
  if (!opened.isFile() || opened.nlink !== 1 || !isPrivate(opened) ||
      !named.isFile() || !sameFile(opened, named) || await realpath(path) !== path) {
    throw new Error('invalid_activity_storage')
  }
  return opened
}

export async function startTurnActivityHistory(
  binding: WebTurnBinding, userMessageId: string, transcript: WebUserMessageTranscript,
) {
  let handle: FileHandle | undefined
  try {
    const savedBinding = header.parse({ ...binding, user_message_id: userMessageId, transcript })
    if (computeWorkspaceId(await realpath(process.cwd())) !== binding.workspace_id) return
    const path = await journalPath(savedBinding, true)
    handle = await open(path, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT |
      constants.O_EXCL | NO_FOLLOW, 0o600)
    await checkedJournal(handle, path)
    const fd = handle.fd
    const projection = createActivityProjection()
    let size = 0
    let recording = true
    const append = (value: Header | Observation): void => {
      const bytes = Buffer.from(JSON.stringify(value) + '\n')
      if (size + bytes.length > MAX_JOURNAL_BYTES) throw new Error('activity_journal_limit')
      // The bounded append must finish before the corresponding live frame is sent.
      // eslint-disable-next-line custom-rules/no-sync-fs -- Preserve an observed prefix if the carrier is killed.
      if (writeSync(fd, bytes) !== bytes.length) throw new Error('activity_journal_short_write')
      size += bytes.length
    }
    append(savedBinding)
    return {
      observe(frame: Record<string, unknown>): void {
        if (!recording) return
        const value = publicObservation(frame, savedBinding)
        if (!value || !projection.apply(value)) return
        try {
          append(value)
        } catch {
          recording = false
          process.stderr.write('[turn-activity-history] recording unavailable\n')
        }
      },
      async close(): Promise<void> {
        recording = false
        await handle?.close().catch(() => {})
      },
    }
  } catch {
    await handle?.close().catch(() => {})
    process.stderr.write('[turn-activity-history] storage unavailable\n')
  }
}

async function readJournal(key: JournalKey) {
  const path = await journalPath(key, false)
  const handle = await open(path, constants.O_RDONLY | NO_FOLLOW | NON_BLOCKING)
  try {
    const initial = await checkedJournal(handle, path)
    if (initial.size === 0 || initial.size > MAX_JOURNAL_BYTES) return
    const bytes = Buffer.alloc(initial.size)
    let read = 0
    while (read < bytes.length) {
      const { bytesRead } = await handle.read(bytes, read, bytes.length - read, read)
      if (bytesRead === 0) return
      read += bytesRead
    }
    const after = await checkedJournal(handle, path)
    if (after.size < initial.size || after.size > MAX_JOURNAL_BYTES) return
    const complete = bytes.lastIndexOf(0x0A)
    if (complete < 0) return
    const lines = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, complete)).split('\n')
    const saved = header.parse(JSON.parse(lines[0]!))
    if (saved.workspace_id !== key.workspace_id || saved.session_id !== key.session_id ||
        saved.user_message_id !== key.user_message_id) return
    const projection = createActivityProjection()
    for (const line of lines.slice(1)) {
      try {
        if (!projection.apply(observation.parse(JSON.parse(line)))) break
      } catch {
        break
      }
    }
    return { saved, agents: projection.snapshot() }
  } finally {
    await handle.close()
  }
}

export async function queryTurnActivityHistory(args: string[]) {
  const options = new Map<string, string>()
  const rest = args.filter(value => value !== '--json')
  for (let index = 0; index + 1 < rest.length; index += 2) {
    options.set(rest[index]!, rest[index + 1]!)
  }
  const session_id = options.get('--session-id')
  const user_message_id = options.get('--user-message-id')
  if (args.length !== 7 || rest.length !== 6 || options.size !== 3 ||
      options.get('--version-contract') !== '1' || !isWebTurnId(session_id) || !isWebTurnId(user_message_id)) {
    throw new Error('invalid_query')
  }
  const workspace = await realpath(process.cwd())
  const key: JournalKey = { v: 1, workspace_id: computeWorkspaceId(workspace), session_id, user_message_id }
  try {
    const result = await readJournal(key)
    if (result && await hasPersistedWebUserMessage({
      sessionId: session_id, userMessageId: user_message_id, workspace, transcript: result.saved.transcript,
    })) {
      const { turn_id, run_id } = result.saved
      return { ...key, status: 'available' as const, turn_id, run_id, agents: result.agents }
    }
  } catch {
    // The read-only surface does not reveal filesystem details or cross-workspace evidence.
  }
  return { ...key, status: 'unavailable' as const }
}

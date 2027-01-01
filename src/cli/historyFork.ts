import { lstat, open, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import {
  buildConversationChain,
  getProjectsDir,
  getSessionEnv,
  getTranscriptPathForSession,
  loadTranscriptFile,
  MAX_TRANSCRIPT_READ_BYTES,
  type SerializedMessage,
  type TranscriptMessage,
} from '../engine'
import { PROVIDER_EMPTY_CONTENT_PLACEHOLDER } from '../modelprovider'
import type { ContentBlock } from '../shared'

type Failure =
  | 'invalid_options'
  | 'source_unavailable'
  | 'node_unavailable'
  | 'target_exists'
  | 'target_unavailable'

export class HistoryForkError extends Error {
  constructor(reason: Failure, detail?: string) {
    super(`history_node_fork:${reason}${detail ? ` (${detail})` : ''}`)
  }
}

type FileIdentity = { dev: number; ino: number }

interface PreparedHistoryFork {
  messages: SerializedMessage[]
  sourceId: string
  workspace: string
  directory: string
  directoryIdentity: FileIdentity
  targetId: string
  targetPath: string
}

const sameFile = (a: FileIdentity, b: FileIdentity): boolean => a.dev === b.dev && a.ino === b.ino

function blocks(row: TranscriptMessage): ContentBlock[] {
  const value = row.message?.content
  if (!Array.isArray(value)) return []
  if (value.some(block => !block || typeof block.type !== 'string')) {
    throw new HistoryForkError('node_unavailable')
  }
  return value as ContentBlock[]
}

function activePrefix(
  records: Map<string, TranscriptMessage>,
  leaves: Set<string>,
  nodeId: string,
): TranscriptMessage[] {
  let leaf: TranscriptMessage | undefined
  for (const id of leaves) {
    const row = records.get(id)
    if (!row || row.isSidechain || row.teamName || row.agentId) continue
    // Use the same last-leaf ordering as the Web history projection.
    if (!leaf || row.timestamp >= leaf.timestamp) leaf = row
  }

  const backward: TranscriptMessage[] = []
  const visited = new Set<string>()
  let current = leaf
  while (current) {
    if (visited.has(current.uuid)) throw new HistoryForkError('node_unavailable')
    visited.add(current.uuid)
    backward.push(current)
    if (!current.parentUuid) break
    current = records.get(current.parentUuid)
    if (!current) throw new HistoryForkError('node_unavailable')
  }
  const index = backward.findIndex(row => row.uuid === nodeId)
  if (index < 0) throw new HistoryForkError('node_unavailable')
  const node = backward[index]!
  const stopReason = node.stop_reason ?? (node.message as { stop_reason?: string } | undefined)?.stop_reason
  if (
    node.type !== 'assistant' || node.isMeta || node.isVirtual ||
    (stopReason !== 'end_turn' && stopReason !== 'stop_sequence')
  ) {
    throw new HistoryForkError('node_unavailable')
  }
  const nodeBlocks = blocks(node)
  if (
    !nodeBlocks.some(block => block.type === 'text' && typeof block.text === 'string' &&
      block.text.trim() !== '' && block.text !== PROVIDER_EMPTY_CONTENT_PLACEHOLDER) ||
    nodeBlocks.some(block => !['text', 'thinking', 'redacted_thinking'].includes(block.type))
  ) {
    throw new HistoryForkError('node_unavailable')
  }
  return backward.slice(index).reverse()
}

function recoverPairedToolResults(
  records: Map<string, TranscriptMessage>,
  prefix: TranscriptMessage[],
  nodeId: string,
): TranscriptMessage[] {
  const eligible = new Map(prefix.map(row => [row.uuid, row]))
  const selectedAssistant = eligible.get(nodeId)!
  const assistantIds = new Set(prefix.flatMap(row => row.type === 'assistant' && row.message?.id ? [row.message.id] : []))
  const toolOwners = new Map<string, string>()
  for (const row of prefix) {
    if (row.type !== 'assistant') continue
    for (const block of blocks(row)) {
      if (block.type !== 'tool_use') continue
      if (typeof block.id !== 'string' || toolOwners.has(block.id)) {
        throw new HistoryForkError('node_unavailable')
      }
      toolOwners.set(block.id, row.uuid)
    }
  }

  let reachedNode = false
  for (const row of records.values()) {
    if (row.uuid === nodeId) {
      reachedNode = true
      continue
    }
    if (row.isSidechain || row.teamName || row.agentId) continue
    if (reachedNode) {
      if (eligible.has(row.uuid) || (row.type === 'assistant' && selectedAssistant.message?.id &&
        selectedAssistant.message.id === row.message?.id)) {
        throw new HistoryForkError('node_unavailable')
      }
      continue
    }
    if (eligible.has(row.uuid)) continue
    if (row.type === 'assistant' && row.message?.id && assistantIds.has(row.message.id)) {
      // A split response without an ancestor relationship is ambiguous.
      throw new HistoryForkError('node_unavailable')
    }
    if (row.type !== 'user' || !row.parentUuid || eligible.get(row.parentUuid)?.type !== 'assistant') continue
    const content = blocks(row)
    if (content.length > 0 && content.every(block => block.type === 'tool_result' &&
      typeof block.tool_use_id === 'string' && toolOwners.get(block.tool_use_id) === row.parentUuid)) {
      eligible.set(row.uuid, row)
    }
  }

  // This map contains only the ancestors and positively correlated tool output,
  // so the ordinary replay helper cannot import another assistant's messages.
  const chain = buildConversationChain(eligible, selectedAssistant)
  const pending = new Set<string>()
  const settled = new Set<string>()
  for (const row of chain) {
    if (row.subtype === 'deferred_tool_use') throw new HistoryForkError('node_unavailable')
    for (const block of blocks(row)) {
      if (block.type === 'tool_use' && typeof block.id === 'string') pending.add(block.id)
      if (block.type !== 'tool_result') continue
      const id = block.tool_use_id
      if (typeof id !== 'string' || settled.has(id) || !pending.delete(id)) {
        throw new HistoryForkError('node_unavailable')
      }
      settled.add(id)
    }
  }
  if (pending.size > 0 || chain.at(-1)?.uuid !== nodeId) throw new HistoryForkError('node_unavailable')
  return chain
}

async function verifyScope(chain: TranscriptMessage[], workspace: string, sourceId: string): Promise<void> {
  const checked = new Set<string>()
  for (const row of chain) {
    if (row.sessionId !== sourceId || row.isSidechain || row.teamName || row.agentId || !isAbsolute(row.cwd ?? '')) {
      throw new HistoryForkError('source_unavailable')
    }
    if (checked.has(row.cwd)) continue
    const subpath = relative(workspace, await realpath(row.cwd))
    if (subpath === '..' || subpath.startsWith(`..${sep}`) || isAbsolute(subpath)) {
      throw new HistoryForkError('source_unavailable')
    }
    checked.add(row.cwd)
  }
}

export async function prepareHistoryFork(
  sourceId: string,
  targetId: string,
  nodeId: string,
): Promise<PreparedHistoryFork> {
  try {
    const workspace = await realpath(getSessionEnv().getOriginalCwd())
    if (workspace !== await realpath(process.cwd())) throw new HistoryForkError('source_unavailable')
    const originalSourcePath = getTranscriptPathForSession(sourceId)
    const projects = await realpath(getProjectsDir())
    const directory = join(projects, basename(dirname(originalSourcePath)))
    const directoryIdentity = await lstat(directory)
    if (!directoryIdentity.isDirectory() || directory !== await realpath(dirname(originalSourcePath))) {
      throw new HistoryForkError('source_unavailable')
    }
    const sourcePath = join(directory, `${sourceId}.jsonl`)
    const initial = await lstat(sourcePath)
    if (!initial.isFile()) throw new HistoryForkError('source_unavailable')
    const loaded = await loadTranscriptFile(sourcePath, {
      maxBytes: MAX_TRANSCRIPT_READ_BYTES,
      expectIno: initial.ino,
      precompactSkip: 'force-full',
    })
    const final = await lstat(sourcePath)
    if (!sameFile(initial, final) || initial.size !== final.size || initial.mtimeMs !== final.mtimeMs || !loaded.messages.size) {
      throw new HistoryForkError('source_unavailable')
    }
    const scopeAnchor = [...loaded.messages.values()].find(row =>
      !row.isSidechain && !row.teamName && !row.agentId && (row.type === 'user' || row.type === 'assistant'),
    )
    if (!scopeAnchor) throw new HistoryForkError('source_unavailable')
    await verifyScope([scopeAnchor], workspace, sourceId)
    const prefix = activePrefix(loaded.messages, loaded.leafUuids, nodeId)
    const chain = recoverPairedToolResults(loaded.messages, prefix, nodeId)
    await verifyScope(chain, workspace, sourceId)
    const messages = chain.map(row => {
      const { parentUuid: _parent, logicalParentUuid: _logicalParent, isSidechain: _sidechain, ...message } = row
      return message
    })
    return {
      messages,
      sourceId,
      workspace,
      directory,
      directoryIdentity,
      targetId,
      targetPath: join(directory, `${targetId}.jsonl`),
    }
  } catch (error) {
    if (error instanceof HistoryForkError) throw error
    throw new HistoryForkError('source_unavailable')
  }
}

async function verifyTargetDirectory(prepared: PreparedHistoryFork): Promise<void> {
  const directory = await lstat(prepared.directory)
  const targetDirectory = dirname(getTranscriptPathForSession(prepared.targetId))
  if (!directory.isDirectory() || !sameFile(directory, prepared.directoryIdentity) ||
    prepared.workspace !== await realpath(process.cwd()) ||
    prepared.directory !== await realpath(targetDirectory)) {
    throw new HistoryForkError('target_unavailable')
  }
}

export async function claimHistoryForkTarget(prepared: PreparedHistoryFork): Promise<FileIdentity> {
  try {
    await verifyTargetDirectory(prepared)
    // The existing transcript writer appends to the reserved file.
    const file = await open(prepared.targetPath, 'wx', 0o600)
    try {
      const { ino, dev } = await file.stat()
      return { ino, dev }
    } finally {
      await file.close()
    }
  } catch (error) {
    if (error instanceof HistoryForkError) throw error
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new HistoryForkError('target_exists')
    throw new HistoryForkError('target_unavailable')
  }
}

export async function verifyHistoryForkTarget(
  prepared: PreparedHistoryFork,
  reservation: FileIdentity,
): Promise<void> {
  await verifyTargetDirectory(prepared)
  const initial = await lstat(prepared.targetPath)
  if (!initial.isFile() || !sameFile(initial, reservation) || getSessionEnv().getSessionId() !== prepared.targetId) {
    throw new HistoryForkError('target_unavailable')
  }
  // The writer queues transcript appends. A read-back establishes that the
  // complete prefix reached the reserved file before a model can run.
  const { messages } = await loadTranscriptFile(prepared.targetPath, {
    maxBytes: MAX_TRANSCRIPT_READ_BYTES,
    expectIno: reservation.ino,
    precompactSkip: 'force-full',
  })
  const final = await lstat(prepared.targetPath)
  await verifyTargetDirectory(prepared)
  if (!final.isFile() || !sameFile(final, reservation) || initial.size !== final.size || initial.mtimeMs !== final.mtimeMs ||
    messages.size !== prepared.messages.length ||
    !prepared.messages.every(row => row.uuid && messages.has(row.uuid))) {
    throw new HistoryForkError('target_unavailable')
  }
  await verifyScope([...messages.values()], prepared.workspace, prepared.targetId)
}

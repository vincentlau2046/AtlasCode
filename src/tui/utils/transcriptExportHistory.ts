import { open } from 'node:fs/promises'
import { getSessionId } from 'src/bootstrap'
import type { Entry, TranscriptMessage } from '../../kernel/types/logs.js'
import type { Message } from '../../kernel/types/message.js'
import { parseJSONL } from '../../kernel/utils/json.js'
import { createSystemMessage, isCompactBoundaryMessage } from './messages.js'
import {
  flushSessionStorage, getTranscriptPath, isTranscriptMessage, MAX_TRANSCRIPT_READ_BYTES,
} from './sessionStorage.js'

export async function readExportHistory(
  messages: Message[],
  sessionId: string,
  path: string,
): Promise<{ messages: Message[]; partial: boolean }> {
  const boundary = messages.find(isCompactBoundaryMessage)
  if (!boundary) return { messages, partial: false }

  let entries: Entry[]
  try {
    const file = await open(path, 'r')
    try {
      const { size } = await file.stat()
      if (size > MAX_TRANSCRIPT_READ_BYTES) return { messages, partial: true }
      const buffer = Buffer.alloc(size)
      let offset = 0
      while (offset < size) {
        const { bytesRead } = await file.read(buffer, offset, size - offset, offset)
        if (!bytesRead) break
        offset += bytesRead
      }
      entries = parseJSONL<Entry>(buffer.subarray(0, offset))
    } finally {
      await file.close()
    }
  } catch {
    return { messages, partial: true }
  }

  const records = new Map<string, TranscriptMessage>()
  for (const entry of entries) {
    if (entry && isTranscriptMessage(entry) && entry.sessionId === sessionId && !entry.isSidechain) {
      records.set(entry.uuid, entry)
    }
  }

  const storedBoundary = records.get(boundary.uuid)
  let cursor = boundary.logicalParentUuid ?? storedBoundary?.logicalParentUuid
  let partial = !cursor
  const visibleIds = new Set(messages.map(message => message.uuid))
  const prefix: TranscriptMessage[] = []
  const visited = new Set<string>([boundary.uuid])
  const compactBoundaries = [boundary]
  while (cursor) {
    const record = records.get(cursor)
    if (!record || visited.has(cursor)) {
      partial = true
      break
    }
    visited.add(cursor)
    if (!visibleIds.has(record.uuid)) prefix.push(record)
    cursor = record.parentUuid
    if (isCompactBoundaryMessage(record)) {
      compactBoundaries.push(record)
      cursor = record.logicalParentUuid
      if (!cursor) partial = true
    }
  }

  const history = [...prefix.reverse(), ...messages]
  const present = new Set(history.map(message => message.uuid))
  const inserts = new Map<string, TranscriptMessage[]>()
  for (const marker of compactBoundaries) {
    const segment = marker.compactMetadata?.preservedSegment
    if (!segment) continue
    if (!segment.headUuid || !segment.tailUuid || !segment.anchorUuid) {
      partial = true
      continue
    }
    // Preserved rows were already on disk before compaction. The writer may
    // leave their original parent links while new rows point at the anchor.
    const preserved: TranscriptMessage[] = []
    const seen = new Set<string>()
    let node = records.get(segment.tailUuid)
    while (node && !seen.has(node.uuid)) {
      seen.add(node.uuid)
      preserved.push(node)
      if (node.uuid === segment.headUuid) break
      node = node.parentUuid ? records.get(node.parentUuid) : undefined
    }
    if (preserved.at(-1)?.uuid !== segment.headUuid) {
      if (visibleIds.has(segment.headUuid) && visibleIds.has(segment.tailUuid)) continue
      partial = true
      continue
    }
    const missing = preserved.reverse().filter(row => !present.has(row.uuid))
    if (!missing.length) continue
    if (!present.has(segment.anchorUuid)) {
      partial = true
      continue
    }
    const atAnchor = inserts.get(segment.anchorUuid) ?? []
    inserts.set(segment.anchorUuid, [...atAnchor, ...missing])
    for (const row of missing) present.add(row.uuid)
  }

  // Several generations of preserved segments can use a restored row as
  // their anchor. Walk the insertions after each known row in anchor order.
  const exported: Message[] = []
  const pending = history.slice().reverse()
  while (pending.length) {
    const row = pending.pop()!
    exported.push(row)
    const extras = inserts.get(row.uuid)
    if (extras) {
      for (let i = extras.length - 1; i >= 0; i--) pending.push(extras[i]!)
    }
  }
  return { messages: exported, partial }
}

export async function prepareTranscriptExport(messages: Message[]): Promise<Message[]> {
  if (!messages.some(isCompactBoundaryMessage)) return messages
  const sessionId = getSessionId()
  const path = getTranscriptPath()
  try {
    await flushSessionStorage()
  } catch {
    // The persisted prefix may still be readable when a queued write fails.
  }
  const history = await readExportHistory(messages, sessionId, path)
  if (!history.partial) return history.messages
  return [
    createSystemMessage('Some history from before compaction could not be recovered from this session file.', 'warning'),
    ...history.messages,
  ]
}

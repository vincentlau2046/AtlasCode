import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readExportHistory } from '../../src/tui/utils/transcriptExportHistory.js'
import { createCompactBoundaryMessage, createUserMessage } from '../../src/tui/utils/messages.js'

test('export restores linked history across compactions and skips abandoned branches', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'atlas-export-history-'))
  const path = join(directory, 'session.jsonl')
  const first = createUserMessage({ content: 'First prompt' })
  const firstBoundary = createCompactBoundaryMessage('manual', 1200, first.uuid)
  const middle = createUserMessage({ content: 'Middle prompt' })
  const lastBoundary = createCompactBoundaryMessage('manual', 2000, middle.uuid)
  const latest = createUserMessage({ content: 'Latest prompt' })
  const abandoned = createUserMessage({ content: 'Abandoned by rewind' })
  const defaults = { cwd: directory, sessionId: 'test-session', isSidechain: false }
  try {
    const entries = [
      { ...first, ...defaults, parentUuid: null },
      { ...firstBoundary, ...defaults, parentUuid: null },
      { ...abandoned, ...defaults, parentUuid: first.uuid },
      { ...middle, ...defaults, parentUuid: firstBoundary.uuid },
      { ...lastBoundary, ...defaults, parentUuid: null },
    ]
    await writeFile(path, entries.map(entry => JSON.stringify(entry)).join('\n'))
    const history = await readExportHistory([lastBoundary, latest], defaults.sessionId, path)
    expect(history.partial).toBe(false)
    expect(history.messages.map(message => message.uuid)).toEqual([
      first.uuid, firstBoundary.uuid, middle.uuid, lastBoundary.uuid, latest.uuid,
    ])

    const visible = await readExportHistory([lastBoundary, middle, latest], defaults.sessionId, path)
    expect(visible.messages.filter(message => message.uuid === middle.uuid)).toHaveLength(1)

    entries[0] = { ...first, ...defaults, isSidechain: true, parentUuid: null }
    await writeFile(path, entries.map(entry => JSON.stringify(entry)).join('\n'))
    const partial = await readExportHistory([lastBoundary, latest], defaults.sessionId, path)
    expect(partial.partial).toBe(true)
    expect(partial.messages.map(message => message.uuid)).not.toContain(first.uuid)
    expect(partial.messages.map(message => message.uuid)).toContain(middle.uuid)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('export restores an explicitly preserved segment from an earlier compaction', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'atlas-preserved-history-'))
  const path = join(directory, 'session.jsonl')
  const first = createUserMessage({ content: 'First prompt' })
  const head = createUserMessage({ content: 'Preserved head' })
  const tail = createUserMessage({ content: 'Preserved tail' })
  const summary = createUserMessage({ content: 'Summary of first prompt' })
  const resumed = createUserMessage({ content: 'After the preserved segment' })
  const earlier = createCompactBoundaryMessage('manual', 1200, first.uuid)
  const later = createCompactBoundaryMessage('manual', 1600, resumed.uuid)
  earlier.compactMetadata.preservedSegment = {
    headUuid: head.uuid,
    tailUuid: tail.uuid,
    anchorUuid: summary.uuid,
  }
  const defaults = { cwd: directory, sessionId: 'test-session', isSidechain: false }
  try {
    const entries = [
      { ...first, ...defaults, parentUuid: null },
      { ...head, ...defaults, parentUuid: first.uuid },
      { ...tail, ...defaults, parentUuid: head.uuid },
      { ...earlier, ...defaults, parentUuid: null },
      { ...summary, ...defaults, parentUuid: earlier.uuid },
      { ...resumed, ...defaults, parentUuid: summary.uuid },
      { ...later, ...defaults, parentUuid: null },
    ]
    await writeFile(path, entries.map(entry => JSON.stringify(entry)).join('\n'))
    const history = await readExportHistory([later], defaults.sessionId, path)
    expect(history.partial).toBe(false)
    expect(history.messages.map(message => message.uuid)).toEqual([
      first.uuid, earlier.uuid, summary.uuid, head.uuid, tail.uuid, resumed.uuid, later.uuid,
    ])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

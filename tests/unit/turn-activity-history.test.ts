import { expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { appendFile, mkdir, mkdtemp, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { queryTurnActivityHistory, startTurnActivityHistory } from '../../src/cli/turnActivityHistory'
import { getTranscriptPathForSession } from '../../src/engine'
import { computeWorkspaceId } from '../../src/permissions'

test('activity history retains only verified direct evidence on its original transcript', async () => {
  const priorConfig = process.env.ATLAS_CONFIG_DIR
  const config = await mkdtemp(join(tmpdir(), 'atlas-turn-activity-history-'))
  process.env.ATLAS_CONFIG_DIR = config
  const cwd = await realpath(process.cwd())
  const binding = {
    v: 1, workspace_id: computeWorkspaceId(cwd),
    session_id: randomUUID(), turn_id: randomUUID(), run_id: randomUUID(),
  }
  const messageId = randomUUID()
  const agentId = 'agent-' + randomUUID()
  const activityId = randomUUID()
  const unknownAgentId = 'agent-' + randomUUID()
  const query = () => queryTurnActivityHistory([
    '--json', '--version-contract', '1', '--session-id', binding.session_id, '--user-message-id', messageId,
  ])
  const transcript = getTranscriptPathForSession(binding.session_id)
  const journalPath = join(config, 'turn-activity-v1', binding.workspace_id, binding.session_id, messageId + '.ndjson')
  const user = JSON.stringify({
    type: 'user', cwd, sessionId: binding.session_id, uuid: messageId, parentUuid: null,
    timestamp: '2026-01-01T00:00:00Z', message: { role: 'user', content: 'private prompt' },
  })
  try {
    await mkdir(dirname(transcript), { recursive: true })
    await writeFile(transcript, user + '\n')
    const { dev, ino, birthtimeMs } = await stat(transcript)
    const journal = await startTurnActivityHistory(binding, messageId, { dev, ino, birthtime_ms: birthtimeMs })
    expect(journal).toBeDefined()
    const agent = (agent_id: string, status: string) => journal!.observe({
      type: 'system', subtype: 'direct_agent_event', ...binding, parent_agent_id: null,
      agent_id, status, name: 'Read project', reason: 'PRIVATE_REASON',
    })
    const tool = (status: string, path?: string) => journal!.observe({
      type: 'system', subtype: 'tool_activity', ...binding, actor: 'direct_agent',
      agent_id: agentId, activity_id: activityId, category: 'read', status, path, content: 'PRIVATE_BYTES',
    })
    try {
      agent(agentId, 'running')
      tool('requested')
      tool('started', 'src/index.ts')
      tool('succeeded')
      agent(agentId, 'completed')
      agent(unknownAgentId, 'running')
      agent(unknownAgentId, 'stopping')
    } finally {
      await journal?.close()
    }
    const expected = {
      ...binding, user_message_id: messageId, status: 'available', agents: [
        { agent_id: agentId, name: 'Read project', status: 'completed',
          tools: [{ activity_id: activityId, category: 'read', status: 'succeeded', path: 'src/index.ts' }] },
        { agent_id: unknownAgentId, name: 'Read project', status: 'unknown', tools: [] },
      ],
    }
    expect(await query()).toEqual(expected)

    // A complete but invalid row stops the prefix. Even a later valid transition cannot settle it.
    await appendFile(journalPath, [
      '{"kind":"tool","unexpected":true}',
      JSON.stringify({ kind: 'agent', agent_id: unknownAgentId, name: 'Read project', status: 'cancelled' }),
      '{"kind":"agent"',
    ].join('\n'))
    expect(await query()).toEqual(expected)

    // The same inode with a torn final prompt does not prove the transcript anchor.
    await writeFile(transcript, user)
    expect((await query()).status).toBe('unavailable')

    // Copying the row into a replacement file cannot resurrect the original activity.
    await writeFile(transcript + '.replacement', user + '\n')
    await rename(transcript + '.replacement', transcript)
    expect((await query()).status).toBe('unavailable')
  } finally {
    if (priorConfig === undefined) delete process.env.ATLAS_CONFIG_DIR
    else process.env.ATLAS_CONFIG_DIR = priorConfig
    await rm(config, { recursive: true, force: true })
  }
})

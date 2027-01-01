import { afterAll, beforeAll, expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'

const cli = process.env.ATLAS_HISTORY_FORK_CLI ?? join(import.meta.dir, '../../src/atlascode/cli.ts')
const runtime = process.env.ATLAS_HISTORY_FORK_RUNTIME ?? 'bun'
const marker = 'fork-approved.txt'
const sourceMarker = 'source-approved.txt'
const sourceToolResult = 'SOURCE-PRIOR-TOOL-OUTPUT'
const sourcePrompt = 'SOURCE-FIRST-ONLY'
const sourceReply = 'SOURCE-FIRST-ANSWER'
const laterPrompt = 'SOURCE-LATER-ONLY'
const laterReply = 'SOURCE-LATER-ANSWER'
const forkPrompt = 'FORK-REQUEST-APPROVAL'
const finishReply = 'FORK-COMPLETED'
const sourceId = randomUUID()

type GatewayMessage = { role: string; content: unknown; tool_call_id?: string }
type CliEvent = { type: string; subtype?: string; session_id?: string; approval_id?: string }
type TranscriptRow = { type: string; uuid?: string; message?: { content?: unknown } }

let root: string
let config: string
let workspace: string
let otherWorkspace: string
let aliasWorkspace: string
let server: ReturnType<typeof Bun.serve> | undefined
let env: Record<string, string | undefined>
let sourcePath: string
let sourceBytes: Buffer
let assistantUuid: string
let userUuid: string
const modelCalls: GatewayMessage[][] = []

async function findTranscript(id: string) {
  const projects = join(config, 'projects')
  const entries = await readdir(projects, { recursive: true })
  const match = entries.find(path => basename(path) === `${id}.jsonl`)
  return match ? join(projects, match) : undefined
}

async function runPrompt(
  cwd: string,
  prompt: string,
  args: string[],
  approve = false,
) {
  const callStart = modelCalls.length
  const child = Bun.spawn([
    runtime, cli, '-p', prompt, '--output-format', 'stream-json', '--verbose',
    '--approval-channel', 'stream-json', '--ask-channel', 'stream-json', ...args,
  ], { cwd, env, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', timeout: 25_000 })
  let stdinClosed = false
  function closeInput() {
    if (!stdinClosed) {
      child.stdin.end()
      stdinClosed = true
    }
  }
  if (!approve) closeInput()

  const output: CliEvent[] = []
  const stderr = new Response(child.stderr).text()
  const reader = child.stdout.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  let markerBeforeApproval = false
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      pending += chunk.value
      const lines = pending.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('{')) continue
        const event = JSON.parse(line) as CliEvent
        output.push(event)
        if (event.type === 'approval_request' && approve && !stdinClosed) {
          markerBeforeApproval = existsSync(join(cwd, marker))
          child.stdin.write(JSON.stringify({
            type: 'approval_response',
            approval_id: event.approval_id,
            decision: 'approved',
          }) + '\n')
          closeInput()
        }
      }
    }
  } finally {
    closeInput()
  }
  return {
    status: await child.exited,
    stderr: await stderr,
    output,
    modelCalls: modelCalls.slice(callStart),
    markerBeforeApproval,
  }
}

function branchArgs(destination: string, anchor: string, source = sourceId) {
  return ['--resume', source, '--fork-session', '--session-id', destination, '--resume-session-at', anchor]
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'atlas-history-node-fork-'))
  config = join(root, 'config')
  workspace = join(root, 'workspace-one')
  otherWorkspace = join(root, 'foreign')
  aliasWorkspace = join(root, 'workspace+one')
  await Promise.all([config, workspace, otherWorkspace, aliasWorkspace].map(dir => mkdir(dir)))
  server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      if (!new URL(request.url).pathname.endsWith('/chat/completions')) return Response.json({ data: [] })
      const { messages } = await request.json() as { messages: GatewayMessage[] }
      modelCalls.push(messages)
      const last = messages.at(-1)
      const latest = JSON.stringify(last?.content ?? '')
      const sourceRequest = latest.includes(sourcePrompt)
      const needsApproval = last?.role !== 'tool' && (sourceRequest || latest.includes(forkPrompt))
      const toolId = sourceRequest ? 'call-source-history' : 'call-fork-approval'
      const command = sourceRequest
        ? `printf approved > ${sourceMarker} && printf ${sourceToolResult}`
        : `printf approved > ${marker}`
      const followUp = latest.includes(laterPrompt) ? laterReply : finishReply
      const content = last?.tool_call_id === 'call-source-history' ? sourceReply : followUp
      return Response.json({
        id: `response-${modelCalls.length}`,
        object: 'chat.completion',
        model: 'fixture',
        choices: [{
          index: 0,
          finish_reason: needsApproval ? 'tool_calls' : 'stop',
          message: {
            role: 'assistant',
            content: needsApproval ? null : content,
            ...(needsApproval ? {
              tool_calls: [{
                id: toolId,
                type: 'function',
                function: {
                  name: 'Bash',
                  arguments: JSON.stringify({
                    command,
                    description: 'Write the workspace fixture marker',
                  }),
                },
              }],
            } : {}),
          },
        }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      })
    },
  })
  const baseURL = `http://127.0.0.1:${server.port}`
  const pool = { models: [{ model: 'local/fixture' }], provider: 'local' }
  await writeFile(join(config, 'settings.json'), JSON.stringify({
    modelRoles: { premium: pool, fast: pool, small: pool },
    providers: {
      local: {
        baseURL, apiKey: 'fixture-only', api: 'openai-completions',
        defaultContextWindow: 128000, defaultMaxTokens: 8192,
        models: [{ id: 'fixture', name: 'Fixture' }],
      },
    },
  }))
  env = {
    ...process.env,
    HOME: root,
    ATLAS_CONFIG_DIR: config,
    ATLAS_DISABLE_CRON: '1',
    ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
    ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
    TEST_ENABLE_SESSION_PERSISTENCE: '1',
    NO_PROXY: '127.0.0.1,localhost',
  }
  for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
    env[`ATLAS_${role}_API_KEY`] = 'fixture-only'
    env[`ATLAS_${role}_BASE_URL`] = baseURL
    env[`ATLAS_${role}_MODEL`] = 'fixture'
  }
  const first = await runPrompt(workspace, sourcePrompt, ['--session-id', sourceId], true)
  expect(first.status, first.stderr).toBe(0)
  expect(first.output).toContainEqual(expect.objectContaining({ type: 'approval_request', session_id: sourceId }))
  expect(await readFile(join(workspace, sourceMarker), 'utf8')).toBe('approved')
  const second = await runPrompt(workspace, laterPrompt, ['--resume', sourceId])
  expect(second.status, second.stderr).toBe(0)
  expect(second.output).toContainEqual(expect.objectContaining({ type: 'result', session_id: sourceId }))

  const file = await findTranscript(sourceId)
  if (!file) throw new Error('Source CLI did not persist a transcript')
  sourcePath = file
  sourceBytes = await readFile(file)
  const rows = sourceBytes.toString().trim().split('\n').map(line => JSON.parse(line) as TranscriptRow)
  const assistant = rows.find(row => row.type === 'assistant' && JSON.stringify(row.message?.content).includes(sourceReply))
  const user = rows.find(row => row.type === 'user' && JSON.stringify(row.message?.content).includes(sourcePrompt))
  if (!assistant?.uuid || !user?.uuid) throw new Error('Source transcript is missing node UUIDs')
  assistantUuid = assistant.uuid
  userUuid = user.uuid
  expect(sourceBytes.toString()).toContain(laterReply)
}, 60_000)

afterAll(async () => {
  server?.stop(true)
  if (root) await rm(root, { recursive: true, force: true })
})

test('CLI advertises history node forks separately', async () => {
  const child = Bun.spawn([runtime, cli, 'sessions', 'capabilities', '--json'], {
    cwd: workspace, env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 10_000,
  })
  const [stdout, stderr, status] = await Promise.all([
    new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
  ])
  expect(status, stderr).toBe(0)
  expect(JSON.parse(stdout)).toMatchObject({ v: 1, history_node_fork: 1 })
}, 15_000)

test('history fork cuts model context and transcript at the selected node and preserves approval', async () => {
  const destination = randomUUID()
  const fork = await runPrompt(workspace, forkPrompt, branchArgs(destination, assistantUuid), true)
  expect(fork.status, fork.stderr).toBe(0)
  const approvals = fork.output.filter(event => event.type === 'approval_request')
  expect(approvals).toHaveLength(1)
  expect(approvals[0]?.session_id).toBe(destination)
  expect(fork.markerBeforeApproval).toBe(false)
  expect(await readFile(join(workspace, marker), 'utf8')).toBe('approved')
  expect(fork.output).toContainEqual(expect.objectContaining({
    type: 'result', subtype: 'success', session_id: destination,
  }))
  expect(fork.modelCalls).toHaveLength(2)
  for (const messages of fork.modelCalls) {
    const serialized = JSON.stringify(messages)
    expect(serialized).toContain(sourcePrompt)
    expect(serialized).toContain(sourceReply)
    expect(messages).toContainEqual(expect.objectContaining({
      role: 'tool', tool_call_id: 'call-source-history', content: expect.stringContaining(sourceToolResult),
    }))
    expect(serialized).not.toContain(laterPrompt)
    expect(serialized).not.toContain(laterReply)
  }
  const branch = await findTranscript(destination)
  if (!branch) throw new Error('Fork CLI did not persist a transcript')
  const transcript = await readFile(branch, 'utf8')
  expect(transcript).toContain(assistantUuid)
  expect(transcript).toContain(finishReply)
  expect(transcript).not.toContain(laterPrompt)
  expect(transcript).not.toContain(laterReply)
  expect(await readFile(sourcePath)).toEqual(sourceBytes)
}, 35_000)

const invalidCases = [
  ['unknown assistant UUID', () => workspace, () => randomUUID(), 'node_unavailable'],
  ['user UUID', () => workspace, () => userUuid, 'node_unavailable'],
  ['source in another workspace', () => otherWorkspace, () => assistantUuid, 'source_unavailable'],
  ['workspace with the same sanitized storage key', () => aliasWorkspace, () => assistantUuid, 'source_unavailable'],
] as const
test.each(invalidCases)('rejects %s before model calls or writes', async (_name, cwd, anchor, reason) => {
  const destination = randomUUID()
  const result = await runPrompt(cwd(), 'Rejected fork fixture', branchArgs(destination, anchor()))
  expect(result.status, result.stderr).not.toBe(0)
  expect(result.stderr).toContain(`history_node_fork:${reason}`)
  expect(result.modelCalls).toHaveLength(0)
  expect(result.output.filter(event => event.type === 'approval_request')).toHaveLength(0)
  expect(await findTranscript(destination)).toBeUndefined()
  expect(await readFile(sourcePath)).toEqual(sourceBytes)
}, 35_000)

test('occupied target stays unchanged', async () => {
  const destination = randomUUID()
  const started = await runPrompt(workspace, 'Independent target fixture', ['--session-id', destination])
  expect(started.status, started.stderr).toBe(0)
  const targetPath = await findTranscript(destination)
  if (!targetPath) throw new Error('Target CLI did not persist a transcript')
  const targetBytes = await readFile(targetPath)

  const result = await runPrompt(workspace, 'Rejected collision fixture', branchArgs(destination, assistantUuid))
  expect(result.status, result.stderr).not.toBe(0)
  expect(result.stderr).toContain('history_node_fork:target_exists')
  expect(result.modelCalls).toHaveLength(0)
  expect(await readFile(targetPath)).toEqual(targetBytes)
  expect(await readFile(sourcePath)).toEqual(sourceBytes)
}, 50_000)

test('a visible assistant on an abandoned branch is ineligible', async () => {
  const source = randomUUID()
  const orphanUuid = randomUUID()
  const rows = sourceBytes.toString().trim().split('\n').map(line => ({
    ...JSON.parse(line), sessionId: source,
  }))
  const anchorIndex = rows.findIndex(row => row.uuid === assistantUuid)
  const original = rows[anchorIndex]
  rows.splice(anchorIndex + 1, 0, {
    ...original,
    uuid: orphanUuid,
    parentUuid: userUuid,
    message: { ...original.message, id: 'abandoned-reply', content: [{ type: 'text', text: 'Abandoned reply' }] },
  })
  const path = join(dirname(sourcePath), `${source}.jsonl`)
  const bytes = rows.map(row => JSON.stringify(row)).join('\n') + '\n'
  await writeFile(path, bytes)

  const destination = randomUUID()
  const result = await runPrompt(workspace, 'Rejected branch fixture', branchArgs(destination, orphanUuid, source))
  expect(result.status, result.stderr).not.toBe(0)
  expect(result.stderr).toContain('history_node_fork:node_unavailable')
  expect(result.modelCalls).toHaveLength(0)
  expect(await findTranscript(destination)).toBeUndefined()
  expect(await readFile(path, 'utf8')).toBe(bytes)
}, 35_000)

test('only one concurrent fork can claim the same target', async () => {
  const destination = randomUUID()
  const start = modelCalls.length
  const results = await Promise.all(['Race first', 'Race second'].map(prompt =>
    runPrompt(workspace, prompt, branchArgs(destination, assistantUuid)),
  ))
  expect(results.filter(result => result.status === 0)).toHaveLength(1)
  expect(results.find(result => result.status !== 0)?.stderr).toContain('history_node_fork:target_exists')
  expect(modelCalls.slice(start)).toHaveLength(1)
  const path = await findTranscript(destination)
  if (!path) throw new Error('Winning CLI did not persist a transcript')
  const transcript = await readFile(path, 'utf8')
  expect(transcript).toContain(assistantUuid)
  expect(Number(transcript.includes('Race first')) + Number(transcript.includes('Race second'))).toBe(1)
  expect(await readFile(sourcePath)).toEqual(sourceBytes)
}, 35_000)

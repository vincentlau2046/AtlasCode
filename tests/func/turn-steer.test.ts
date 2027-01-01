import { expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cli = process.env.ATLAS_TURN_STEER_CLI ?? join(import.meta.dir, '../../src/atlascode/cli.ts')
const runtime = process.env.ATLAS_TURN_STEER_RUNTIME ?? 'bun'
const baselineCli = process.env.ATLAS_TURN_STEER_BASELINE_CLI
const marker = 'steer-approved.txt'
const question = 'Choose the fixture value'

type Event = Record<string, unknown>
type ModelMessage = { role: string; content?: unknown; tool_call_id?: string }
type ModelTool = { id: string; name: string; args: Record<string, unknown> }
type ModelReply = { text?: string; tools?: ModelTool[] }
type Binding = {
  workspace_id: string
  session_id: string
  turn_id: string
  run_id: string
}

const approvalTool: ModelReply = {
  tools: [{
    id: 'fixture-bash-approval',
    name: 'Bash',
    args: { command: `printf approved > ${marker}`, description: 'Write the local fixture marker' },
  }],
}

const askTool: ModelReply = {
  tools: [{
    id: 'fixture-ask',
    name: 'AskUserQuestion',
    args: {
      questions: [{
        question, header: 'Fixture', multiSelect: false,
        options: [
          { label: 'Chosen value', description: 'Verified option' },
          { label: 'Alternate value', description: 'Unused option' },
        ],
      }],
    },
  }],
}

function latch() {
  let release!: () => void
  const reached = new Promise<void>(resolve => { release = resolve })
  return { reached, release }
}

function respond(reply: ModelReply, number: number, streaming: boolean) {
  const calls = reply.tools?.map(tool => ({
    id: tool.id,
    type: 'function',
    function: { name: tool.name, arguments: JSON.stringify(tool.args) },
  }))
  const message = {
    role: 'assistant',
    content: calls?.length ? null : reply.text,
    ...(calls?.length ? { tool_calls: calls } : {}),
  }
  const common = { id: `fixture-${number}`, model: 'fixture', created: 123 }
  const finish = calls?.length ? 'tool_calls' : 'stop'
  if (!streaming) {
    return Response.json({
      ...common,
      object: 'chat.completion',
      choices: [{ index: 0, message, finish_reason: finish }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    })
  }
  const delta = {
    ...message,
    ...(calls?.length ? { tool_calls: calls.map((tool, index) => ({ ...tool, index })) } : {}),
  }
  const chunk = (delta: object, finishReason: string | null) => 'data: ' + JSON.stringify({
    ...common, object: 'chat.completion.chunk',
    choices: [{ index: 0, delta, finish_reason: finishReason }],
  }) + '\n\n'
  return new Response(chunk(delta, null) + chunk({}, finish) + 'data: [DONE]\n\n', {
    headers: { 'content-type': 'text/event-stream' },
  })
}

function steer(binding: Binding, steerId: string, text: string) {
  return { type: 'turn_steer', v: 1, ...binding, steer_id: steerId, text }
}

function expectInput(messages: ModelMessage[], text: string) {
  const modelInput = messages.filter(message => message.role === 'user')
    .map(message => JSON.stringify(message.content ?? '')).join('\n')
  expect(modelInput.split(text).length - 1).toBe(1)
}

async function waitFor<T>(observe: () => T | undefined, label: string, timeout = 12_000): Promise<T> {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const finding = observe()
    if (finding !== undefined) return finding
    await Bun.sleep(15)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

async function queryTurn(
  executable: string,
  interpreter: string,
  fixture: Awaited<ReturnType<typeof createFixture>>,
  args = ['capabilities', '--json'],
) {
  const child = Bun.spawn([interpreter, executable, 'turns', ...args], {
    cwd: fixture.workspace, env: fixture.env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 10_000,
  })
  const [stdout, stderr, status] = await Promise.all([
    new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
  ])
  expect(status, stderr).toBe(0)
  return JSON.parse(stdout) as Event
}

async function createFixture(
  replyTo: (requestNumber: number) => Promise<ModelReply> | ModelReply = () => ({ text: 'Fixture finished' }),
) {
  const root = await mkdtemp(join(tmpdir(), 'atlas-turn-steer-'))
  const config = join(root, 'config')
  const workspace = join(root, 'workspace')
  await Promise.all([config, workspace].map(path => mkdir(path)))
  const calls: ModelMessage[][] = []
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      if (!new URL(request.url).pathname.endsWith('/chat/completions')) return Response.json({ data: [] })
      const body = await request.json() as { messages: ModelMessage[]; stream?: boolean }
      const number = calls.push(body.messages)
      return respond(await replyTo(number), number, Boolean(body.stream))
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
  const env = {
    ...process.env,
    HOME: root,
    ATLAS_CONFIG_DIR: config,
    ATLAS_DISABLE_CRON: '1',
    ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
    ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
    TEST_ENABLE_SESSION_PERSISTENCE: '1',
    NO_PROXY: '127.0.0.1,127.0.0.2,localhost',
  } as Record<string, string | undefined>
  for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
    env[`ATLAS_${role}_API_KEY`] = 'fixture-only'
    env[`ATLAS_${role}_BASE_URL`] = baseURL
    env[`ATLAS_${role}_MODEL`] = 'fixture'
  }
  return {
    env, workspace, calls, markerPath: join(workspace, marker),
    async cleanup() {
      server.stop(true)
      await rm(root, { recursive: true, force: true })
    },
  }
}

function launch(fixture: Awaited<ReturnType<typeof createFixture>>, extraArgs: string[] = []) {
  const binding = {
    session_id: randomUUID(),
    turn_id: randomUUID(),
    run_id: randomUUID(),
  }
  const child = Bun.spawn([
    runtime, cli, '-p', 'Run the local turn steer fixture', '--output-format', 'stream-json', '--verbose',
    '--session-id', binding.session_id,
    '--web-turn-id', binding.turn_id, '--web-run-id', binding.run_id, '--turn-record-version', '1',
    '--turn-steer-version', '1', '--approval-channel', 'stream-json', '--ask-channel', 'stream-json',
    ...extraArgs,
  ], {
    cwd: fixture.workspace, env: fixture.env,
    stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', timeout: 30_000,
  })
  const events: Event[] = []
  let closed = false
  let stderr = ''
  let error: unknown
  const stderrDone = (async () => {
    for await (const part of child.stderr.pipeThrough(new TextDecoderStream())) stderr += part
  })()
  const stdoutDone = (async () => {
    let pending = ''
    for await (const part of child.stdout.pipeThrough(new TextDecoderStream())) {
      pending += part
      const rows = pending.split('\n')
      pending = rows.pop() ?? ''
      for (const row of rows) if (row.trim()) events.push(JSON.parse(row) as Event)
    }
    if (pending.trim()) events.push(JSON.parse(pending) as Event)
  })().catch(caught => { error = caught }).finally(() => { closed = true })

  function event(predicate: (event: Event) => boolean, label: string, count = 1) {
    return waitFor(() => {
      if (error) throw error
      const match = events.filter(predicate)[count - 1]
      if (!match && closed) {
        throw new Error(`CLI exited before ${label}\n${stderr}\nEvents: ${events.map(item => item.subtype ?? item.type).join(', ')}`)
      }
      return match
    }, label)
  }
  async function ready(): Promise<Binding> {
    const response = await event(row => row.type === 'system' && row.subtype === 'turn_steer_ready', 'turn steer ready')
    expect(response).toMatchObject({ v: 1, ...binding })
    expect(typeof response.workspace_id).toBe('string')
    expect(response.workspace_id).not.toBe('')
    return { ...binding, workspace_id: response.workspace_id as string }
  }
  async function receipt(binding: Binding, id: string, status: string, count = 1) {
    const response = await event(row => row.type === 'system' && row.subtype === 'turn_steer_receipt' &&
      row.steer_id === id && row.status === status, `steer receipt ${status}`, count)
    expect(response).toMatchObject({ v: 1, ...binding })
    return response
  }
  async function expectExit() {
    // Do not change the host's stdin state while waiting for the CLI.
    const status = await waitFor(() => child.exitCode ?? undefined, 'CLI exit', 10_000)
    await Promise.all([stdoutDone, stderrDone])
    if (error) throw error
    return { status, stderr }
  }
  return {
    events, ready, event, receipt, expectExit,
    send(row: Event) {
      child.stdin.write(JSON.stringify(row) + '\n')
      child.stdin.flush()
    },
    closeInput() { child.stdin.end() },
    cancel() { child.kill('SIGINT') },
    async expectSuccess() {
      const { status, stderr } = await expectExit()
      expect(status, stderr).toBe(0)
      const results = events.filter(row => row.type === 'result')
      expect(results).toHaveLength(1)
      expect(results[0]).toMatchObject({ subtype: 'success', session_id: binding.session_id })
    },
    async cleanup() {
      if (child.exitCode === null) child.kill('SIGKILL')
      await Promise.all([child.exited, stdoutDone, stderrDone])
    },
  }
}

test('the CLI explicitly advertises turn steer capability', async () => {
  const fixture = await createFixture()
  try {
    expect(await queryTurn(cli, runtime, fixture)).toMatchObject({ v: 1, turn_steer: 1 })
  } finally {
    await fixture.cleanup()
  }
}, 20_000)

test.skipIf(!baselineCli)('the formal baseline does not advertise turn steer', async () => {
  const fixture = await createFixture()
  try {
    const result = await queryTurn(baselineCli!, process.env.ATLAS_TURN_STEER_BASELINE_RUNTIME ?? 'node', fixture)
    expect(result.v).toBe(1)
    expect(result.turn_steer).toBeUndefined()
  } finally {
    await fixture.cleanup()
  }
}, 20_000)

test('a live turn consumes its supplement once after a normal reply with no tools', async () => {
  const first = latch()
  const second = latch()
  const supplement = '请保留这条补充 STEER-ONCE'
  const conflict = 'STEER-CONFLICT-MUST-NOT-ENTER-MODEL'
  const stale = 'STEER-STALE-MUST-NOT-ENTER-MODEL'
  const fixture = await createFixture(async number => {
    if (number === 1) await first.reached
    if (number === 2) await second.reached
    return { text: number === 1 ? 'First reply without tools' : 'Reply after the supplement' }
  })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    await waitFor(() => fixture.calls[0], 'first HTTP model request')
    const id = randomUUID()
    for (const key of ['workspace_id', 'session_id', 'turn_id', 'run_id']) {
      const staleId = randomUUID()
      process.send({ ...steer(binding, staleId, stale), [key]: randomUUID() })
      expect(await process.receipt(binding, staleId, 'rejected')).toMatchObject({ reason: 'stale_binding' })
    }
    const oversizedId = randomUUID()
    process.send(steer(binding, oversizedId, '超'.repeat(6000)))
    expect(await process.receipt(binding, oversizedId, 'rejected')).toMatchObject({ reason: 'invalid_request' })
    process.send(steer(binding, id, supplement))
    process.send(steer(binding, id, supplement))
    await process.receipt(binding, id, 'accepted', 2)
    process.send(steer(binding, id, conflict))
    expect(await process.receipt(binding, id, 'rejected')).toMatchObject({ reason: 'id_conflict' })
    expect(fixture.calls).toHaveLength(1)

    first.release()
    const followUp = await waitFor(() => fixture.calls[1], 'second HTTP model request')
    expectInput(followUp, supplement)
    expect(JSON.stringify(followUp)).toContain('First reply without tools')
    expect(JSON.stringify(fixture.calls)).not.toContain(conflict)
    expect(JSON.stringify(fixture.calls)).not.toContain(stale)
    process.send(steer(binding, id, supplement))
    await process.receipt(binding, id, 'accepted', 3)
    expect(process.events.some(event => event.steer_id === id && event.status === 'applied')).toBe(false)
    second.release()

    await process.receipt(binding, id, 'applied')
    await process.event(event => event.type === 'result', 'terminal result')
    const lateId = randomUUID()
    try {
      process.send(steer(binding, lateId, 'STEER-AFTER-RESULT'))
    } catch (error) {
      // If the child has already closed its pipe, there is no live turn to steer.
      if ((error as NodeJS.ErrnoException).code !== 'EPIPE') throw error
    }
    await process.expectSuccess()
    expect(fixture.calls).toHaveLength(2)
    expect(process.events.filter(event => event.steer_id === id && event.status === 'applied')).toHaveLength(1)
    for (const event of process.events.filter(event => event.steer_id === lateId)) {
      expect(event).toMatchObject({ status: 'rejected', reason: 'turn_settled' })
    }
    const terminal = await queryTurn(cli, runtime, fixture, [
      'get', '--session-id', binding.session_id, '--turn-id', binding.turn_id,
      '--run-id', binding.run_id, '--version-contract', '1', '--json',
    ])
    expect(terminal).toMatchObject({ v: 1, ...binding, status: 'completed', terminal: true })
  } finally {
    first.release()
    second.release()
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('steer queued during tool approval waits for the real approval decision', async () => {
  const fixture = await createFixture(number => number === 1 ? approvalTool : { text: 'Finished after approval' })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    const approval = await process.event(event => event.type === 'approval_request', 'Bash approval request')
    expect(approval).toMatchObject({ session_id: binding.session_id, tool_name: 'Bash' })
    const invalid = randomUUID()
    process.send({
      type: 'turn_steer', v: 1, ...binding, steer_id: invalid,
      approval_id: approval.approval_id, decision: 'approved',
    })
    expect(await process.receipt(binding, invalid, 'rejected')).toMatchObject({ reason: 'invalid_request' })
    process.send({
      type: 'ask_user_response', ask_id: approval.approval_id,
      session_id: binding.session_id, answers: { [question]: 'forged answer' },
    })
    const id = randomUUID()
    const supplement = 'STEER-WAITS-FOR-APPROVAL'
    process.send(steer(binding, id, supplement))
    await process.receipt(binding, id, 'accepted')
    await Bun.sleep(150)
    expect(existsSync(fixture.markerPath)).toBe(false)
    expect(fixture.calls).toHaveLength(1)
    expect(process.events.some(event => event.steer_id === id && event.status === 'applied')).toBe(false)

    process.send({ type: 'approval_response', approval_id: approval.approval_id, decision: 'approved' })
    await process.receipt(binding, id, 'applied')
    await process.expectSuccess()
    expect(await readFile(fixture.markerPath, 'utf8')).toBe('approved')
    expect(fixture.calls).toHaveLength(2)
    expect(fixture.calls[1]).toContainEqual(expect.objectContaining({ role: 'tool', tool_call_id: 'fixture-bash-approval' }))
    expectInput(fixture.calls[1]!, supplement)
    expect(JSON.stringify(fixture.calls)).not.toContain('forged answer')
  } finally {
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('steer queued at AskUserQuestion cannot supply the answer', async () => {
  const fixture = await createFixture(number => number === 1 ? askTool : { text: 'Finished after answer' })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    const ask = await process.event(event => event.type === 'ask_user_request', 'AskUserQuestion request')
    expect(ask).toMatchObject({ session_id: binding.session_id, tool_name: 'AskUserQuestion' })
    const invalid = randomUUID()
    process.send({
      type: 'turn_steer', v: 1, ...binding, steer_id: invalid,
      ask_id: ask.ask_id, answers: { [question]: 'Alternate value' },
    })
    expect(await process.receipt(binding, invalid, 'rejected')).toMatchObject({ reason: 'invalid_request' })
    process.send({ type: 'approval_response', approval_id: randomUUID(), decision: 'approved' })
    const id = randomUUID()
    const supplement = 'STEER-WAITS-FOR-ANSWER'
    process.send(steer(binding, id, supplement))
    await process.receipt(binding, id, 'accepted')
    await Bun.sleep(150)
    expect(fixture.calls).toHaveLength(1)
    expect(process.events.some(event => event.steer_id === id && event.status === 'applied')).toBe(false)

    process.send({
      type: 'ask_user_response', ask_id: ask.ask_id, session_id: binding.session_id,
      answers: { [question]: 'Chosen value' },
    })
    await process.receipt(binding, id, 'applied')
    await process.expectSuccess()
    expect(fixture.calls).toHaveLength(2)
    expect(fixture.calls[1]).toContainEqual(expect.objectContaining({
      role: 'tool', tool_call_id: 'fixture-ask', content: expect.stringContaining('Chosen value'),
    }))
    expectInput(fixture.calls[1]!, supplement)
  } finally {
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('interrupting a waiting turn reports that its accepted steer was not applied', async () => {
  const first = latch()
  const fixture = await createFixture(async () => {
    await first.reached
    return { text: 'Unused response' }
  })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    await waitFor(() => fixture.calls[0], 'held first model request')
    const id = randomUUID()
    process.send(steer(binding, id, 'STEER-NOT-APPLIED-ON-CANCEL'))
    await process.receipt(binding, id, 'accepted')
    process.cancel()
    expect(await process.receipt(binding, id, 'not_applied')).toMatchObject({ reason: 'turn_cancelled' })
    await process.expectExit()
    expect(fixture.calls).toHaveLength(1)
    expect(process.events.some(event => event.steer_id === id && event.status === 'applied')).toBe(false)
  } finally {
    first.release()
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

const pendingControls = [
  ['approval_request', approvalTool],
  ['ask_user_request', askTool],
] as const
test.each(pendingControls)('SIGINT exits while %s still awaits input', async (requestType, toolRequest) => {
  const fixture = await createFixture(number => number === 1 ? toolRequest : { text: 'Unexpected continuation' })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    await process.event(event => event.type === requestType, requestType)
    const id = randomUUID()
    process.send(steer(binding, id, 'STEER-CANCELLED-DURING-PENDING-CONTROL'))
    await process.receipt(binding, id, 'accepted')

    process.cancel()
    expect(await process.receipt(binding, id, 'not_applied')).toMatchObject({ reason: 'turn_cancelled' })
    await process.expectExit()
    expect(fixture.calls).toHaveLength(1)
    expect(existsSync(fixture.markerPath)).toBe(false)
    expect(process.events.some(event => event.steer_id === id && event.status === 'applied')).toBe(false)
  } finally {
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('an exhausted round budget preserves the successful reply and leaves steer unapplied', async () => {
  const reply = latch()
  const fixture = await createFixture(async () => {
    await reply.reached
    return { text: 'The only response within the budget' }
  })
  const process = launch(fixture, ['--max-turns', '1'])
  try {
    const binding = await process.ready()
    await waitFor(() => fixture.calls[0], 'initial model request')
    const id = randomUUID()
    process.send(steer(binding, id, 'STEER-EXCEEDS-ROUND-BUDGET'))
    await process.receipt(binding, id, 'accepted')
    reply.release()
    expect(await process.receipt(binding, id, 'not_applied')).toMatchObject({ reason: 'turn_settled' })
    await process.expectSuccess()
    expect(fixture.calls).toHaveLength(1)
  } finally {
    reply.release()
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('an accepted steer still applies after the host half-closes stdin', async () => {
  const first = latch()
  const fixture = await createFixture(async number => {
    if (number === 1) await first.reached
    return { text: `Fixture reply ${number}` }
  })
  const process = launch(fixture)
  try {
    const binding = await process.ready()
    await waitFor(() => fixture.calls[0], 'initial model request')
    const id = randomUUID()
    const supplement = 'STEER-ACCEPTED-BEFORE-EOF'
    process.send(steer(binding, id, supplement))
    await process.receipt(binding, id, 'accepted')
    process.closeInput()
    first.release()
    await process.receipt(binding, id, 'applied')
    await process.expectSuccess()
    expect(fixture.calls).toHaveLength(2)
    expectInput(fixture.calls[1]!, supplement)
  } finally {
    first.release()
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

test('a batch of two Bash tools opens approval windows one at a time', async () => {
  const files = ['first-approved.txt', 'second-approved.txt']
  const fixture = await createFixture(number => number === 1 ? {
    tools: files.map((file, index) => ({
      id: `fixture-bash-${index}`, name: 'Bash',
      args: { command: `printf approved > ${file}`, description: `Write fixture marker ${index}` },
    })),
  } : { text: 'Both requests were approved' })
  const process = launch(fixture)
  const isApproval = (event: Event) => event.type === 'approval_request'
  try {
    const binding = await process.ready()
    const first = await process.event(isApproval, 'first concurrent Bash approval')
    expect(first.session_id).toBe(binding.session_id)
    await Bun.sleep(150)
    expect(process.events.filter(isApproval)).toHaveLength(1)
    for (const file of files) expect(existsSync(join(fixture.workspace, file))).toBe(false)

    process.send({ type: 'approval_response', approval_id: first.approval_id, decision: 'approved' })
    const second = await process.event(isApproval, 'second concurrent Bash approval', 2)
    expect(second.session_id).toBe(binding.session_id)
    expect(second.approval_id).not.toBe(first.approval_id)
    const written = await waitFor(() => files.find(file => existsSync(join(fixture.workspace, file))), 'first approved marker')
    expect(files.filter(file => existsSync(join(fixture.workspace, file)))).toEqual([written])

    process.send({ type: 'approval_response', approval_id: second.approval_id, decision: 'approved' })
    await process.expectSuccess()
    expect(fixture.calls).toHaveLength(2)
    expect(fixture.calls[1]?.filter(message => message.role === 'tool')).toHaveLength(2)
    for (const file of files) expect(await readFile(join(fixture.workspace, file), 'utf8')).toBe('approved')
  } finally {
    await process.cleanup()
    await fixture.cleanup()
  }
}, 45_000)

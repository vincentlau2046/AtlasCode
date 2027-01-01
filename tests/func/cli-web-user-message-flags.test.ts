import { expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cli = join(import.meta.dir, '../../src/atlascode/cli.ts')
const flag = '--web-user-message-id'
const id = randomUUID()
const prompt = ['-p', 'isolated user message fixture']
const output = ['--output-format', 'stream-json', '--verbose']

async function invoke(args: string[]) {
  const cwd = await mkdtemp(join(tmpdir(), 'atlas-web-user-message-cli-'))
  try {
    const child = Bun.spawn([process.execPath, cli, ...args], {
      cwd,
      env: { ...process.env, ATLAS_CONFIG_DIR: cwd, TEST_ENABLE_SESSION_PERSISTENCE: '1' },
      stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 10_000,
    })
    const [exit, stdout, stderr] = await Promise.all([
      child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
    ])
    return { exit, stdout, stderr }
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}

test('turn capabilities advertise explicit user message correlation', async () => {
  const { exit, stdout } = await invoke(['turns', 'capabilities', '--json'])
  expect(exit).toBe(0)
  expect(JSON.parse(stdout)).toMatchObject({ v: 1, user_message_id: 1, turn_activity_history: 1 })
})

const invalidCases: Array<[string, string[]]> = [
  ['a swallowed flag', [...prompt, '--system-prompt', flag, ...output]],
  ['a duplicate flag', [...prompt, ...output, flag, id, `${flag}=${id}`]],
  ['a subcommand', ['-p', ...output, flag, id, 'mcp', 'list']],
  ['a non-UUID', [...prompt, ...output, flag, 'not-a-uuid']],
  ['a file resume', [...prompt, ...output, flag, id, '--resume', '/tmp/transcript.jsonl']],
  ['implicit continue', [...prompt, ...output, flag, id, '--continue']],
  ['structured user input', [...prompt, ...output, flag, id, '--input-format', 'stream-json']],
  ['disabled persistence', [...prompt, ...output, flag, id, '--no-session-persistence']],
  ['incomplete Web binding', [...prompt, ...output, flag, id, '--web-turn-id', randomUUID()]],
]

for (const [name, args] of invalidCases) {
  test(`user message correlation rejects ${name} before emitting events`, async () => {
    const { exit, stdout, stderr } = await invoke(args)
    expect(exit).toBe(2)
    expect(stdout).toBe('')
    expect(stderr).toContain('invalid_web_user_message_options')
  })
}

const historyFlag = '--turn-activity-history-version'
const historyBase = [
  ...prompt, ...output, flag, id, '--web-turn-id', randomUUID(), '--web-run-id', randomUUID(),
  '--turn-record-version', '1', '--direct-agent-control-version', '1', '--tool-activity-version', '1',
]
for (const [name, args] of [
  ['a version other than 1', [...historyBase, historyFlag, '2']],
  ['duplicate flags', [...historyBase, historyFlag, '1', historyFlag, '1']],
  ['a flag swallowed by another option', [...historyBase, '--system-prompt', historyFlag]],
  ['missing bindings', [...prompt, ...output, historyFlag, '1']],
] as const) {
  test('stored activity rejects ' + name + ' without events', async () => {
    const { exit, stdout, stderr } = await invoke([...args])
    expect(exit).toBe(2)
    expect(stdout).toBe('')
    expect(stderr).toContain('invalid_turn_activity_history_options')
  })
}

test('reading absent activity returns only the requested scope with no stale turn data', async () => {
  const sessionId = randomUUID()
  const query = ['turns', 'activity', '--json', '--version-contract', '1',
    '--session-id', sessionId, '--user-message-id', id]
  const { exit, stdout } = await invoke(query)
  expect(exit).toBe(0)
  expect(JSON.parse(stdout)).toEqual({
    v: 1, workspace_id: expect.stringMatching(/^w-/), session_id: sessionId,
    user_message_id: id, status: 'unavailable',
  })
  const invalid = await invoke([...query.slice(0, -1), '../file'])
  expect(invalid.exit).toBe(2)
  expect(invalid.stdout).toBe('')
  expect(invalid.stderr).toContain('invalid_turn_query')
})

import { expect, test } from 'bun:test'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cli = process.env.ATLAS_REVIEW_TEST_CLI ?? join(import.meta.dir, '../../src/atlascode/cli.ts')
const interpreter = process.env.ATLAS_REVIEW_TEST_INTERPRETER ?? process.execPath
const original = 'alpha\r\nbeta\r\n'
const revised = 'alpha\r\ngamma\r\n'
const sha = (text: string) => createHash('sha256').update(text).digest('hex')

type Scenario = 'edit' | 'unchanged' | 'external' | 'attribution_lost' | 'stale' | 'session' | 'symlink' | 'resume' | 'bash'

async function runScenario(scenario: Scenario) {
  const root = await mkdtemp(join(tmpdir(), 'atlas-review-'))
  const file = join(root, 'target.txt')
  const originalBytes = '\uFEFF' + original
  const revisedBytes = '\uFEFF' + revised
  await writeFile(file, originalBytes)
  if (scenario === 'symlink') await symlink(file, join(root, 'alias.txt'))

  let calls = 0
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
    if (!new URL(request.url).pathname.endsWith('/chat/completions')) return Response.json({ data: [] })
    calls++
    const writing = scenario === 'edit' || scenario === 'external' || scenario === 'attribution_lost'
    let tool: { name: string; arguments: string } | undefined
    if (writing && calls === 1) tool = { name: 'Read', arguments: JSON.stringify({ file_path: file }) }
    if (scenario === 'bash' && calls === 1) {
      tool = { name: 'Bash', arguments: JSON.stringify({ command: "printf 'Unattributed shell edit\\n' > target.txt" }) }
    }
    if (writing && calls === 2) {
      if (scenario === 'external') await writeFile(file, 'External edit\n')
      tool = { name: 'Edit', arguments: JSON.stringify({ file_path: file, old_string: 'beta', new_string: 'gamma' }) }
    }
    if (scenario === 'attribution_lost' && calls === 3) await writeFile(file, 'After engine edit\n')
    return Response.json({
      id: `review-${calls}`, object: 'chat.completion', model: 'review-fixture',
      choices: [{ index: 0, finish_reason: tool ? 'tool_calls' : 'stop', message: {
        role: 'assistant', content: tool ? null : 'Review turn completed',
        ...(tool ? { tool_calls: [{ id: `call-${calls}`, type: 'function', function: tool }] } : {}),
      } }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    })
  } })

  try {
    const session = randomUUID()
    const review = {
      v: 1,
      review_id: randomUUID(),
      session_id: scenario === 'session' ? randomUUID() : session,
      path: scenario === 'symlink' ? 'alias.txt' : 'target.txt',
      expected_sha256: sha(scenario === 'stale' ? 'Old version' : originalBytes),
    }
    const env: Record<string, string | undefined> = {
      ...process.env,
      ATLAS_CONFIG_DIR: join(root, 'config'),
      ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_CRON: '1',
      ATLAS_MOCK_ON_NONINTERACTIVE: '1',
      TEST_ENABLE_SESSION_PERSISTENCE: '1',
      NO_PROXY: '127.0.0.1,127.0.0.2,localhost',
    }
    await mkdir(join(root, 'config'))
    const baseURL = `http://127.0.0.1:${server.port}`
    const model = { models: [{ model: 'fixture/review-fixture' }], provider: 'fixture' }
    await writeFile(join(root, 'config/settings.json'), JSON.stringify({
      modelRoles: { premium: model, fast: model, small: model },
      providers: { fixture: { baseURL, apiKey: 'review-fixture-key', api: 'openai-completions',
        defaultContextWindow: 128000, defaultMaxTokens: 8192, models: [{ id: 'review-fixture', name: 'Review fixture' }] } },
    }))
    for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
      env[`ATLAS_${role}_API_KEY`] = 'review-fixture-key'
      env[`ATLAS_${role}_BASE_URL`] = baseURL
      env[`ATLAS_${role}_MODEL`] = 'review-fixture'
    }
    async function launch(prompt: string, args: string[]) {
      const proc = Bun.spawn([interpreter, cli, '-p', prompt,
        '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
        '--approval-channel', 'stream-json', ...args,
        ...(scenario === 'bash' ? ['--allowedTools', 'Bash'] : []),
      ], {
        cwd: root, env, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 30_000,
      })
      return Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited])
    }
    if (scenario === 'resume') {
      const [baseline, startupStderr, startupExit] = await launch('Initial unbound turn', ['--session-id', session])
      expect(startupExit, startupStderr).toBe(0)
      expect(baseline).not.toContain('review_receipt')
    }
    const [stdout, stderr, exit] = await launch('Review the selected line', [
      scenario === 'resume' ? '--resume' : '--session-id', session,
      '--web-review-request', JSON.stringify(review),
    ])
    const events = stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line) as Record<string, unknown>)
    const receipts = events.filter(event => event.subtype === 'review_receipt')
    expect(receipts, stderr).toHaveLength(1)
    const receipt = receipts[0]!
    expect(receipt).toMatchObject({ review_id: review.review_id, session_id: review.session_id, path: review.path })
    if (exit === 0) expect(events.findIndex(event => event.type === 'result')).toBeGreaterThan(events.indexOf(receipt))
    const terminal = events.find(event => event.type === 'result')
    return { receipt, calls, exit, actual: await readFile(file, 'utf8'), originalBytes, revisedBytes, stderr, terminal }
  } finally {
    server.stop(true)
    await rm(root, { recursive: true, force: true })
  }
}

test('review receipt matches the bytes actually committed by Edit, including BOM and CRLF', async () => {
  const result = await runScenario('edit')
  expect(result.exit, JSON.stringify({ receipt: result.receipt, calls: result.calls, stderr: result.stderr, terminal: result.terminal })).toBe(0)
  expect(result.actual).toBe(result.revisedBytes)
  expect(result.receipt).toMatchObject({ status: 'changed', before_sha256: sha(result.originalBytes), after_sha256: sha(result.revisedBytes) })
}, 40_000)

for (const scenario of ['stale', 'session', 'symlink'] as const) {
  test(`review ${scenario} is rejected before inference`, async () => {
    const result = await runScenario(scenario)
    expect(result.calls).toBe(0)
    expect(result.exit).not.toBe(0)
    expect(result.actual).toBe(result.originalBytes)
    expect(result.receipt.status).toBe(scenario === 'stale' ? 'stale' : 'failed')
  }, 40_000)
}

test('successful review without a write is unchanged', async () => {
  const result = await runScenario('unchanged')
  expect(result.exit, JSON.stringify({ receipt: result.receipt, calls: result.calls, stderr: result.stderr })).toBe(0)
  expect(result.actual).toBe(result.originalBytes)
  expect(result.receipt.status).toBe('unchanged')
}, 40_000)

test('a review binds the actual resumed session and leaves the prior turn unchanged', async () => {
  const result = await runScenario('resume')
  expect(result.exit, result.stderr).toBe(0)
  expect(result.calls).toBe(2)
  expect(result.receipt.status).toBe('unchanged')
}, 70_000)

for (const [scenario, expected] of [
  ['external', 'External edit\n'],
  ['attribution_lost', 'After engine edit\n'],
  ['bash', 'Unattributed shell edit\n'],
] as const) {
  test(`review cannot attribute ${scenario} modification to the engine`, async () => {
    const result = await runScenario(scenario)
    expect(result.actual).toBe(expected)
    expect(result.receipt.status).toBe('failed')
    expect(result.receipt.after_sha256).toBe(sha(expected))
  }, 40_000)
}

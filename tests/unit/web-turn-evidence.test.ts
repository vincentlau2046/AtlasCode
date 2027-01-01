import { test, expect } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkWebTurnFlags, queryTurns, startWebTurn } from '../../src/cli/webTurn'

const session = randomUUID()
const flags = { webRunId: randomUUID(), webTurnId: randomUUID(), outputFormat: 'stream-json' }
const get = (sid = session) => queryTurns(['get', '--session-id', sid, '--turn-id', flags.webTurnId,
  '--run-id', flags.webRunId, '--json', '--version-contract', '1'])

test('reject unknown versions, mixed domains and streaming inputs', () => {
  expect(checkWebTurnFlags({}, false)).toBe(false)
  const opts = { ...flags, turnRecordVersion: '1' }
  expect(checkWebTurnFlags(opts, true)).toBe(true)
  for (const extra of [{ webRunId: '../escape' }, { askEndVersion: '1' },
    { turnRecordVersion: '2' }, { taskExecutionTurnId: randomUUID() }]) {
    expect(() => checkWebTurnFlags({ ...opts, ...extra }, true)).toThrow()
  }
  expect(() => checkWebTurnFlags(opts, false)).toThrow()
})

test('independent capability selection', async () => {
  for (const [key, expected] of [['askEndVersion', ['stdin_eof', 'channel_error']],
    ['askConsumedVersion', ['answer_consumed']], ['askDiagnosticVersion', ['stdin_eof', 'channel_error', 'response_consumed']]] as const) {
    const seen: unknown[] = []
    const run = await startWebTurn({ ...flags, [key]: '1' }, session, async e => { seen.push(e.reason ?? e.event) })
    for (const stage of ['stdin_eof', 'channel_error', 'response_consumed'] as const) {
      await run.observe(randomUUID(), stage, 1, false)
    }
    expect(seen).toEqual([...expected])
  }
})

test('exclusive run, first terminal wins, missing or damaged evidence stays unknown', async () => {
  const old = process.env.ATLAS_CONFIG_DIR
  const root = mkdtempSync(join(tmpdir(), 'atlas-turn-'))
  process.env.ATLAS_CONFIG_DIR = root
  try {
    const start = () => startWebTurn({ ...flags, turnRecordVersion: '1' }, session, async () => {})
    const run = await start()
    expect(await get()).toMatchObject({ status: 'unknown', terminal: false })
    await expect(start()).rejects.toThrow()
    await Promise.all([run.finish('failed'), run.finish('completed')])
    expect(await get()).toMatchObject({ status: 'failed', terminal: true })
    expect(await get(randomUUID())).toMatchObject({ status: 'unknown' })
    const dir = join(root, 'turns-v1')
    writeFileSync(join(dir, readdirSync(dir)[0]!, 'terminal'), 'broken')
    expect(await get()).toMatchObject({ status: 'unknown' })
  } finally {
    if (old === undefined) delete process.env.ATLAS_CONFIG_DIR
    else process.env.ATLAS_CONFIG_DIR = old
    rmSync(root, { recursive: true, force: true })
  }
})

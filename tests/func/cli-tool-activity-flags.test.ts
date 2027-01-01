import { expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cli = join(import.meta.dir, '../../src/atlascode/cli.ts')

test('an activity flag consumed as another option value cannot start an unbound turn', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'atlas-tool-activity-cli-'))
  try {
    const child = Bun.spawn([
      process.execPath, cli, '-p', 'isolated tool activity fixture',
      '--system-prompt', '--tool-activity-version',
      '--output-format', 'stream-json', '--verbose', '--session-id', randomUUID(),
      '--web-turn-id', randomUUID(), '--web-run-id', randomUUID(), '--turn-record-version', '1',
    ], {
      cwd, env: { ...process.env, ATLAS_CONFIG_DIR: cwd },
      stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 10_000,
    })
    const [exit, stdout, stderr] = await Promise.all([
      child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
    ])
    expect(exit).toBe(2)
    expect(stdout).toBe('')
    expect(stderr).toContain('invalid_tool_activity_options')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

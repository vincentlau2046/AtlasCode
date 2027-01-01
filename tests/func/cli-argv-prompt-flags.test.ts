import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cli = join(import.meta.dir, '../../src/atlascode/cli.ts')
const opt = '--argv-prompt-version'
const print = ['-p', 'isolated argv prompt fixture']
const output = ['--output-format', 'stream-json', '--verbose']
const approval = ['--approval-channel', 'stream-json']
const ask = ['--ask-channel', 'stream-json']

const invalidCases = [
  { name: 'nonprint', args: [opt, '1', ...output, ...approval] },
  { name: 'empty text', args: ['-p', ' ', opt, '1', ...output, ...ask] },
  { name: 'missing version', args: [...print, ...output, ...ask, opt] },
  { name: 'wrong version', args: [...print, opt, '2', ...output, ...ask] },
  { name: 'duplicate flags', args: [...print, opt, '1', opt + '=1', ...output, ...approval] },
  { name: 'argv flag swallowed as a value', args: [...print, '--system-prompt', opt, ...output, ...approval] },
  { name: 'missing control channel', args: [...print, opt, '1', ...output] },
  { name: 'missing verbose', args: [...print, opt, '1', '--output-format', 'stream-json', ...approval] },
  { name: 'JSON output', args: [...print, opt, '1', '--output-format', 'json', '--verbose', ...approval] },
  { name: 'structured user input', args: [...print, opt, '1', ...output, ...ask, '--input-format', 'stream-json'] },
  { name: 'init-only', args: [...print, opt, '1', ...output, ...approval, '--init-only'] },
  { name: 'worktree setup', args: [...print, opt, '1', ...output, ...approval, '--worktree', 'argv-fixture'] },
  { name: 'URL-shaped option value with a subcommand', args: [
    '-p', '--system-prompt', 'cc://fixture', opt, '1', ...output, ...approval, 'mcp', 'list',
  ] },
]

for (const { name, args } of invalidCases) {
  test(`argv prompt rejects ${name} before emitting any turn event`, async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'atlas-argv-prompt-cli-'))
    try {
      const child = Bun.spawn([process.execPath, cli, ...args], {
        cwd, env: { ...process.env, ATLAS_CONFIG_DIR: cwd },
        stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', timeout: 10_000,
      })
      const [exit, stdout, stderr] = await Promise.all([
        child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
      ])
      expect(stdout).toBe('')
      expect(exit).toBe(2)
      expect(stderr).toContain('invalid_argv_prompt_options')
    } finally {
      await rm(cwd, { recursive: true, force: true })
    }
  })
}

test('argv prompt control overflow releases both pending readers without waiting for newline or EOF', async () => {
  const inputModule = join(import.meta.dir, '../../src/cli/turnSteer.ts')
  const script = `
    import { TurnSteerInput } from ${JSON.stringify(inputModule)}
    const input = new TurnSteerInput(true)
    const approval = input.view(['approval_response'])[Symbol.asyncIterator]()
    const ask = input.view(['ask_user_response'])[Symbol.asyncIterator]()
    let closed = 0
    input.start(() => {}, () => { closed++ })
    const pending = await Promise.all([approval.next(), ask.next()])
    console.log(JSON.stringify({ closed, done: pending.map(item => item.done) }))
    process.stdin.destroy()
  `
  const child = Bun.spawn([process.execPath, '--eval', script], {
    stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', timeout: 5_000,
  })
  child.stdin.write(Buffer.alloc(256 * 1024 + 1, 'x'))
  child.stdin.flush()
  const [exit, stdout, stderr] = await Promise.all([
    child.exited, new Response(child.stdout).text(), new Response(child.stderr).text(),
  ])
  expect(exit).toBe(0)
  expect(JSON.parse(stdout)).toEqual({ closed: 1, done: [true, true] })
  expect(stderr).toContain('oversized stdin frame closed')
})

/**
 * W-MCPPANEL-1（0.1.151 候）W1 — mcpPanelKey 专用密钥通道（fd 3）单测。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538（PR #43）+
 * SDD 交接版 1.0 §4.1（宿主↔CLI 最小互通协议）：
 *   - 只接受专用管道 / 本地 socket（fd 3），拒绝普通文件 / 终端 / 缺失
 *   - 恰好 32 字节后 EOF；短包 / 超长 / 无 EOF / 提前断开 / 非管道 → 错
 *   - 限时内读毕（SDD 建议 500ms；测试经 opts 缩短）
 *   - EOF 后读端主动销毁（fd 关闭）；错误不落 stdout（handler 面保证）
 *
 * 夹具形：子进程 [execPath, fixture.mjs]（fixture 经 env 注入产品模块绝对
 * 路径动态 import），stdio = ['ignore','pipe','pipe','pipe']，父进程向
 * child.stdio[3] 写测试密钥。断言仅用一次性测试密钥（非真凭据）。
 */
import { describe, expect, test } from 'bun:test'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PRODUCT_MODULE = join(import.meta.dir, '../../src/cli/mcpPanelKey.ts')

/** 一次性测试密钥（32 字节；fixture 往返断言用，非真凭据）。 */
const TEST_KEY = Buffer.alloc(32, 0)
for (let i = 0; i < 32; i++) TEST_KEY[i] = (i * 7 + 3) & 0xff

interface FixtureResult {
  ok: boolean
  hex?: string
  code?: string
}

function writeFixture(dir: string): string {
  const fixturePath = join(dir, 'mcp-panel-key-fixture.mjs')
  // fixture 经动态 import 消费产品模块（bun 运行时吃 TS）；结果单行 JSON
  // 落 stdout（测试通道，非产品 stdout 面）。
  writeFileSync(
    fixturePath,
    `
const mod = await import(process.env.MCP_PANEL_MODULE_PATH)
try {
  const key = await mod.readMcpPanelKey({ timeoutMs: Number(process.env.MCP_PANEL_KEY_TIMEOUT_MS || 500) })
  process.stdout.write(JSON.stringify({ ok: true, hex: key.toString('hex') }) + '\\n')
} catch (e) {
  process.stdout.write(JSON.stringify({ ok: false, code: e?.code ?? 'UNKNOWN' }) + '\\n')
}
process.exit(0)
`,
  )
  return fixturePath
}

async function runFixture(
  opts: {
    writeKey?: (fd3: NodeJS.WritableStream) => void
    withFd3?: boolean
    timeoutMs?: number
  } = {},
): Promise<FixtureResult> {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-panel-key-'))
  const fixturePath = writeFixture(dir)
  try {
    const child = spawn(
      process.execPath,
      [fixturePath],
      {
        env: {
          ...process.env,
          MCP_PANEL_MODULE_PATH: PRODUCT_MODULE,
          MCP_PANEL_KEY_TIMEOUT_MS: String(opts.timeoutMs ?? 500),
        },
        stdio: opts.withFd3 === false
          ? ['ignore', 'pipe', 'pipe']
          : ['ignore', 'pipe', 'pipe', 'pipe'],
      },
    ) as unknown as import('node:child_process').ChildProcess & {
      stdio: [null, NodeJS.ReadableStream, NodeJS.ReadableStream, NodeJS.WritableStream?]
    }
    if (opts.writeKey && child.stdio[3]) opts.writeKey(child.stdio[3])
    let out = ''
    child.stdout!.on('data', (c: Buffer) => { out += c.toString() })
    const code = await new Promise<number | null>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('fixture timeout')), 10_000)
      child.on('close', (c) => { clearTimeout(t); resolve(c) })
      child.on('error', (e) => { clearTimeout(t); reject(e) })
    })
    expect(code).toBe(0)
    const line = out.trim().split('\n').pop() ?? ''
    return JSON.parse(line) as FixtureResult
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function writeAndEnd(fd3: NodeJS.WritableStream, buf: Buffer, chunked = false): void {
  if (!chunked) {
    fd3.write(buf)
    fd3.end()
    return
  }
  // 分片写（K01 形：3 片 + 微延迟 + EOF）
  fd3.write(buf.subarray(0, 10))
  setTimeout(() => {
    fd3.write(buf.subarray(10, 20))
    setTimeout(() => {
      fd3.write(buf.subarray(20))
      fd3.end()
    }, 5)
  }, 5)
}

describe('mcpPanelKey 专用密钥通道（fd 3）', () => {
  test('恰好 32 字节 + EOF → 返回 32 字节密钥', async () => {
    const r = await runFixture({ writeKey: fd3 => writeAndEnd(fd3, TEST_KEY) })
    expect(r.ok).toBe(true)
    expect(r.hex).toBe(TEST_KEY.toString('hex'))
  })

  test('分片写入 + EOF → 同样读全（K01 形）', async () => {
    const r = await runFixture({ writeKey: fd3 => writeAndEnd(fd3, TEST_KEY, true) })
    expect(r.ok).toBe(true)
    expect(r.hex).toBe(TEST_KEY.toString('hex'))
  })

  test('短包（16 字节 EOF）→ 拒绝（protocol 违约）', async () => {
    const r = await runFixture({ writeKey: fd3 => writeAndEnd(fd3, TEST_KEY.subarray(0, 16)) })
    expect(r.ok).toBe(false)
    expect(r.code).toBe('protocol-violation')
  })

  test('超长（33 字节 EOF）→ 拒绝', async () => {
    const long = Buffer.alloc(33, 0xab)
    const r = await runFixture({ writeKey: fd3 => writeAndEnd(fd3, long) })
    expect(r.ok).toBe(false)
    expect(r.code).toBe('protocol-violation')
  })

  test('无 EOF（写满 32 字节不断开）→ 限时拒绝', async () => {
    const r = await runFixture({
      writeKey: fd3 => { fd3.write(TEST_KEY) /* 不 end */ },
      timeoutMs: 150,
    })
    expect(r.ok).toBe(false)
    expect(r.code).toBe('timeout')
  })

  test('提前断开（零字节 EOF）→ 拒绝（short）', async () => {
    const r = await runFixture({ writeKey: fd3 => { fd3.end() } })
    expect(r.ok).toBe(false)
    expect(r.code).toBe('protocol-violation')
  })

  test('fd 3 缺失（stdio 三元）→ 拒绝（channel-unavailable）', async () => {
    const r = await runFixture({ withFd3: false })
    expect(r.ok).toBe(false)
    expect(r.code).toBe('channel-unavailable')
  })

  test('读毕后 fd 3 读端关闭（EOF 后主动销毁）', async () => {
    // 观测形：fixture 进程内 fstatSync(3) 在读毕后应不再可读（fd 已关闭）。
    const dir = mkdtempSync(join(tmpdir(), 'mcp-panel-key-'))
    const fixturePath = join(dir, 'probe-fd-closed.mjs')
    writeFileSync(
      fixturePath,
      `
const { fstatSync } = await import('node:fs')
const mod = await import(process.env.MCP_PANEL_MODULE_PATH)
const key = await mod.readMcpPanelKey({ timeoutMs: 500 })
let closed = false
try { fstatSync(3); closed = false } catch { closed = true }
process.stdout.write(JSON.stringify({ ok: true, fdClosed: closed }) + '\\n')
process.exit(0)
`,
    )
    try {
      const child = spawn(process.execPath, [fixturePath], {
        env: { ...process.env, MCP_PANEL_MODULE_PATH: PRODUCT_MODULE },
        stdio: ['ignore', 'pipe', 'pipe', 'pipe'],
      })
      child.stdio[3]!.write(TEST_KEY)
      child.stdio[3]!.end()
      let out = ''
      child.stdout!.on('data', (c: Buffer) => { out += c.toString() })
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('fixture timeout')), 10_000)
        child.on('close', () => { clearTimeout(t); resolve() })
      })
      const r = JSON.parse(out.trim()) as { ok: boolean; fdClosed: boolean }
      expect(r.ok).toBe(true)
      expect(r.fdClosed).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

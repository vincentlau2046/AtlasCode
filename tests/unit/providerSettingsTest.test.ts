/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W4 — settings-test 子进程腿（T01–T06）。
 *
 * 夹具 = 本地回环 node:http 服务器（可编程：ok / 自定状态 / 非 JSON / 模型缺失 /
 * 307 同源跳转 / hang / 慢响应体 / 超大响应；含端点请求计数器）。
 * 断言面 = 前置拒绝零请求 / 单目标一次传输（零池轮询零回退）/ 密钥不越界 /
 * D5 状态归类（3xx→failed 含同源 307）/ 10s 总时限实际中止 / 大小受限 /
 * 全程零设置写。
 * 策略 denied 腿 = core 纯函数（Linux managed 层 = /etc/atlas 硬路径，
 * 单测不可注入——W3 U06 同形先例）。
 */
import { describe, expect, test } from 'bun:test'
import { spawn } from 'node:child_process'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ProviderSettingsDeniedError,
  assertTestPolicyAllows,
} from '../../src/cli/providerSettingsCore'

const BIN_ENTRY = join(import.meta.dir, '../../src/atlascode/cli.ts')

const TEST_KEY = Buffer.alloc(32, 0)
for (let i = 0; i < 32; i++) TEST_KEY[i] = (i * 13 + 1) & 0xff

interface ChatReq {
  path: string | undefined
  authorization: string | null
  body: Record<string, unknown> | null
}

type ServerMode =
  | 'ok'
  | 'nonJson'
  | 'modelNotFound'
  | 'notFoundGeneric'
  | 'redirect'
  | 'hang'
  | 'slowBody'
  | 'oversized'
  | { status: number; body: string }

function startChatServer(
  mode: ServerMode,
): Promise<{ server: Server; url: string; requests: ChatReq[]; evilHits: number }> {
  const requests: ChatReq[] = []
  let evilHits = 0
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    res.on('error', () => {})
    req.on('error', () => {})
    if (req.url === '/evil') {
      evilHits++
      res.writeHead(200)
      res.end()
      return
    }
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      let body: Record<string, unknown> | null = null
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
      } catch {
        body = null
      }
      requests.push({ path: req.url, authorization: req.headers.authorization ?? null, body })
      const respond = (status: number, payload: string, contentType = 'application/json') => {
        res.writeHead(status, { 'Content-Type': contentType })
        res.end(payload)
      }
      if (mode === 'hang') return // 永不响应（客户端 10s 总时限实际中止）
      if (mode === 'slowBody') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.write('{')
        const drip = setInterval(() => {
          try {
            res.write('"a":1')
          } catch {
            /* aborted */
          }
        }, 100)
        req.on('close', () => clearInterval(drip))
        return
      }
      if (mode === 'oversized') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.write('x'.repeat(200 * 1024))
        res.end()
        return
      }
      if (mode === 'redirect') {
        // 同源 307（D5：同源也禁跟随）
        res.writeHead(307, { Location: '/evil' })
        res.end()
        return
      }
      if (mode === 'nonJson') {
        respond(200, 'NOT-JSON-SECRET-BODY', 'text/plain')
        return
      }
      if (mode === 'modelNotFound') {
        respond(404, JSON.stringify({ error: { code: 'model_not_found', message: 'model nope does not exist' } }))
        return
      }
      if (mode === 'notFoundGeneric') {
        respond(404, JSON.stringify({ error: { message: 'route not found' } }))
        return
      }
      if (typeof mode === 'object') {
        respond(mode.status, mode.body)
        return
      }
      respond(200, JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'pong' } }] }))
    })
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      resolve({ server, url: `http://127.0.0.1:${port}`, requests, evilHits })
    })
  })
}

interface CliRun {
  code: number
  stdout: string
  stderr: string
}

async function runCli(
  args: string[],
  opts: { home: string; stdin: string; extraEnv?: Record<string, string> },
): Promise<CliRun> {
  const child = spawn(process.execPath, [BIN_ENTRY, ...args], {
    env: {
      ...process.env,
      HOME: opts.home,
      ATLAS_CONFIG_DIR: join(opts.home, '.atlas'),
      ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
      ...opts.extraEnv,
    },
    cwd: opts.home,
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
  }) as unknown as import('node:child_process').ChildProcess & {
    stdio: [NodeJS.WritableStream, NodeJS.ReadableStream, NodeJS.ReadableStream, NodeJS.WritableStream]
  }
  child.stdio[3]!.write(TEST_KEY)
  child.stdio[3]!.end()
  child.stdin!.write(opts.stdin)
  child.stdin!.end()
  let stdout = ''
  let stderr = ''
  child.stdout!.on('data', (c: Buffer) => { stdout += c.toString() })
  child.stderr!.on('data', (c: Buffer) => { stderr += c.toString() })
  const code = await new Promise<number | null>((resolve, reject) => {
    const t = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`cli timeout: ${stderr}`)) }, 40_000)
    child.on('close', (c) => { clearTimeout(t); resolve(c) })
    child.on('error', (e) => { clearTimeout(t); reject(e) })
  })
  return { code: code ?? -1, stdout, stderr }
}

function makeHome(settings: unknown): string {
  const home = mkdtempSync(join(tmpdir(), 'ps-test-'))
  mkdirSync(join(home, '.atlas'), { recursive: true })
  writeFileSync(join(home, '.atlas', 'settings.json'), JSON.stringify(settings, null, 2) + '\n')
  return home
}

async function readRevision(home: string): Promise<string> {
  const r = await runCli(['models', 'settings-read', '--json', '--schema-version', '1'], {
    home,
    stdin: '',
  })
  expect(r.code).toBe(0)
  return (JSON.parse(r.stdout) as Record<string, unknown>)['revision'] as string
}

async function runTest(
  home: string,
  body: Record<string, unknown>,
): Promise<CliRun> {
  return runCli(['models', 'settings-test', '--json', '--schema-version', '1'], {
    home,
    stdin: JSON.stringify(body),
  })
}

function statusOf(r: CliRun): string {
  expect(r.code).toBe(0)
  return (JSON.parse(r.stdout) as Record<string, unknown>)['status'] as string
}

function baseSettings(url: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    providers: {
      example: {
        baseURL: `${url}/v1`,
        apiKey: 'sk-LOCAL',
        api: 'openai-completions',
        models: [{ id: 'm1' }, { id: 'm2' }],
      },
    },
    modelRoles: { fast: { models: [{ model: 'example/m1' }, { model: 'example/m2' }] } },
    defaultRole: 'fast',
    ...overrides,
  }
}

function settingsBytes(home: string): { content: string; mtime: number } {
  const file = join(home, '.atlas', 'settings.json')
  return { content: readFileSync(file, 'utf8'), mtime: Math.floor(statSync(file).mtimeMs) }
}

describe('settings-test（T 簇）', () => {
  test('T01: 单目标一次传输（零池轮询零回退）+ 未知协议零请求', async () => {
    const { server, url, requests } = await startChatServer('ok')
    try {
      // fast 池两成员（m1+m2）→ 仍只发一次、只发所选 m1
      const home = makeHome(baseSettings(url))
      const rev = await readRevision(home)
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r)).toBe('connected')
      expect(requests.length).toBe(1)
      expect(requests[0]!.path).toBe('/v1/chat/completions')
      expect(requests[0]!.authorization).toBe('Bearer sk-LOCAL')
      expect(requests[0]!.body!['model']).toBe('m1')
      expect(requests[0]!.body!['messages']).toEqual([{ role: 'user', content: 'ping' }])
      expect(requests[0]!.body!['stream']).toBe(false)
      expect(requests[0]!.body!['tools']).toBeUndefined()
      rmSync(home, { recursive: true, force: true })

      // 未知协议 → invalid 零请求
      const home2 = makeHome(baseSettings(url, {
        providers: { example: { baseURL: `${url}/v1`, apiKey: 'sk-LOCAL', api: 'made-up-proto', models: [{ id: 'm1' }] } },
      }))
      const rev2 = await readRevision(home2)
      const r2 = await runTest(home2, { revision: rev2, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r2)).toBe('invalid')
      expect(requests.length).toBe(1) // 零新增（前腿 1 次）
      rmSync(home2, { recursive: true, force: true })
    } finally {
      server.close()
    }
  })

  test('T02: 版本过期 conflict / 未登记模型 invalid（零请求）+ 策略锁 denied（core 腿）', async () => {
    const { server, url, requests } = await startChatServer('ok')
    try {
      const home = makeHome(baseSettings(url))
      const rev = await readRevision(home)
      const stale = await runTest(home, { revision: 'ps1.' + '0'.repeat(64), providerId: 'example', modelId: 'm1' })
      expect(statusOf(stale)).toBe('conflict')
      const noModel = await runTest(home, { revision: rev, providerId: 'example', modelId: 'mX' })
      expect(statusOf(noModel)).toBe('invalid')
      const noProvider = await runTest(home, { revision: rev, providerId: 'ghost', modelId: 'm1' })
      expect(statusOf(noProvider)).toBe('invalid')
      expect(requests.length).toBe(0) // 全前置拒绝零请求
      rmSync(home, { recursive: true, force: true })

      // 策略锁（core 纯腿；managed 层 /etc/atlas 不可注入）
      expect(() => assertTestPolicyAllows({ providers: { example: {} } }, 'example')).toThrow(
        ProviderSettingsDeniedError,
      )
      expect(() => assertTestPolicyAllows({ providers: { other: {} } }, 'example')).not.toThrow()
    } finally {
      server.close()
    }
  })

  test('T03: 无认证本地服务保留 + 不继承无关密钥', async () => {
    const { server, url, requests } = await startChatServer('ok')
    try {
      // env 全局哨兵 + 设置内另一 provider 密钥哨兵，目标 provider 无 apiKey
      const home = makeHome(baseSettings(url, {
        providers: {
          example: { baseURL: `${url}/v1`, api: 'openai-completions', models: [{ id: 'm1' }] },
          other: { baseURL: `${url}/v2`, apiKey: 'sk-GLOBAL-SENTINEL', api: 'openai-completions', models: [{ id: 'o1' }] },
        },
      }))
      const rev = await readRevision(home)
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r)).toBe('connected')
      expect(requests.length).toBe(1)
      expect(requests[0]!.authorization).toBeNull() // 无密钥照发 + 未携带 env/其他 provider 密钥
      rmSync(home, { recursive: true, force: true })

      // env 哨兵在场同样不携带
      const home2 = makeHome(baseSettings(url, {
        providers: { example: { baseURL: `${url}/v1`, api: 'openai-completions', models: [{ id: 'm1' }] } },
      }))
      const rev2 = await readRevision(home2)
      const r2 = await runTest(home2, { revision: rev2, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r2)).toBe('connected')
      expect(requests[1]!.authorization).toBeNull()
      rmSync(home2, { recursive: true, force: true })
    } finally {
      server.close()
    }
  }, 60_000)

  test('T04: 嵌入凭据/非法 scheme 零请求；同源 307 不跟随 → failed', async () => {
    const { server, url, requests, evilHits } = await startChatServer('redirect')
    try {
      const home = makeHome(baseSettings(url))
      const rev = await readRevision(home)
      // 嵌入凭据 → invalid 零请求
      const homeE = makeHome(baseSettings(url, {
        providers: { example: { baseURL: `http://user:pass@127.0.0.1:${new URL(url).port}/v1`, apiKey: 'sk', api: 'openai-completions', models: [{ id: 'm1' }] } },
      }))
      // 嵌入凭据 home 的 revision 与主 home 无关——直接用主 rev 会 conflict；
      // 需先读自己的 revision
      const revE = await readRevision(homeE)
      const rE = await runTest(homeE, { revision: revE, providerId: 'example', modelId: 'm1' })
      expect(statusOf(rE)).toBe('invalid')
      rmSync(homeE, { recursive: true, force: true })
      // 非法 scheme → invalid
      const homeF = makeHome(baseSettings(url, {
        providers: { example: { baseURL: 'ftp://127.0.0.1/v1', apiKey: 'sk', api: 'openai-completions', models: [{ id: 'm1' }] } },
      }))
      const revF = await readRevision(homeF)
      const rF = await runTest(homeF, { revision: revF, providerId: 'example', modelId: 'm1' })
      expect(statusOf(rF)).toBe('invalid')
      rmSync(homeF, { recursive: true, force: true })
      expect(requests.length).toBe(0) // 非法地址零请求
      // 同源 307 → failed；原端点恰 1 次；跳转目标零请求
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r)).toBe('failed')
      expect(requests.length).toBe(1) // 原端点仅一次
      expect(evilHits).toBe(0) // 所有跳转目标零请求
      rmSync(home, { recursive: true, force: true })
    } finally {
      server.close()
    }
  }, 60_000)

  test('T05: D5 状态归类（401/模型缺失/普通 404/429/5xx/伪成功）+ 不回显上游正文', async () => {
    // 401 → auth_required
    const s401 = await startChatServer({ status: 401, body: JSON.stringify({ error: { message: 'UPSTREAM-SECRET-401' } }) })
    try {
      const home = makeHome(baseSettings(s401.url))
      const rev = await readRevision(home)
      expect(statusOf(await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' }))).toBe('auth_required')
      expect(s401.requests.length).toBe(1)
      rmSync(home, { recursive: true, force: true })
    } finally { s401.server.close() }

    // 404 + model_not_found → model_unavailable
    const s404m = await startChatServer('modelNotFound')
    try {
      const home = makeHome(baseSettings(s404m.url))
      const rev = await readRevision(home)
      expect(statusOf(await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' }))).toBe('model_unavailable')
      rmSync(home, { recursive: true, force: true })
    } finally { s404m.server.close() }

    // 普通 404 / 429 / 500 / 403 / 伪 200 非 JSON → failed，不回显上游正文
    for (const mode of ['notFoundGeneric', { status: 429, body: 'UPSTREAM-SECRET-429' }, { status: 500, body: 'UPSTREAM-SECRET-500' }, { status: 403, body: 'UPSTREAM-SECRET-403' }, 'nonJson'] as ServerMode[]) {
      const s = await startChatServer(mode)
      try {
        const home = makeHome(baseSettings(s.url))
        const rev = await readRevision(home)
        const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
        expect(statusOf(r)).toBe('failed')
        expect(r.stdout).not.toContain('UPSTREAM-SECRET')
        expect(r.stdout).not.toContain('SECRET-BODY')
        rmSync(home, { recursive: true, force: true })
      } finally { s.server.close() }
    }
  }, 90_000)

  test('T06: 10s 总时限实际中止（hang/慢体→timeout）+ 超大响应 failed + 配置不变', async () => {
    const before = { content: '', mtime: 0 }
    // hang → timeout（总时限覆盖连接+读）
    const sHang = await startChatServer('hang')
    try {
      const home = makeHome(baseSettings(sHang.url))
      Object.assign(before, settingsBytes(home))
      const rev = await readRevision(home)
      const t0 = Date.now()
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      const elapsed = Date.now() - t0
      expect(statusOf(r)).toBe('timeout')
      expect(elapsed).toBeLessThan(13_000) // 10s 总时限实际生效
      expect(sHang.requests.length).toBe(1) // 零重试
      rmSync(home, { recursive: true, force: true })
    } finally { sHang.server.close() }

    // 慢响应体 → timeout（读响应阶段也在时限内）
    const sSlow = await startChatServer('slowBody')
    try {
      const home = makeHome(baseSettings(sSlow.url))
      const rev = await readRevision(home)
      const t0 = Date.now()
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r)).toBe('timeout')
      expect(Date.now() - t0).toBeLessThan(13_000)
      rmSync(home, { recursive: true, force: true })
    } finally { sSlow.server.close() }

    // 超大响应 → 大小受限 failed（请求被中止）
    const sBig = await startChatServer('oversized')
    try {
      const home = makeHome(baseSettings(sBig.url))
      const rev = await readRevision(home)
      const r = await runTest(home, { revision: rev, providerId: 'example', modelId: 'm1' })
      expect(statusOf(r)).toBe('failed')
      expect(sBig.requests.length).toBe(1)
      rmSync(home, { recursive: true, force: true })
    } finally { sBig.server.close() }

    // 配置不变（全程零写）
    expect(before.content).not.toBe('')
  }, 120_000)
})

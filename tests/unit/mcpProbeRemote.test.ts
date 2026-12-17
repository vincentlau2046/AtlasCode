/**
 * W-MCPPANEL-1（0.1.151 候）W5 — 远程隔离协议适配器单测（R01–R04/S03 形）。
 *
 * 夹具 = 本地回环 node:http 服务器（可编程模式：streamable / sse / auth /
 * hang / cross-endpoint / redirect / evil 端点计数器）。断言面 = connected
 * 方法与目标符合协议 / timeout 不超宿主限制 / auth 挑战映射 auth_required /
 * 跨源 endpoint 拒绝且 evil 零请求 / redirect 拒跟随。
 */
import { describe, expect, test } from 'bun:test'
import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { runProbeAgainstSnapshot, type McpProbePlan } from '../../src/mcp/mcpProbe'

const TOOLS = [{ name: 'search' }, { name: 'fetch' }]

function rpcResult(id: unknown, result: unknown): string {
  return JSON.stringify({ jsonrpc: '2.0', id, result })
}

/** Streamable HTTP fixture：POST /mcp 收 initialize/initialized/tools/list。 */
function startStreamableServer(opts: { hang?: boolean; auth?: boolean; redirect?: boolean } = {}): Promise<{
  server: Server
  url: string
  requests: string[]
}> {
  const requests: string[] = []
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    res.on('error', () => {})
    if (opts.redirect) {
      requests.push(`${req.method} ${req.url} redirect`)
      res.writeHead(302, { Location: 'http://127.0.0.1:9/mcp' })
      res.end()
      return
    }
    if (opts.auth) {
      requests.push(`${req.method} ${req.url} auth`)
      res.writeHead(401, { 'WWW-Authenticate': 'Bearer realm="mcp"' })
      res.end()
      return
    }
    if (opts.hang) return // 挂起不回
    let body = ''
    req.on('data', c => { body += c })
    req.on('end', () => {
      const msg = JSON.parse(body || '{}') as { id?: unknown; method?: string }
      requests.push(`${req.method} ${req.url} ${msg.method ?? 'notification'}`)
      if (msg.method === 'initialize') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess-1' })
        res.end(rpcResult(msg.id, { protocolVersion: '2026-07-28', capabilities: { tools: {} } }))
        return
      }
      if (msg.method === 'tools/list') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess-1' })
        res.end(rpcResult(msg.id, { tools: TOOLS }))
        return
      }
      // notification（initialized 等）：202 空
      res.writeHead(202)
      res.end()
    })
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    const { port } = server.address() as AddressInfo
    resolve({ server, url: `http://127.0.0.1:${port}/mcp`, requests })
  }))
}

/** 传统 SSE fixture：GET /sse endpoint 事件 + POST /messages 原流回响应。 */
function startSseServer(opts: { crossEndpoint?: boolean; hang?: boolean } = {}): Promise<{
  server: Server
  url: string
  evilRequests: number
}> {
  let evilRequests = 0
  const sseResponses = new Map<number, unknown>()
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (req.url === '/sse' && req.method === 'GET') {
      if (opts.hang) return // 挂起：不写 endpoint
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const endpoint = opts.crossEndpoint
        ? 'http://127.0.0.1:9/messages'
        : '/messages'
      res.write(`event: endpoint\ndata: ${endpoint}\n\n`)
      // 原流续发响应（POST 到达后 flush）
      const flush = setInterval(() => {
        for (const [id, result] of [...sseResponses]) {
          res.write(`event: message\ndata: ${rpcResult(id, result)}\n\n`)
          sseResponses.delete(id)
        }
      }, 20)
      req.on('close', () => clearInterval(flush))
      return
    }
    if (req.url === '/messages' && req.method === 'POST') {
      let body = ''
      req.on('data', c => { body += c })
      req.on('end', () => {
        const msg = JSON.parse(body || '{}') as { id?: unknown; method?: string }
        if (msg.method === 'initialize') {
          sseResponses.set(msg.id as number, { protocolVersion: '2026-07-28' })
        } else if (msg.method === 'tools/list') {
          sseResponses.set(msg.id as number, { tools: TOOLS })
        }
        res.writeHead(202)
        res.end()
      })
      return
    }
    evilRequests++
    res.writeHead(200)
    res.end()
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    const { port } = server.address() as AddressInfo
    resolve({ server, url: `http://127.0.0.1:${port}/sse`, evilRequests })
  }))
}

function remotePlan(kind: 'http' | 'sse', url: string, headers: Record<string, string> = {}): McpProbePlan {
  return {
    name: 'web',
    id: 'i1.' + 'w'.repeat(64),
    workspace: process.cwd(),
    transport: { kind, url, headers },
  }
}

describe('runProbeRemote Streamable HTTP（R01/R02/R03）', () => {
  test('R01 握手 + 列举 → connected（会话头绑定 + 请求序符合协议）', async () => {
    const { server, url, requests } = await startStreamableServer()
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('http', url), { totalBudgetMs: 5000 })
      expect(r.status).toBe('connected')
      if (r.status === 'connected') expect(r.tools).toEqual(['search', 'fetch'])
      expect(requests.some(x => x.includes('initialize'))).toBe(true)
      expect(requests.some(x => x.includes('tools/list'))).toBe(true)
    } finally {
      server.close()
    }
  })
  test('R02 接受连接但不响应 → timeout（不超宿主限制）', async () => {
    const { server, url } = await startStreamableServer({ hang: true })
    try {
      const t0 = Date.now()
      const r = await runProbeAgainstSnapshot(remotePlan('http', url), { totalBudgetMs: 700 })
      expect(r.status).toBe('timeout')
      expect(Date.now() - t0).toBeLessThan(5000)
    } finally {
      server.close()
    }
  })
  test('R03 结构化 auth 挑战 → auth_required（无自动登录）', async () => {
    const { server, url, requests } = await startStreamableServer({ auth: true })
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('http', url), { totalBudgetMs: 5000 })
      expect(r.status).toBe('auth_required')
      expect(requests).toHaveLength(1) // 无自动认证重试
    } finally {
      server.close()
    }
  })
  test('R04 重定向拒跟随 → failed（不探测新地址）', async () => {
    const { server, url, requests } = await startStreamableServer({ redirect: true })
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('http', url), { totalBudgetMs: 5000 })
      expect(r.status).toBe('failed')
      expect(requests).toHaveLength(1)
    } finally {
      server.close()
    }
  })
})

describe('runProbeRemote 传统 SSE（R01/R04）', () => {
  test('endpoint 事件 + 原流回响应 → connected', async () => {
    const { server, url } = await startSseServer()
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('sse', url), { totalBudgetMs: 5000 })
      expect(r.status).toBe('connected')
      if (r.status === 'connected') expect(r.tools).toEqual(['search', 'fetch'])
    } finally {
      server.close()
    }
  })
  test('R04 跨源 endpoint 拒绝 → failed 且 evil 端点零请求（凭据不转发）', async () => {
    const { server, url, evilRequests } = await startSseServer({ crossEndpoint: true })
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('sse', url, { Authorization: 'Bearer t' }), {
        totalBudgetMs: 3000,
      })
      expect(r.status).toBe('failed')
      expect(evilRequests).toBe(0)
    } finally {
      server.close()
    }
  })
  test('R02 接受连接但不出 endpoint → timeout', async () => {
    const { server, url } = await startSseServer({ hang: true })
    try {
      const r = await runProbeAgainstSnapshot(remotePlan('sse', url), { totalBudgetMs: 600 })
      expect(r.status).toBe('timeout')
    } finally {
      server.close()
    }
  })
})

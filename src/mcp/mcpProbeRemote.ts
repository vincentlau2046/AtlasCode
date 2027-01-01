/**
 * mcp 域 — probe 远程隔离协议适配器（W-MCPPANEL-1 0.1.151 候；W5）。
 *
 * SDD §6.2：维护隔离的协议适配器（不引 SDK 客户端——mcp 域既有裁定）。
 * 仅发送握手 / tools/list / 协议清理消息；禁 tools/call、采样、交互式
 * 登录；禁止默认跟随重定向、探测其他地址或自动认证。
 *
 * Streamable HTTP（现行 MCP spec 传输）：
 *   POST url（Accept: application/json, text/event-stream）→ 响应 JSON
 *   或 SSE 流（按 id 匹配）；Mcp-Session-Id 绑定协商会话 → 后续请求携带
 *   → DELETE 释放（best effort）。
 * 传统 SSE（旧 HTTP+SSE 传输）：
 *   GET url（Accept: text/event-stream）→ endpoint 事件 → POST 至经校验
 *   的同一服务端点 → 原流收对应 id 结果；拒绝跨源 endpoint / 协议降级 /
 *   无界重连，及时 cancel reader。
 *
 * 安全面：redirect: 'error'（R04 拒默认跟随）；跨源 endpoint 拒绝且凭据
 * 不转发；字节预算 128 KiB/响应体（超限 = 协议失败不静默截断）；
 * 结构化认证挑战（401 + WWW-Authenticate）→ auth_required，未明确的
 * 403 不靠文案猜测（= failed）。
 */
import type { McpProbePlan, McpProbePlanRemote } from './mcpProbe'

/** 响应体字节预算（Web 缓冲同源 128 KiB；超限协议失败）。 */
export const MCP_REMOTE_MAX_BODY_BYTES = 128 * 1024

export type McpRemoteProbeStatus =
  | 'connected'
  | 'timeout'
  | 'auth_required'
  | 'failed'

export interface McpRemoteProbeResult {
  status: McpRemoteProbeStatus
  tools: string[]
}

/** 传输内部分类错（不外泄——响应面只出状态枚举）。 */
class RemoteTransportError extends Error {
  readonly kind: 'auth' | 'deadline' | 'protocol'
  constructor(kind: 'auth' | 'deadline' | 'protocol', message: string) {
    super(message)
    this.name = 'RemoteTransportError'
    this.kind = kind
  }
}

// ── SSE 解析（事件 = event 行 + data 行；字节预算 + deadline）────────

interface SseEvent {
  event: string
  data: string
}

async function* parseSseStream(
  body: ReadableStream<Uint8Array>,
  deadlineAt: number,
): AsyncGenerator<SseEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let eventName = ''
  let dataLines: string[] = []
  let totalBytes = 0
  try {
    for (;;) {
      if (performance.now() >= deadlineAt) {
        throw new RemoteTransportError('deadline', 'sse deadline')
      }
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > MCP_REMOTE_MAX_BODY_BYTES) {
        throw new RemoteTransportError('protocol', 'sse body exceeds budget')
      }
      buffer += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, '')
        buffer = buffer.slice(nl + 1)
        if (line === '') {
          if (dataLines.length > 0) {
            yield { event: eventName || 'message', data: dataLines.join('\n') }
          }
          eventName = ''
          dataLines = []
          continue
        }
        if (line.startsWith(':')) continue
        if (line.startsWith('event:')) eventName = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
      }
    }
    if (dataLines.length > 0) {
      yield { event: eventName || 'message', data: dataLines.join('\n') }
    }
  } finally {
    // cancel 返回 promise：流已错/已 abort 时 reject——显式吞（防 unhandled
    // rejection 时序逸出，ABORT_ERR 面）
    reader.cancel().catch(() => {})
  }
}

// ── 共用：HTTP JSON-RPC 单发（JSON 或 SSE 响应；会话头捕获）──────────

interface HttpRpcOutcome {
  response: unknown
  sessionId?: string
}

function sameOrigin(a: string, b: string): boolean {
  try {
    const ua = new URL(a)
    const ub = new URL(b)
    return ua.protocol === ub.protocol && ua.host === ub.host
  } catch {
    return false
  }
}

async function postRpc(
  url: string,
  headers: Record<string, string>,
  payload: unknown,
  deadlineAt: number,
): Promise<HttpRpcOutcome> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), Math.max(0, deadlineAt - performance.now()))
  try {
    let resp: Response
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...headers,
        },
        body: JSON.stringify(payload),
        redirect: 'error', // R04：拒默认跟随重定向
        signal: abort.signal,
      })
    } catch {
      if (abort.signal.aborted) {
        throw new RemoteTransportError('deadline', 'post deadline')
      }
      throw new RemoteTransportError('protocol', 'post failed')
    }
    if (resp.status === 401 && resp.headers.has('www-authenticate')) {
      // 结构化认证挑战 → auth_required（未明确的 403 = failed，不猜文案）
      throw new RemoteTransportError('auth', 'auth challenge')
    }
    if (!resp.ok) {
      throw new RemoteTransportError('protocol', `http ${resp.status}`)
    }
    const sessionId = resp.headers.get('mcp-session-id') ?? undefined
    const contentType = resp.headers.get('content-type') ?? ''
    if (contentType.includes('text/event-stream')) {
      // SSE 响应流：按 id 匹配本请求响应
      const body = resp.body
      if (body === null) {
        // 202 无体（notification 面）——调用方 payload 有 id 时才会走到
        // 解析，此处容忍空流
        return { response: undefined, sessionId }
      }
      const wantId = (payload as { id?: number }).id
      for await (const ev of parseSseStream(body, deadlineAt)) {
        if (ev.event !== 'message') continue
        let parsed: { id?: unknown; result?: unknown; error?: unknown }
        try {
          parsed = JSON.parse(ev.data) as { id?: unknown; result?: unknown; error?: unknown }
        } catch {
          throw new RemoteTransportError('protocol', 'sse non-json frame')
        }
        if (parsed.id !== undefined && wantId !== undefined && parsed.id === wantId) {
          if (parsed.error !== undefined && parsed.error !== null) {
            throw new RemoteTransportError('protocol', 'rpc error over sse')
          }
          return { response: parsed.result, sessionId }
        }
        // 他帧（server 请求/通知）跳过；响应流续读
      }
      throw new RemoteTransportError('protocol', 'sse closed before response')
    }
    // application/json 单响应（有界读）
    const text = await resp.text()
    if (text.length === 0) return { response: undefined, sessionId }
    if (text.length > MCP_REMOTE_MAX_BODY_BYTES) {
      throw new RemoteTransportError('protocol', 'body exceeds budget')
    }
    let parsed: { result?: unknown; error?: unknown }
    try {
      parsed = JSON.parse(text) as { result?: unknown; error?: unknown }
    } catch {
      throw new RemoteTransportError('protocol', 'non-json body')
    }
    if (parsed.error !== undefined && parsed.error !== null) {
      throw new RemoteTransportError('protocol', 'rpc error')
    }
    return { response: parsed.result, sessionId }
  } catch (error) {
    if (abort.signal.aborted && !(error instanceof RemoteTransportError)) {
      throw new RemoteTransportError('deadline', 'post deadline')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

// ── Streamable HTTP 探活 ─────────────────────────────────────────────

function resultOk(response: unknown): { status: 'connected'; tools: string[] } | RemoteTransportError {
  if (typeof response !== 'object' || response === null) {
    return new RemoteTransportError('protocol', 'bad tools result')
  }
  const rec = response as { tools?: unknown }
  if (!Array.isArray(rec.tools)) {
    return new RemoteTransportError('protocol', 'tools not array')
  }
  const tools: string[] = []
  for (const item of rec.tools) {
    if (typeof item !== 'object' || item === null) {
      return new RemoteTransportError('protocol', 'bad tool entry')
    }
    const name = (item as { name?: unknown }).name
    if (typeof name !== 'string' || name.length === 0 || name.length > 256) {
      return new RemoteTransportError('protocol', 'bad tool name')
    }
    tools.push(name)
  }
  return { status: 'connected', tools }
}

async function runStreamableHttp(
  plan: McpProbePlanRemote,
  deadlineAt: number,
): Promise<McpRemoteProbeResult> {
  let nextId = 1
  let sessionId: string | undefined
  const baseHeaders = { ...plan.headers }
  const sessionHeaders = (): Record<string, string> =>
    sessionId !== undefined ? { ...baseHeaders, 'mcp-session-id': sessionId } : { ...baseHeaders }
  try {
    // ① initialize
    const init = await postRpc(plan.url, sessionHeaders(), {
      jsonrpc: '2.0',
      id: nextId++,
      method: 'initialize',
      params: {
        protocolVersion: '2026-07-28',
        capabilities: { elicitation: {}, roots: {} },
        clientInfo: { name: 'atlascode', version: '0.0.1' },
      },
    }, deadlineAt)
    sessionId = init.sessionId
    // ② notifications/initialized（通知无 id；202/空体容忍）
    try {
      await postRpc(plan.url, sessionHeaders(), {
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      }, deadlineAt)
    } catch (error) {
      if (error instanceof RemoteTransportError && error.kind === 'auth') throw error
      // 通知失败容忍（部分服务器回 405/非 JSON——协议兼容面）
    }
    // ③ tools/list（严格形：数组 + 合法名）
    const list = await postRpc(plan.url, sessionHeaders(), {
      jsonrpc: '2.0',
      id: nextId++,
      method: 'tools/list',
      params: {},
    }, deadlineAt)
    const ok = resultOk(list.response)
    if (ok instanceof RemoteTransportError) throw ok
    return ok
  } catch (error) {
    return classifyRemoteError(error, deadlineAt)
  } finally {
    // ④ 会话释放（best effort，忽略一切错误）
    if (sessionId !== undefined) {
      const abort = new AbortController()
      const timer = setTimeout(() => abort.abort(), Math.max(0, deadlineAt - performance.now()))
      try {
        await fetch(plan.url, {
          method: 'DELETE',
          headers: { ...sessionHeaders() },
          redirect: 'error',
          signal: abort.signal,
        })
      } catch {
        // best effort
      } finally {
        clearTimeout(timer)
      }
    }
  }
}

// ── 传统 SSE 探活 ────────────────────────────────────────────────────

async function runLegacySse(
  plan: McpProbePlanRemote,
  deadlineAt: number,
): Promise<McpRemoteProbeResult> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), Math.max(0, deadlineAt - performance.now()))
  try {
    let resp: Response
    try {
      resp = await fetch(plan.url, {
        method: 'GET',
        headers: { Accept: 'text/event-stream', ...plan.headers },
        redirect: 'error',
        signal: abort.signal,
      })
    } catch {
      return classifyRemoteError(undefined, deadlineAt, abort.signal.aborted)
    }
    if (resp.status === 401 && resp.headers.has('www-authenticate')) {
      return { status: 'auth_required', tools: [] }
    }
    if (!resp.ok || resp.body === null) {
      return { status: 'failed', tools: [] }
    }
    // endpoint 等待 promise（endpoint 事件 / 流结束 / 流错 三态）+
    // id 匹配响应表（原流收对应结果）。
    let endpointSettled = false
    let endpointResolve!: (v: string | null) => void
    const endpointPromise = new Promise<string | null>(resolve => {
      endpointResolve = resolve
      if (abort.signal.aborted) resolve(null)
      else abort.signal.addEventListener('abort', () => resolve(null), { once: true })
    })
    const pending = new Map<number, (value: unknown) => void>()
    const failing = new Map<number, () => void>()
    let streamError: RemoteTransportError | undefined
    // 原流消费（endpoint 事件 + 响应分发）；reader 由 parseSseStream
    // finally cancel（及时取消，无界重连禁面）。
    const stream = (async () => {
      try {
        for await (const ev of parseSseStream(resp.body as ReadableStream<Uint8Array>, deadlineAt)) {
          if (ev.event === 'endpoint' && !endpointSettled) {
            const resolved = new URL(ev.data, plan.url).toString()
            // R04：endpoint 限同源（原凭据不转发到新目标）
            if (!sameOrigin(resolved, plan.url)) {
              throw new RemoteTransportError('protocol', 'cross-origin endpoint')
            }
            endpointSettled = true
            endpointResolve(resolved)
            continue
          }
          if (ev.event === 'message') {
            let parsed: { id?: unknown; result?: unknown; error?: unknown }
            try {
              parsed = JSON.parse(ev.data) as { id?: unknown; result?: unknown; error?: unknown }
            } catch {
              continue
            }
            if (typeof parsed.id === 'number') {
              if (parsed.error !== undefined && parsed.error !== null) {
                failing.get(parsed.id)?.()
              } else {
                pending.get(parsed.id)?.(parsed.result)
              }
              pending.delete(parsed.id)
              failing.delete(parsed.id)
            }
          }
        }
      } catch (error) {
        if (error instanceof RemoteTransportError) streamError = error
      } finally {
        if (!endpointSettled) endpointResolve(null)
      }
    })()
    void stream // 后台消费（结果经 pending/failing 表与 endpointPromise 交付）
    // 等 endpoint（deadline 三态：超时 / 流错 / 流提前结束）
    const endpoint = await endpointPromise
    if (endpoint === null) {
      // The deadline timer can fire before the fractional clock crosses deadlineAt.
      return classifyRemoteError(streamError, deadlineAt, abort.signal.aborted)
    }
    // POST → endpoint（经同源校验）；响应从原流收（id 匹配）。
    const rpcOverSse = async (payload: { id?: number; method: string; params?: unknown }): Promise<unknown> => {
      const id = payload.id
      if (id === undefined) {
        // 通知：fire-and-forget（202/空体容忍）
        try {
          await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...plan.headers },
            body: JSON.stringify(payload),
            redirect: 'error',
            signal: abort.signal,
          })
        } catch {
          // 通知失败容忍
        }
        return undefined
      }
      const result = new Promise<unknown>((resolve, reject) => {
        pending.set(id, resolve)
        failing.set(id, () => reject(new RemoteTransportError('protocol', 'rpc error')))
        setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id)
            failing.delete(id)
            reject(new RemoteTransportError('deadline', 'rpc deadline'))
          }
        }, Math.max(0, deadlineAt - performance.now()))
      })
      const postResp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...plan.headers },
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: abort.signal,
      })
      if (!postResp.ok && postResp.status !== 202) {
        pending.delete(id)
        failing.delete(id)
        throw new RemoteTransportError('protocol', `endpoint post ${postResp.status}`)
      }
      return result
    }
    try {
      await rpcOverSse({ id: 1, method: 'initialize', params: {
        protocolVersion: '2026-07-28',
        capabilities: { elicitation: {}, roots: {} },
        clientInfo: { name: 'atlascode', version: '0.0.1' },
      } })
      await rpcOverSse({ method: 'notifications/initialized' })
      const listResult = (await rpcOverSse({ id: 2, method: 'tools/list', params: {} })) as {
        tools?: unknown
      } | undefined
      const ok = resultOk(listResult)
      if (ok instanceof RemoteTransportError) throw ok
      return ok
    } catch (error) {
      return classifyRemoteError(error, deadlineAt, abort.signal.aborted)
    }
  } finally {
    clearTimeout(timer)
    abort.abort() // 及时 cancel reader（无界重连禁面）
  }
}

function classifyRemoteError(error: unknown, deadlineAt: number, deadlineFired = false): McpRemoteProbeResult {
  if (error instanceof RemoteTransportError) {
    switch (error.kind) {
      case 'auth':
        return { status: 'auth_required', tools: [] }
      case 'deadline':
        return { status: 'timeout', tools: [] }
      case 'protocol':
        return { status: 'failed', tools: [] }
    }
  }
  return { status: deadlineFired || performance.now() >= deadlineAt ? 'timeout' : 'failed', tools: [] }
}

// ── 入口 ─────────────────────────────────────────────────────────────

export async function runProbeRemote(
  plan: McpProbePlan,
  deadlineAt: number,
): Promise<McpRemoteProbeResult> {
  if (plan.transport.kind !== 'http' && plan.transport.kind !== 'sse') {
    return { status: 'failed', tools: [] }
  }
  const remote = plan.transport
  const authHeaders: Record<string, string> = { ...remote.headers }
  // 静态认证输入仅取快照 headers（动态 helper / oauth 交换不在此运行——
  // 依赖动态凭据且无法静态解析时按契约以现状请求，挑战面 → auth_required）
  void authHeaders
  if (remote.kind === 'http') {
    return runStreamableHttp(remote, deadlineAt)
  }
  return runLegacySse(remote, deadlineAt)
}

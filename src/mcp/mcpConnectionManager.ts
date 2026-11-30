/**
 * mcp 域 — 连接生命周期管理（remote 波 S-E2b，§8.68 R2 裁定）。
 *
 * 旧仓来源（a8af45b）：services/mcp/client.ts connectToServer（L550-1549
 * 3209L 文件核心）+ useManageMCPConnections 887L 状态面 → **§8.68 R2
 * 裁定落面**：
 *   - **stdio = 真实现**（本地 JSON-RPC 转写 mcpJsonRpc.ts）：spawn +
 *     initialize 握手 + MCP_TIMEOUT 连接超时（旧 L411 逐字：
 *     `parseInt(process.env.MCP_TIMEOUT || '', 10) || 30000`）+ 64MB
 *     stderr cap（旧 L905-920 逐字）+ ATLAS_SHELL_PREFIX 覆盖（旧 L881-887
 *     逐字）+ drop 检测 3 连发 terminal error（旧 L1178-1191 9 子串面
 *     逐字）+ SIGINT→SIGTERM→SIGKILL 清理阶梯（旧 L1355-1470 行为等价
 *     转写：50ms 轮询 interval + 600ms failsafe → 100ms/400ms 阶梯
 *     await，信号时序面不变，delta 登记）
 *   - **sse/http/ws = 前向接缝登记**（failed 态 + 登记 message：真传输
 *     实装待 MCP 标准远程传输（M6 波），#200 波；G-3 §8.74.28 ⑩ D3 型面 8→4 后
 *     分发面 = 3 非 stdio 型）
 *   - **sse-ide / ws-ide / sdk / claudeai-proxy 型 = G-3 ⑩ 型面已裁**（types.ts
 *     8→4：IDE 型归 TUI 域 / SDK 型域外 / claudeai 1P 车道已删）——本 manager
 *     原 sdk throw 支 + claudeai-proxy authFailure 支随型面裁除；未知 type
 *     运行时兜底落 stdio 分发支（schema 解析面保证不产出 4 裁型）
 *
 * 状态面（旧 useManageMCPConnections React 状态 887L = TUI 波域外）→
 * 非 React 单例 manager：connections Map（connected/failed 两态——旧注
 * 「4 态」与实况不符勘正，系 W-MCP-1 格 2 gap 根源）+ pending Set（连接中
 * 名册，ToolSearch delta ⑤ getPendingServerNames 消费面）+
 * pendingChildren Map（in-flight child 旁账，W-MCP-1 格 2：connectStdio
 * spawn 后登记 / connectOnce finally 清 / closeAll 遍历补漏——pending 态
 * child 已在飞而 connections 零条目，closeAll 不经旁账即漏杀）+ 单例注入窗
 * （getMcpConnectionManager / resetMcpConnectionManager 测试面）。
 *
 * drop 语义（旧 onclose 清 memo 缓存面 L1310-1330 转写）：连接断开 →
 * 本机 connections 置 failed（error = 'MCP server connection closed'）
 * + mcpFetch LRU 缓存失效（invalidateMcpFetchCache）+ 下次 connect 重跑
 * 生命周期（去重仅对 connected 态生效）。
 *
 * 依赖面：shared（logForDebugging 单一事实源；旧 logMCPDebug 2 参 →
 * 新 1 参 `[MCP:<name>]` 前缀面 delta 登记）+ bootstrap（roots/list
 * 反向请求 getOriginalCwd 面，LSP 域同型）。
 */
import type { ChildProcess } from 'node:child_process'
import { logForDebugging } from '../shared'
import { getOriginalCwd } from '../bootstrap'
import {
  spawnMcpStdioClient,
  McpJsonRpcError,
} from './mcpJsonRpc'
import { invalidateMcpFetchCache } from './mcpFetch'
import type {
  ConfigScope,
  ConnectedMcpServer,
  FailedMcpServer,
  McpServerConnection,
  McpStdioServerConfig,
  ScopedMcpServerConfig,
} from './types'

/** stdio 臂 scoped 配置（union 收窄面：connect 分发后 stdio 支消费）。 */
type ScopedMcpStdioConfig = McpStdioServerConfig & {
  scope: ConfigScope
  pluginSource?: string
}

/** 连接超时限（旧 L411 逐字：MCP_TIMEOUT env || 30000ms）。 */
function getConnectionTimeoutMs(): number {
  return parseInt(process.env.MCP_TIMEOUT || '', 10) || 30000
}

// ── C5-4（0.1.79 W-C）：能力发现失败退避 ──────────────────────────────

const DEFAULT_MCP_CONNECT_BACKOFF_MS = 1_000
const MAX_MCP_CONNECT_BACKOFF_MS = 30_000

/**
 * 退避基值解析：env ATLAS_MCP_CONNECT_BACKOFF_MS（缺省 1s；0 / 负值 =
 * 退避禁用——每次 connect 都真跑生命周期，恢复 ≤ 基线行为）。
 */
export function getMcpConnectBackoffMs(
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = env.ATLAS_MCP_CONNECT_BACKOFF_MS
  if (raw === undefined || raw === '') return DEFAULT_MCP_CONNECT_BACKOFF_MS
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return DEFAULT_MCP_CONNECT_BACKOFF_MS
  return Math.max(0, parsed)
}

/**
 * 指数退避表（纯函数）：base·2^(count-1)，封顶 MAX；count ≤ 0 或 base ≤ 0
 * = 0（不退避）。计数 = 连续能力发现失败次数（成功清零）。
 */
export function mcpConnectBackoffDelayMs(
  failureCount: number,
  baseMs: number = getMcpConnectBackoffMs(),
): number {
  if (failureCount <= 0 || baseMs <= 0) return 0
  const raw = baseMs * 2 ** (failureCount - 1)
  return Math.min(raw, MAX_MCP_CONNECT_BACKOFF_MS)
}

// ── terminal error 判定（旧 L1178-1191 9 子串面逐字）────────────────

/** 终态连接错误判定（旧 isTerminalConnectionError 逐字：ECONNRESET /
 * ETIMEDOUT / EPIPE / EHOSTUNREACH / ECONNREFUSED / 'Body Timeout Error'
 * / 'terminated' / SDK SSE 重连中间错误 2 子串）。远程支前向接缝落位后
 * 消费；stdio 支单退出路径 = onClose（child close）。 */
export function isTerminalConnectionError(msg: string): boolean {
  return (
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('EPIPE') ||
    msg.includes('EHOSTUNREACH') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('Body Timeout Error') ||
    msg.includes('terminated') ||
    // SDK SSE reconnection intermediate errors — may be wrapped around the
    // actual network error, so the substrings above won't match
    msg.includes('SSE stream disconnected') ||
    msg.includes('Failed to reconnect SSE stream')
  )
}

/** 3 连发 terminal error 触顶（旧 MAX_ERRORS_BEFORE_RECONNECT = 3 逐字）。 */
const MAX_ERRORS_BEFORE_RECONNECT = 3

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** pid 存活探测（旧 process.kill(pid, 0) 探测面逐字）。 */
function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/**
 * stdio 子进程清理阶梯（旧 L1355-1470 行为等价转写：SIGINT → 100ms →
 * SIGTERM → 400ms → SIGKILL；旧 50ms 轮询 interval + 600ms failsafe
 * 面 = 本阶梯总时长等价，delta 登记）。
 */
async function terminateChild(
  name: string,
  child: ChildProcess,
): Promise<void> {
  const pid = child.pid
  if (pid === undefined) return
  logForDebugging(`[MCP:${name}] Sending SIGINT to MCP server process`)
  try {
    process.kill(pid, 'SIGINT')
  } catch (e) {
    logForDebugging(`[MCP:${name}] Error sending SIGINT: ${String(e)}`)
    return
  }
  await sleep(100)
  if (!isPidAlive(pid)) return
  // SIGINT failed, sending SIGTERM
  logForDebugging(`[MCP:${name}] SIGINT failed, sending SIGTERM to MCP server process`)
  try {
    process.kill(pid, 'SIGTERM')
  } catch (e) {
    logForDebugging(`[MCP:${name}] Error sending SIGTERM: ${String(e)}`)
    return
  }
  await sleep(400)
  if (!isPidAlive(pid)) return
  // SIGTERM failed, sending SIGKILL
  logForDebugging(`[MCP:${name}] SIGTERM failed, sending SIGKILL to MCP server process`)
  try {
    process.kill(pid, 'SIGKILL')
  } catch (e) {
    logForDebugging(`[MCP:${name}] Error sending SIGKILL: ${String(e)}`)
  }
}

// ── 前向接缝登记 message（非 stdio 传输支；§8.68 R2 裁定）──────────

const FORWARD_SEAM_MESSAGE =
  'MCP transport = 前向接缝登记（§8.68 R2：非 stdio 传输真实现待 MCP 标准远程传输（M6 波）（#200 波）；G-3 ⑩ D3 型面 8→4 后 4 型 config，仅 stdio 连接支 live）'

// ── manager 面 ────────────────────────────────────────────────────────

export type McpConnectionManager = {
  /** 连接（已 connected 态 = 去重直接返回；失败态重跑生命周期；同 server
   * 在飞 attempt = 并发去重复用同 promise〔0.1.81 K2 #14：排队不重放〕）。
   * AD-49（0.1.48 A-②）：`opts.connectionTimeoutMs` 参数化 initialize 握手
   * 超时预算（`--mcp-config` 源 5s 预算消费面）；缺省 = getConnectionTimeoutMs()
   * （MCP_TIMEOUT||30000，逐字零回归）。 */
  connect(
    name: string,
    config: ScopedMcpServerConfig,
    opts?: { connectionTimeoutMs?: number },
  ): Promise<McpServerConnection>
  /** 取当前连接（connected/failed 两态；无 → undefined）。 */
  get(name: string): McpServerConnection | undefined
  /** 全量连接列表（connected/failed 两态）。 */
  list(): McpServerConnection[]
  /** 关闭单机（connected → cleanup；非 connected → 移除登记）。 */
  close(name: string): Promise<void>
  /** 全量关闭（进程退出面 / 测试面）。 */
  closeAll(): Promise<void>
  /** 连接中服务器名（ToolSearch delta ⑤ getPendingServerNames 消费面）。 */
  getPendingServerNames(): string[]
  /** 0.1.81 K2 #6/#7：策略封禁登记（failed 态 + blockedByPolicy 标记，
   * 零 spawn 零接触连接生命周期；车道过滤面消费——blocked server 报
   * failed 可查而非静默吞）。同步（非 async，无生命周期可等）。 */
  markBlocked(
    name: string,
    config: ScopedMcpServerConfig,
    reason: string,
  ): FailedMcpServer
}

export function createMcpConnectionManager(): McpConnectionManager {
  const connections = new Map<string, McpServerConnection>()
  const pending = new Set<string>()
  // 0.1.81 K2 #14：在飞连接 attempt 表（并发去重——同 server 并发 connect
  // 复用同一 promise：排队不重放，防二次 spawn 同名 server 子进程 / 二次
  // initialize 握手。与 pending Set 分工：Set = 外观态（getPendingServerNames
  // 消费面），本表 = 去重键）。attempt settle 即清（finally 面）。
  const pendingConnects = new Map<string, Promise<McpServerConnection>>()
  // W-MCP-1 格 2（0.1.139）：in-flight child 旁账——connectStdio spawn 后
  // 登记、connectOnce finally 清（成功转 connected 或失败都清）。connections
  // Map 实存 connected/failed 两态，pending 态（spawn 已发生、initialize
  // 未完）的 child 引用无处可达 → closeAll 不经本表即漏杀（non-blocking 支
  // run 早于连接完成时出口不退病理）。kill ESRCH 吞错（terminateChild 全
  // catch-and-return + isPidAlive 探测）→ 与 catch/drop 面既有
  // `void terminateChild` 幂等共存。
  const pendingChildren = new Map<string, ChildProcess>()
  // C5-4（0.1.79 W-C）：能力发现失败记账（per-server 连败计数；仅 stdio 支
  // 记账——seam 支 = 永久配置错误，退避会遮蔽登记文案；成功清账）。
  const connectFailures = new Map<string, { count: number; lastFailedAt: number }>()

  function fail(
    name: string,
    config: ScopedMcpServerConfig,
    error: string,
    authFailure = false,
  ): FailedMcpServer {
    const conn: FailedMcpServer = {
      name,
      type: 'failed',
      config,
      error,
      ...(authFailure ? { authFailure: true } : {}),
    }
    connections.set(name, conn)
    return conn
  }

  // 0.1.81 K2 #6/#7：策略封禁登记（fail() 同型置表，但同步零生命周期——
  // 不进 pending / 不 spawn / 不计连败退避〔connectFailures 不动：被封
  // = 配置面拒绝，非能力发现失败〕；blockedByPolicy 标记供 UI/诊断甄别）。
  function markBlocked(
    name: string,
    config: ScopedMcpServerConfig,
    reason: string,
  ): FailedMcpServer {
    const conn: FailedMcpServer = {
      name,
      type: 'failed',
      config,
      error: `MCP server "${name}" blocked by enterprise policy: ${reason}`,
      blockedByPolicy: true,
    }
    connections.set(name, conn)
    return conn
  }

  async function connectStdio(
    name: string,
    config: ScopedMcpStdioConfig,
    opts?: { connectionTimeoutMs?: number },
  ): Promise<McpServerConnection> {
    // ATLAS_SHELL_PREFIX 覆盖（旧 L881-887 逐字：prefix 存在时 command+args
    // 折叠为单参 shell 行）
    const finalCommand = process.env.ATLAS_SHELL_PREFIX || config.command
    const finalArgs = process.env.ATLAS_SHELL_PREFIX
      ? [[config.command, ...(config.args ?? [])].join(' ')]
      : (config.args ?? [])
    // env 面：{ ...process.env, ...config.env }（旧 subprocessEnv() = CCR
    // proxy / GHA scrub 面裁登记——CCR 车道 2026-09-18 已删，GHA scrub
    // = CI 专属面无新仓消费点；裸 process.env 基座）
    const env = { ...process.env, ...(config.env ?? {}) }

    const { client, child, stderr } = spawnMcpStdioClient({
      command: finalCommand,
      args: finalArgs,
      env,
    })
    // W-MCP-1 格 2：spawn 即登记旁账（pending 态 closeAll 补漏消费面；
    // connectOnce finally 清）。
    pendingChildren.set(name, child)

    // 64MB stderr cap（旧 L905-920 逐字：防无界内存增长 + 超长按 try 吞）
    let stderrOutput = ''
    const stderrHandler = (data: Buffer): void => {
      if (stderrOutput.length < 64 * 1024 * 1024) {
        try {
          stderrOutput += data.toString()
        } catch {
          // Ignore errors from exceeding max string length
        }
      }
    }
    stderr.on('data', stderrHandler)

    // roots/list 反向请求（旧 ListRootsRequestSchema handler 逐字面：
    // 原始 cwd file:// URI）
    client.onRequest('roots/list', () => ({
      roots: [{ uri: `file://${getOriginalCwd()}` }],
    }))

    // drop 检测（旧 3 连发 terminal error 面：terminal 计数触顶 = 强制
    // 关连接；stdio 支单退出路径走 onClose，本计数器为远程支落位预留）
    let consecutiveTerminalErrors = 0
    const errorObserver = (error: Error): void => {
      const transportType = config.type || 'stdio'
      logForDebugging(
        `[MCP:${name}] ${transportType.toUpperCase()} connection error: ${error.message}`,
      )
      if (isTerminalConnectionError(error.message)) {
        consecutiveTerminalErrors++
        logForDebugging(
          `[MCP:${name}] Terminal connection error ${consecutiveTerminalErrors}/${MAX_ERRORS_BEFORE_RECONNECT}`,
        )
        if (consecutiveTerminalErrors >= MAX_ERRORS_BEFORE_RECONNECT) {
          consecutiveTerminalErrors = 0
          void closeConnection(name)
        }
      } else {
        consecutiveTerminalErrors = 0
      }
    }
    client.onError(errorObserver)

    const closeOnDrop = (): void => {
      stderr.off('data', stderrHandler)
      // drop 语义（旧 onclose 清 memo 缓存面）：置 failed + LRU 失效 +
      // 下次 connect 重跑
      if (stderrOutput) {
        logForDebugging(`[MCP:${name}] Server stderr: ${stderrOutput}`)
        stderrOutput = '' // Release accumulated string to prevent memory growth
      }
      invalidateMcpFetchCache(name)
      const current = connections.get(name)
      if (current?.type === 'connected') {
        connections.set(name, {
          name,
          type: 'failed',
          config,
          error: 'MCP server connection closed',
        })
      }
      void terminateChild(name, child)
    }
    client.onClose(closeOnDrop)

    // initialize 握手 + 连接超时（旧 L995-1025 面：race + 超时文案逐字 +
    // connect settle 即清 timer〔旧 L1013-1019 逐字〕；旧 TelemetrySafeError
    // → 本地 Error 化 delta 登记）
    const initPromise = client.request('initialize', {
      // 0.1.81 K2 #1：协议协商版本升级 2025-03-26 → 2026-07-28（MCP spec
      // 现行修订；server 回执旧版 = 协商降级，回执值记入
      // connection.negotiatedProtocolVersion 可查；result 内 2026-07-28
      // 新增字段（resultType/ttlMs/cacheScope）容忍——init 消费面只读
      // capabilities/serverInfo/instructions/protocolVersion，未知字段零接触）
      protocolVersion: '2026-07-28',
      capabilities: {
        // 空对象声明能力（旧仓同注：发 {form:{},url:{}} 会砸 Spring AI
        // Elicitation 零字段类）
        elicitation: {},
        roots: {},
      },
      clientInfo: { name: 'atlascode', version: '0.0.1' },
    })
    // AD-49（0.1.48 A-②）：initialize 握手超时预算参数化——`--mcp-config`
    // 源走 5s 预算（print.ts 传 opts.connectionTimeoutMs），其余源（settings/
    // .mcp.json）缺省 = getConnectionTimeoutMs()（MCP_TIMEOUT||30000，逐字零回归）。
    const budgetMs = opts?.connectionTimeoutMs ?? getConnectionTimeoutMs()
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () =>
          reject(
            new Error(
              `MCP server "${name}" connection timed out after ${budgetMs}ms`,
            ),
          ),
        budgetMs,
      )
    })
    // Clean up timeout if connect resolves or rejects（旧 L1013-1019 逐字）
    void initPromise.then(
      () => clearTimeout(timeoutId),
      () => clearTimeout(timeoutId),
    )
    try {
      const init = (await Promise.race([initPromise, timeoutPromise])) as {
        capabilities?: { tools?: boolean; resources?: boolean; prompts?: boolean }
        serverInfo?: { name: string; version: string }
        instructions?: string
        protocolVersion?: string
      }
      client.notify('notifications/initialized')

      const connection: ConnectedMcpServer = {
        name,
        type: 'connected',
        client,
        capabilities: init.capabilities ?? {},
        ...(init.serverInfo
          ? {
              serverInfo: {
                name: init.serverInfo.name,
                version: init.serverInfo.version,
              },
            }
          : {}),
        ...(init.protocolVersion
          ? { negotiatedProtocolVersion: init.protocolVersion }
          : {}),
        ...(init.instructions ? { instructions: init.instructions } : {}),
        config,
        cleanup: async () => {
          stderr.off('data', stderrHandler)
          client.close()
          await terminateChild(name, child)
        },
      }
      connections.set(name, connection)
      // C5-4（0.1.79 W-C）：能力发现成功 → 连败历史清零。
      connectFailures.delete(name)
      return connection
    } catch (e) {
      // spawn 失败 / 超时 / initialize 错误 → failed（stderr 面同 drop 面）
      stderr.off('data', stderrHandler)
      client.close()
      void terminateChild(name, child)
      if (stderrOutput) {
        logForDebugging(`[MCP:${name}] Server stderr: ${stderrOutput}`)
        stderrOutput = ''
      }
      const message =
        e instanceof McpJsonRpcError || e instanceof Error
          ? e.message
          : String(e)
      // C5-4（0.1.79 W-C）：连败记账（connect 入口窗口短路消费；成功清账）。
      const prev = connectFailures.get(name)
      connectFailures.set(name, { count: (prev?.count ?? 0) + 1, lastFailedAt: Date.now() })
      return fail(name, config, message)
    }
  }

  async function connect(
    name: string,
    config: ScopedMcpServerConfig,
    opts?: { connectionTimeoutMs?: number },
  ): Promise<McpServerConnection> {
    const existing = connections.get(name)
    if (existing?.type === 'connected') return existing

    // 0.1.81 K2 #14：并发连接去重——同 server 在飞 attempt 未落定时，后续
    // connect 复用同一 promise（排队不重放）。注意 return await：finally 清
    // 键必须在 attempt settle 之后（return promise 不经 await 会先走 finally
    // 提前清键，去重窗失效）。
    const inflight = pendingConnects.get(name)
    if (inflight) return inflight
    const attempt = connectOnce(name, config, opts)
    pendingConnects.set(name, attempt)
    try {
      return await attempt
    } finally {
      pendingConnects.delete(name)
    }
  }

  async function connectOnce(
    name: string,
    config: ScopedMcpServerConfig,
    opts?: { connectionTimeoutMs?: number },
  ): Promise<McpServerConnection> {
    const existing = connections.get(name)
    if (existing?.type === 'connected') return existing

    // C5-4（0.1.79 W-C）：能力发现失败退避窗口——上次失败至今仍在退避窗内
    // → 不重跑生命周期，直接 failed 登记（防连环 spawn 重试砸连接预算）。
    // ATLAS_MCP_CONNECT_BACKOFF_MS=0 / 负值 = 退避禁用（≤ 基线行为）。
    const record = connectFailures.get(name)
    const backoffDelayMs = record
      ? mcpConnectBackoffDelayMs(record.count)
      : 0
    if (record !== undefined && backoffDelayMs > 0) {
      const sinceLastFailure = Date.now() - record.lastFailedAt
      if (sinceLastFailure < backoffDelayMs) {
        return fail(
          name,
          config,
          `MCP server "${name}" connect deferred (backoff): ${record.count} consecutive failure(s), retry in ~${Math.ceil((backoffDelayMs - sinceLastFailure) / 1000)}s (set ATLAS_MCP_CONNECT_BACKOFF_MS=0 to disable)`,
        )
      }
    }

    pending.add(name)
    try {
      const t = (config as { type?: string }).type
      // 非 stdio 传输支：前向接缝登记（§8.68 R2 裁定；G-3 ⑩ D3 8→4 后
      // sse-ide/ws-ide/sdk/claudeai-proxy 型已随型面裁除，分发面 = 3 型）
      if (t === 'sse' || t === 'http' || t === 'ws') {
        return fail(name, config, `${t}: ${FORWARD_SEAM_MESSAGE}`)
      }
      // stdio（type 'stdio' | 缺省 = 旧 `type === 'stdio' || !type` 支逐字；
      // 分发已排除 3 非 stdio 型，union 收窄到 stdio 臂；未知 type 运行时
      // 兜底落此支 → 缺 command 面 failed，schema 解析面保证不产出 4 裁型）
      return await connectStdio(name, config as ScopedMcpStdioConfig, opts)
    } finally {
      pending.delete(name)
      // W-MCP-1 格 2：attempt settle 即清旁账（成功转 connected 或失败都清
      // ——connected 态 child 归 connection.cleanup 管辖，失败态已由
      // connectStdio catch / drop 面 terminateChild，本表零残留）。
      pendingChildren.delete(name)
    }
  }

  async function closeConnection(name: string): Promise<void> {
    const current = connections.get(name)
    if (!current) return
    if (current.type === 'connected') {
      await current.cleanup().catch(() => {})
    }
    connections.delete(name)
  }

  const manager: McpConnectionManager = {
    connect,
    get: (name) => connections.get(name),
    list: () => [...connections.values()],
    close: (name) => closeConnection(name),
    async closeAll() {
      for (const name of [...connections.keys()]) {
        await manager.close(name)
      }
      // W-MCP-1 格 2：pending 态补漏——遍历 connections ∪ pendingChildren，
      // 旁账余量（initialize 未完的 in-flight child）直处理 terminateChild。
      // ESRCH 幂等：connected 态 cleanup 已终结的同名 child 再杀零害。
      for (const [name, child] of [...pendingChildren]) {
        pendingChildren.delete(name)
        await terminateChild(name, child)
      }
    },
    getPendingServerNames: () => [...pending],
    markBlocked,
  }
  return manager
}

// ── 单例注入窗（组合根 S-E2d 消费；测试面 reset）────────────────────

let singleton: McpConnectionManager | undefined

export function getMcpConnectionManager(): McpConnectionManager {
  return (singleton ??= createMcpConnectionManager())
}

/** 测试面：关全量 + 清单例（新 manager 从零态起）。 */
export async function resetMcpConnectionManager(): Promise<void> {
  if (singleton) {
    await singleton.closeAll().catch(() => {})
    singleton = undefined
  }
}

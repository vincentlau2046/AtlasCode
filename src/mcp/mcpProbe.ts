/**
 * mcp 域 — 单服务显式探活（W-MCPPANEL-1 0.1.151 候；W3/W4/W5）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD §3/§6：
 *   判定顺序：denied（未知 ID/禁用/策略拒绝/共享 trust 拒绝）→ stale
 *   （revision 不符）→ timeout → auth_required → failed → connected；
 *   四前置拒绝零进程零连接（denied 优先于 stale）。
 *   runOne 只消费快照（plan 冻结；不重读 process.env / process.cwd /
 *   全局连接表）；严格工具列举（tools 数组 + 合法名 + 分页 ≤16 页 + 游标
 *   环检测 + 总量 ≤256，任一失败丢弃全果）；幂等回收（先关请求/stdin，
 *   分级终止本次创建的进程）。
 *   禁 tools/call、采样、交互式登录；仅发送握手 / tools/list / 清理消息。
 *   红线：原始错误不出现在响应（脱敏白名单 status/tools）。
 */
import { performance } from 'node:perf_hooks'
import type { ChildProcess } from 'node:child_process'
import type { ScopedMcpServerConfig } from './types'
import {
  checkMcpServerPolicy,
  type McpPolicyInput,
} from './mcpPolicy'
import type { McpInventoryEntry } from './mcpInventory'
import { sameRevision } from './mcpInventory'
import {
  spawnMcpStdioClient,
  type McpJsonRpcClient,
} from './mcpJsonRpc'
import { runProbeRemote } from './mcpProbeRemote'

/** probe 总预算（SDD §6.3 建议 15s；宿主外层 20s）。 */
export const MCP_PROBE_TOTAL_BUDGET_MS = 15_000
/** 清理另留预算（SDD §6.3）。 */
export const MCP_PROBE_CLEANUP_BUDGET_MS = 2_000
/** tools/list 串行翻页上限（SDD §6.1 建议 16 页）。 */
export const MCP_PROBE_MAX_PAGES = 16
/** 工具名总量上限（SDD §3：工具至多 256；超量 = failed 不静默截断）。 */
export const MCP_PROBE_MAX_TOOLS = 256
/** 单工具名长度上限（JS 字符串长度）。 */
export const MCP_PROBE_MAX_TOOL_NAME_CHARS = 256

// ── 快照 plan（S02：校验后不重读可变输入）────────────────────────────

export interface McpProbePlanStdio {
  kind: 'stdio'
  /** 原始声明命令（policy 复核面）。 */
  command: string
  args: string[]
  cwd: string
  /** 实际传给 spawn 的 env（快照时点冻结 {...process.env, ...config.env}）。 */
  env: Record<string, string>
  /** ATLAS_SHELL_PREFIX 现有转换（与 connectStdio 同核；无前缀 = 缺省）。 */
  finalCommand?: string
  finalArgs?: string[]
}

export interface McpProbePlanRemote {
  kind: 'http' | 'sse'
  url: string
  headers: Record<string, string>
}

export interface McpProbePlanOther {
  kind: 'other'
}

export type McpProbeTransportPlan =
  | McpProbePlanStdio
  | McpProbePlanRemote
  | McpProbePlanOther

export interface McpProbePlan {
  name: string
  id: string
  workspace: string
  transport: McpProbeTransportPlan
}

export type McpProbeDecision =
  | { status: 'denied' }
  | { status: 'stale' }
  | { status: 'ready'; plan: McpProbePlan }

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v)
    Object.freeze(value)
  }
  return value
}

/**
 * 前置判定 + plan 构建（W3）。判定序 = 未知/禁用/策略（原始 + 转换后
 * 有效目标双查）→ stale → ready。本函数零 I/O 零进程零连接（连接工厂
 * 只在 runOne 面调用——P01–P05 拒绝路径工厂绝不被触）。
 */
export function resolveProbeDecision(args: {
  entry: McpInventoryEntry | undefined
  key: Buffer
  providedRevision: string
  /** 原始策略输入（转换后有效目标复核面；entry 快照携带）。 */
  policyInput?: McpPolicyInput | null
}): McpProbeDecision {
  const { entry, key, providedRevision, policyInput } = args
  // ① 未知 ID → denied
  if (entry === undefined) return { status: 'denied' }
  // ② 显式禁用 → denied（v1 有效声明恒 true；发现面将来产禁用态时本判定可达）
  if (!entry.enabled) return { status: 'denied' }
  // ③ 策略拒绝（原始目标投影，inventory 同核）→ denied（优先于 stale）
  if (entry.policy.blocked) return { status: 'denied' }
  // ③b ATLAS_SHELL_PREFIX 转换后的有效目标复核（SDD §5.2：任一拒绝即
  // denied，防前缀替换绕开命令限制；非 stdio / 无前缀 = 原样）
  const t = (entry.config as { type?: string }).type
  if (t === undefined || t === 'stdio') {
    const stdio = entry.config as { command: string; args?: string[] }
    const prefix = process.env.ATLAS_SHELL_PREFIX
    if (prefix !== undefined) {
      const transformed = {
        ...entry.config,
        command: prefix,
        args: [[stdio.command, ...(stdio.args ?? [])].join(' ')],
      } as ScopedMcpServerConfig
      const recheck = checkMcpServerPolicy(entry.name, transformed, policyInput ?? null)
      if (recheck.blocked) return { status: 'denied' }
    }
  }
  // ④ revision 比对（timingSafeEqual；不符 = stale）
  if (!sameRevision(entry.revision, providedRevision)) return { status: 'stale' }
  // ⑤ ready：快照 plan（冻结；S02 校验后不重读）
  return { status: 'ready', plan: buildProbePlan(entry, key) }
}

/** 快照 plan 构建（stdio 消费 ATLAS_SHELL_PREFIX 现有转换 + env 冻结）。 */
export function buildProbePlan(entry: McpInventoryEntry, _key: Buffer): McpProbePlan {
  const t = (entry.config as { type?: string }).type
  let transport: McpProbeTransportPlan
  if (t === undefined || t === 'stdio') {
    const stdio = entry.config as { command: string; args?: string[]; env?: Record<string, string> }
    const args = stdio.args ?? []
    const prefix = process.env.ATLAS_SHELL_PREFIX
    transport = deepFreeze({
      kind: 'stdio',
      command: stdio.command,
      args,
      cwd: entry.workspace,
      env: { ...process.env, ...(stdio.env ?? {}) } as Record<string, string>,
      ...(prefix !== undefined
        ? {
            finalCommand: prefix,
            finalArgs: [[stdio.command, ...args].join(' ')],
          }
        : {}),
    })
  } else if (t === 'http' || t === 'sse') {
    const remote = entry.config as {
      url: string
      headers?: Record<string, string>
    }
    transport = deepFreeze({
      kind: t,
      url: remote.url,
      headers: { ...(remote.headers ?? {}) },
    })
  } else {
    transport = deepFreeze({ kind: 'other' })
  }
  return deepFreeze({
    name: entry.name,
    id: entry.id,
    workspace: entry.workspace,
    transport,
  })
}

// ── 状态映射（authFailure 结构化标记 → auth_required；不靠错误文案猜）──

export type McpProbeFailureStatus = 'timeout' | 'auth_required' | 'failed'

export function mapProbeError(
  error: unknown,
  isDeadlineExceeded: () => boolean,
): McpProbeFailureStatus {
  if (isDeadlineExceeded()) return 'timeout'
  if (
    typeof error === 'object' &&
    error !== null &&
    (error as { authFailure?: unknown }).authFailure === true
  ) {
    return 'auth_required'
  }
  return 'failed'
}

// ── 严格工具列举（T01–T03）──────────────────────────────────────────

export type ListToolsResult =
  | { ok: true; tools: string[] }
  | { ok: false }

/**
 * tools/list 严格列举：成功 RPC 且 tools 为数组、每项合法名；空数组 =
 * 成功；nextCursor 串行翻页（≤16 页 + 游标环检测 + 总量 ≤256）；任一页
 * 失败丢弃已收集结果。不消费 mcpFetch 缓存（缓存吞错路径绕开面）。
 */
export async function listToolsStrict(
  client: Pick<McpJsonRpcClient, 'request'>,
  isDeadlineExceeded: () => boolean,
  /** deadline race 注入（runProbeStdio 传总预算 race；测试省略 = 即时假）。 */
  withDeadline?: <T>(p: Promise<T>) => Promise<T>,
): Promise<ListToolsResult> {
  const names: string[] = []
  let cursor: string | undefined
  const seenCursors = new Set<string>()
  for (let page = 0; page < MCP_PROBE_MAX_PAGES; page++) {
    if (isDeadlineExceeded()) return { ok: false }
    let result: unknown
    try {
      const req = client.request('tools/list', cursor === undefined ? {} : { cursor })
      result = await (withDeadline !== undefined ? withDeadline(req) : req)
    } catch {
      return { ok: false }
    }
    if (typeof result !== 'object' || result === null) return { ok: false }
    const rec = result as { tools?: unknown; nextCursor?: unknown }
    if (!Array.isArray(rec.tools)) return { ok: false }
    for (const item of rec.tools) {
      if (typeof item !== 'object' || item === null) return { ok: false }
      const name = (item as { name?: unknown }).name
      if (
        typeof name !== 'string' ||
        name.length === 0 ||
        name.length > MCP_PROBE_MAX_TOOL_NAME_CHARS
      ) {
        return { ok: false }
      }
      names.push(name)
    }
    if (names.length > MCP_PROBE_MAX_TOOLS) return { ok: false }
    if (rec.nextCursor === undefined || rec.nextCursor === null) {
      return { ok: true, tools: names }
    }
    if (typeof rec.nextCursor !== 'string' || seenCursors.has(rec.nextCursor)) {
      return { ok: false } // 游标环 / 非法游标
    }
    seenCursors.add(rec.nextCursor)
    cursor = rec.nextCursor
  }
  return { ok: false } // 页数超限
}

// ── runOne（stdio 支 W4；remote 支 W5）──────────────────────────────

export type McpProbeRunResult =
  | { status: 'connected'; tools: string[] }
  | { status: McpProbeFailureStatus }

export interface McpProbeRunOptions {
  /** spawn 注入缝（测试面；生产缺省 mcpJsonRpc.spawnMcpStdioClient）。 */
  spawnStdio?: typeof spawnMcpStdioClient
  /** 总预算（测试缩时注入口）。 */
  totalBudgetMs?: number
}

interface ProbeResources {
  client?: McpJsonRpcClient
  child?: ChildProcess
}

/**
 * 幂等回收：关请求（client.close 拒 pending）→ 分级终止子进程（SIGTERM
 * → 有界等待 → SIGKILL）；只触本次创建的资源（禁向共享进程组发信号）。
 */
async function cleanupResources(resources: ProbeResources): Promise<void> {
  const { client, child } = resources
  resources.client = undefined
  resources.child = undefined
  try {
    client?.close()
  } catch {
    // 幂等吞错
  }
  if (child !== undefined && child.exitCode === null && !child.killed) {
    try {
      child.kill('SIGTERM')
    } catch {
      // 已退出
    }
    const exited = await new Promise<boolean>(resolve => {
      const t = setTimeout(() => resolve(false), MCP_PROBE_CLEANUP_BUDGET_MS)
      child.once('exit', () => {
        clearTimeout(t)
        resolve(true)
      })
    })
    if (!exited && child.exitCode === null) {
      try {
        child.kill('SIGKILL')
      } catch {
        // 已退出
      }
    }
  }
}

/**
 * stdio 探活（只消费 plan 快照）：spawn（显式 cwd，shell:false）→
 * initialize 握手（协议版本与连接管理器同源 2026-07-28）→
 * notifications/initialized → 严格 tools/list → 状态映射 → 幂等回收。
 * 所有 await 共用同一绝对截止时间（不为每步重置）。
 */
export async function runProbeStdio(
  plan: McpProbePlan,
  opts: McpProbeRunOptions = {},
): Promise<McpProbeRunResult> {
  if (plan.transport.kind !== 'stdio') {
    return { status: 'failed' }
  }
  const t = plan.transport
  const budgetMs = opts.totalBudgetMs ?? MCP_PROBE_TOTAL_BUDGET_MS
  const start = performance.now()
  let deadlineFired = false
  const isDeadlineExceeded = (): boolean =>
    deadlineFired || performance.now() - start >= budgetMs
  const resources: ProbeResources = {}
  try {
    // spawn 即登记（finally 回收面；spawn error 经 client reportError 注入）
    const spawnStdio = opts.spawnStdio ?? spawnMcpStdioClient
    const spawned = spawnStdio({
      command: t.finalCommand ?? t.command,
      args: t.finalArgs ?? t.args,
      env: t.env,
      cwd: t.cwd,
    })
    resources.client = spawned.client
    resources.child = spawned.child
    // stderr 限量排空丢弃（服务 stderr 不外泄、防背压阻塞）
    spawned.stderr.resume()

    const withDeadline = async <T>(p: Promise<T>): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        return await Promise.race([
          p,
          new Promise<never>((_, reject) => {
            const ms = Math.max(0, budgetMs - (performance.now() - start))
            timer = setTimeout(() => {
              // Timer rounding can fire just before the fractional clock cutoff.
              deadlineFired = true
              reject(new Error('probe deadline'))
            }, ms)
          }),
        ])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    }

    // initialize 握手（协议版本/capabilities/clientInfo 与连接管理器同源）
    await withDeadline(
      spawned.client.request('initialize', {
        protocolVersion: '2026-07-28',
        capabilities: { elicitation: {}, roots: {} },
        clientInfo: { name: 'atlascode', version: '0.0.1' },
      }),
    )
    spawned.client.notify('notifications/initialized')

    // 严格列举（空数组 = 成功；不按 fetchToolsForClient 空结果判成功；
    // 挂起 request 由 deadline race 解除——close 前先结算，finally 回收）
    const listing = await listToolsStrict(spawned.client, isDeadlineExceeded, withDeadline)
    if (!listing.ok) {
      return {
        status: mapProbeError(new Error('tool listing failed'), isDeadlineExceeded),
      }
    }
    return { status: 'connected', tools: listing.tools }
  } catch (error) {
    return { status: mapProbeError(error, isDeadlineExceeded) }
  } finally {
    await cleanupResources(resources)
  }
}

/**
 * runOne 分发（契约 §6：除 connected 外 tools 必为 []；other 型前置通过
 * 后报未支持 = failed 不回退 stdio；remote 支 = W5 接线面）。
 */
export async function runProbeAgainstSnapshot(
  plan: McpProbePlan,
  opts: McpProbeRunOptions = {},
): Promise<McpProbeRunResult> {
  switch (plan.transport.kind) {
    case 'stdio':
      return runProbeStdio(plan, opts)
    case 'http':
    case 'sse': {
      // W5：远程隔离协议适配器（Streamable HTTP / 传统 SSE；redirect 禁
      // 跟随 + 跨源 endpoint 拒绝 + auth 挑战映射）
      const budgetMs = opts.totalBudgetMs ?? MCP_PROBE_TOTAL_BUDGET_MS
      const deadlineAt = performance.now() + budgetMs
      const remote = await runProbeRemote(plan, deadlineAt)
      return remote.status === 'connected'
        ? { status: 'connected', tools: remote.tools }
        : { status: remote.status }
    }
    case 'other':
      return { status: 'failed' }
  }
}

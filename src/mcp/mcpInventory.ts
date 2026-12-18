/**
 * mcp 域 — 面板清单面（W-MCPPANEL-1 0.1.151 候；W2）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD §5.3
 * 身份与版本的可复验定义：
 *   id = "i1." + hex(SHA256(canonical(["mcp-id-v1", exactName])))
 *   revision = "r1." + hex(HMAC-SHA256(K, canonical([
 *     "mcp-rev-v1", workspace, id, scope, enabled, effectiveTransport,
 *     relevantPolicy, applicableTrustOrNull])))
 *   - 两结果均 67 ASCII；ID 不绑 K（宿主重启换 K → 旧 id+revision = stale
 *     而非 unknown）
 *   - 规范化 = 字段明确投影 + 对象键递归按码元序排序 + argv 序保真 +
 *     等价缺省归一（missing args ≡ []）；不对 URL 路径/查询串重排
 *   - stdio 有效连接输入：原始命令/参数序/ATLAS_SHELL_PREFIX 现有转换
 *     （finalCommand/finalArgs）/实际传给 spawn 的 env（继承整个环境则
 *     全体入摘要）；不展开变量替换（headless 真实消费面无展开）
 *   - http/sse：实际 URL + 头名大小写归一 + 静态认证输入（oauth 配置
 *     字段 + headersHelper 名）；headersHelper 不运行（动态凭据面）
 *   - relevantPolicy = mcpPolicy projectMcpPolicyForServer 同核投影；
 *     applicableTrust = null（v1 无共享 workspace trust 机制）
 *   - 上限：服务 ≤ 256（超限内部失败不静默截断）；名 1–256 字符；行
 *     白名单投影 {id,name,scope,transport,revision,enabled}
 *   - 禁依赖 engine / 连接管理器 / 缓存；零 I/O（configs 由调用方传入）
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { ScopedMcpServerConfig } from './types'
import {
  projectMcpPolicyForServer,
  type McpPolicyInput,
  type McpPolicyProjection,
} from './mcpPolicy'

/** wire scope 封闭枚举（契约：local/policy/plugin 保留位）。 */
export type McpWireScope = 'user' | 'project' | 'local' | 'policy' | 'plugin'
/** wire transport 封闭枚举（契约）。 */
export type McpWireTransport = 'stdio' | 'http' | 'sse' | 'other'

export const MCP_INVENTORY_MAX_SERVERS = 256
export const MCP_INVENTORY_MAX_NAME_CHARS = 256
/** Web 宿主缓冲上限（128 KiB；超限清单内部失败，不静默截断）。 */
export const MCP_INVENTORY_MAX_RESPONSE_BYTES = 128 * 1024

// ── 规范化（S01 锚）─────────────────────────────────────────────────

/**
 * 规范 JSON 序列化：对象键递归按码元序排序；数组序保真；标量 JSON 逐字。
 * 输出 UTF-8（JSON.stringify 保持 unicode；序列化面双运行时确定性）。
 */
export function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`
  }
  if (value !== null && typeof value === 'object') {
    const rec = value as Record<string, unknown>
    const keys = Object.keys(rec).sort()
    return `{${keys
      .map(k => `${JSON.stringify(k)}:${canonicalize(rec[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

// ── 身份与版本 ──────────────────────────────────────────────────────

/** id = "i1." + hex(SHA256(canonical(["mcp-id-v1", exactName])))——不绑 K。 */
export function computeServerId(name: string): string {
  const digest = createHash('sha256')
    .update(canonicalize(['mcp-id-v1', name]), 'utf8')
    .digest('hex')
  return `i1.${digest}`
}

export interface McpRevisionFields {
  workspace: string
  id: string
  scope: McpWireScope
  enabled: boolean
  transport: Record<string, unknown>
  policy: McpPolicyProjection
  /** v1 无共享 trust 机制 → null（未来接入时投影其有效输入）。 */
  trust: Record<string, unknown> | null
}

/** revision = "r1." + hex(HMAC-SHA256(K, canonical([...])))——带密钥摘要。 */
export function computeRevision(key: Buffer, fields: McpRevisionFields): string {
  const payload = [
    'mcp-rev-v1',
    fields.workspace,
    fields.id,
    fields.scope,
    fields.enabled,
    fields.transport,
    fields.policy,
    fields.trust,
  ]
  const digest = createHmac('sha256', key)
    .update(canonicalize(payload), 'utf8')
    .digest('hex')
  return `r1.${digest}`
}

/** 等长字节恒时比较（SDD：长度先查，再 timingSafeEqual）。 */
export function sameRevision(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'))
}

// ── wire 映射（I02）─────────────────────────────────────────────────

/**
 * 内部发现 scope → wire scope（契约映射表：enterprise/managed → policy，
 * dynamic/claudeai → 省略（null，不产出行）；local 保留位原样；plugin 仅
 * 给明确插件来源（现无该来源）。
 */
export function mapWireScope(scope: string): McpWireScope | null {
  switch (scope) {
    case 'user':
      return 'user'
    case 'project':
      return 'project'
    case 'local':
      return 'local'
    case 'enterprise':
    case 'managed':
      return 'policy'
    case 'dynamic':
    case 'claudeai':
    default:
      return null
  }
}

/** 配置型 → wire transport（缺省 stdio；ws 等映射 other）。 */
export function mapWireTransport(config: ScopedMcpServerConfig): McpWireTransport {
  const t = (config as { type?: string }).type
  if (t === undefined || t === 'stdio') return 'stdio'
  if (t === 'http') return 'http'
  if (t === 'sse') return 'sse'
  return 'other'
}

// ── 有效连接输入投影（revision 摘要输入；SDD §5.2）───────────────────

function lowerCaseKeys(
  headers: Record<string, string> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(headers ?? {})) {
    out[k.toLowerCase()] = v
  }
  return out
}

function staticOauthProjection(
  oauth: unknown,
): Record<string, unknown> | null {
  if (typeof oauth !== 'object' || oauth === null) return null
  const o = oauth as Record<string, unknown>
  const out: Record<string, unknown> = {}
  if (typeof o.clientId === 'string') out.clientId = o.clientId
  if (typeof o.callbackPort === 'number') out.callbackPort = o.callbackPort
  if (typeof o.authServerMetadataUrl === 'string') {
    out.authServerMetadataUrl = o.authServerMetadataUrl
  }
  if (o.xaa !== undefined) out.xaa = o.xaa
  return out
}

/**
 * stdio 有效连接输入投影：原始命令/参数序/声明 env/继承环境全体/
 * ATLAS_SHELL_PREFIX 现有转换（与 mcpConnectionManager.connectStdio 同核：
 * finalCommand = prefix || command；finalArgs = prefix ? [joined] : args）。
 */
function projectStdioTransport(config: ScopedMcpServerConfig): Record<string, unknown> {
  const stdio = config as {
    command: string
    args?: string[]
    env?: Record<string, string>
  }
  const args = stdio.args ?? []
  const shellPrefix = process.env.ATLAS_SHELL_PREFIX
  return {
    kind: 'stdio',
    command: stdio.command,
    args,
    env: stdio.env ?? {},
    inheritedEnv: { ...process.env },
    shellPrefix:
      shellPrefix !== undefined
        ? {
            prefix: shellPrefix,
            finalCommand: shellPrefix,
            finalArgs: [[stdio.command, ...args].join(' ')],
          }
        : null,
  }
}

/** http/sse 有效连接输入投影（头名大小写归一；静态认证输入；helper 不运行）。 */
function projectRemoteTransport(config: ScopedMcpServerConfig): Record<string, unknown> {
  const remote = config as {
    type: string
    url: string
    headers?: Record<string, string>
    headersHelper?: string
    oauth?: unknown
  }
  return {
    kind: remote.type,
    url: remote.url,
    headers: lowerCaseKeys(remote.headers),
    headersHelper: remote.headersHelper ?? null,
    oauth: staticOauthProjection(remote.oauth),
  }
}

/** 有效连接输入投影（按配置型分发；other 型保 identity）。 */
export function projectTransportForDigest(
  config: ScopedMcpServerConfig,
): Record<string, unknown> {
  const t = (config as { type?: string }).type
  if (t === undefined || t === 'stdio') return projectStdioTransport(config)
  if (t === 'http' || t === 'sse') return projectRemoteTransport(config)
  const other = config as {
    url?: string
    headers?: Record<string, string>
    headersHelper?: string
  }
  return {
    kind: 'other',
    originalType: t ?? null,
    url: other.url ?? null,
    headers: lowerCaseKeys(other.headers),
    headersHelper: other.headersHelper ?? null,
  }
}

// ── 索引与行投影（I01/I03/I04）─────────────────────────────────────

export interface McpInventoryEntryInput {
  name: string
  scope: string
  enabled: boolean
  config: ScopedMcpServerConfig
  policy: McpPolicyInput | null
  workspace: string
}

export interface McpInventoryEntry {
  id: string
  name: string
  scope: McpWireScope
  transport: McpWireTransport
  enabled: boolean
  revision: string
  config: ScopedMcpServerConfig
  policy: McpPolicyProjection
  /** 工作区 realpath（0.1.151 W3 追加；本接口面 W-PROVIDERSETTINGS-1 补钉——
   * buildInventoryEntry 已产该字段而接口缺型，master 全仓 tsc 潜伏 2 红）。 */
  workspace: string
}

/** 单条目构建（revision 摘要输入全部来自快照投影；K 由调用方管理）。 */
export function buildInventoryEntry(
  input: McpInventoryEntryInput,
  key: Buffer,
): McpInventoryEntry | null {
  const scope = mapWireScope(input.scope)
  if (scope === null) return null // dynamic/claudeai 省略（契约映射表）
  const id = computeServerId(input.name)
  const policy = projectMcpPolicyForServer(input.name, input.config, input.policy)
  const revision = computeRevision(key, {
    workspace: input.workspace,
    id,
    scope,
    enabled: input.enabled,
    transport: projectTransportForDigest(input.config),
    policy,
    trust: null,
  })
  return {
    id,
    name: input.name,
    scope,
    transport: mapWireTransport(input.config),
    enabled: input.enabled,
    revision,
    config: input.config,
    policy,
    // W-PROVIDERSETTINGS-1 补钉（0.1.152 候）：0.1.151 W3 workspace 追加仅入
    // revision 摘要面（McpRevisionFields），条目本体漏带 → mcpProbe 读
    // entry.workspace 运行时 undefined（cwd 语义缺失）+ 接口缺型 tsc 2 红。
    workspace: input.workspace,
  }
}

/**
 * 有效清单索引（id → entry）。id 碰撞（异名同 id——SHA256 碰撞面）=
 * 内部失败，禁止覆盖（SDD §5.3）。服务数 > 256 → 内部失败（不静默截断）。
 */
export function buildInventoryIndex(
  configs: Record<string, ScopedMcpServerConfig>,
  policy: McpPolicyInput | null,
  workspace: string,
  key: Buffer,
): Map<string, McpInventoryEntry> {
  const names = Object.keys(configs)
  if (names.length > MCP_INVENTORY_MAX_SERVERS) {
    throw new Error(
      `mcp inventory exceeds ${MCP_INVENTORY_MAX_SERVERS} servers (${names.length})`,
    )
  }
  const index = new Map<string, McpInventoryEntry>()
  for (const name of names) {
    const entry = buildInventoryEntry(
      { name, scope: configs[name]!.scope, enabled: true, config: configs[name]!, policy, workspace },
      key,
    )
    if (entry === null) continue
    const existing = index.get(entry.id)
    if (existing !== undefined && existing.name !== entry.name) {
      throw new Error(`mcp inventory id collision (${existing.name} / ${entry.name})`)
    }
    index.set(entry.id, entry)
  }
  return index
}

/** wire 行（白名单投影；enabled 恒 true = v1 有效声明语义）。 */
export interface McpInventoryRow {
  id: string
  name: string
  scope: McpWireScope
  transport: McpWireTransport
  revision: string
  enabled: boolean
}

/** 控制字符（含 DEL）——不可信名拒出（SDD §3 名称按不可信文本处理）。 */
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/

/**
 * 行投影：白名单恰 6 字段；控制字符名 / 超长名（>256）行省略（脱敏拒出，
 * 不截断不转义泄漏）；按 id 排序保输出确定性。
 */
export function projectInventoryRows(
  index: Map<string, McpInventoryEntry>,
): McpInventoryRow[] {
  const rows: McpInventoryRow[] = []
  for (const entry of index.values()) {
    if (entry.name.length === 0 || entry.name.length > MCP_INVENTORY_MAX_NAME_CHARS) {
      continue
    }
    if (CONTROL_CHARS_RE.test(entry.name)) continue
    rows.push({
      id: entry.id,
      name: entry.name,
      scope: entry.scope,
      transport: entry.transport,
      revision: entry.revision,
      enabled: entry.enabled,
    })
  }
  rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return rows
}

/** 响应体（契约样形：{"schemaVersion":1,"servers":[...]}）。 */
export function projectInventoryResponse(rows: McpInventoryRow[]): {
  schemaVersion: number
  servers: McpInventoryRow[]
} {
  return { schemaVersion: 1, servers: rows }
}

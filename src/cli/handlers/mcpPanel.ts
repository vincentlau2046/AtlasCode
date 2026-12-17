/* eslint-disable custom-rules/no-process-exit -- W-MCPPANEL-1（0.1.151 候）：exit 0/1/2 = 契约退出语义本体（对齐 modelsResolve 同登记形） */
/**
 * `atlas mcp inventory` / `atlas mcp probe` handler（W-MCPPANEL-1 工单 v1.1；
 * 契约锚 docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD 交接版 1.0）
 *
 * 双独立命令（headless 缝位接通——bin 壳早分发 cli.ts models resolve 形，
 * 零 bootstrap：不触 getCoreDependencies 8 域装配 / hooks / 权限 / 登录）：
 *   atlas mcp inventory --json --schema-version 1
 *   atlas mcp probe --server-id <id> --revision <rev> --json --schema-version 1
 *
 * Exit 语义（契约逐字）：
 *   0 = 合法协议响应（stdout 恰一 UTF-8 JSON 对象 + newline）
 *   2 = 参数或版本错（stdout 恒空）
 *   1 = 内部失败（缺钥 / settings·策略读失败 / 连接失败映射面；stdout 恒空）
 * stderr 仅单行固定错误码（宿主不透传浏览器）。
 *
 * 红线（契约 §redaction）：不输出 endpoint/command/args/headers/env/凭据/
 * 原始配置/错误栈/工具描述之外的白名单字段；inventory 零连接零 spawn 零
 * hook 零配置写；probe 判定顺序 denied→stale→timeout→auth_required→
 * failed→connected（四前置拒绝零进程零连接）；禁批量探测；不导入 TUI
 * disabledMcpServers。
 *
 * fail-closed（SDD §5.2）：settings/策略来源读取失败不得伪装为未配置而
 * 放行——无法判定时内部失败（exit 1）零连接。
 *
 * 域面：cli 域（engine 门面 + mcp 门面 import；零 tui / atlascode 反向依赖，
 * boundaries 同 modelsResolve handler 域纪律）。领域函数分体：
 *   inventory = src/mcp/mcpInventory.ts（W2）
 *   probe     = src/mcp/mcpProbe.ts（W3/W4）
 */

import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import {
  buildMcpServerConfigs,
  getMcpDiscoveryInput,
  getMcpPolicyFromSettings,
  getMcpPolicyInput,
  type McpPolicyInput,
  type ScopedMcpServerConfig,
  // W-MCPPANEL-1 W2：清单领域面（buildInventoryIndex/投影/上限）
  buildInventoryIndex,
  projectInventoryRows,
  projectInventoryResponse,
  MCP_INVENTORY_MAX_RESPONSE_BYTES,
  // W-MCPPANEL-1 W3/W4：probe 前置判定 + runOne
  resolveProbeDecision,
  runProbeAgainstSnapshot,
} from '../../mcp'
import { getSettingsWithErrors } from '../../engine'
import {
  McpPanelKeyError,
  readMcpPanelKey,
} from '../mcpPanelKey'

/** wire schema 版本（契约 v1 封闭）。 */
export const MCP_PANEL_SCHEMA_VERSION = 1

export const MCP_PANEL_USAGE =
  'Usage: atlas mcp inventory --json --schema-version 1\n' +
  '       atlas mcp probe --server-id <id> --revision <rev> --json --schema-version 1\n'

/** id/revision 字符集（契约：1–128 ASCII，全串匹配，末尾换行不接受）。 */
const ID_REVISION_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/

export type McpPanelParsedArgs =
  | { kind: 'inventory' }
  | { kind: 'probe'; serverId: string; revision: string }
  | { kind: 'help' }

/** 参数错（bin 壳 dispatch 面捕获 → stderr + exit 2；解析层纯函数可测）。 */
export class McpPanelUsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'McpPanelUsageError'
  }
}

/**
 * bin 壳早分发 argv 手解析（models resolve parse 面同位；纯函数——错误以
 * 判别错抛出，进程出口由 dispatchMcpPanel 统一结算，保 C01「参数错误优先
 * 于缺钥」的层级序）。
 */
export function parseMcpPanelArgv(
  command: 'inventory' | 'probe',
  argv: string[],
): McpPanelParsedArgs {
  const args: {
    json: boolean
    schemaVersion?: string
    serverId?: string
    revision?: string
  } = { json: false }
  const seen = new Set<string>()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    const requireValue = (flag: string): string => {
      const v = argv[++i]
      if (v === undefined) {
        throw new McpPanelUsageError(`${flag} requires a value`)
      }
      return v
    }
    const once = (flag: string): void => {
      if (seen.has(flag)) {
        throw new McpPanelUsageError(`duplicate option '${flag}'`)
      }
      seen.add(flag)
    }
    switch (a) {
      case '-h':
      case '--help':
        return { kind: 'help' }
      case '--json':
        once('--json')
        args.json = true
        break
      case '--schema-version':
        once('--schema-version')
        args.schemaVersion = requireValue(a)
        break
      case '--server-id':
        if (command !== 'probe') {
          throw new McpPanelUsageError(`unknown argument '${a}'`)
        }
        once('--server-id')
        args.serverId = requireValue(a)
        break
      case '--revision':
        if (command !== 'probe') {
          throw new McpPanelUsageError(`unknown argument '${a}'`)
        }
        once('--revision')
        args.revision = requireValue(a)
        break
      default:
        throw new McpPanelUsageError(`unknown argument '${a}'`)
    }
  }
  if (!args.json) {
    throw new McpPanelUsageError("missing required flag '--json'")
  }
  if (args.schemaVersion !== String(MCP_PANEL_SCHEMA_VERSION)) {
    throw new McpPanelUsageError(
      `unsupported schema version '${args.schemaVersion ?? ''}' (supported: ${MCP_PANEL_SCHEMA_VERSION})`,
    )
  }
  if (command === 'probe') {
    if (args.serverId === undefined) {
      throw new McpPanelUsageError("missing required flag '--server-id'")
    }
    if (!ID_REVISION_RE.test(args.serverId)) {
      throw new McpPanelUsageError('invalid --server-id (1-128 chars [A-Za-z0-9][A-Za-z0-9._:-]*)')
    }
    if (args.revision === undefined) {
      throw new McpPanelUsageError("missing required flag '--revision'")
    }
    if (!ID_REVISION_RE.test(args.revision)) {
      throw new McpPanelUsageError('invalid --revision (1-128 chars [A-Za-z0-9][A-Za-z0-9._:-]*)')
    }
    return { kind: 'probe', serverId: args.serverId, revision: args.revision }
  }
  return { kind: 'inventory' }
}

// ── 输入快照读面（SDD §5.2 只解析一次：probe 进程内策略/摘要/连接绑定
// 同一份已解析数据；inventory 复用同一构造但零连接）───────────────────

export interface McpPanelInputs {
  configs: Record<string, ScopedMcpServerConfig>
  policy: McpPolicyInput
  /** workspace 规范物理路径（SDD §5.2：授权目录为基准的 realpath）。 */
  workspace: string
}

/**
 * 读一次有效发现输入 + 策略（组合根缺省发现形态 = getMcpDiscoveryInput()
 * 注入窗 ?? settings.mcpServers + cwd/.mcp.json；策略 = 注入窗 ?? merged
 * settings 面）。fail-closed：任何读取/解析失败上抛（handler 面 exit 1），
 * 不回落「未配置放行」。
 */
export async function readMcpPanelInputs(): Promise<McpPanelInputs> {
  const settings = getSettingsWithErrors().settings
  const discoveryInput =
    getMcpDiscoveryInput() ??
    ({
      settingsServers: (settings as { mcpServers?: Record<string, unknown> })?.mcpServers,
      projectMcpJsonPath: join(process.cwd(), '.mcp.json'),
    } as const)
  const configs = await buildMcpServerConfigs(discoveryInput)
  const policy: McpPolicyInput =
    getMcpPolicyInput() ?? getMcpPolicyFromSettings(settings)
  const workspace = await realpath(process.cwd())
  return { configs, policy, workspace }
}

// ── 进程出口结算（dispatch 面）───────────────────────────────────────

function panelUsageExit(message: string): never {
  process.stderr.write(`error: ${message}\n${MCP_PANEL_USAGE}`)
  process.exit(2)
}

function panelInternalExit(fixedCode: string): never {
  process.stderr.write(`error: mcp panel internal failure: ${fixedCode}\n`)
  process.exit(1)
}

/** probe 契约状态响应（恰一 JSON 对象 + newline；非 connected tools=[]）。 */
function writeProbeResponse(status: string, tools: string[] = []): never {
  const json = JSON.stringify({ schemaVersion: 1, status, tools }) + '\n'
  process.stdout.write(json)
  process.exit(0)
}

/**
 * bin 壳早分发入口（cli.ts models resolve 形同位）：argv 尾段 = 子命令 +
 * 选项。结算层级 = 参数错（exit 2）→ 密钥通道（exit 1）→ 输入读面
 * （exit 1，fail-closed）→ 领域面（inventory W2 / probe W3-W4 接线）。
 * 非 connected 出口 stdout 恒空；合法响应恰一 JSON 对象 + newline。
 */
export async function dispatchMcpPanel(argvTail: string[]): Promise<void> {
  const command = argvTail[0]
  if (command !== 'inventory' && command !== 'probe') {
    panelUsageExit(`unknown mcp panel command '${String(command)}'`)
  }
  let parsed: McpPanelParsedArgs
  try {
    parsed = parseMcpPanelArgv(command, argvTail.slice(1))
  } catch (error) {
    if (error instanceof McpPanelUsageError) {
      panelUsageExit(error.message)
    }
    throw error
  }
  if (parsed.kind === 'help') {
    process.stdout.write(MCP_PANEL_USAGE)
    process.exit(0)
  }

  // ── 密钥通道（参数合法后读 fd 3；缺钥/协议违约 = exit 1 stdout 空）──
  let key: Buffer
  try {
    key = await readMcpPanelKey()
  } catch (error) {
    panelInternalExit(
      `key channel (${error instanceof McpPanelKeyError ? error.code : 'unknown'})`,
    )
  }

  try {
    // ── 输入快照（fail-closed：读取失败 exit 1，零连接）──────────────
    let inputs: McpPanelInputs
    try {
      inputs = await readMcpPanelInputs()
    } catch {
      panelInternalExit('configuration read failed')
    }
    if (parsed.kind === 'inventory') {
      // W2：纯配置面枚举（零连接零 spawn 零 hook；只读快照）。
      // 索引构建（上限/ID 碰撞）失败 = 内部失败 exit 1。
      const index = buildInventoryIndex(
        inputs.configs,
        inputs.policy,
        inputs.workspace,
        key,
      )
      const response = projectInventoryResponse(projectInventoryRows(index))
      const json = JSON.stringify(response) + '\n'
      // 写前 UTF-8 字节检查（含换行；超限内部失败不静默截断）
      if (Buffer.byteLength(json, 'utf8') > MCP_INVENTORY_MAX_RESPONSE_BYTES) {
        panelInternalExit('inventory response exceeds output limit')
      }
      process.stdout.write(json)
      process.exit(0)
    }
    // probe 前置判定（denied 优先于 stale；四前置拒绝零进程零连接）→
    // ready 支 runOne（只消费快照 plan）→ 契约状态响应 rc 0
    const index = buildInventoryIndex(
      inputs.configs,
      inputs.policy,
      inputs.workspace,
      key,
    )
    const entry = index.get(parsed.kind === 'probe' ? parsed.serverId : '')
    const decision = resolveProbeDecision({
      entry,
      key,
      providedRevision: parsed.kind === 'probe' ? parsed.revision : '',
      policyInput: inputs.policy,
    })
    if (decision.status !== 'ready') {
      writeProbeResponse(decision.status)
    }
    const run = await runProbeAgainstSnapshot(decision.plan)
    writeProbeResponse(
      run.status,
      run.status === 'connected' ? run.tools : [],
    )
  } finally {
    // 密钥擦除（SDD §4.1：摘要完成后 finally 擦除本地 Buffer；K 不留驻）
    key.fill(0)
  }
}

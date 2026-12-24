/**
 * usageCore — `atlas usage --json --version-contract 1 [--session-id]` 命令核
 * （W48-CX CX0c，工单 @02e1ede5 §1；SDD @96eb0cad §CX0c）。
 *
 * 契约（SDD 冻结面）：source:'session_costs' + estimated:true + session_id；
 * 数据源 = 全局配置 projects[projectKey] 的 last* 存储面（tui cost-tracker
 * getStoredSessionCosts 同源数据——DEP-3 处置 = **自建 manifest-only reader**
 *（kernel getGlobalClaudeFile + resolveProjectConfigKey，cli/permissions-
 * CapabilitiesCore 先例），禁 cli→tui import（SDD CX0c 明令 + 裁定①同形）。
 * 查询失败 → null 字段**非零**（不伪造）。
 */
import { readFileSync } from 'node:fs'

import { getGlobalClaudeFile } from '../../kernel/utils/env.js'
import { resolveProjectConfigKey } from '../../kernel/utils/configWriteCore.js'

export const USAGE_VERSION = '1'

export type UsageReceipt = {
  v: 1
  input_tokens: number | null
  output_tokens: number | null
  cache_read_tokens: number | null
  cost_usd: number | null
  estimated: true
  source: 'session_costs'
  session_id: string
}

export type UsageOutcome =
  | { ok: true; receipt: UsageReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

export type ParsedUsageArgs =
  | { ok: true; sessionId?: string }
  | { ok: false; reason: string }

export function parseUsageArgs(argv: string[]): ParsedUsageArgs {
  let sessionId: string | undefined
  let sawJson = false
  let contract: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--json') {
      sawJson = true
      continue
    }
    if (a === '--version-contract' || a.startsWith('--version-contract=')) {
      contract = a === '--version-contract' ? argv[++i] : a.slice('--version-contract='.length)
      continue
    }
    if (a === '--session-id' || a.startsWith('--session-id=')) {
      const v = a === '--session-id' ? argv[++i] : a.slice('--session-id='.length)
      if (v === undefined) return { ok: false, reason: 'missing --session-id value' }
      sessionId = v
      continue
    }
    return { ok: false, reason: `unexpected argument ${a}` }
  }
  if (!sawJson) return { ok: false, reason: 'missing --json' }
  if (contract !== USAGE_VERSION) return { ok: false, reason: 'missing or unsupported --version-contract' }
  return { ok: true, ...(sessionId !== undefined ? { sessionId } : {}) }
}

/** 存储面投影输入（lastModelUsage 字段名 = tui ProjectConfig 存储形）。 */
export type StoredCosts = {
  lastSessionId?: string
  lastCost?: number
  lastModelUsage?: Record<
    string,
    {
      inputTokens: number
      outputTokens: number
      cacheReadInputTokens: number
      cacheCreationInputTokens: number
      webSearchRequests: number
    }
  >
}

export type UsageDeps = {
  /** 测试注入（缺省 = 自建 reader：getGlobalClaudeFile + resolveProjectConfigKey）。 */
  readProjectCosts?: (projectKey: string) => Promise<StoredCosts | null>
  /** 测试注入（全局配置文件路径覆盖——缺省 getGlobalClaudeFile()）。 */
  configPath?: string
  /** 测试注入（project key 覆盖——缺省 resolveProjectConfigKey(process.cwd())）。 */
  projectKey?: string
}

const NULL_RECEIPT = {
  input_tokens: null,
  output_tokens: null,
  cache_read_tokens: null,
  cost_usd: null,
} as const

/** 自建 manifest-only reader（全局配置 JSON projects[key] 直读——零 tui import）。 */
export async function readProjectCostsDefault(
  configPath: string,
  projectKey: string,
): Promise<StoredCosts | null> {
  let raw: string
  try {
    raw = readFileSync(configPath, 'utf8')
  } catch {
    return null // 配置缺失 → null 字段（不伪造）
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null // 损坏配置 → null 字段
  }
  const projects = (parsed as { projects?: Record<string, unknown> })?.projects
  const pc = projects?.[projectKey]
  if (pc === undefined || pc === null || typeof pc !== 'object') return null
  const o = pc as Record<string, unknown>
  return {
    ...(typeof o.lastSessionId === 'string' ? { lastSessionId: o.lastSessionId } : {}),
    ...(typeof o.lastCost === 'number' ? { lastCost: o.lastCost } : {}),
    ...(o.lastModelUsage !== undefined && o.lastModelUsage !== null && typeof o.lastModelUsage === 'object'
      ? { lastModelUsage: o.lastModelUsage as StoredCosts['lastModelUsage'] }
      : {}),
  }
}

/** usage 读核（session_costs 投影——匹配求和，不匹配/失败 = null 字段）。 */
export async function runUsage(
  args: { sessionId?: string },
  deps: UsageDeps = {},
): Promise<UsageOutcome> {
  const sessionId = args.sessionId
  let stored: StoredCosts | null
  try {
    stored =
      deps.readProjectCosts !== undefined
        ? await deps.readProjectCosts(deps.projectKey ?? '')
        : await readProjectCostsDefault(
            deps.configPath ?? getGlobalClaudeFile(),
            deps.projectKey ?? resolveProjectConfigKey(process.cwd()),
          )
  } catch {
    stored = null // 查询失败 → null 字段（非零）
  }
  const match =
    stored !== null && sessionId !== undefined && stored.lastSessionId === sessionId
  const receipt: UsageReceipt = {
    v: 1,
    ...(match && stored?.lastModelUsage !== undefined
      ? sumModelUsage(stored.lastModelUsage)
      : NULL_RECEIPT),
    cost_usd: match && typeof stored?.lastCost === 'number' ? stored.lastCost : null,
    estimated: true,
    source: 'session_costs',
    session_id: sessionId ?? '',
  }
  return { ok: true, receipt }
}

function sumModelUsage(mu: NonNullable<StoredCosts['lastModelUsage']>) {
  let input = 0
  let output = 0
  let cacheRead = 0
  for (const m of Object.values(mu)) {
    input += m.inputTokens ?? 0
    output += m.outputTokens ?? 0
    cacheRead += m.cacheReadInputTokens ?? 0
  }
  return { input_tokens: input, output_tokens: output, cache_read_tokens: cacheRead }
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportUsageOutcome(
  outcome: UsageOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.ok === true) {
    io.stdout(JSON.stringify(outcome.receipt))
    return 0
  }
  if (outcome.code === 'invalid_request') return 2
  io.stdout(JSON.stringify({ v: 1, error: outcome.code }))
  return 0
}

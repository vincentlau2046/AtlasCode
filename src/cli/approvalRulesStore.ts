/**
 * approvalRulesStore — Always 持久规则存储 wiring（W-APPROVALRULES-1 W4，
 * 0.1.156 候；cli 域内——permissions 纯核 approvalRules 的真实 fs/lock 注入）。
 *
 * 存储引擎定形（落钉）：单 JSON 文件 `<configHome>/approval-rules.json`
 * （configHome = shared getAtlasConfigHomeDir 同源镜像——ATLAS_CONFIG_DIR ??
 * homedir/getConfigDirName，W1b-ii trust 投影同款 mirror 登记）+
 * proper-lockfile（package.json dependencies 在案——打包验证证据面）对
 * configHome 目录互斥 + tmp+rename 原子写。
 *
 * 读面（list/match）无锁直读（单写者事务写保证原子可见性）；写面
 * （save/revoke）withLock 串行。
 */

import { join } from 'path'
import { homedir } from 'os'
import { getConfigDirName, getFsImplementation } from '../shared'
import {
  saveApprovalRule,
  revokeApprovalRule,
  listApprovalRules,
  matchApprovalRule,
  type ApprovalRuleStore,
  type ApprovalRuleStoreDeps,
  type SavedApprovalRule,
} from '../permissions'

export function getApprovalRulesStorePath(): string {
  const configHome =
    process.env.ATLAS_CONFIG_DIR ?? join(homedir(), getConfigDirName())
  return join(configHome, 'approval-rules.json')
}

function parseStore(raw: string): ApprovalRuleStore {
  const parsed = JSON.parse(raw) as Partial<ApprovalRuleStore>
  if (
    parsed.v !== 1 ||
    typeof parsed.revision !== 'number' ||
    !Array.isArray(parsed.rules)
  ) {
    throw new Error('malformed rule store')
  }
  return { v: 1, revision: parsed.revision, rules: parsed.rules }
}

/** 共享 deps 单例（进程级；第二进程经文件锁互斥——契约 §5「第二进程可调」）。 */
let cachedDeps: ApprovalRuleStoreDeps | undefined

export function getApprovalRuleStoreDeps(): ApprovalRuleStoreDeps {
  if (cachedDeps !== undefined) return cachedDeps
  const fs = getFsImplementation()
  const storePath = getApprovalRulesStorePath()
  const dir = storePath.replace(/[/\\][^/\\]+$/, '')
  cachedDeps = {
    readStore: async () => {
      try {
        const raw = await fs.readFile(storePath, { encoding: 'utf8' })
        return parseStore(raw)
      } catch (e) {
        const code = (e as { code?: string }).code
        if (code === 'ENOENT') return null
        throw e
      }
    },
    writeStore: async (store) => {
      // 原子写：tmp + rename（同目录保证同文件系统）。FsOperations 无
      // async rename 成员——node:fs/promises 直用（async，lint 合规；
      // 登记面：rename face 缺席为 shared FsOperations 加法候选）。
      const fsp = await import('node:fs/promises')
      const tmp = `${storePath}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      await fsp.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8')
      await fsp.rename(tmp, storePath)
    },
    withLock: async <T,>(fn: () => Promise<T>): Promise<T> => {
      // proper-lockfile 对 configHome 目录互斥（package.json dependencies
      // 在案——打包验证证据）。锁失败重试后 → 抛（storage_error 上层映射）。
      const { default: lockfile } = await import('proper-lockfile')
      const release = await lockfile.lock(dir, {
        retries: { retries: 5, minTimeout: 50, maxTimeout: 500 },
      })
      try {
        return await fn()
      } finally {
        await release()
      }
    },
    now: () => new Date(),
  }
  return cachedDeps
}

/** 测试复位（deps 单例重置——注入面）。 */
export function resetApprovalRuleStoreDepsForTests(
  deps: ApprovalRuleStoreDeps | undefined,
): void {
  cachedDeps = deps
}

export {
  saveApprovalRule,
  revokeApprovalRule,
  listApprovalRules,
  matchApprovalRule,
  type ApprovalRuleStore,
  type SavedApprovalRule,
}

// ── W4：Always 候选组装 / pending / decide_and_save / 持久规则匹配 ─────────

import { randomUUID } from 'crypto'
import { computeWorkspaceId } from '../permissions'

/** 候选有效期（契约 §3：候选过期与持久规则寿命分开；落钉定形 = 10 min）。 */
export const RULE_OFFER_TTL_MS = 10 * 60 * 1000

export type PendingRuleOffer = {
  offer_id: string
  tool_name: string
  /** 全量规范化参数（保存时固化——匹配逐字 deep-equal 底座）。 */
  params: Record<string, unknown>
  scopes: ReadonlyArray<'session' | 'workspace'>
  expires_at: number
  revision: number
  workspace_id: string
  session_id: string
  consumed: boolean
}

/** 进程内存 pending（落钉 C 定形：重启即失效——decide 引用未知 offer_id
 * → error 'expired'；冻结契约 §8）。 */
const pendingOffers = new Map<string, PendingRuleOffer>()

/** W4 测试复位（pending 清空）。 */
export function resetPendingRuleOffersForTests(): void {
  pendingOffers.clear()
}

/** W4 测试注入口（TTL 过期腿直注过期 pending；生产面零调用）。 */
export function registerPendingRuleOfferForTests(offer: PendingRuleOffer): void {
  pendingOffers.set(offer.offer_id, offer)
}

/** W5 result 查询面：按 operation_id 记录最近一次规则保存结果。 */
const lastResults = new Map<
  string,
  { status: 'committed' | 'failed'; error?: string; rule_id?: string; revision?: number }
>()

export function recordLastRuleResult(
  operationId: string,
  result: { status: 'committed' | 'failed'; error?: string; rule_id?: string; revision?: number },
): void {
  lastResults.set(operationId, result)
}

export function getLastRuleResult(operationId: string):
  | { status: 'committed' | 'failed'; error?: string; rule_id?: string; revision?: number }
  | undefined {
  return lastResults.get(operationId)
}

/** W5 测试复位（result 记录清空）。 */
export function resetLastRuleResultsForTests(): void {
  lastResults.clear()
}

/**
 * 候选合格面（冻结契约 §4）：v1 = WebSearch 逐字参数；trust 注册 MCP 只读
 * 具名工具面 = W6 联调 seam（当前返回 false——保守不放宽）。
 */
export function isRuleOfferEligibleTool(toolName: string): boolean {
  return toolName === 'WebSearch'
}

/**
 * 候选组装（仅 default 模式普通可记忆 ask；print.ts 在 approval_request
 * 前调用）。组装即登记 pending（绑定工具身份 + 全量参数 + revision +
 * 有效期 + workspace/session）。
 */
export async function assembleRuleOffer(input: {
  toolName: string
  toolInput: Record<string, unknown>
  sessionId: string
}): Promise<
  | {
      offer_id: string
      preview: string
      scopes: ReadonlyArray<'session' | 'workspace'>
      expires_at: string
      revision: number
    }
  | undefined
> {
  if (!isRuleOfferEligibleTool(input.toolName)) return undefined
  const deps = getApprovalRuleStoreDeps()
  const store = (await deps.readStore()) ?? {
    v: 1 as const,
    revision: 0,
    rules: [],
  }
  const workspaceId = computeWorkspaceId(process.cwd())
  const offer: PendingRuleOffer = {
    offer_id: randomUUID(),
    tool_name: input.toolName,
    params: input.toolInput,
    scopes: ['session', 'workspace'],
    expires_at: Date.now() + RULE_OFFER_TTL_MS,
    revision: store.revision,
    workspace_id: workspaceId,
    session_id: input.sessionId,
    consumed: false,
  }
  pendingOffers.set(offer.offer_id, offer)
  return {
    offer_id: offer.offer_id,
    // 预览 = 引擎生成安全投影（契约 §2：display_name engine 生成；禁原始
    // 敏感参数——digest 白名单同源纪律）。
    preview: `仅允许 ${input.toolName} 参数逐字匹配（候选 10 分钟内有效）`,
    scopes: offer.scopes,
    expires_at: new Date(offer.expires_at).toISOString(),
    revision: offer.revision,
  }
}

/**
 * decide_and_save 处理面（approvalChannel dep 注入；print.ts 传引用）。
 * 校验链：offer 存在（落钉 C：未知 = expired）→ 未消费（already_consumed）
 * → 未过期（expired）→ 绑定一致（operation 无关——offer 即绑定面）→
 * scope ∈ offer.scopes（scope_denied）→ 事务保存（stale/storage_error）。
 */
export async function handleDecideAndSave(req: {
  approvalId: string
  operationId: string
  offerId: string
  scope: 'session' | 'workspace'
  expectedRevision: number
}): Promise<
  | { ok: true; ruleId: string; revision: number }
  | {
      ok: false
      errorCode:
        | 'invalid_request'
        | 'scope_denied'
        | 'expired'
        | 'cancelled'
        | 'already_consumed'
        | 'stale'
        | 'policy_denied'
        | 'storage_error'
    }
> {
  const offer = pendingOffers.get(req.offerId)
  if (offer === undefined) {
    recordLastRuleResult(req.operationId, {
      status: 'failed',
      error: 'expired',
    })
    return { ok: false, errorCode: 'expired' }
  }
  if (offer.consumed) {
    recordLastRuleResult(req.operationId, {
      status: 'failed',
      error: 'already_consumed',
    })
    return { ok: false, errorCode: 'already_consumed' }
  }
  if (Date.now() > offer.expires_at) {
    offer.consumed = true
    recordLastRuleResult(req.operationId, {
      status: 'failed',
      error: 'expired',
    })
    return { ok: false, errorCode: 'expired' }
  }
  if (!offer.scopes.includes(req.scope)) {
    recordLastRuleResult(req.operationId, {
      status: 'failed',
      error: 'scope_denied',
    })
    return { ok: false, errorCode: 'scope_denied' }
  }
  const result = await saveApprovalRule(getApprovalRuleStoreDeps(), {
    // 引擎生成窄规则唯一来源（契约 §2）：display_name 引擎生成，客户端
    // 禁提交规则文本/替换参数——params 从 pending 固化，非客户端面。
    display_name: `仅允许 ${offer.tool_name} 参数逐字匹配`,
    tool_name: offer.tool_name,
    params: offer.params,
    scope: req.scope,
    workspace_id: offer.workspace_id,
    session_id: offer.session_id,
    expected_revision: req.expectedRevision,
  })
  offer.consumed = true
  if (result.status === 'committed') {
    recordLastRuleResult(req.operationId, {
      status: 'committed',
      rule_id: result.rule.rule_id,
      revision: result.revision,
    })
    return { ok: true, ruleId: result.rule.rule_id, revision: result.revision }
  }
  const errorCode =
    result.status === 'stale'
      ? ('stale' as const)
      : ('storage_error' as const)
  recordLastRuleResult(req.operationId, {
    status: 'failed',
    error: errorCode,
    ...(result.status === 'stale' ? { revision: result.revision } : {}),
  })
  return { ok: false, errorCode }
}

/** 持久规则匹配（checkPermission ask 前置腿；命中 = 窄自动放行）。 */
export async function matchSavedRuleForCall(input: {
  toolName: string
  toolInput: Record<string, unknown>
  sessionId: string
}): Promise<SavedApprovalRule | undefined> {
  const deps = getApprovalRuleStoreDeps()
  const store = (await deps.readStore()) ?? {
    v: 1 as const,
    revision: 0,
    rules: [],
  }
  return (
    matchApprovalRule(store.rules, {
      toolName: input.toolName,
      input: input.toolInput,
      workspaceId: computeWorkspaceId(process.cwd()),
      sessionId: input.sessionId,
    }) ?? undefined
  )
}

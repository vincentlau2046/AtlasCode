/**
 * role-based 模型配置层 — 从旧仓 modelprovider/roles.ts 迁入
 *
 * 三角色（premium/fast/small），每角色可指向不同 OpenAI-protocol provider。
 * 依赖倒置：只通过 EndpointConfigSource 端口读配置（settings-adapter 在域外）。
 * 组合根经 setEndpointConfigSource() 覆盖（注入窗口）。
 *
 * 斩断：旧仓 `from '../../config/settings-adapter.js'` → 域内默认 stub
 * （返回空配置，组合根注入真实 adapter）。
 */

import type { EndpointConfigSource } from './ports/endpointConfig'

// ── EndpointConfigSource 注入窗口（旧仓 roles.ts:24-37）──────────────
let activeSource: EndpointConfigSource | undefined
let sourceOverridden = false

/** 组合根注入真实 EndpointConfigSource（settings-adapter）。 */
export function setEndpointConfigSource(source: EndpointConfigSource): void {
  activeSource = source
  sourceOverridden = true
}

/**
 * 测试复位（teardown 用，§8.29 S-3d）：清掉注入源，恢复未注入空 stub 态。
 * 镜像 resetModelProviderForTesting（跨 case 场景：settings 面注入后回归裸态
 * 断言——无 reset 则模块态 activeSource 泄漏跨 case）。
 */
export function resetEndpointConfigSource(): void {
  activeSource = undefined
  sourceOverridden = false
}

/** 供 capabilities.ts 读取当前 EndpointConfigSource。 */
export function getEndpointConfigSource(): EndpointConfigSource {
  if (!sourceOverridden) {
    // 未注入时用空 stub（组合根注入前 / 测试场景）
    activeSource ??= emptyEndpointConfigSource
  }
  return activeSource!
}

/** 空适配器（未注入时兜底，所有查询返回空/undefined）。 */
const emptyEndpointConfigSource: EndpointConfigSource = {
  getRoleSetting: () => ({}),
  getProviders: () => ({}),
  getGlobalApiKey: () => undefined,
}

// ── 角色定义 ──────────────────────────────────────────────────────────

export type ModelRole = 'premium' | 'fast' | 'small'
export const MODEL_ROLES: readonly ModelRole[] = ['premium', 'fast', 'small'] as const

export type RoleProvider = 'openai' | 'default'

/**
 * 去 IFF 化（M5 档2）：旧 settings/env 可能含 provider 值 'iff'（pre-去 IFF 命名）。
 * 读取时经 normalizeProvider 归一到 'default'（保留 'openai' 及未知值透传）。
 * 旧用户 ~/.atlas/settings.json 的 providers['iff'] + 'iff/<model>' ref 经
 * resolveModel 的 raw string lookup 仍可解析（本 map 只影响 config 面展示值）。
 */
const LEGACY_PROVIDER_MAP: Record<string, RoleProvider> = { iff: 'default' }

/** 归一 provider 值：旧 'iff' → 'default'，其余透传（未设 → undefined）。 */
function normalizeProvider(p: string | undefined): RoleProvider | undefined {
  if (p === undefined) return undefined
  return LEGACY_PROVIDER_MAP[p] ?? (p as RoleProvider)
}

export interface RoleModelConfig {
  provider: RoleProvider
  model?: string
  baseURL?: string
  apiKey?: string
}

/**
 * Get the fully-resolved configuration for a model role.
 * TWO SOURCES for the API key: env (per-role) → settings (per-role)。
 *
 * 0.1.70 H-1（de-ant 根除，用户 2026-10-14 裁定「fallback ant 彻底删除，
 * 走 modelProvider openai 路径，保持架构一致性」）：全局 apiKey 回落
 * （getGlobalApiKey → 旧仓 keychain anthropic claude.ai OAuth token →
 * api.anthropic.com 403 "not enough quota to pre-consume" 根因链）**断链**——
 * per-role apiKey 缺失 = undefined 显形，由 chat 面 resolveModel(ref).apiKey
 * （settings providers 表 per-provider apiKey）兜底 = 纯 settings.json 链，
 * 零 anthropic OAuth 回落。headless --bare OPENAI_API_KEY env 路径保留
 * （非 anthropic 面，Main 定项③）。
 */
export function getRoleConfig(role: ModelRole): RoleModelConfig {
  const roleKey = role.toUpperCase()
  const envModel = process.env['ATLAS_' + roleKey + '_MODEL']
  const envProvider = process.env['ATLAS_' + roleKey + '_PROVIDER'] as RoleProvider | undefined
  const envBaseUrl = process.env['ATLAS_' + roleKey + '_BASE_URL']
  const envApiKey = process.env['ATLAS_' + roleKey + '_API_KEY']

  const roleSetting: any = getEndpointConfigSource().getRoleSetting(role)

  const provider: RoleProvider = normalizeProvider(envProvider) ?? normalizeProvider(roleSetting.provider as string | undefined) ?? 'openai'
  const model: string | undefined = envModel ?? roleSetting.model
  const baseURL: string | undefined = envBaseUrl ?? roleSetting.baseURL

  // H-1：env (per-role) → settings (per-role) 两源链，无全局回落（见头注）。
  const apiKey: string | undefined = envApiKey ?? roleSetting.apiKey

  return { provider, model, baseURL, apiKey }
}

/** Convenience: the model ID a role currently resolves to. */
export function getRoleModel(role: ModelRole): string | undefined {
  const direct = getRoleConfig(role).model
  if (direct !== undefined) return direct
  const refs = getRoleModels(role)
  if (refs.length > 0) {
    return resolveModel(refs[0])?.modelId
  }
  return undefined
}

// ── P4 Provider 解耦 ─────────────────────────────────────────────────

export interface ResolvedModel {
  provider: string
  modelId: string
  modelRef: string
  name?: string
  baseURL?: string
  apiKey?: string
  api?: string
  contextWindow: number
  maxTokens: number
}

// C 桶 ③ S-E2d：swarm inProcessRunner 压缩支消费（AutoCompactDeps.contextWindow
// 缺省面）→ 扩导出（原模块私有；漂移防：单一事实源本处）。
export const HARD_DEFAULT_CONTEXT_WINDOW = 262144
const HARD_DEFAULT_MAX_TOKENS = 32768

/**
 * The ordered list of "provider/model-id" references for a role, in
 * horizontal-fallback order. Reads settings.providers + settings.modelRoles.<role>.models.
 */
export function getRoleModels(
  role: ModelRole,
  sessionModel?: string,
  fallbackModel?: string,
): string[] {
  const roleKey = role.toUpperCase()
  const envModel = process.env['ATLAS_' + roleKey + '_MODEL']
  const providers: any = getEndpointConfigSource().getProviders()
  const roleSetting: any = getEndpointConfigSource().getRoleSetting(role)

  // 0.1.70 H-2（de-ant 核验守卫，零行为变更）：normalizeRef = 纯 settings
  // providers 表前缀查（裸 model id → 持该 id 的 providers 表项加前缀；未知 ref
  // 原样透传 → resolveModel undefined → chat "unknown provider" 显形）。零
  // anthropic default provider 注入——池内 ref 全部来自用户 settings.json。
  const normalizeRef = (ref: string): string =>
    normalizeModelRefWithProviders(ref, providers)

  // issue #3-1（0.1.123）：pool arm 同样过 normalizeRef —— 0.1.70 H-2 只覆盖了
  // sessionModel / env / fallbackModel 三个 arm，池条目原样透传导致裸 id 命中
  // resolveModel 的 provider 名支 → unknown_reference。判据（f4 triage）：
  // (a) 池条目命中 providers 表 model id → 加前缀；(b) 未知裸 id 原样透传
  // （失败语义不变）；(c) 其余三个 arm 与全部既有行为不变。
  const rolePool: string[] = (Array.isArray(roleSetting.models) ? roleSetting.models : []).map((m: any): string => {
    if (typeof m === 'string') return m
    return (m && typeof m === 'object' && m.model) ? String(m.model) : ''
  }).filter((r: string) => r.length > 0).map(normalizeRef)

  let refs: string[]
  if (sessionModel) {
    refs = [normalizeRef(sessionModel), ...rolePool]
  } else if (envModel) {
    refs = [normalizeRef(envModel)]
  } else {
    refs = rolePool
  }

  // D-5b（S-4，§8.73.2）：--fallback-model 追加为 role 池末位 fallback（最低优先
  // 级；已在池内则去重不重复）。无 fallbackModel = 原三态行为不变（2 参调用兼容）。
  if (fallbackModel) {
    const fb = normalizeRef(fallbackModel)
    if (!refs.includes(fb)) refs.push(fb)
  }
  return refs
}

/**
 * providers 表前缀查单源（W-ISS-C C1 格 1 抽取）：裸 model id → 持该 id 的
 * providers 表项加 `provider/` 前缀；带 `/` 或未知裸 id 原样透传。原为
 * getRoleModels 内闭包，resolveModelRefStrict 需同形前缀查（工单「单源不复制」
 * 条款）故提为模块级纯函数——行为逐字零变。
 */
export function normalizeModelRefWithProviders(
  ref: string,
  providers: Record<string, unknown>,
): string {
  if (ref.includes('/')) return ref
  for (const [pName, pCfg] of Object.entries(providers)) {
    const models: any[] = (pCfg as any).models || []
    if (models.some((m: any) => m?.id === ref)) return pName + '/' + ref
  }
  return ref
}

export type ModelRefStrictResolution =
  | { kind: 'provider'; model: ResolvedModel }
  | { kind: 'role'; role: ModelRole }
  | { kind: 'unconfigured-role'; role: ModelRole }
  | { kind: 'unknown' }

/**
 * W-ISS-C C1 格 1（#8①）：--model ref 严格解析（fail-fast 判别单源）。
 * 合法集（工单 + 审计别名合法集折入）= provider ref ∪ 角色别名：
 *  - provider ref：normalizeRef 同形前缀查后 resolveModel 命中（裸 id 命中
 *    providers 表的归一路径同此）；
 *  - 角色别名 {premium,fast,small}（help 明文广告面）：getRoleModel(alias)
 *    有配 → 'role'；角色未配 → 'unconfigured-role'（定向报错形，非 unknown）。
 *  - 其余 → 'unknown'。判别序 provider 在前（provider 与别名撞名时 provider
 *  ref 合法性并集语义优先，避免把合法 provider ref 误报为未配角色）。
 */
export function resolveModelRefStrict(ref: string): ModelRefStrictResolution {
  const providers = getEndpointConfigSource().getProviders()
  const model = resolveModel(normalizeModelRefWithProviders(ref, providers))
  if (model) return { kind: 'provider', model }
  if ((MODEL_ROLES as readonly string[]).includes(ref)) {
    const role = ref as ModelRole
    return getRoleModel(role) !== undefined
      ? { kind: 'role', role }
      : { kind: 'unconfigured-role', role }
  }
  return { kind: 'unknown' }
}

/**
 * W-ISS-C C1 格 2（#8②/#12）：settings.defaultRole 读面——∈ 三角色校验；
 * 未设或非法 = 'premium'（headless 既有缺省，零回归锚 §5-2）。
 */
export function resolveDefaultRole(raw: unknown): ModelRole {
  return (MODEL_ROLES as readonly string[]).includes(raw as string)
    ? (raw as ModelRole)
    : 'premium'
}

/** Resolve a "provider/model-id" reference to a fully-resolved model. */
export function resolveModel(ref: string): ResolvedModel | undefined {
  const providers: any = getEndpointConfigSource().getProviders()
  const slash = ref.indexOf('/')
  const providerName = slash > 0 ? ref.slice(0, slash) : ref
  const modelId = slash > 0 ? ref.slice(slash + 1) : ref
  const provider: any = providers[providerName]
  if (!provider) return undefined
  const models: any[] = provider.models || []
  const entry: any = models.find((m: any) => m?.id === modelId) || null
  return {
    provider: providerName,
    modelId,
    modelRef: ref,
    name: entry?.name,
    baseURL: provider.baseURL,
    apiKey: provider.apiKey,
    api: provider.api,
    contextWindow: entry?.contextWindow ?? provider.defaultContextWindow ?? HARD_DEFAULT_CONTEXT_WINDOW,
    maxTokens: entry?.maxTokens ?? provider.defaultMaxTokens ?? HARD_DEFAULT_MAX_TOKENS,
  }
}

/** 归一化 model id（旧仓 model.ts:649，纯函数随迁）。 */
export function normalizeModelStringForAPI(model: string): string {
  return model.replace(/\[(1|2)m\]/gi, '')
}

/** Map a model id to its owning role. Falls back to 'small'. */
export function modelToRole(model: string): 'premium' | 'fast' | 'small' {
  const m = normalizeModelStringForAPI(model)
  if (getRoleModel('fast') === m) return 'fast'
  if (getRoleModel('premium') === m) return 'premium'
  return 'small'
}

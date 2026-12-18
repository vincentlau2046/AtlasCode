/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W1 — provider settings 协议核心（读面）。
 *
 * 契约锚：PR #44 docs/atlasweb-provider-settings-contract.md @00bda71a +
 * SDD v1.1 @070f560c（D1–D5 五裁决）+ 冻结 schema
 * docs/2026-12-18-provider-settings-schema-v1.md（W0 交付件，§2a 四冻结项
 * + 决策表落钉）。
 *
 * 职责（本文件 = 同核单源，read/update/test 三 handler 共用）：
 *   - canonical 稳定序列化（对象键递归排序 / 数组保序 / 缺失与 null 区分）
 *   - revision：`"ps1." + hex(HMAC-SHA-256(K, canonical))`，用途前缀域分离
 *     （purpose = 'atlascode-provider-settings-rev-v1'；MCP 面 mcp-* 前缀
 *     不共用——工单要点⑥）；恒定时间比较（等长先查 + timingSafeEqual）
 *   - 读快照：用户层声明投影（providers baseUrl 脱敏 §2a-1 + roles 三角色
 *     configuredRef/effectiveRef/source 视图）+ 损坏检测（D4：不可无损
 *     表达 → CorruptionError → handler exit 1 stdout 空，禁伪造空表）
 *   - revision 绑定面：providers 的 {baseURL 原值, api, apiKey 原值,
 *     models[].id 有序表} + modelRoles 全量角色设置 + defaultRole +
 *     availableModels（缺失 vs null 区分）——凭据轮换/隐藏端点变化必轮换；
 *     无关 TUI 元数据（容量/显示名等）不进绑定面（防跨进程假 conflict）
 *
 * 红线（契约）：零网络 / 零写入 / 零锁零临时件；不返回任何密钥值；
 * revision 不启用离线猜测（HMAC-SHA-256 keyed）。
 *
 * 域面：cli 域（allow 面：engine + modelprovider，S-C3/S-C4 同型先例）。
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { getInitialSettings } from '../engine'
import {
  MODEL_ROLES,
  envModelFor,
  getRoleConfig,
  getRoleModels,
  isRefDisclosable,
  layerOfSelection,
  normalizeModelRefWithProviders,
  resolveModel,
  type ModelRole,
} from '../modelprovider'

/** revision 用途前缀（域分离：与 MCP 面独立，工单要点⑥）。 */
export const PROVIDER_SETTINGS_REVISION_PURPOSE =
  'atlascode-provider-settings-rev-v1'

/** revision 不透明编码前缀（与 MCP 面 'r1.' 同形域分离）。 */
export const PROVIDER_SETTINGS_REVISION_PREFIX = 'ps1.'

/** 修复于冻结 schema §2：v1 仅支持 openai-completions（D5）。 */
export const PROVIDER_SETTINGS_SUPPORTED_PROTOCOL = 'openai-completions'

/** D4 损坏不可无损表达（read exit 1 stdout 空；handler 面映射）。 */
export class ProviderSettingsCorruptionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderSettingsCorruptionError'
  }
}

// ── canonical 稳定序列化 ───────────────────────────────────────────────
// 对象键递归码元序排序；数组保序；undefined 键省略、null 保留（缺失 vs
// 显式 null 可区分——SDD §4.1「区分缺失、空值及显式值」）。
export function canonicalizeStable(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalizeStable).join(',') + ']'
  }
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value)
    case 'number':
      return Number.isFinite(value) ? String(value) : 'null'
    case 'boolean':
      return value ? 'true' : 'false'
    case 'object': {
      const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      return (
        '{' +
        entries
          .map(([k, v]) => JSON.stringify(k) + ':' + canonicalizeStable(v))
          .join(',') +
        '}'
      )
    }
    default:
      // undefined / function / symbol → 省略（调用面已过滤顶层 undefined）
      return 'null'
  }
}

// ── revision ──────────────────────────────────────────────────────────

/** revision 绑定面投影（只取协议相关可编辑字段，见头注）。 */
interface RevisionBinding {
  providers?: Record<string, unknown>
  modelRoles?: Record<string, unknown>
  defaultRole?: unknown
  availableModels?: unknown
}

/** 从用户层 settings 提取 revision 绑定对象（providers 逐项投影协议字段）。 */
function revisionBindingFromUserSettings(
  userSettings: Record<string, unknown> | undefined,
): RevisionBinding {
  const rawProviders = userSettings?.['providers']
  const providers: Record<string, unknown> | undefined =
    rawProviders === undefined ? undefined : (rawProviders as Record<string, unknown>)
  const boundProviders: Record<string, unknown> | undefined =
    providers === undefined
      ? undefined
      : Object.fromEntries(
          Object.entries(providers).map(([id, cfg]) => {
            const c = (cfg ?? {}) as Record<string, unknown>
            const models = Array.isArray(c['models'])
              ? (c['models'] as unknown[]).map((m) =>
                  m && typeof m === 'object' ? (m as Record<string, unknown>)['id'] : undefined,
                )
              : c['models']
            return [
              id,
              {
                baseURL: c['baseURL'],
                api: c['api'],
                apiKey: c['apiKey'],
                models,
              },
            ]
          }),
        )
  return {
    providers: boundProviders,
    modelRoles: userSettings?.['modelRoles'] as Record<string, unknown> | undefined,
    defaultRole: userSettings?.['defaultRole'],
    availableModels: userSettings?.['availableModels'],
  }
}

/**
 * 计算 provider settings revision（宿主密钥 K 独占消费，调用方摘要后清零）。
 * 缺失与 null 区分：绑定对象键按 undefined 省略（canonicalizeStable）。
 */
export function computeProviderSettingsRevision(
  key: Buffer,
  userSettings: Record<string, unknown> | undefined,
): string {
  const binding = revisionBindingFromUserSettings(userSettings)
  const canonical = canonicalizeStable([PROVIDER_SETTINGS_REVISION_PURPOSE, binding])
  const mac = createHmac('sha256', key).update(canonical, 'utf8').digest('hex')
  return PROVIDER_SETTINGS_REVISION_PREFIX + mac
}

/** 恒定时间比较（合法等长值；长度先查防计时泄漏）。 */
export function sameRevision(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  if (a.length !== b.length) return false
  try {
    return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'))
  } catch {
    return false
  }
}

// ── URL 脱敏（§2a-1 / §4.1）────────────────────────────────────────────

/**
 * 可编辑 baseUrl 披露判定：http/https + 无 userinfo + 无 query + 无 fragment。
 * 其余（unsafe / 非 http(s) scheme / 非串）→ false（响应 baseUrl=null，
 * 原值保留于 revision 与 update 省略保留语义）。
 */
export function isEditableBaseUrl(url: unknown): boolean {
  if (typeof url !== 'string' || url.length === 0) return false
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
  if (parsed.username !== '' || parsed.password !== '') return false
  if (parsed.search !== '') return false
  if (parsed.hash !== '') return false
  return true
}

// ── 读快照（用户层声明投影）────────────────────────────────────────────

export interface ProviderSettingsProviderView {
  id: string
  baseUrl: string | null
  protocol: string | null
  models: string[]
  hasKey: boolean
  /** 原始 baseURL（unsafe 原值；仅本进程内存面，update 省略保留语义消费）。 */
  rawBaseUrl: string | undefined
}

export interface ProviderSettingsRoleView {
  id: ModelRole
  configuredRef: string | null
  effectiveRef: string | null
  source: string | null
}

/** 用户层 providers 投影（损坏检测：models 项缺 id / 同 Provider 重复 id）。 */
export function extractProviderViews(
  userSettings: Record<string, unknown> | undefined,
): ProviderSettingsProviderView[] {
  const raw = userSettings?.['providers']
  if (raw === undefined || raw === null) return []
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ProviderSettingsCorruptionError('providers table is not an object')
  }
  const out: ProviderSettingsProviderView[] = []
  for (const [id, cfgUnknown] of Object.entries(raw as Record<string, unknown>)) {
    if (cfgUnknown === null || typeof cfgUnknown !== 'object' || Array.isArray(cfgUnknown)) {
      throw new ProviderSettingsCorruptionError(`provider '${id}' is not an object`)
    }
    const cfg = cfgUnknown as Record<string, unknown>
    const modelsRaw = cfg['models']
    if (modelsRaw !== undefined && modelsRaw !== null && !Array.isArray(modelsRaw)) {
      throw new ProviderSettingsCorruptionError(`provider '${id}' models is not an array`)
    }
    const models: string[] = []
    if (Array.isArray(modelsRaw)) {
      for (const m of modelsRaw) {
        const mid =
          m && typeof m === 'object' ? (m as Record<string, unknown>)['id'] : undefined
        if (typeof mid !== 'string' || mid.length === 0) {
          throw new ProviderSettingsCorruptionError(
            `provider '${id}' has a models entry without a string id`,
          )
        }
        if (models.includes(mid)) {
          throw new ProviderSettingsCorruptionError(
            `provider '${id}' has duplicate model id '${mid}'`,
          )
        }
        models.push(mid)
      }
    }
    const apiKey = cfg['apiKey']
    out.push({
      id,
      baseUrl: isEditableBaseUrl(cfg['baseURL']) ? (cfg['baseURL'] as string) : null,
      protocol: typeof cfg['api'] === 'string' ? (cfg['api'] as string) : null,
      models,
      hasKey: typeof apiKey === 'string' && apiKey.length > 0,
      rawBaseUrl: typeof cfg['baseURL'] === 'string' ? (cfg['baseURL'] as string) : undefined,
    })
  }
  out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return out
}

/** 用户层角色池首 raw ref（直配 model 缺席时；entry 对象 .model 或裸串）。 */
function userPoolHeadRef(userRole: Record<string, unknown> | undefined): string | undefined {
  if (!userRole) return undefined
  const direct = userRole['model']
  if (typeof direct === 'string' && direct.trim().length > 0) return direct
  const pool = userRole['models']
  if (!Array.isArray(pool)) return undefined
  for (const entry of pool) {
    const ref =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object'
          ? (entry as Record<string, unknown>)['model']
          : undefined
    if (typeof ref === 'string' && ref.trim().length > 0) return ref
  }
  return undefined
}

/** 用户层 configuredRef：直配 model 优先，否则池首（无 = null）。 */
export function userConfiguredRefFor(
  userSettings: Record<string, unknown> | undefined,
  role: ModelRole,
): string | null {
  const userRoles = userSettings?.['modelRoles']
  const userRole =
    userRoles && typeof userRoles === 'object'
      ? ((userRoles as Record<string, unknown>)[role] as Record<string, unknown> | undefined)
      : undefined
  const ref = userPoolHeadRef(userRole)
  return ref ?? null
}

/**
 * 三角色视图（premium/fast/small 固定覆盖；R04/R05）：
 *   - configuredRef = 用户层直配或池首（无 = null，不编造）
 *   - effectiveRef = 引擎实际解析 canonical ref（env > 直配 > 池首；不可
 *     解析 = null）——D4：仅生效引用受限（availableModels/policy 披露门）
 *     → effectiveRef 与 source 双 null（configuredRef 保留）
 *   - source = 模型查询 v1 枚举：env 胜 'environment'；policy/user 层供应
 *     判定同核（layerOfSelection）；否则 'user'（provider-only 先例同形）；
 *     无生效引用 = null
 */
export function extractRoleViews(
  userSettings: Record<string, unknown> | undefined,
): ProviderSettingsRoleView[] {
  // 端口 providers 表（同 resolveModel 数据源；EndpointConfigSource 须已由
  // bin 壳早拦截面注入——models resolve 同形；未注入 = 空 stub 空池 → null）。
  const providers = getInitialSettings().providers ?? {}
  const out: ProviderSettingsRoleView[] = []
  for (const role of MODEL_ROLES) {
    const configuredRef = userConfiguredRefFor(userSettings, role)
    const envModel = envModelFor(role)
    const raw = envModel ?? getRoleConfig(role).model ?? getRoleModels(role)[0]
    let effectiveRef: string | null = null
    let effectiveSource: string | null = null
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const normalized = normalizeModelRefWithProviders(raw, providers)
      const resolved = resolveModel(normalized)
      if (resolved) {
        if (isRefDisclosable(resolved)) {
          effectiveRef = resolved.modelRef
          effectiveSource = envModel
            ? 'environment'
            : (layerOfSelection(role, resolved.modelRef) ?? 'user')
        }
        // 受限：双 null（D4）
      }
    }
    out.push({ id: role, configuredRef, effectiveRef, source: effectiveSource })
  }
  return out
}

// ── read 响应组装 ─────────────────────────────────────────────────────

/** read 响应 provider 投影（公开面：无 rawBaseUrl 内部字段）。 */
export interface ProviderSettingsProviderPublic {
  id: string
  baseUrl: string | null
  protocol: string | null
  models: string[]
  hasKey: boolean
}

export interface ProviderSettingsReadResponse {
  schemaVersion: 1
  status: 'ok'
  revision: string
  providers: ProviderSettingsProviderPublic[]
  roles: ProviderSettingsRoleView[]
}

/** 组装 read 响应（损坏 → CorruptionError 上抛；key 独占消费）。 */
export function buildProviderSettingsReadResponse(
  key: Buffer,
  userSettings: Record<string, unknown> | undefined,
): ProviderSettingsReadResponse {
  const providers = extractProviderViews(userSettings)
  const roles = extractRoleViews(userSettings)
  const revision = computeProviderSettingsRevision(key, userSettings)
  return {
    schemaVersion: 1,
    status: 'ok',
    revision,
    providers: providers.map((p) => ({
      id: p.id,
      baseUrl: p.baseUrl,
      protocol: p.protocol,
      models: p.models,
      hasKey: p.hasKey,
    })),
    roles,
  }
}

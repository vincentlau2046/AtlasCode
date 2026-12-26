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
import { realpathSync } from 'node:fs'
import { getInitialSettings, getSettingsForSource, getSettingsFilePathForSource, SettingsSchema } from '../engine'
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
import { getFsImplementation } from '../shared'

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
        // W-PSREAD-1 B 形（工单 v1.0 @96f42931，F4 预审采）：去重复 id
        // corruption class——原 `models.includes(mid) → throw` 单条重复
        // id 整面砖化（爆炸半径失比）。投影形状零变（models 恒 string[]
        // ，重复 id 两次诚实呈现=数组迭代消费面语义；AtlasWeb settings 面
        // 对树核非破坏面）。D4 语义边界变更显文：duplicate id 从「不可
        // 无损表达」改判「可表达」——D4 仅对真不可表达域触发（providers
        // 非 object / models 非 array / 缺 string id，上方三类保留）。
        // 写面防再入 = parseUpdateRequest duplicate 拒绝（C 形门，既有）。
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

// ── W44-CS CS1（0.1.171 候）：settings-read additive `view` 投影 ──────
//
// 契约锚 = SDD §CS1（docs/2026-12-23-web-01x-settings-workbench.md
// @96eb0cad）+ 工单 docs/2026-12-23-w44-cs-ticket.md §1/§5-①。
//
// 封闭枚举四集分列（工单 §5-① 裁定，各集各有所据非合并）：
//   - origin（本文件 SettingsViewOrigin）：user|project|local|policy
//     ——governing = SDD §CS1；应用面 = view.providers[].origin。
//   - source（SettingsViewSource）：五值 +environment——governing = SDD
//     §CS1；应用面 = view.providers[].source 与 default_model_source。
//     v1 运行时 settings 文件表无 environment 供应（枚举位保留；
//     default_model_source 经模型解析单源可产 user/environment/policy）。
//   - settings_file_errors[].source：user|project|local 三值——governing
//     = SDD §CS1（policy 读失败 fail-closed 于主读面，不在此明文）。
//   - code：corrupt|invalid（corrupt = 不可读/JSON 解析失败；invalid =
//     JSON 合法但 settings schema 校验拒）。
//   （wire §5 通用 source 七值辖 list 类命令，不辖本面字段——工单 §5-②。）
//
// 禁返面：env 原文 / apiKey 值 / 全量配置路径（脱敏边界）。读取零副作用
//（CS-03）：纯读 + 内存投影，零写零目录创建零网络。additive 可选 `view`
// ——旧消费者零影响（未知字段容忍，CS-06）。

/** view.origin 封闭四值（governing = SDD §CS1；应用面 = providers[].origin）。 */
export type SettingsViewOrigin = 'user' | 'project' | 'local' | 'policy'

/** view.source 封闭五值（governing = SDD §CS1；environment 为 v1 枚举保留位）。 */
export type SettingsViewSource =
  | 'user'
  | 'project'
  | 'local'
  | 'policy'
  | 'environment'

/** settings_file_errors[].source 三值集（governing = SDD §CS1）。 */
export type SettingsViewFileErrorSource = 'user' | 'project' | 'local'

/** settings_file_errors[].code 二值集。 */
export type SettingsViewFileErrorCode = 'corrupt' | 'invalid'

export interface SettingsViewFileError {
  source: SettingsViewFileErrorSource
  code: SettingsViewFileErrorCode
}

export interface SettingsViewProvider {
  id: string
  origin: SettingsViewOrigin
  source: SettingsViewSource
  writable_via_cli: boolean
  policy_locked: boolean
  baseUrl: string | null
  protocol: string | null
  models: string[]
  hasKey: boolean
}

/** default 模型解析投影（模型配置解析单源 resolveModelConfigQuery 的
 * effectiveDefault；modelprovider Source 含 builtin 理论位——入参接受全六值，
 * view 投影时 builtin 映射 null，不入 view 五值枚举）。 */
export type SettingsViewDefaultModel =
  | { status: 'resolved'; ref: string; source: SettingsViewSource | 'builtin' }
  | { status: 'unavailable' }
  | null

export interface SettingsView {
  cwd_realpath: string
  default_model_ref: string | null
  default_model_source: SettingsViewSource | null
  providers: SettingsViewProvider[]
  settings_file_errors: SettingsViewFileError[]
}

/**
 * 测试/调用方注入缝（trust readPersistedWorkspaceTrust deps 注入同形）：
 * 缺省 = getSettingsForSource 真读（settings-read 单发进程语义）；default
 * 模型由 handler 经模型解析单源传入（core 不直依 modelprovider 查询）。
 */
export interface SettingsViewDeps {
  projectSettings?: Record<string, unknown> | null
  localSettings?: Record<string, unknown> | null
  policySettings?: Record<string, unknown> | null
  cwdRealpath?: string
  defaultModel?: SettingsViewDefaultModel
  settingsFileErrors?: SettingsViewFileError[]
}

/** providers 表窄视图（畸形表 → null——view 信息面禁崩主读，跳过该源）。 */
function providersTableOf(
  settings: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  const raw = settings?.['providers']
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) return null
  return raw as Record<string, unknown>
}

/** 声明优先序（低→高）：user → project → local → policy（policy 管控面最
 * 高——与 assertPolicyLocksAllow U06 锁结构同向；local/project 为工作区
 * 具体层。同 id 多源声明 = 胜出源定 origin/source）。 */
const VIEW_ORIGIN_PRECEDENCE: ReadonlyArray<SettingsViewOrigin> = [
  'user',
  'project',
  'local',
  'policy',
]

/** 源 settings → view.origin 键（userSettings→user 同名映射）。 */
function settingsKeyForOrigin(
  origin: SettingsViewOrigin,
  deps: SettingsViewDeps | undefined,
): Record<string, unknown> | null | undefined {
  switch (origin) {
    case 'user':
      return undefined // 调用方直传 userSettings（形参）
    case 'project':
      return deps?.projectSettings !== undefined
        ? deps.projectSettings
        : (getSettingsForSource('projectSettings') as
            | Record<string, unknown>
            | null)
    case 'local':
      return deps?.localSettings !== undefined
        ? deps.localSettings
        : (getSettingsForSource('localSettings') as
            | Record<string, unknown>
            | null)
    case 'policy':
      return deps?.policySettings !== undefined
        ? deps.policySettings
        : (getSettingsForSource('policySettings') as
            | Record<string, unknown>
            | null)
  }
}

/** 单 provider 配置 → view 条目投影（宽松提取——非 user 源畸形项跳过；
 * user 源畸形已在 extractProviderViews 严格提取面抛 CorruptionError）。 */
function projectViewProvider(
  id: string,
  cfg: Record<string, unknown>,
  origin: SettingsViewOrigin,
  policyLockedIds: ReadonlySet<string>,
): SettingsViewProvider {
  const modelsRaw = cfg['models']
  const models: string[] = []
  if (Array.isArray(modelsRaw)) {
    for (const m of modelsRaw) {
      const mid =
        m && typeof m === 'object' ? (m as Record<string, unknown>)['id'] : undefined
      if (typeof mid === 'string' && mid.length > 0 && !models.includes(mid)) {
        models.push(mid)
      }
    }
  }
  return {
    id,
    origin,
    source: origin, // v1：文件表供应与 origin 同源；environment 枚举位保留
    writable_via_cli: origin === 'user', // settings-update 仅写 user 层
    policy_locked: policyLockedIds.has(id),
    baseUrl: isEditableBaseUrl(cfg['baseURL']) ? (cfg['baseURL'] as string) : null,
    protocol: typeof cfg['api'] === 'string' ? (cfg['api'] as string) : null,
    models,
    hasKey: typeof cfg['apiKey'] === 'string' && (cfg['apiKey'] as string).length > 0,
  }
}

/**
 * 三源（user/project/local）settings 文件错误明示读取（corrupt|invalid）。
 * ENOENT = 文件缺席 → 无条目；其他读异常/JSON 解析失败 → corrupt；JSON
 * 合法但 SettingsSchema 校验拒 → invalid。纯读零副作用。
 */
export function readSettingsFileErrorsForView(): SettingsViewFileError[] {
  const out: SettingsViewFileError[] = []
  const sources: ReadonlyArray<{
    view: SettingsViewFileErrorSource
    setting: 'userSettings' | 'projectSettings' | 'localSettings'
  }> = [
    { view: 'user', setting: 'userSettings' },
    { view: 'project', setting: 'projectSettings' },
    { view: 'local', setting: 'localSettings' },
  ]
  const fs = getFsImplementation()
  const schema = SettingsSchema()
  for (const { view, setting } of sources) {
    const path = getSettingsFilePathForSource(setting)
    if (path === undefined) continue
    let content: string
    try {
      // sync 读合法面：settings-read 单发进程读响应组装（runProviderSettingsRead
      // 同步出口语义；identity.ts 头注同款豁免先例）。
      // eslint-disable-next-line custom-rules/no-sync-fs
      content = fs.readFileSync(path, { encoding: 'utf8' })
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === 'ENOENT') continue
      out.push({ source: view, code: 'corrupt' })
      continue
    }
    let data: unknown
    try {
      if (content.trim() === '') continue // 空文件 = 空 settings（parse 同语义）
      data = JSON.parse(content)
    } catch {
      out.push({ source: view, code: 'corrupt' })
      continue
    }
    if (!schema.safeParse(data).success) {
      out.push({ source: view, code: 'invalid' })
    }
  }
  return out
}

/**
 * settings-read additive `view` 投影（纯读；deps 注入缝见 SettingsViewDeps）。
 * 禁返面：零 env 原文 / 零 apiKey 值 / 零配置文件路径。
 */
export function buildSettingsView(
  userSettings: Record<string, unknown> | undefined,
  deps?: SettingsViewDeps,
): SettingsView {
  // sync realpath 合法面：SDD §CS1「realpath 归一 cwd」单发进程语义（identity.ts
  // 同款豁免先例）。
  // eslint-disable-next-line custom-rules/no-sync-fs
  const cwdRealpath = deps?.cwdRealpath ?? realpathSync(process.cwd())
  const defaultModel = deps?.defaultModel ?? null
  const policyTable = providersTableOf(settingsKeyForOrigin('policy', deps))
  const policyLockedIds = new Set(Object.keys(policyTable ?? {}))

  // 声明合并（低→高覆盖；同 id 胜出源定 origin/source，保首次插入位）
  const declared = new Map<
    string,
    { origin: SettingsViewOrigin; cfg: Record<string, unknown> }
  >()
  for (const origin of VIEW_ORIGIN_PRECEDENCE) {
    const table =
      origin === 'user'
        ? providersTableOf(userSettings)
        : providersTableOf(settingsKeyForOrigin(origin, deps))
    if (table === null) continue
    for (const [id, cfgUnknown] of Object.entries(table)) {
      if (cfgUnknown === null || typeof cfgUnknown !== 'object' || Array.isArray(cfgUnknown)) {
        continue // 畸形项跳过（view 信息面；user 源严格面另行抛）
      }
      declared.set(id, { origin, cfg: cfgUnknown as Record<string, unknown> })
    }
  }

  const providers = [...declared.entries()]
    .map(([id, d]) => projectViewProvider(id, d.cfg, d.origin, policyLockedIds))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  const defaultResolved =
    defaultModel !== null && defaultModel.status === 'resolved' ? defaultModel : null

  return {
    cwd_realpath: cwdRealpath,
    default_model_ref: defaultResolved?.ref ?? null,
    default_model_source: defaultResolved
      ? defaultResolved.source === 'builtin'
        ? null // builtin = 理论位不入 view 枚举（可达性表：v1 不产）
        : defaultResolved.source
      : null,
    providers,
    settings_file_errors: deps?.settingsFileErrors ?? readSettingsFileErrorsForView(),
  }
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
  /** W44-CS CS1（0.1.171 候）：additive 可选 view 投影（旧消费者零影响）。 */
  view: SettingsView
}

/** 组装 read 响应（损坏 → CorruptionError 上抛；key 独占消费）。 */
export function buildProviderSettingsReadResponse(
  key: Buffer,
  userSettings: Record<string, unknown> | undefined,
  deps?: { defaultModel?: SettingsViewDefaultModel },
): ProviderSettingsReadResponse {
  const providers = extractProviderViews(userSettings)
  const roles = extractRoleViews(userSettings)
  const revision = computeProviderSettingsRevision(key, userSettings)
  return {
    schemaVersion: 1,
    status: 'ok',
    revision,
    view: buildSettingsView(userSettings, deps),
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

// ── update 请求校验（W3）──────────────────────────────────────────────
// 冻结 schema §3 逐条：严格白名单 / D1 换址判据（scheme+host+port+path
// 规范形）/ §2a-2 清空实算复验 / D3 整表替换 / §2a-4 决策表（策略锁结构
// denied，普通用户声明可存——使用面由 D4 双 null + 推理门承担）。

/** invalid 形（handler 面 exit 0 + status invalid；stdout 单对象）。 */
export class ProviderSettingsInvalidError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderSettingsInvalidError'
  }
}

/** denied 形（handler 面 exit 0 + status denied；零写）。 */
export class ProviderSettingsDeniedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderSettingsDeniedError'
  }
}

/** 规范端点同一性（§2a-3）：scheme+host+port（默认端口剥离）+path（尾斜杠
 * 剥离，根路径保留）；userinfo/query/fragment 永不为比较基（read 已 null）。 */
export function endpointIdentity(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    let port = u.port
    if (
      (u.protocol === 'http:' && u.port === '80') ||
      (u.protocol === 'https:' && u.port === '443')
    ) {
      port = ''
    }
    let path = u.pathname.replace(/\/+$/, '')
    if (path === '') path = '/'
    return `${u.protocol}//${u.hostname.toLowerCase()}${port ? ':' + port : ''}${path}`
  } catch {
    return null
  }
}

interface UpdateCredential {
  operation: 'keep' | 'replace'
  value?: string
}

export interface UpdateProviderRequest {
  id: string
  baseUrl?: string
  protocol?: string
  models?: string[]
  credential?: UpdateCredential
}

export interface UpdateRoleRequest {
  id: string
  ref: string | null
}

export interface ProviderSettingsUpdateRequest {
  revision: string
  provider?: UpdateProviderRequest
  roles?: UpdateRoleRequest[]
}

const UPDATE_ROLE_IDS = ['premium', 'fast', 'small'] as const

function assertPlainObject(v: unknown, what: string): Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) {
    throw new ProviderSettingsInvalidError(`${what} must be an object`)
  }
  return v as Record<string, unknown>
}

/** 严格白名单 schema 解析（未知/不可编辑字段/形状越界 → invalid）。 */
export function parseUpdateRequest(raw: unknown): ProviderSettingsUpdateRequest {
  const root = assertPlainObject(raw, 'request')
  const allowedRoot = new Set(['revision', 'provider', 'roles'])
  for (const k of Object.keys(root)) {
    if (!allowedRoot.has(k)) {
      throw new ProviderSettingsInvalidError(`unknown field '${k}'`)
    }
  }
  const revision = root['revision']
  if (typeof revision !== 'string' || revision.length === 0) {
    throw new ProviderSettingsInvalidError('revision must be a non-empty string')
  }
  const hasProvider = root['provider'] !== undefined
  const hasRoles = root['roles'] !== undefined
  if (!hasProvider && !hasRoles) {
    throw new ProviderSettingsInvalidError('empty change (provider and roles both absent)')
  }
  let provider: UpdateProviderRequest | undefined
  if (hasProvider) {
    const p = assertPlainObject(root['provider'], 'provider')
    const id = p['id']
    if (typeof id !== 'string' || id.length === 0 || id.length > 128) {
      throw new ProviderSettingsInvalidError('provider.id must be a non-empty string')
    }
    const allowedProvider = new Set(['id', 'baseUrl', 'protocol', 'models', 'credential'])
    for (const k of Object.keys(p)) {
      if (!allowedProvider.has(k)) {
        throw new ProviderSettingsInvalidError(`unknown provider field '${k}'`)
      }
    }
    provider = { id }
    if (p['baseUrl'] !== undefined) {
      // §2a-1：显式 null 钉 invalid（Provider 不可无端点）
      if (p['baseUrl'] === null || typeof p['baseUrl'] !== 'string') {
        throw new ProviderSettingsInvalidError('provider.baseUrl must be a string (null is invalid)')
      }
      provider.baseUrl = p['baseUrl']
    }
    if (p['protocol'] !== undefined) {
      if (p['protocol'] === null || typeof p['protocol'] !== 'string') {
        throw new ProviderSettingsInvalidError('provider.protocol must be a string')
      }
      provider.protocol = p['protocol']
    }
    if (p['models'] !== undefined) {
      if (!Array.isArray(p['models'])) {
        throw new ProviderSettingsInvalidError('provider.models must be an array')
      }
      const ids: string[] = []
      for (const m of p['models']) {
        if (typeof m !== 'string' || m.length === 0 || m.length > 256) {
          throw new ProviderSettingsInvalidError('provider.models entries must be non-empty strings')
        }
        if (ids.includes(m)) {
          throw new ProviderSettingsInvalidError(`duplicate model id '${m}'`)
        }
        ids.push(m)
      }
      provider.models = ids
    }
    if (p['credential'] !== undefined) {
      const c = assertPlainObject(p['credential'], 'provider.credential')
      const op = c['operation']
      if (op === 'keep') {
        if (Object.keys(c).length !== 1) {
          throw new ProviderSettingsInvalidError('credential keep takes no value')
        }
        provider.credential = { operation: 'keep' }
      } else if (op === 'replace') {
        const value = c['value']
        if (Object.keys(c).length !== 2 || typeof value !== 'string' || value.length === 0) {
          throw new ProviderSettingsInvalidError('credential replace requires non-empty value')
        }
        provider.credential = { operation: 'replace', value }
      } else {
        // null / 删除 / 其他 operation 均 invalid
        throw new ProviderSettingsInvalidError(
          'credential must be {"operation":"keep"} or {"operation":"replace","value":...}',
        )
      }
    }
  }
  let roles: UpdateRoleRequest[] | undefined
  if (hasRoles) {
    if (!Array.isArray(root['roles'])) {
      throw new ProviderSettingsInvalidError('roles must be an array')
    }
    const seen = new Set<string>()
    roles = []
    for (const r of root['roles']) {
      const ro = assertPlainObject(r, 'roles entry')
      const allowedRole = new Set(['id', 'ref'])
      for (const k of Object.keys(ro)) {
        if (!allowedRole.has(k)) {
          throw new ProviderSettingsInvalidError(`unknown role field '${k}'`)
        }
      }
      const id = ro['id']
      if (typeof id !== 'string' || !(UPDATE_ROLE_IDS as readonly string[]).includes(id)) {
        throw new ProviderSettingsInvalidError(`unknown role id '${String(id)}'`)
      }
      if (seen.has(id)) {
        throw new ProviderSettingsInvalidError(`duplicate role '${id}'`)
      }
      seen.add(id)
      const ref = ro['ref']
      if (ref !== null && typeof ref !== 'string') {
        throw new ProviderSettingsInvalidError('role.ref must be a string or null')
      }
      if (typeof ref === 'string' && !ref.includes('/')) {
        throw new ProviderSettingsInvalidError(`role.ref '${ref}' must be provider/model form`)
      }
      roles.push({ id: id as (typeof UPDATE_ROLE_IDS)[number], ref: ref as string | null })
    }
  }
  return { revision, provider, roles }
}

/**
 * 组合变更到最新用户层快照（纯函数；返回最终态供校验）。保留未知属性、
 * 未触及角色、模型元数据（D3 同 ID 保原元数据 / 新 ID 引擎默认构造）。
 * D1/§2a-2 判据在此抛 DeniedError；形状/引用面错误抛 InvalidError。
 */
export function applyUpdateRequest(
  userSettings: Record<string, unknown>,
  request: ProviderSettingsUpdateRequest,
): Record<string, unknown> {
  const next = structuredClone(userSettings) as Record<string, unknown>
  const providersRaw = next['providers']
  const providers: Record<string, unknown> =
    providersRaw && typeof providersRaw === 'object' && !Array.isArray(providersRaw)
      ? { ...(providersRaw as Record<string, unknown>) }
      : {}
  const rolesRaw = next['modelRoles']
  const roles: Record<string, unknown> =
    rolesRaw && typeof rolesRaw === 'object' && !Array.isArray(rolesRaw)
      ? { ...(rolesRaw as Record<string, unknown>) }
      : {}

  // ── provider upsert ─────────────────────────────────────────────────
  if (request.provider) {
    const req = request.provider
    const existingRaw = providers[req.id]
    if (existingRaw !== undefined) {
      if (existingRaw === null || typeof existingRaw !== 'object' || Array.isArray(existingRaw)) {
        throw new ProviderSettingsCorruptionError(`provider '${req.id}' is not an object`)
      }
    }
    const existing = (existingRaw ?? {}) as Record<string, unknown>
    const isNew = existingRaw === undefined
    const updated = { ...existing }
    // 端点
    if (req.baseUrl !== undefined) {
      updated['baseURL'] = req.baseUrl
    }
    if (req.protocol !== undefined) {
      updated['api'] = req.protocol
    }
    // D1：已有密钥 + 端点变化（含前后有效目的地无法判定——审查 ① fail-closed
    // 形）→ 仅 replace（keep/省略 denied）；同规范端点 identity 可 keep
    const existingBaseUrl = existing['baseURL']
    const finalBaseUrl = updated['baseURL']
    const hasKey =
      typeof existing['apiKey'] === 'string' && (existing['apiKey'] as string).length > 0
    if (!isNew && hasKey && req.baseUrl !== undefined) {
      const before =
        typeof existingBaseUrl === 'string' ? endpointIdentity(existingBaseUrl) : null
      const after = typeof finalBaseUrl === 'string' ? endpointIdentity(finalBaseUrl) : null
      if (before === null || after === null || before !== after) {
        const op = req.credential?.operation
        if (op !== 'replace') {
          throw new ProviderSettingsDeniedError(
            'endpoint change with existing key requires credential replace (D1)',
          )
        }
      }
    }
    // 凭据
    if (req.credential?.operation === 'replace') {
      updated['apiKey'] = req.credential.value
    }
    // 模型表（D3：提供 = 有序整表替换；同 ID 保原元数据；新 ID 引擎默认构造）
    if (req.models !== undefined) {
      const oldModels = Array.isArray(existing['models'])
        ? (existing['models'] as unknown[])
        : []
      const oldById = new Map<string, Record<string, unknown>>()
      for (const m of oldModels) {
        if (m && typeof m === 'object' && typeof (m as Record<string, unknown>)['id'] === 'string') {
          oldById.set((m as Record<string, unknown>)['id'] as string, m as Record<string, unknown>)
        }
      }
      if (req.models.length === 0) {
        throw new ProviderSettingsInvalidError('provider.models must not be empty (final state)')
      }
      updated['models'] = req.models.map((id) =>
        oldById.get(id) ? structuredClone(oldById.get(id)!) : { id, name: id },
      )
    }
    // 新建完整性：baseUrl + protocol + models 必须齐
    if (isNew) {
      const missing: string[] = []
      if (typeof updated['baseURL'] !== 'string' || (updated['baseURL'] as string).length === 0) missing.push('baseUrl')
      if (typeof updated['api'] !== 'string' || (updated['api'] as string).length === 0) missing.push('protocol')
      if (!Array.isArray(updated['models']) || (updated['models'] as unknown[]).length === 0) missing.push('models')
      if (missing.length > 0) {
        throw new ProviderSettingsInvalidError(
          `new provider requires ${missing.join(', ')}`,
        )
      }
    }
    providers[req.id] = updated
    next['providers'] = providers
  }

  // ── roles ───────────────────────────────────────────────────────────
  if (request.roles) {
    for (const roleReq of request.roles) {
      const roleSettingRaw = roles[roleReq.id]
      const roleSetting: Record<string, unknown> =
        roleSettingRaw && typeof roleSettingRaw === 'object' && !Array.isArray(roleSettingRaw)
          ? { ...(roleSettingRaw as Record<string, unknown>) }
          : {}
      if (roleReq.ref === null) {
        // D2 / §2a-2：清空两表示（直配 model + 池首），单成员池连带删池；
        // 多成员池 denied；清空后实算 configuredRef 仍非 null = 虚化 denied
        delete roleSetting['model']
        const pool = Array.isArray(roleSetting['models'])
          ? (roleSetting['models'] as unknown[]).filter(
              (e) =>
                (typeof e === 'string' && e.length > 0) ||
                (e && typeof e === 'object' && typeof (e as Record<string, unknown>)['model'] === 'string'),
            )
          : []
        if (pool.length > 1) {
          throw new ProviderSettingsDeniedError(
            'clearing a multi-member role pool would lose backup configuration (D2)',
          )
        }
        if (pool.length === 1) {
          delete roleSetting['models'] // 单成员池连带移除池本身
        }
        roles[roleReq.id] = roleSetting
        // 实算复验：清空后 configuredRef 必须为 null（含池首回退路径）
        const recomputed = userConfiguredRefFor(
          { modelRoles: roles } as Record<string, unknown>,
          roleReq.id as ModelRole,
        )
        if (recomputed !== null) {
          throw new ProviderSettingsDeniedError(
            `clearing role '${roleReq.id}' leaves a resolvable mapping (U05 hollow clear)`,
          )
        }
        // 空对象则连带删角色键（不留 {} 壳）
        if (Object.keys(roleSetting).length === 0) {
          delete roles[roleReq.id]
        } else {
          roles[roleReq.id] = roleSetting
        }
      } else {
        // 非空 ref = 用户首选：直配 model + 池首对齐（去重保序保元数据）
        const ref = roleReq.ref
        roleSetting['model'] = ref
        const pool = Array.isArray(roleSetting['models'])
          ? (roleSetting['models'] as unknown[]).map((e) => structuredClone(e))
          : []
        const entryForm = { model: ref }
        const withoutRef = pool.filter((e) => {
          const m =
            typeof e === 'string'
              ? e
              : e && typeof e === 'object'
                ? (e as Record<string, unknown>)['model']
                : undefined
          return m !== ref
        })
        roleSetting['models'] = [entryForm, ...withoutRef]
        roles[roleReq.id] = roleSetting
      }
    }
    next['modelRoles'] = roles
  }

  // ── 最终态校验：引用存在性（provider 存在 + 模型成员）────────────────
  validateFinalReferences(next)
  return next
}

/** 最终态悬空引用校验（D3：新增/变更后所有既有映射的 ref 必须可解析）。 */
export function validateFinalReferences(finalSettings: Record<string, unknown>): void {
  const providersRaw = finalSettings['providers']
  const providers: Record<string, unknown> =
    providersRaw && typeof providersRaw === 'object' ? (providersRaw as Record<string, unknown>) : {}
  const providerExists = (p: string) =>
    providers[p] !== undefined && typeof providers[p] === 'object'
  const modelMember = (p: string, m: string): boolean => {
    const cfg = providers[p] as Record<string, unknown> | undefined
    if (!cfg || !Array.isArray(cfg['models'])) return false
    return (cfg['models'] as unknown[]).some(
      (e) => e && typeof e === 'object' && (e as Record<string, unknown>)['id'] === m,
    )
  }
  const rolesRaw = finalSettings['modelRoles']
  const roles: Record<string, unknown> =
    rolesRaw && typeof rolesRaw === 'object' ? (rolesRaw as Record<string, unknown>) : {}
  for (const [role, rs] of Object.entries(roles)) {
    if (!rs || typeof rs !== 'object' || Array.isArray(rs)) {
      throw new ProviderSettingsCorruptionError(`role '${role}' is not an object`)
    }
    const setting = rs as Record<string, unknown>
    const refs: string[] = []
    if (typeof setting['model'] === 'string') refs.push(setting['model'])
    if (Array.isArray(setting['models'])) {
      for (const e of setting['models']) {
        const m =
          typeof e === 'string'
            ? e
            : e && typeof e === 'object'
              ? (e as Record<string, unknown>)['model']
              : undefined
        if (typeof m === 'string') refs.push(m)
      }
    }
    for (const ref of refs) {
      const slash = ref.indexOf('/')
      const p = ref.slice(0, slash)
      const m = ref.slice(slash + 1)
      if (!providerExists(p) || !modelMember(p, m)) {
        throw new ProviderSettingsInvalidError(
          `role '${role}' references unknown model '${ref}' (dangling after change)`,
        )
      }
    }
  }
}

/**
 * 策略锁结构判定（§2a-4 决策表）：policy 层锁定同目标（受管端点覆盖 /
 * 受管角色映射供应选定值）→ denied（存储面拒绝只打「锁结构」；普通用户
 * 声明可存，使用面由 D4 双 null + 推理门承担）。
 */
export function assertPolicyLocksAllow(
  request: ProviderSettingsUpdateRequest,
  policySettings: Record<string, unknown> | undefined,
): void {
  if (!policySettings) return
  if (request.provider) {
    const polProviders = policySettings['providers']
    if (
      polProviders &&
      typeof polProviders === 'object' &&
      (polProviders as Record<string, unknown>)[request.provider.id] !== undefined
    ) {
      throw new ProviderSettingsDeniedError(
        `provider '${request.provider.id}' is managed by policy layer (U06)`,
      )
    }
  }
  if (request.roles) {
    const polRoles = policySettings['modelRoles']
    for (const roleReq of request.roles) {
      if (
        polRoles &&
        typeof polRoles === 'object' &&
        (polRoles as Record<string, unknown>)[roleReq.id] !== undefined
      ) {
        throw new ProviderSettingsDeniedError(
          `role '${roleReq.id}' is managed by policy layer (U06)`,
        )
      }
    }
  }
}

// ── settings-test（W4）────────────────────────────────────────────────────
// 冻结 schema §4：请求 {revision, providerId, modelId} 严格白名单；前置序
// 任一拒绝零请求（conflict → invalid → denied → invalid 端点协议）；D5
// 状态归类（3xx 全停 → failed；401 → auth_required；明确模型缺失 →
// model_unavailable；其余 403/404/429/5xx/网络/格式 → failed；超时 →
// timeout）。禁止 200 即成功（须合法 JSON choices 体）。

/** settings-test 请求形（严格白名单解析产物）。 */
export interface ProviderSettingsTestRequest {
  revision: string
  providerId: string
  modelId: string
}

/** settings-test 请求解析（严格白名单：未知键 / 类型不符 / 空串 = invalid）。 */
export function parseTestRequest(raw: unknown): ProviderSettingsTestRequest {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ProviderSettingsInvalidError('request must be a JSON object')
  }
  const obj = raw as Record<string, unknown>
  const allowed = new Set(['revision', 'providerId', 'modelId'])
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      throw new ProviderSettingsInvalidError(`unknown request field '${key}'`)
    }
  }
  for (const key of ['revision', 'providerId', 'modelId'] as const) {
    const v = obj[key]
    if (typeof v !== 'string' || v.length === 0) {
      throw new ProviderSettingsInvalidError(`request field '${key}' must be a non-empty string`)
    }
  }
  return {
    revision: obj['revision'] as string,
    providerId: obj['providerId'] as string,
    modelId: obj['modelId'] as string,
  }
}

/** settings-test 传输目标（handler 消费；仅 Provider 自绑凭据）。 */
export interface ProviderTestTarget {
  baseUrl: string
  apiKey?: string
  modelId: string
}

/**
 * 目标解析（前置序：provider 存在 + 协议 v1 单支 + 端点校验 + 模型成员；
 * 任一不符 = invalid——调用面须保证零请求）。
 */
export function resolveTestTarget(
  settings: Record<string, unknown>,
  req: ProviderSettingsTestRequest,
): ProviderTestTarget {
  const providersRaw = settings['providers']
  if (providersRaw === undefined || providersRaw === null) {
    throw new ProviderSettingsInvalidError(`provider '${req.providerId}' not found`)
  }
  if (typeof providersRaw !== 'object' || Array.isArray(providersRaw)) {
    throw new ProviderSettingsCorruptionError('providers table is not an object')
  }
  const cfgRaw = (providersRaw as Record<string, unknown>)[req.providerId]
  if (cfgRaw === undefined || cfgRaw === null) {
    throw new ProviderSettingsInvalidError(`provider '${req.providerId}' not found`)
  }
  if (typeof cfgRaw !== 'object' || Array.isArray(cfgRaw)) {
    throw new ProviderSettingsCorruptionError(`provider '${req.providerId}' is not an object`)
  }
  const cfg = cfgRaw as Record<string, unknown>
  // 协议 v1 单支：仅 openai-completions（未知协议 = invalid 零请求）
  if (cfg['api'] !== 'openai-completions') {
    throw new ProviderSettingsInvalidError(
      `protocol '${String(cfg['api'] ?? '')}' is not supported (v1: openai-completions)`,
    )
  }
  // 端点校验（非 http(s) / 嵌入凭据 / query/fragment = invalid 零请求）
  const baseUrl = cfg['baseURL']
  if (typeof baseUrl !== 'string' || baseUrl.length === 0 || !isEditableBaseUrl(baseUrl)) {
    throw new ProviderSettingsInvalidError('provider baseURL is missing or not a valid http(s) endpoint')
  }
  // 模型成员（未登记 = invalid 零请求）
  const models = cfg['models']
  if (!Array.isArray(models)) {
    throw new ProviderSettingsInvalidError(`provider '${req.providerId}' has no models table`)
  }
  const member = models.some(
    (m) =>
      m !== null &&
      typeof m === 'object' &&
      (m as Record<string, unknown>)['id'] === req.modelId,
  )
  if (!member) {
    throw new ProviderSettingsInvalidError(
      `model '${req.modelId}' is not registered under provider '${req.providerId}'`,
    )
  }
  const apiKey = cfg['apiKey']
  return {
    baseUrl,
    apiKey:
      typeof apiKey === 'string' && apiKey.length > 0 ? apiKey : undefined,
    modelId: req.modelId,
  }
}

/**
 * 策略锁核对（settings-test 前置序 denied 腿；managed 层 providers[id]
 * 在场 = denied——决策表 §2a-4；Linux managed 路径 /etc/atlas 硬路径，
 * CLI 级腿不可注入，core 纯函数腿承担）。
 */
export function assertTestPolicyAllows(
  policySettings: Record<string, unknown> | undefined,
  providerId: string,
): void {
  if (!policySettings) return
  const polProviders = policySettings['providers']
  if (
    polProviders &&
    typeof polProviders === 'object' &&
    (polProviders as Record<string, unknown>)[providerId] !== undefined
  ) {
    throw new ProviderSettingsDeniedError(
      `provider '${providerId}' is managed by policy layer`,
    )
  }
}

export type ProviderTestStatus =
  | 'connected'
  | 'auth_required'
  | 'model_unavailable'
  | 'timeout'
  | 'failed'

/** classify 输入（handler 传输层产物投影）。 */
export type ProviderTestOutcomeInput =
  | { kind: 'timeout' }
  | { kind: 'transport-error' }
  | { kind: 'response'; httpStatus: number; bodyText: string | null }

/**
 * D5 状态归类（纯函数）。bodyText null = 大小受限/读失败；禁 200 即成功
 * （须合法 JSON 且 choices 数组非空）；401 → auth_required；404 + 明确
 * 模型信号（error 面含 'model'）→ model_unavailable；其余 → failed。
 * 3xx 永不抵达此处（redirect:'error' 在传输层已停）。
 */
export function classifyProviderTestOutcome(
  input: ProviderTestOutcomeInput,
): ProviderTestStatus {
  if (input.kind === 'timeout') return 'timeout'
  if (input.kind === 'transport-error') return 'failed'
  const { httpStatus, bodyText } = input
  if (bodyText === null) return 'failed' // 大小受限 / 响应读失败
  const parsed: unknown = (() => {
    try {
      return JSON.parse(bodyText) as unknown
    } catch {
      return undefined
    }
  })()
  const isObj =
    parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
  if (httpStatus >= 200 && httpStatus < 300) {
    if (!isObj) return 'failed' // 伪成功（非 JSON / 数组体）
    const obj = parsed as Record<string, unknown>
    if (obj['error'] !== undefined) return 'failed' // 200 包错误体
    const choices = obj['choices']
    if (Array.isArray(choices) && choices.length > 0) return 'connected'
    return 'failed' // 合法 JSON 但响应格式异常
  }
  if (httpStatus === 401) return 'auth_required'
  if (httpStatus === 404 && isObj) {
    // 明确模型不存在信号（error.code/type/message 含 'model'）
    const err = (parsed as Record<string, unknown>)['error']
    const signal =
      err !== null && typeof err === 'object' ? JSON.stringify(err) : ''
    if (signal.toLowerCase().includes('model')) return 'model_unavailable'
  }
  return 'failed' // 403 / 普通 404 / 429 / 5xx / 其他
}

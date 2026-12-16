/**
 * AtlasWeb effective model configuration contract v1 — 查询核心
 * （W-MODELCFG-1 工单 v1.2 §1-M2；契约锚 = docs/contracts/
 * atlasweb-model-config-contract-v1-snapshot.md）。
 *
 * 域内纯查询：仅经 EndpointConfigSource 端口 + roles.ts 既有解析链取数
 * （六边形零外向依赖；「Use the same code path where possible, including the
 * existing role and provider resolution」——getRoleConfig/getRoleModels/
 * resolveModel/resolveModelRefStrict/resolveDefaultRole 全复用，不另建解析）。
 *
 * 契约红线（本文件头注逐条钉）：
 *   - 不发起推理、不网络探针凭据、不起工具、不跑 hooks、不征询 trust、
 *     不改配置（调用面 = CLI handler，本核心同步纯函数天然满足）。
 *   - 响应只含契约声明字段：零凭据 / config 文档 / raw env / 文件路径 /
 *     raw diagnostics（单测负控锁全形）。
 *   - provenance 读 loader 层数据（getRoleSettingForLayer 端口），禁文件
 *     存在性推断。
 *   - observed 面（M4）另在 print.ts；本核心只管查询响应。
 *
 * Source 映射裁定（工单 §5 自决点，回票报备项）：
 *   - env 胜（ATLAS_<ROLE>_MODEL 在场）→ 'environment'
 *   - policy 层供应选定值（modelRoles[role].model/models 含）→ 'policy'
 *   - user 层供应 → 'user'
 *   - resolveDefaultRole 硬缺省面（未配置任何层）→ 'builtin'（仅
 *     model_not_configured 前置不可达时理论位；M6 决策表显文）
 *   - project/local 不入 modelprovider 级联 → 运行时不产（枚举成员保留）
 *
 * availableModels 门：复用 tui isModelAllowed 语义（同数据源同四支），入参
 * 改 canonical ref 形（别名已在 canonical 化步消化，tui 支③ input-alias 折叠
 * 进 canonical 化；支②池成员 + 支③b 入表别名展开保留）。门拒绝 = 披露过滤
 * （choices 不列）+ requested policy_denied（显式选择策略面，工单 §5 裁定；
 * headless --model 差异入 M6 边界显文 + 回票报备）。
 */

import {
  MODEL_ROLES,
  getRoleConfig,
  getRoleModel,
  getRoleModels,
  normalizeModelRefWithProviders,
  resolveDefaultRole,
  resolveModel,
  resolveModelRefStrict,
  type ModelRole,
  type ResolvedModel,
} from './roles'
import { getEndpointConfigSource } from './roles'
import type {
  ModelConfigChoice,
  ModelConfigCredentialStatus,
  ModelConfigQueryResponse,
  ModelConfigResolution,
  ModelConfigSource,
} from './modelConfigEnums'
import { MODEL_CONFIG_SCHEMA_VERSION } from './modelConfigEnums'

/** 层供应判定：layer roleSetting 是否供应该选定值（直配 model 或池内条目）。
 * 双侧均经 providers 前缀查归一后比对（层内裸 id 条目 vs normalized 选定值）。 */
function layerSupplies(
  layerSetting: any,
  normalizedRaw: string,
  providers: Record<string, unknown>,
): boolean {
  if (!layerSetting || typeof layerSetting !== 'object') return false
  if (typeof layerSetting.model === 'string' &&
      normalizeModelRefWithProviders(layerSetting.model, providers) === normalizedRaw) {
    return true
  }
  if (!Array.isArray(layerSetting.models)) return false
  return layerSetting.models.some((m: any) => {
    const entry = typeof m === 'string' ? m : m && typeof m === 'object' ? m.model : undefined
    return (
      typeof entry === 'string' &&
      normalizeModelRefWithProviders(entry, providers) === normalizedRaw
    )
  })
}

/** env 覆盖面：ATLAS_<ROLE>_MODEL 在场且非空。 */
function envModelFor(role: ModelRole): string | undefined {
  const v = process.env['ATLAS_' + role.toUpperCase() + '_MODEL']
  return v && v.trim().length > 0 ? v : undefined
}

/** 层归属：policy 先于 user（级联优先序），均未供应 = undefined（builtin 位）。
 * 入参 = normalized 选定值（双侧同域比对）。 */
function layerOfSelection(
  role: ModelRole,
  normalizedRaw: string,
): 'policy' | 'user' | undefined {
  const source = getEndpointConfigSource()
  const providers = source.getProviders()
  for (const layer of ['policy', 'user'] as const) {
    const setting = source.getRoleSettingForLayer?.(layer, role)
    if (setting !== undefined && layerSupplies(setting, normalizedRaw, providers)) {
      return layer
    }
  }
  return undefined
}

/**
 * availableModels 门（canonical ref 形）。语义对齐 tui isModelAllowed：
 * 未设 = 全放行；空数组 = 全禁；直配（modelId 或 canonical ref 小写直中）；
 * 角色别名通配（表内角色名放行该角色池任一成员）；入表别名展开命中
 * （表内角色别名解析出的池首 = 判定对象）。
 */
export function isRefDisclosable(resolved: ResolvedModel): boolean {
  const source = getEndpointConfigSource()
  const available = source.getAvailableModels?.()
  if (available === undefined) return true
  if (available.length === 0) return false
  const list = available.map(m => String(m).trim().toLowerCase())
  const canonical = resolved.modelRef.trim().toLowerCase()
  const modelId = resolved.modelId.trim().toLowerCase()
  if (list.includes(canonical) || list.includes(modelId)) return true
  for (const entry of list) {
    if (!(MODEL_ROLES as readonly string[]).includes(entry)) continue
    const role = entry as ModelRole
    // 角色别名通配：判定对象 ∈ 该角色池（modelId 比对，tui 支②同形）
    for (const ref of getRoleModels(role)) {
      const r = resolveModel(ref)
      if (r && r.modelId.trim().toLowerCase() === modelId) return true
    }
    // 入表别名展开（tui 支③b）：别名解析出的池首 = 判定对象
    const head = getRoleModel(role)
    if (head !== undefined && head.trim().toLowerCase() === modelId) return true
  }
  return false
}

/**
 * CredentialStatus 最小形（用户 2026-12-17 裁定，工单 §5）：适用凭据存在 →
 * 'unverified'；零 → 'missing'。verified/invalid 需权威验证结果在案（现树
 * 无验证存储）→ 运行时不产。适用凭据三源并集：provider 表 apiKey（settings
 * providers[provider].apiKey）∪ 角色 settings apiKey（getRoleConfig.apiKey）
 * ∪ per-role env（ATLAS_<ROLE>_API_KEY）。零网络探针（只读已装载数据）。
 */
function credentialStatusFor(resolved: ResolvedModel, role: ModelRole): ModelConfigCredentialStatus {
  const hasProviderKey =
    typeof resolved.apiKey === 'string' && resolved.apiKey.length > 0
  const roleConfig = getRoleConfig(role)
  const hasRoleSettingKey =
    typeof roleConfig.apiKey === 'string' && roleConfig.apiKey.length > 0
  const envKey = process.env['ATLAS_' + role.toUpperCase() + '_API_KEY']
  const hasEnvKey = typeof envKey === 'string' && envKey.length > 0
  return hasProviderKey || hasRoleSettingKey || hasEnvKey
    ? 'unverified'
    : 'missing'
}

/** canonical ref 化：providers 表前缀查 + resolveModel 命中取 modelRef。 */
function canonicalizeRef(raw: string): ResolvedModel | undefined {
  const source = getEndpointConfigSource()
  const normalized = normalizeModelRefWithProviders(raw, source.getProviders())
  return resolveModel(normalized)
}

/** provider-only ref（不在任何角色池/直配位）层归属：providers 表分层读端口
 * 缺席（端口窄面裁定）→ 保守落 'user'（providers 表 = user settings 配置面；
 * M6 决策表显文 + 回票报备）。 */
function layerOfProviderOnlyRef(_resolved: ResolvedModel): ModelConfigSource {
  return 'user'
}

/** 查询核心（同步纯函数；抛错 = 查询失败，handler 转 exit 1）。 */
export function resolveModelConfigQuery(input: {
  ref?: string
}): ModelConfigQueryResponse {
  const response: ModelConfigQueryResponse = {
    schemaVersion: MODEL_CONFIG_SCHEMA_VERSION,
    effectiveDefault: resolveEffectiveDefault(),
    choices: collectChoices(),
  }
  if (input.ref !== undefined) {
    response.requested = resolveRequested(input.ref)
  }
  return response
}

/** effectiveDefault：defaultRole → env/直配/池首解析 → 门 → source 归属。 */
function resolveEffectiveDefault(): ModelConfigResolution {
  const source = getEndpointConfigSource()
  const role = resolveDefaultRole(source.getDefaultRole?.())
  const envModel = envModelFor(role)
  if (envModel !== undefined) {
    const resolved = canonicalizeRef(envModel)
    if (!resolved) return { status: 'unavailable', reasonCode: 'unknown_model' }
    if (!isRefDisclosable(resolved)) {
      return { status: 'unavailable', reasonCode: 'policy_denied' }
    }
    return { status: 'resolved', ref: resolved.modelRef, source: 'environment' }
  }
  const roleConfig = getRoleConfig(role)
  const pool = getRoleModels(role)
  const raw = roleConfig.model ?? pool[0]
  if (raw === undefined) {
    return { status: 'unavailable', reasonCode: 'model_not_configured' }
  }
  const resolved = canonicalizeRef(raw)
  if (!resolved) return { status: 'unavailable', reasonCode: 'unknown_model' }
  if (!isRefDisclosable(resolved)) {
    return { status: 'unavailable', reasonCode: 'policy_denied' }
  }
  return {
    status: 'resolved',
    ref: resolved.modelRef,
    source: layerOfSelection(role, resolved.modelRef) ?? 'builtin',
  }
}

/** choices：三角色（池 ∪ 直配）canonical ref 并集去重 + 披露过滤 + provenance/凭据面。 */
function collectChoices(): ModelConfigChoice[] {
  const source = getEndpointConfigSource()
  const providers = source.getProviders()
  const seen = new Map<string, ModelConfigChoice>()
  for (const role of MODEL_ROLES) {
    const envModel = envModelFor(role)
    const envNormalized =
      envModel !== undefined
        ? normalizeModelRefWithProviders(envModel, providers)
        : undefined
    // 池臂 ∪ 直配臂（getRoleModels 不含 settings 直配 model——直配角色
    // 的选定值同属可选面；并集去重 by canonical ref）
    const candidates = new Set<string>(getRoleModels(role))
    const direct = getRoleConfig(role).model
    if (direct && direct.trim().length > 0) {
      candidates.add(normalizeModelRefWithProviders(direct, providers))
    }
    for (const rawRef of candidates) {
      const resolved = resolveModel(rawRef)
      if (!resolved) continue
      const ref = resolved.modelRef
      if (seen.has(ref)) continue
      if (!isRefDisclosable(resolved)) continue
      let choiceSource: ModelConfigSource
      if (envNormalized !== undefined && rawRef === envNormalized) {
        choiceSource = 'environment'
      } else {
        choiceSource = layerOfSelection(role, ref) ?? 'user'
      }
      seen.set(ref, {
        ref,
        displayName: resolved.name ?? ref,
        source: choiceSource,
        reasonCode: null,
        credentialStatus: credentialStatusFor(resolved, role),
      })
    }
  }
  return [...seen.values()]
}

/** requested：--ref 显式解析（resolveModelRefStrict 判别序 provider 在前）。 */
function resolveRequested(ref: string): ModelConfigResolution {
  const strict = resolveModelRefStrict(ref)
  if (strict.kind === 'provider') {
    if (!isRefDisclosable(strict.model)) {
      return { status: 'unavailable', reasonCode: 'policy_denied' }
    }
    return {
      status: 'resolved',
      ref: strict.model.modelRef,
      source: layerOfProviderOnlyRef(strict.model),
    }
  }
  if (strict.kind === 'role') {
    const role = strict.role
    const envModel = envModelFor(role)
    // 直配 model 臂（getRoleModels 池臂不含 settings 直配 model——
    // getRoleModel 判定序 env > 直配 > 池首同形）
    const raw = envModel ?? getRoleConfig(role).model ?? getRoleModels(role)[0]
    if (raw === undefined) {
      return { status: 'unavailable', reasonCode: 'model_not_configured' }
    }
    const resolved = canonicalizeRef(raw)
    if (!resolved) return { status: 'unavailable', reasonCode: 'unknown_model' }
    if (!isRefDisclosable(resolved)) {
      return { status: 'unavailable', reasonCode: 'policy_denied' }
    }
    return {
      status: 'resolved',
      ref: resolved.modelRef,
      source:
        envModel !== undefined
          ? 'environment'
          : layerOfSelection(role, resolved.modelRef) ?? 'user',
    }
  }
  if (strict.kind === 'unconfigured-role') {
    return { status: 'unavailable', reasonCode: 'model_not_configured' }
  }
  return { status: 'unavailable', reasonCode: 'unknown_model' }
}

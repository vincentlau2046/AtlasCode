/**
 * AtlasWeb effective model configuration contract v1 — 枚举单一常量源
 * （W-MODELCFG-1 工单 v1.2 §1-M1；契约锚 = docs/contracts/
 * atlasweb-model-config-contract-v1-snapshot.md 逐字快照 @e5f6e24a）。
 *
 * 冻结条款（契约 §Query response 末条）：「Register the field shapes and closed
 * enum values in the public schema before implementation. An additional enum
 * value or a change to an existing value's meaning requires a new negotiated
 * version.」——本表即公开 schema 登记面（M6 docs/model-config-schema-v1.md 互引）。
 * 运行时 v1 仅产子集（未产值仍为合法枚举成员，M6 null/可达性决策表显文）：
 *   - Source：project / local 不入 modelprovider 级联（settings 头注裁定）→
 *     运行时不产；builtin 仅缺省硬默认面可达。
 *   - ReasonCode：workspace_untrusted（现树无 trust 机制，grep 零命中）/
 *     configuration_invalid（settings 解析错误不阻断解析，passthrough 面）
 *     运行时不可达。
 *   - CredentialStatus：verified / invalid 需权威验证结果在案（现树无验证
 *     结果存储）→ 运行时仅产 unverified / missing（用户最小形裁定 2026-12-17）。
 */

export const MODEL_CONFIG_SCHEMA_VERSION = 1 as const

/** Source 六值冻结表（契约 wire types 逐字序）。 */
export const MODEL_CONFIG_SOURCES = [
  'builtin',
  'user',
  'project',
  'local',
  'environment',
  'policy',
] as const
export type ModelConfigSource = (typeof MODEL_CONFIG_SOURCES)[number]

/** ReasonCode 五值冻结表。 */
export const MODEL_CONFIG_REASON_CODES = [
  'model_not_configured',
  'unknown_model',
  'policy_denied',
  'workspace_untrusted',
  'configuration_invalid',
] as const
export type ModelConfigReasonCode = (typeof MODEL_CONFIG_REASON_CODES)[number]

/** CredentialStatus 四值冻结表。 */
export const MODEL_CONFIG_CREDENTIAL_STATUSES = [
  'unverified',
  'missing',
  'invalid',
  'verified',
] as const
export type ModelConfigCredentialStatus =
  (typeof MODEL_CONFIG_CREDENTIAL_STATUSES)[number]

/** Resolution / ModelChoice wire 形（契约逐字）。 */
export type ModelConfigResolution =
  | { status: 'resolved'; ref: string; source: ModelConfigSource }
  | { status: 'unavailable'; reasonCode: ModelConfigReasonCode }

export interface ModelConfigChoice {
  ref: string
  displayName: string
  source: ModelConfigSource
  reasonCode: ModelConfigReasonCode | null
  credentialStatus: ModelConfigCredentialStatus
}

export interface ModelConfigQueryResponse {
  schemaVersion: typeof MODEL_CONFIG_SCHEMA_VERSION
  effectiveDefault: ModelConfigResolution
  choices: ModelConfigChoice[]
  requested?: ModelConfigResolution
}

// ── 执行元数据（--model-metadata-version 1 opt-in 面）──────────────────

export const MODEL_METADATA_SCHEMA_VERSION = 1 as const

/** fallback 三值冻结表（契约 ModelMetadata）。 */
export const MODEL_METADATA_FALLBACK_VALUES = [
  'used',
  'not_used',
  'unknown',
] as const
export type ModelMetadataFallback = (typeof MODEL_METADATA_FALLBACK_VALUES)[number]

export interface ModelExecutionMetadata {
  schemaVersion: typeof MODEL_METADATA_SCHEMA_VERSION
  requestedRef: string | null
  observedRefs: string[]
  fallback: ModelMetadataFallback
}

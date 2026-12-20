/**
 * resolvePermissions — 统一能力判定单源（W-APPROVALRULES-1 W1；工单 v1.1
 * @d20b2f59 §1A + 冻结契约 v1 @c454dcbf §6）。
 *
 * 纯函数（依赖注入 snapshot 输入形）：capabilities 查询命令与执行面启动
 * 重解析共用同一判定链（「查询与执行共用判定」——查询只代表当时配置，
 * 正式启动重解析）。W1 判据 = 配置面投影；分类器真实接入判定 W3 落
 *（classifierAvailable 输入即接缝）。
 *
 * 判定序（fail-closed 依序，稳定 reason 五枚举）：
 *   1. requested 缺省 → default 可用；
 *   2. requested ∈ 五值（acceptEdits/bypassPermissions/default/dontAsk/
 *      plan）→ 可用（该值）；
 *   3. requested = auto → 依序：强制策略在场 → policy_denied；工作区不
 *      信任 → workspace_untrusted；模型不支持 → model_unsupported；分类
 *      器不可用 → classifier_unavailable；scope 歧义 → scope_denied；
 *      全过 → 可用（auto）。
 *
 * 不可用时 effective = 'default' 为查询面投影（宿主凭 available=false +
 * reason 判不可用——执行面显式 Auto 不可用 = 推理/副作用前结构化失败 +
 * 非零退出，禁静默降级，W3 落）。未知请求值 → scope_denied（fail-closed）。
 */
import type { ExternalPermissionMode } from '../shared'

export type RequestedPermissionMode = ExternalPermissionMode | 'auto'

export type PermissionUnavailableReason =
  | 'policy_denied'
  | 'workspace_untrusted'
  | 'model_unsupported'
  | 'classifier_unavailable'
  | 'scope_denied'

/** 查询/重解析共用的环境快照输入（组装方按正式执行 cwd/配置源投影）。 */
export type PermissionSnapshotInput = {
  requested: RequestedPermissionMode | null
  /** 强制策略在场（--permission-prompts none/restricted 等模式级强制）。 */
  policyForcePromptMode: boolean
  workspaceTrusted: boolean
  /** autoMode 配置 × 请求模型支持判定。 */
  modelSupported: boolean
  /** 分类器可用性（W1 = 配置面；W3 接真实分类器健康）。 */
  classifierAvailable: boolean
  /** scope 歧义（恢复冲突/跨域等）为 false。 */
  scopeUnambiguous: boolean
}

export type ResolvePermissionsResult =
  | { available: true; effective: RequestedPermissionMode; reason?: undefined }
  | {
      available: false
      effective: ExternalPermissionMode
      reason: PermissionUnavailableReason
    }

const EXTERNAL_MODES: ReadonlySet<string> = new Set([
  'acceptEdits',
  'bypassPermissions',
  'default',
  'dontAsk',
  'plan',
])

export function resolvePermissions(
  snapshot: PermissionSnapshotInput,
): ResolvePermissionsResult {
  const { requested } = snapshot
  if (requested === null) {
    return { available: true, effective: 'default' }
  }
  if (requested === 'auto') {
    if (snapshot.policyForcePromptMode) {
      return { available: false, effective: 'default', reason: 'policy_denied' }
    }
    if (!snapshot.workspaceTrusted) {
      return {
        available: false,
        effective: 'default',
        reason: 'workspace_untrusted',
      }
    }
    if (!snapshot.modelSupported) {
      return {
        available: false,
        effective: 'default',
        reason: 'model_unsupported',
      }
    }
    if (!snapshot.classifierAvailable) {
      return {
        available: false,
        effective: 'default',
        reason: 'classifier_unavailable',
      }
    }
    if (!snapshot.scopeUnambiguous) {
      return { available: false, effective: 'default', reason: 'scope_denied' }
    }
    return { available: true, effective: 'auto' }
  }
  if (EXTERNAL_MODES.has(requested)) {
    // 强制 prompts 模式与 bypass 冲突（SDD：显式 Auto 与强制跳过权限冲突
    // 拒；bypass 同理——capabilities 示例 bypass reason=policy_denied 先例）。
    if (requested === 'bypassPermissions' && snapshot.policyForcePromptMode) {
      return { available: false, effective: 'default', reason: 'policy_denied' }
    }
    return { available: true, effective: requested }
  }
  // 未知值 fail-closed（上层 argv 校验为 rc2；此为类型外防御）。
  return { available: false, effective: 'default', reason: 'scope_denied' }
}

/**
 * capabilities 全量模式投影（W1b；SDD §2 示例形：modes 六键并行条目，
 * 每键 resolvePermissions 独立判定——查询与执行共用同一链）。requested
 * 逐模式代入；环境判据全量共享。
 */
export type ModeCapability = { available: boolean; reason?: PermissionUnavailableReason }

export function projectCapabilityModes(
  env: Omit<PermissionSnapshotInput, 'requested'>,
): Record<RequestedPermissionMode, ModeCapability> {
  const modes = [
    'default',
    'acceptEdits',
    'dontAsk',
    'plan',
    'bypassPermissions',
    'auto',
  ] as const
  const out = {} as Record<RequestedPermissionMode, ModeCapability>
  for (const m of modes) {
    const r = resolvePermissions({ ...env, requested: m })
    out[m] =
      r.available === true
        ? { available: true }
        : { available: false, reason: r.reason }
  }
  return out
}

/**
 * W-ALLOWLIST-1 @0.1.150（工单 v1.2 @1d971166）：headless 执行侧 availableModels
 * 策略门 —— 查询/执行共享判定 + 启动快照。
 *
 * 裁决边界（工单 §2）：
 *   - 查询与执行共用解析后判定（§2-1）：本文件把 isRefDisclosable 的列表匹配
 *     核心抽为纯函数 isAllowedByPolicyList，查询面（modelConfigQuery.ts）与
 *     执行面（headless gate）同源调用——单源不复制。
 *   - 首选拒绝不可绕行（§2-2）：生效主选（显式 --model / 角色别名池头 /
 *     生效默认池头）被拒 → 任务级终态，零推理请求；即使池中还有允许项
 *     也不得偷换。候选跳过语义只作用于已进入的合法重试路径（请求内池
 *     水平 fallback / 回合级 fallbackModels）。
 *   - 策略门独立于权限模式（§2-5）：判定不依赖任何工具授权回调，bypass
 *     两写法同判（gate 在 runHeadless 创建，先于权限面组装，无条件生效）。
 *   - TUI 全链零变（§2-4 / ⑤）：gate 以显式参数（deps/args）穿透引擎链，
 *     仅 headless runHeadless 创建并注入；无进程全局开关（TUI 不传 =
 *     引擎/Provider 全部消费点 undefined = 0.1.149 行为逐字）。
 *   - 脱敏（工单 §3 结果协议）：本文件全部错误/判定文案零白名单、零候选池、
 *     零凭据、零原始配置泄漏。
 *
 * 启动快照（工单 §3 配置读取时点，v1.2 精确化）：快照点 = runHeadless 内
 * `--settings`/flag 合并完成之后、首次模型解析（print.ts strictModelRef 块）
 * 之前 —— createModelPolicyGate() 在该点位一次性固定：availableModels 列表、
 * 三角色池解析后 modelId 集（含 ATLAS_<ROLE>_MODEL 环境臂当时值）。判定输入
 * 后续不逐请求重读；运行中改白名单（含撤销许可）下一次调用生效。
 * resetSettingsCache 调用点与时机 → 判定单披露（settings.ts 域）。
 */

import {
  MODEL_ROLES,
  getRoleModel,
  getRoleModels,
  normalizeModelRefWithProviders,
  resolveModel,
  type ModelRole,
  type ResolvedModel,
} from './roles'
import { getEndpointConfigSource } from './roles'

/** 策略判定入参最小形（resolved 子集；避免把整个 ResolvedModel 拖进纯面）。 */
export interface PolicyCheckEntry {
  modelRef: string
  modelId: string
}

/** 角色池视图（收集器产物）：池成员 modelId 集 + 池首视图。 */
export interface PolicyRoleViews {
  rolePoolModelIds: Record<string, string[]>
  rolePoolHeads: Record<string, string | undefined>
}

/**
 * 角色池视图收集器（查询面 isRefDisclosable 与执行面快照单源）：每角色
 * 池成员解析后 modelId 集（小写去重）+ 池首视图（getRoleModel 语义 =
 * 直配 model 优先，否则池首解析后 modelId）。调用时点即视图时点——
 * 查询面逐 CLI 调用取活值（= 该进程启动快照），执行面在 runHeadless
 * 快照点位取一次冻结。
 */
export function collectPolicyRoleViews(): PolicyRoleViews {
  const rolePoolModelIds: Record<string, string[]> = {}
  const rolePoolHeads: Record<string, string | undefined> = {}
  for (const role of MODEL_ROLES as readonly ModelRole[]) {
    const ids: string[] = []
    for (const ref of getRoleModels(role)) {
      const r = resolveModel(
        normalizeModelRefWithProviders(ref, getEndpointConfigSource().getProviders()),
      )
      if (!r) continue
      const id = r.modelId.trim().toLowerCase()
      if (!ids.includes(id)) ids.push(id)
    }
    rolePoolModelIds[role] = ids
    rolePoolHeads[role] = getRoleModel(role)
  }
  return { rolePoolModelIds, rolePoolHeads }
}

/**
 * 共享匹配核心（查询 isRefDisclosable 与执行 gate 单源）：
 *   - 空数组 = 全禁；直配命中（canonical ref 或裸 modelId 小写直中）；
 *   - 角色别名通配（表内角色名放行该角色池任一成员，按解析后 modelId）；
 *   - 池首视图命中（直配 model 或池首解析后 modelId，getRoleModel 语义）。
 * available 未设（undefined）不在本纯面内——两调用方各自短路全放行。
 */
export function isAllowedByPolicyList(
  entry: PolicyCheckEntry,
  available: readonly string[],
  rolePoolModelIds: Readonly<Record<string, readonly string[]>>,
  rolePoolHeads: Readonly<Record<string, string | undefined>>,
): boolean {
  if (available.length === 0) return false
  const list = available.map(m => String(m).trim().toLowerCase())
  const canonical = entry.modelRef.trim().toLowerCase()
  const modelId = entry.modelId.trim().toLowerCase()
  if (list.includes(canonical) || list.includes(modelId)) return true
  for (const e of list) {
    if (!(MODEL_ROLES as readonly string[]).includes(e)) continue
    const pool = rolePoolModelIds[e] ?? []
    if (pool.includes(modelId)) return true
    const head = rolePoolHeads[e]
    if (head !== undefined && head.trim().toLowerCase() === modelId) return true
  }
  return false
}

/** 执行侧策略门（启动快照形）。active = false 时调用方零门零开销。 */
export interface ModelPolicyGate {
  /** availableModels 已配置（含空数组）= 判定生效中 */
  readonly active: boolean
  /** 共享判定（启动快照输入；语义同查询 isRefDisclosable） */
  isAllowed(entry: PolicyCheckEntry): boolean
  /** ref 便捷形：解析后判定。不可解析 = 不拒（原 unknown_reference 错误路径保留）。 */
  deniesRef(ref: string): boolean
}

/**
 * 启动快照门工厂（headless runHeadless 快照点位调用）。availableModels 未设
 * = undefined（调用方零门；引擎/Provider 消费点保持 undefined = 零行为变更）。
 * 快照冻结：availableModels + collectPolicyRoleViews 当时值（含环境臂）。
 * Provider 表经 settings 缓存（进程级启动快照，headless 一次运行内无重置点）
 * + resolveModel 既有链解析——判定输入不逐请求重读。
 */
export function createModelPolicyGate(): ModelPolicyGate | undefined {
  const available = getEndpointConfigSource().getAvailableModels?.()
  if (available === undefined) return undefined
  const views = collectPolicyRoleViews()
  const frozenAvailable = [...available]
  return {
    active: true,
    isAllowed(entry: PolicyCheckEntry): boolean {
      return isAllowedByPolicyList(entry, frozenAvailable, views.rolePoolModelIds, views.rolePoolHeads)
    },
    deniesRef(ref: string): boolean {
      const normalized = normalizeModelRefWithProviders(ref, getEndpointConfigSource().getProviders())
      const resolved: ResolvedModel | undefined = resolveModel(normalized)
      if (!resolved) return false
      return !this.isAllowed({ modelRef: resolved.modelRef, modelId: resolved.modelId })
    },
  }
}

/** 任务级首选拒绝错误（结构化终态 errors 恰单元素 ["policy_denied"] 的判别锚）。 */
export class ModelPolicyDeniedError extends Error {
  constructor() {
    super(
      'model selection denied by availableModels policy: the effective model is not in the configured allowlist',
    )
    this.name = 'ModelPolicyDeniedError'
  }
}

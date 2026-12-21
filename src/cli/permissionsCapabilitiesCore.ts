/**
 * permissionsCapabilitiesCore — `atlascode permissions capabilities` 查询核心
 * （W-APPROVALRULES-1 W1b-ii，0.1.156 候；实施依据 = PR #47 SDD §2.1 +
 * 冻结契约 docs/contracts/atlasweb-permission-modes-rules.md + 工单
 * docs/2026-12-20-wapprovalrules1-ticket.md §1-A）。
 *
 * 契约红线（SDD §2.1 逐字折）：查询只读——零会话创建 / 零规则库 / 零 MCP
 * 启动 / 零 hooks / 零推理 / 零网络探测 / 零配置写入。查询只代表当时配置；
 * 新会话未分配 session_id 恒 null（本命令不创建会话，v1 恒 null）。
 *
 * snapshot 组装面（W1b-ii v1 形；各投影 = 正式执行同源）：
 *  - workspaceTrusted → readPersistedWorkspaceTrust：持久信任投影——读全局
 *    config 文件（kernel getGlobalClaudeFile 单源，W-0138A W0 收敛）
 *    projects[].hasTrustDialogAccepted 逐级上溯（键规范化 kernel
 *    normalizePathForConfigKey 单源同上；任何读/解析异常 fail-closed =
 *    untrusted（false））。
 *  - policyForcePromptMode → readPolicyForcePromptMode：policySettings 源
 *    （engine getSettingsForSource('policySettings')，企业管控单文件支）
 *    permissions.defaultMode ∈ {default, plan}（强制人工确认语义）→ true。
 *  - model / modelSupported → modelprovider resolveModelConfigQuery({}) 投影
 *    ——effectiveDefault resolved → ref + true；unavailable → null + false
 *    （与 `models resolve` 同一解析单源）。
 *  - classifierAvailable → v1 恒 false：SDD §2.3 逐字「不得把 auto-mode
 *    config/critique 可运行当作分类器已接通」——真实分类器 W3 落码后改为
 *    真投影；本常量即 W3 接缝位（resolvePermissions input 直接喂 false，
 *    capabilities 的 auto 键恒 classifier_unavailable，诚实反映 v1 形）。
 *
 * 判定本体 = src/permissions/resolvePermissions.ts projectCapabilityModes
 * （W1a 单源；本模块只做配置投影，不复制判定逻辑）。
 */

import { resolve as resolvePath } from 'path'

// W-0138A W0（0.1.157 候）：trust/config mirror 单源收敛（W6 合并义务）——
// getGlobalClaudeFile / normalizePathForConfigKey 镜像换 kernel 真实现
// （cli→kernel allow 边随本切片登记 eslint.config.mjs，cli 域扩 allow 先例
// 同型 S-C3 modelprovider / S3a tui→kernel）。
import { getGlobalClaudeFile } from '../kernel/utils/env.js'
import { normalizePathForConfigKey } from '../kernel/utils/pathKey.js'
import { getSettingsForSource } from '../engine'
import { resolveModelConfigQuery } from '../modelprovider'
import { getFsImplementation } from '../shared'
import {
  projectCapabilityModes,
  type PermissionSnapshotInput,
} from '../permissions'

/** v1 契约版本字面（--version-contract 唯一合法值）。 */
export const PERMISSIONS_CAPABILITIES_VERSION = '1'

/** 契约 rules 面固定形（冻结契约 §3 scope 双形；v1 两 scope 均协商开放）。 */
const CAPABILITIES_RULES = { v: 1, scopes: ['session', 'workspace'] } as const

export type CapabilitiesArgs = {
  json: true
  versionContract: '1'
  /** W-0138B（SDD §2.4）：显式模型 ref（additive optional）。 */
  model?: string
}

export type ParseCapabilitiesResult =
  | { ok: true; args: CapabilitiesArgs }
  | { ok: false; reason: string }

export const CAPABILITIES_USAGE =
  'Usage: atlascode permissions capabilities --json --version-contract 1 [--model <id>]\n'

/** binMain 早拦截 argv 手解析（严格形；拒绝一切未知/缺失/错值）。 */
export function parseCapabilitiesArgs(argv: string[]): ParseCapabilitiesResult {
  let json = false
  let versionContract: string | undefined
  let model: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === undefined) continue
    if (a === '--json') {
      json = true
      continue
    }
    if (a === '--version-contract') {
      versionContract = argv[++i]
      if (versionContract === undefined) {
        return { ok: false, reason: '--version-contract requires a value' }
      }
      continue
    }
    // W-0138B（0.1.157 候，SDD §2.4）：--model 可选参（additive——v1 旧
    // 调用零新增必填，version-contract 1 不动）。缺值 = 语法形 rc2；
    // 值不可解析（requested unavailable）= 语义形 rc0 invalid_request
    //（handler 层判，A 卡同文分界）。
    if (a === '--model') {
      model = argv[++i]
      if (model === undefined) {
        return { ok: false, reason: '--model requires a value' }
      }
      continue
    }
    return { ok: false, reason: `unknown argument '${a}'` }
  }
  if (!json) return { ok: false, reason: "missing required flag '--json'" }
  if (versionContract === undefined) {
    return {
      ok: false,
      reason: `missing required flag '--version-contract' (supported: ${PERMISSIONS_CAPABILITIES_VERSION})`,
    }
  }
  if (versionContract !== PERMISSIONS_CAPABILITIES_VERSION) {
    return {
      ok: false,
      reason: `unsupported version contract '${versionContract}' (supported: ${PERMISSIONS_CAPABILITIES_VERSION})`,
    }
  }
  return { ok: true, args: { json: true, versionContract: '1', model } }
}

/**
 * 全局 config 文件路径投影——W-0138A W0 单源收敛：kernel/utils/env
 * getGlobalClaudeFile（memoized；legacy .config.json 存在即用，否则
 * join(ATLAS_CONFIG_DIR ?? homedir(), '.atlas.json')）。原 cli 域内
 * globalConfigFilePaths 候选列表 mirror 整裁——语义等价（存在性门 vs
 * 读失败落空，fail-closed 出口同形）。
 */

/**
 * 持久信任投影：dir 或其任一祖先在全局 config projects[] 记有
 * hasTrustDialogAccepted → true。只读；读失败/解析失败/文件不存在 →
 * fail-closed false。deps 注入面供单测（零真实盘）。
 */
export async function readPersistedWorkspaceTrust(
  dir: string,
  deps: {
    readTextFile(path: string): Promise<string | null>
    normalizeKey(path: string): string
    resolve(...segments: string[]): string
  } = {
    readTextFile: defaultReadTextFile,
    normalizeKey: defaultNormalizeKey,
    resolve: (...segments) => resolvePath(...segments),
  },
): Promise<boolean> {
  // 路径序 = getGlobalClaudeFile 单源（W-0138A W0 收敛）：legacy 门在
  // kernel memoize 内判定，此处单路径读取（ENOENT → null）。
  let raw: string | null = null
  try {
    raw = await deps.readTextFile(getGlobalClaudeFile())
  } catch {
    return false
  }
  if (raw === null || raw === '') return false
  let projects: Record<string, { hasTrustDialogAccepted?: boolean }> | undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      'projects' in parsed &&
      (parsed as { projects?: unknown }).projects !== null &&
      typeof (parsed as { projects?: unknown }).projects === 'object'
    ) {
      projects = (parsed as { projects: Record<string, unknown> }).projects as Record<
        string,
        { hasTrustDialogAccepted?: boolean }
      >
    }
  } catch {
    return false
  }
  if (projects === undefined) return false
  let current = deps.normalizeKey(deps.resolve(dir))
  while (true) {
    const entry = projects[current]
    if (entry !== undefined && entry.hasTrustDialogAccepted === true) return true
    const parent = deps.normalizeKey(deps.resolve(current, '..'))
    if (parent === current) return false
    current = parent
  }
}

function defaultReadTextFile(path: string): Promise<string | null> {
  const fs = getFsImplementation()
  return fs
    .readFile(path, { encoding: 'utf8' })
    .catch((e: unknown) => {
      const code = (e as { code?: string }).code
      if (code === 'ENOENT') return null
      throw e
    })
}

function defaultNormalizeKey(path: string): string {
  // W-0138A W0 单源收敛：kernel/utils/pathKey normalizePathForConfigKey
  //（原 cli 域内两步 mirror 整裁——语义逐字同：node normalize 解 . / .. →
  // 反斜杠统一正斜杠）。
  return normalizePathForConfigKey(path)
}

/** policySettings 源强制人工确认投影（v1 形：defaultMode ∈ {default, plan}）。 */
export function readPolicyForcePromptMode(): boolean {
  let settings: { permissions?: { defaultMode?: string } } | null
  try {
    settings = getSettingsForSource('policySettings') as
      | { permissions?: { defaultMode?: string } }
      | null
  } catch {
    return false
  }
  const mode = settings?.permissions?.defaultMode
  return mode === 'default' || mode === 'plan'
}

export type CapabilitiesSnapshotInputs = {
  workspaceId: string
  /** 正式执行同源模型解析（resolveModelConfigQuery effectiveDefault 投影）。 */
  model: string | null
  env: Omit<PermissionSnapshotInput, 'requested'>
}

/**
 * snapshot 单行 JSON 组装（判定走 W1a projectCapabilityModes 单源；本函数
 * 不复制判定逻辑）。session_id 恒 null（本命令零会话创建——契约红线）。
 */
export function buildCapabilitiesSnapshot(
  inputs: CapabilitiesSnapshotInputs,
): string {
  const modes = projectCapabilityModes(inputs.env)
  return (
    JSON.stringify({
      v: 1,
      workspace_id: inputs.workspaceId,
      session_id: null,
      model: inputs.model,
      modes,
      rules: CAPABILITIES_RULES,
    }) ?? ''
  )
}

/**
 * 正式执行同源模型投影。缺省（无 ref）= resolveModelConfigQuery({})
 * effectiveDefault（`models resolve` 同一解析单源——ref canonicalize + 门 +
 * source 归属）；--model 显式参（W-0138B §2.4）= resolveModelConfigQuery({ref})
 * requested 投影——resolved → { model: ref, modelSupported: true }；
 * unavailable → invalidRequest 标记（handler 层 rc0 invalid_request，A 卡
 * 同文分界——语义违规不出 snapshot）。
 */
export function readModelFace(ref?: string): {
  model: string | null
  modelSupported: boolean
  /** --model 显式参不可解析标记（SDD §2.5 rc0 invalid_request）。 */
  invalidRequest?: boolean
} {
  if (ref !== undefined) {
    const response = resolveModelConfigQuery({ ref })
    const requested = response.requested
    if (requested !== undefined && requested.status === 'resolved') {
      return { model: requested.ref, modelSupported: true }
    }
    return { model: null, modelSupported: false, invalidRequest: true }
  }
  const response = resolveModelConfigQuery({})
  const def = response.effectiveDefault
  if (def.status === 'resolved') {
    return { model: def.ref, modelSupported: true }
  }
  return { model: null, modelSupported: false }
}

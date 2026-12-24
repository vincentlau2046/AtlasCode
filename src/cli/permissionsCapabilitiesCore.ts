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
 *  - classifierAvailable → 真投影（W3 起）：isHeadlessClassifierAvailable()
 *    ——'small' 角色池非空（getRoleModels('small').length > 0，零网络探
 *    针）。W44-CS（0.1.171 候）：本文件旧头注「v1 恒 false 接缝位」过时
 *    删除（工单 §0 锚⑦实锤 + SDD §CS2 同步删除项）。
 *
 * 判定本体 = src/permissions/resolvePermissions.ts projectCapabilityModes
 * （W1a 单源；本模块只做配置投影，不复制判定逻辑）。
 */

import { join, resolve as resolvePath } from 'path'

// W-0138A W0（0.1.157 候）：trust/config mirror 单源收敛（W6 合并义务）——
// getGlobalClaudeFile / normalizePathForConfigKey 镜像换 kernel 真实现
// （cli→kernel allow 边随本切片登记 eslint.config.mjs，cli 域扩 allow 先例
// 同型 S-C3 modelprovider / S3a tui→kernel）。
import { stat as statPromise, open as openPromise } from 'fs/promises'
import { getGlobalClaudeFile } from '../kernel/utils/env.js'
import { normalizePathForConfigKey } from '../kernel/utils/pathKey.js'
import { getSettingsForSource } from '../engine'
import {
  getRoleModels,
  resolveModelConfigQuery,
  type ModelConfigCredentialStatus,
  type ModelConfigResolution,
} from '../modelprovider'
// W-P39-1 G2（0.1.159 候）：cli→engine session 子路径直连（engine barrel 未
// 导出 session/load；web runtimeDefault.ts scoped entry-point 先例同型——
// eslint.config.mjs 本文件 scoped 块登记 + 头注同记）。cli 域 allow 面已含
// engine 域。
import { loadSessionFile } from '../engine/session/load.js'
import { getProjectDir } from '../engine/session/paths.js'
import { getSessionEnv } from '../engine/session/env.js'
import type { TranscriptMessage } from '../engine/session/types.js'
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
  /** W-P39-1 G2（SDD §0）：会话持久态只读投影（additive optional；uuid
   * 语义违规 = 语义形 rc0 invalid_request——handler/core 层判，语法缺值
   * 才 rc2）。 */
  sessionId?: string
}

export type ParseCapabilitiesResult =
  | { ok: true; args: CapabilitiesArgs }
  | { ok: false; reason: string }

export const CAPABILITIES_USAGE =
  'Usage: atlascode permissions capabilities --json --version-contract 1 [--model <id>] [--session-id <uuid>]\n'

/** binMain 早拦截 argv 手解析（严格形；拒绝一切未知/缺失/错值）。 */
export function parseCapabilitiesArgs(argv: string[]): ParseCapabilitiesResult {
  let json = false
  let versionContract: string | undefined
  let model: string | undefined
  let sessionId: string | undefined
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
    // W-P39-1 G2（0.1.159 候，SDD §0）：--session-id 可选参（additive——
    // 同 --model 先例形）。缺值 = 语法形 rc2；值非 uuid 形 = 语义违规
    //（rc0 invalid_request——readSessionFace 判，与 --model 语义形同文
    // 分界：语法归 parse，语义归 core/handler）。
    if (a === '--session-id') {
      sessionId = argv[++i]
      if (sessionId === undefined) {
        return { ok: false, reason: '--session-id requires a value' }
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
  return { ok: true, args: { json: true, versionContract: '1', model, sessionId } }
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
 * W-P39-1 G2：session 块仅显式 --session-id 在场时出现（additive optional
 * ——旧消费者零破坏，P-T04 键集冻结单测锁）。
 */
// ── W44-CS CS2a（0.1.171 候）：capabilities additive auto_diagnostic ──
//
// SDD §CS2a：static-config-only 诊断投影——零网络探测（credential_status
// 恒 unverified|missing，verified|invalid 为冻结枚举保留位）；model_ref
// 仅在既有披露规则允许时返回（resolveModelConfigQuery requested 同一门），
// 否则 null。note 恒 'static_config_only'（v1 形显文）。

/** auto_diagnostic wire 形（四键冻结；credential_status ∈ unverified|missing）。 */
export type AutoDiagnostic = {
  configured: boolean
  model_ref: string | null
  credential_status: 'unverified' | 'missing'
  note: 'static_config_only'
}

/**
 * Auto 诊断投影（deps 注入缝——readSessionFace 同形；缺省 = 真实配置读：
 * 'small' 角色池非空 = configured（isHeadlessClassifierAvailable 同一判据），
 * 池首经模型解析单源披露门投影）。纯读零网络。
 */
export function buildAutoDiagnostic(deps?: {
  smallPoolRefs?: readonly string[]
  query?: typeof resolveModelConfigQuery
}): AutoDiagnostic {
  const pool = deps?.smallPoolRefs ?? getRoleModels('small')
  const note = 'static_config_only' as const
  if (pool.length === 0) {
    return { configured: false, model_ref: null, credential_status: 'missing', note }
  }
  const query = deps?.query ?? resolveModelConfigQuery
  const requested = query({ ref: pool[0] }).requested
  if (requested?.status === 'resolved') {
    const choices = query({}).choices
    const choice = choices.find((c) => c.ref === requested.ref)
    const credential: ModelConfigCredentialStatus | undefined =
      choice?.credentialStatus
    return {
      configured: true,
      model_ref: requested.ref,
      // 运行时可达子集 = unverified|missing（可达性表）；防御性归 missing。
      credential_status: credential === 'unverified' ? 'unverified' : 'missing',
      note,
    }
  }
  return { configured: true, model_ref: null, credential_status: 'missing', note }
}

export function buildCapabilitiesSnapshot(
  inputs: CapabilitiesSnapshotInputs,
  session?: CapabilitiesSessionBlock,
  autoDiagnostic?: AutoDiagnostic,
): string {
  const modes = projectCapabilityModes(inputs.env)
  const payload: Record<string, unknown> = {
    v: 1,
    workspace_id: inputs.workspaceId,
    session_id: null,
    model: inputs.model,
    modes,
    rules: CAPABILITIES_RULES,
  }
  // W44-CS CS2a（0.1.171 候）：additive 可选——handler 恒传（生产 stdout
  // 恒含）；缺省（旧调用面）顶层键集 v1 守恒（P-T04 形零变，CAP1 锁）。
  if (autoDiagnostic !== undefined) {
    payload['auto_diagnostic'] = autoDiagnostic
  }
  if (session !== undefined) {
    payload['session'] = {
      session_id: session.sessionId,
      model: session.model,
      permission_mode: session.permissionMode,
    }
  }
  return JSON.stringify(payload) ?? ''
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

// ── W-P39-1 G2（0.1.159 候，SDD v1.0 @077188de §0 + W0 勘察 @c83c91a2）──
//
// session 块只读投影：读路径 = loadSessionFile（W0-① 纯读
// `<projectsDir>/<sanitized originalCwd>/<sid>.jsonl`，零写零宿主 scope
// 面）；路径键 = 发起进程自身 workspace（getSessionEnv().getOriginalCwd()）
// ——他 workspace/他用户的 session id 解析到本 scope 内不存在的路径，与
// 无记录同形（W0-② 钉形：跨域并入 session_not_found，防存在性探针——
// v1 零 scope_denied）。
//
// session.model 投影源 = 转录末位 assistant 记录 message.model（历史事实
// ——最后落档回合实收模型，W0-③：resume 显式 --model 重解析胜出、会话
// 原模型不锁，投影非 resume 期预测）。投影经 resolveModelConfigQuery({ref})
// 同一披露门（门拒 → unavailable/policy_denied，ref 不发——SDD 必改 1b
// 行为钉）。形 = 冻结契约 ModelConfigResolution 逐字（docs/
// model-config-schema-v1.md 单源；Ruling 1——SDD 括注里 resolved 形的
// reasonCode/credentialStatus 为对契约类型的转写误，契约是 binding
// authority，「零自创第二形」红线：resolved 形 = {status, ref, source}）。
//
// session.permission_mode v1 恒 null（W0-① 钉形：engine 转录零 permission
// 模式记录——transcript type:'mode' 记录 = coordinator|normal 工作台态
// （session/types.ts ModeEntry），非权限模式；fail-closed 不猜）。
//
// 失败闭集（SDD 必改 2b，rc0 业务形）：
//   invalid_request（uuid 语义违规）| session_not_found（ENOENT，跨域
//   并入）| read_failed（在档但 stat 异常/读/解析失败——与 not_found
//   互斥拆分）。

/** session 块 wire 形（snapshot.session；仅 --session-id 在场出现）。 */
export type CapabilitiesSessionBlock = {
  sessionId: string
  /** 契约 v1 Resolution 逐字；转录零 assistant 模型记录 → null（Ruling
   * 2——SDD 未覆盖空转录边，fail-closed 不猜）。 */
  model: ModelConfigResolution | null
  /** v1 恒 null（W0 钉形，Ruling 3）。 */
  permissionMode: null
}

export type SessionFaceResult =
  | { kind: 'ok'; projection: CapabilitiesSessionBlock }
  | { kind: 'invalid_request' }
  | { kind: 'session_not_found' }
  | { kind: 'read_failed' }

/** uuid 规范形判别（P-T05 语义违规核；大小写不敏感）。 */
export function isWellFormedSessionId(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    v,
  )
}

/**
 * 转录文件存在性 + 读可达性三态判别核。
 *
 * ★loadTranscriptFile 吞错语义锚（load.ts catch：域定型错 TooLarge/
 * ChangedDuringRead 上抛，**其余读取失败吞为空载**——EACCES/损坏均落空
 * Map）：read_failed 不可经装载异常触达，必须在本探针判定——stat ok 后
 * 追加 openSync('r') 读可达探测（零内容读取，副作用面 = open+close 一对
 * fd；读失败 fail-closed → read_failed，杜绝「不可读混映 ok+空投影」——
 * SDD 必改 2a 禁形）。ENOENT → missing（跨域并入同值，W0-②）。
 */
type SessionFileStat = 'ok' | 'missing' | 'unreadable'

async function defaultSessionFileExists(sessionId: string): Promise<SessionFileStat> {
  const file = join(
    getProjectDir(getSessionEnv().getOriginalCwd()),
    `${sessionId}.jsonl`,
  )
  try {
    await statPromise(file)
  } catch (e) {
    return (e as { code?: string }).code === 'ENOENT' ? 'missing' : 'unreadable'
  }
  let handle: Awaited<ReturnType<typeof openPromise>>
  try {
    handle = await openPromise(file, 'r')
  } catch (e) {
    if ((e as { code?: string }).code === 'ENOENT') return 'missing'
    return 'unreadable'
  }
  await handle.close()
  return 'ok'
}

/** 转录装载（W0-① 勘察读路径单源 = loadSessionFile）。 */
async function defaultLoadSessionMessages(
  sessionId: string,
): Promise<Map<string, TranscriptMessage>> {
  const loaded = await loadSessionFile(sessionId)
  return loaded.messages
}

/**
 * session 块只读投影核。deps 注入面供单测（零真实盘；readPersistedWorkspace
 * Trust 先例同型）——resolveRequested 缺省 = resolveModelConfigQuery({ref})
 * .requested 单源单行委托（注入仅测试缝，行为面单源不复制）。
 */
export async function readSessionFace(
  sessionId: string,
  deps: {
    isWellFormed(v: string): boolean
    sessionFileExists(sessionId: string): Promise<SessionFileStat>
    loadSessionMessages(sessionId: string): Promise<Map<string, TranscriptMessage>>
    resolveRequested(ref: string): ModelConfigResolution | undefined
  } = {
    isWellFormed: isWellFormedSessionId,
    sessionFileExists: defaultSessionFileExists,
    loadSessionMessages: defaultLoadSessionMessages,
    resolveRequested: ref => resolveModelConfigQuery({ ref }).requested,
  },
): Promise<SessionFaceResult> {
  if (!deps.isWellFormed(sessionId)) return { kind: 'invalid_request' }
  const stat = await deps.sessionFileExists(sessionId)
  if (stat === 'missing') return { kind: 'session_not_found' }
  if (stat === 'unreadable') return { kind: 'read_failed' }
  let messages: Map<string, TranscriptMessage>
  try {
    messages = await deps.loadSessionMessages(sessionId)
  } catch {
    return { kind: 'read_failed' }
  }
  // 末位 assistant 记录 message.model（Map 迭代序 = 装载序 = 文件行序——
  // 历史事实取「最后落档回合」）。
  let rawModel: string | undefined
  for (const m of messages.values()) {
    if (m.type !== 'assistant') continue
    const inner = (m as { message?: { model?: unknown } }).message
    if (
      inner !== undefined &&
      inner !== null &&
      typeof inner === 'object' &&
      typeof (inner as { model?: unknown }).model === 'string'
    ) {
      const v = (inner as { model: string }).model
      if (v.length > 0) rawModel = v
    }
  }
  // Ruling 2：无 assistant 模型记录（空转录/纯 user 记录）→ null（fail-
  // closed 不猜）；披露门经 resolveRequested（resolveModelConfigQuery 单源
  // ——门拒 unavailable/policy_denied 逐字透传，ref 不发）。
  const model =
    rawModel === undefined
      ? null
      : (deps.resolveRequested(rawModel) ?? null)
  return {
    kind: 'ok',
    projection: {
      sessionId,
      model,
      permissionMode: null,
    },
  }
}

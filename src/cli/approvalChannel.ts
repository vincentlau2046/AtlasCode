/**
 * -p 审批通道（0.1.129 锁面呈批书 §1 C1，批复 @af5684e9 + C1-g 补注册
 * @adb4b497）：`--approval-channel=stream-json` opt-in flag 在场时，ask
 * 权限决断改走结构化 stdout 事件 + stdin 决策行（禁复用 SDK control_request
 * 面——structuredIO 控制协议不触）。
 *
 * wire 形（预注册 C1-c）：
 *   stdout: {"type":"approval_request","approval_id","tool_name",
 *            "input_digest":{...},"session_id"}
 *   stdin:  {"type":"approval_response","approval_id",
 *            "decision":"approved"|"denied"|"expired"}
 *
 * 纪律（预注册锚）：
 *   - pending-gated（C1-d）：stdin 读取仅在 approval_request 已发未决窗口内
 *     发生——无审批回合零 stdin 读取（r-20261122 防悬挂定谳兼容面）。
 *   - 超时唯一权威 = kernel（C1-e）：本通道零独立超时——终态完备性由
 *     runner↔kernel 契约保证（approved/denied/expired 行回写；voidedByCancel
 *     走 abort→kill，EOF 即 fail-closed deny）。
 *   - 七字段纪律：input_digest = 受控白名单摘要（C1-c），正文/令牌/待批内容
 *     禁入。
 *   - malformed / 未知 approval_id 决策行 → warn + 继续等待（fail-closed，
 *     不悬挂不误判——kernel 权威）。
 */
import { createHash, randomUUID } from 'node:crypto'
// W-0138B：审批触发原因映射面（§2.1/§2.5——wire 序列化闭集校验）。
import { serializeApprovalRequestReason, type ApprovalRequestReason } from './permissionsApprovalReason'
// W47-CD CD0：file_preview 臂类型（构造器单源在 ./filePreviewArm——装配点 =
// print.ts settleApprovalViaChannel；本文件只消费类型 + digest/重哈希判定面）。
import type { FilePreviewArm } from './filePreviewArm'
import type { AgentApprovalPreview } from './agentApprovalPreview'

// ── W-APPROVALPREVIEW-1（0.1.154 契约，D7 完整性 + D8 绑定一次性）──
// 冻结落钉 c/d/e/f 见工单 §6；wire v2 = approval_request 增 operation_id /
// kind / purpose / input_digest{state,reason?,fields}（0.1.129 C1-c 七字段
// 纪律升级：state≠complete 不发正文片段）。

/** kind 四类映射（D7；登记面 = 冻结注册表，未登记 → other 禁批）。 */
const COMMAND_TOOLS = new Set(['Bash', 'PowerShell'])
const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'NotebookEdit'])
const NETWORK_TOOLS = new Set(['WebFetch', 'WebSearch'])

export type ApprovalKind = 'command' | 'file' | 'network' | 'other' | 'plan' | 'agent'

/** W-P40-3 AC-05（0.1.164 候）：kind 'plan' 登记面——ExitPlanMode 审批对象
 * = 计划载荷本体，臂即安全投影（§10 订正 1；'other' 未登记语义零变）。 */
const PLAN_TOOLS = new Set(['ExitPlanMode'])

/**
 * W4（0.1.156 候）：Always 候选型（approval_request.rule_offer 载荷本体；
 * 引擎组装面在 approvalRulesStore.assembleRuleOffer——客户端只读预览）。
 */
export type RuleOffer = {
  offer_id: string
  preview: string
  scopes: ReadonlyArray<'session' | 'workspace'>
  expires_at: string
  revision: number
}

/** per-tool 必需投影字段（命令=完整含末参；WebFetch=url；WebSearch=query）。 */
function requiredFieldOf(toolName: string): string | undefined {
  if (COMMAND_TOOLS.has(toolName)) return 'command'
  if (toolName === 'WebFetch') return 'url'
  if (toolName === 'WebSearch') return 'query'
  return undefined
}

export function classifyApprovalKind(toolName: string): ApprovalKind {
  if (COMMAND_TOOLS.has(toolName)) return 'command'
  if (FILE_TOOLS.has(toolName)) return 'file'
  if (NETWORK_TOOLS.has(toolName)) return 'network'
  if (PLAN_TOOLS.has(toolName)) return 'plan'
  return 'other'
}

/** 落钉 c：v1 wire 无内容字段（仅 command?/target?）→ Edit/Write 变更内容
 * 事实不可批（state 非 complete，reason=sensitive）；Read 可 complete。
 * 写操作可批化须 wire 内容扩展先报审，禁实现层自开旁路。 */
const V1_NONAPPROVABLE_FILE_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit'])

// ── W-P40-3 AC-05 plan 臂（工单 v1.3 §9+§10 冻结面）──────────────────

/** plan 臂 content 量级上限（SDD 冻结值；UTF-8 字节）。超限 → too_large
 * fail-closed 不可批（审批载荷禁截断——截断进审批 = 批准未见全文）。 */
export const PLAN_ARM_MAX_BYTES = 65536

/** plan 臂键闭集（§9 分叉 a 全集合形——envelope 控制键入闭集；闭集外键
 * fail-closed 臂整弃，半形禁）。content 仅 complete 态在；version 仅
 * complete/too_large 态在（absent = 无计划提交，sha256("") 谎报形禁）。 */
export type PlanArm = {
  v: 1
  plan_file?: string
  plan_slug?: string
  version?: string
  content_state: 'complete' | 'too_large' | 'absent'
  content?: string
}

/** 臂身份解析源（print.ts 注入——planDomain 只读窥视；测试缝注入位）。 */
export type PlanArmIdentity = { slug?: string; file?: string }

/**
 * plan 臂组装（kind==='plan' 专用；content 源 = tool input.plan 提交版——
 * 用户所批准对象，plans 目录文件态可能滞后禁作源；version = sha256 同源）。
 * 纯函数零 fs 面（身份经注入）——组装异常由调用方臂整弃（P-8 禁半形臂）。
 */
export function buildPlanArm(
  input: Record<string, unknown> | undefined,
  identity: PlanArmIdentity = {},
): PlanArm {
  const plan = input?.['plan']
  if (typeof plan !== 'string') {
    // 无计划提交（plan=null/缺省）——absent 形：臂仍在（宿主可区分「无
    // 计划提交」vs「旧引擎无臂」）；身份面可解析时保留；version 省略
    //（sha256("") = 「提交了空计划」谎报形，§9 分叉 b）。
    return {
      v: 1,
      ...(identity.slug !== undefined ? { plan_slug: identity.slug } : {}),
      ...(identity.file !== undefined ? { plan_file: identity.file } : {}),
      content_state: 'absent',
    }
  }
  const bytes = Buffer.byteLength(plan, 'utf8')
  const tooLarge = bytes > PLAN_ARM_MAX_BYTES
  return {
    v: 1,
    ...(identity.slug !== undefined ? { plan_slug: identity.slug } : {}),
    ...(identity.file !== undefined ? { plan_file: identity.file } : {}),
    // version = 全文 hash（too_large 态仍为全文 hash——身份面不随可见性降级）
    version: createHash('sha256').update(plan, 'utf8').digest('hex'),
    content_state: tooLarge ? 'too_large' : 'complete',
    ...(tooLarge ? {} : { content: plan }),
  }
}

/**
 * plan kind digest 面（state complete ⇔ 审批对象全可见——§10 订正 1）：
 * complete/absent → complete（臂即安全投影，fields 不重复投影）；too_large →
 * unavailable plan_too_large（0.1.155 不可批语义——approved 经落钉 c 通用门
 * fail-closed 映射 deny）。
 */
export function digestFromPlanArm(arm: PlanArm): ApprovalDigest {
  if (arm.content_state === 'too_large') {
    return { state: 'unavailable', reason: 'plan_too_large', fields: {} }
  }
  return { state: 'complete', fields: {} }
}

/**
 * W47-CD CD0b：file_preview 臂 digest 面（镜像 digestFromPlanArm——complete
 * ⇔ 审批对象全可见）。sensitive → unavailable/sensitive（既有 reason 闭集
 * 内，零扩集）；too_large/unavailable → unavailable/unavailable（精确态由臂
 * 自身 content_state 携带，digest reason 面只做 fail-closed 兜底）。
 */
export function digestFromFilePreviewArm(arm: FilePreviewArm): ApprovalDigest {
  if (arm.content_state === 'sensitive') {
    return { state: 'unavailable', reason: 'sensitive', fields: {} }
  }
  if (arm.content_state !== 'complete') {
    return { state: 'unavailable', reason: 'unavailable', fields: {} }
  }
  return { state: 'complete', fields: {} }
}

/** D7 reason 四值闭集（冻结；扩集须工单修订）。 */
export type ApprovalDigestReason =
  | 'policy'
  | 'sensitive'
  | 'unknown'
  | 'unavailable'
  // W-P40-3 AC-05（工单 v1.3 §10 订正 2）：plan 臂超限 → 不可批（0.1.155
  // fail-closed 语义——载荷未随行 = 不可见 = 不可批，approved 决策经落钉 c
  // 通用门 fail-closed 映射 deny）。
  | 'plan_too_large'

/** D7 完整性上限：值 ≤8192 UTF-8 字节逐字一致（禁修剪规范化）；超限 →
 * truncated 且该字段不进 fields（command 面即「无 command」）。 */
export const DIGEST_COMPLETE_MAX_BYTES = 8192

/** 落钉 d：purpose ≤256 UTF-8 字节单行（引擎强制脱敏）。 */
export const PURPOSE_MAX_BYTES = 256

export type ApprovalDigest = {
  state: 'complete' | 'truncated' | 'unavailable'
  /** state≠complete 时给因（四值闭集）。 */
  reason?: ApprovalDigestReason
  /** 安全投影字段（仅白名单键；逐字一致，零修剪）。 */
  fields: Record<string, string>
}

/** 终端控制/方向控制/不可安全显示字符拒绝（LF 多行允许，\t 同允许——
 *  命令合法字符，非显示伪装面）。拒绝面（安全审查 finding ② 扩集）：
 *  C0/C1 控制（除 LF/\t）、bidi 嵌入/覆盖/isolate（U+202A–202E）、
 *  方向标记与零宽族（U+200B–200F）、行/段分隔符（U+2028/2029）、
 *  ALM（U+061C）、invisible operators/word joiner 段（U+2060–206F）、
 *  软连字符（U+00AD）——display-safe 投影单一事实源，sanitizePurpose
 *  同源消费。 */
const UNSAFE_DISPLAY_RE =
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\u00ad]/
// 仅用于 replace 的独立全局副本（勿加 g 到上式——.test() 有状态
// lastIndex；本对象永不参与 test）。
const UNSAFE_DISPLAY_RE_GLOBAL = new RegExp(UNSAFE_DISPLAY_RE.source, 'g')

export function isSafeDisplayValue(v: string): boolean {
  return !UNSAFE_DISPLAY_RE.test(v)
}

/** D7 安全投影：input_digest 仅从白名单安全投影派生，禁另截原文。 */
export function buildApprovalDigest(
  toolName: string,
  input: Record<string, unknown> | undefined,
): ApprovalDigest {
  const kind = classifyApprovalKind(toolName)
  if (kind === 'file' && V1_NONAPPROVABLE_FILE_TOOLS.has(toolName)) {
    return { state: 'unavailable', reason: 'sensitive', fields: {} }
  }
  if (kind === 'other') {
    return { state: 'unavailable', reason: 'unknown', fields: {} }
  }
  if (kind === 'plan') {
    // plan kind digest = 臂感知（requestApproval 经 digestFromPlanArm 计算
    // ——本函数无臂上下文，fail-closed 缺省形；禁经 DIGEST_KEYS 误投
    // complete——plan 输入非白名单键，落此处即臂缺席形）。
    return { state: 'unavailable', reason: 'unknown', fields: {} }
  }
  const fields: Record<string, string> = {}
  let overLimitOrUnsafe = false
  for (const key of DIGEST_KEYS) {
    const value = input?.[key]
    if (typeof value !== 'string' || value.length === 0) continue
    if (!isSafeDisplayValue(value)) {
      overLimitOrUnsafe = true
      continue
    }
    if (Buffer.byteLength(value, 'utf8') > DIGEST_COMPLETE_MAX_BYTES) {
      overLimitOrUnsafe = true
      continue
    }
    fields[key] = value
  }
  if (overLimitOrUnsafe) {
    return { state: 'truncated', fields }
  }
  // per-tool 必需核验（安全审查 finding ③：按具体工具而非宽 kind 定投影）：
  // command 须最终完整命令含末参（command 字段）；WebFetch 须目标完整
  // url；WebSearch 须 query；file/other 无单必需字段（Read 可 complete）。
  const requiredField =
    requiredFieldOf(toolName)
  if (requiredField !== undefined && !(requiredField in fields)) {
    return { state: 'unavailable', reason: 'unavailable', fields }
  }
  return { state: 'complete', fields }
}

/** 落钉 d：单行化（控制字符剥除）+ ≤256 UTF-8 字节截断（字节安全）。 */
export function sanitizePurpose(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  // 与 isSafeDisplayValue 同源字符集（display-safe 投影单一事实源）。
  // 全局副本逐匹配替换（安全审查 finding ①：非全局 replace 仅清首个匹配）。
  const oneLine = raw
    .replace(/[\n\r\t\v\f]+/g, ' ')
    .replace(UNSAFE_DISPLAY_RE_GLOBAL, ' ')
    .trim()
  if (oneLine === '') return undefined
  let out = oneLine
  while (Buffer.byteLength(out, 'utf8') > PURPOSE_MAX_BYTES) {
    out = out.slice(0, Math.ceil(out.length * 3 / 4))
  }
  return out
}

/** input_digest 受控白名单键（C1-c 预注册：file_path/command/description/url/pattern）。 */
const DIGEST_KEYS = [
  'file_path',
  'command',
  'description',
  'url',
  'pattern',
  'query',
] as const

/** 摘要值截断上限（C1-c 预注册 200 字符）。 */
export const DIGEST_VALUE_MAX_CHARS = 200

/** 从工具输入提取白名单摘要（字符串值截断；非字符串键忽略）。 */
export function buildInputDigest(
  input: Record<string, unknown> | undefined,
): Record<string, string> {
  const digest: Record<string, string> = {}
  if (input === undefined || input === null) return digest
  for (const key of DIGEST_KEYS) {
    const value = input[key]
    if (typeof value !== 'string' || value.length === 0) continue
    digest[key] =
      value.length <= DIGEST_VALUE_MAX_CHARS
        ? value
        : value.slice(0, DIGEST_VALUE_MAX_CHARS)
  }
  return digest
}

/** 决策行 wire 决策值（C1-c 预注册三值；voidedByCancel 不走 wire——C1-e）。 */
export type StreamJsonApprovalDecision = 'approved' | 'denied' | 'expired'

/** stdin 决策流 EOF（管道闭/未接）：fail-closed 信号，调用方映射 deny。 */
export class ApprovalStreamClosedError extends Error {
  constructor() {
    super('approval stream closed before decision received')
    this.name = 'ApprovalStreamClosedError'
  }
}

interface StreamJsonApprovalChannelDeps {
  /** stdout 写入口（print.ts = structuredIO.write，单写者纪律随其出队泵）。 */
  write(message: Record<string, unknown>): Promise<void>
  /** 决策行源（print.ts = process.stdin；DI 注入便于单测）。 */
  input: AsyncIterable<string>
  /** warn 面（非致命异常行；缺省 stderr）。 */
  warn?(line: string): void
  /**
   * W-APPROVALRULES-1 W4（0.1.156 候）：decide_and_save 处理面（print.ts
   * 注入——offer 校验 + 持久规则事务保存 + revision 绑定）。返回规则保存
   * 结果；存储失败映射八枚举失败码（落钉 A：独立失败事件 + 运行继续）。
   */
  decideAndSave?: (req: {
    approvalId: string
    operationId: string
    offerId: string
    scope: 'session' | 'workspace'
    expectedRevision: number
  }) => Promise<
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
  >
  /**
   * W47-CD CD0b：决策期重哈希面（print.ts 注入 = rehashTargetDefault 绑定
   * workspaceRoot）。filePreviewArm 在场且决策为 approved 时调用——当前
   * sha ≠ arm.pre_sha256 → approved 映射 denied（fail closed，SDD §CD0b）。
   */
  rehashTarget?: (pathDisplay: string) => string
}

/**
 * stream-json 审批通道实例（每 -p 进程一个；顺序 await——-p 单回合串行，
 * 通道迭代器跨请求持久，pending-gated 语义 = 仅在 next() 挂起点消费 stdin）。
 */
export class StreamJsonApprovalChannel {
  private readonly lineIterator: AsyncIterator<string>
  private lineBuffer = ''

  constructor(private readonly deps: StreamJsonApprovalChannelDeps) {
    this.lineIterator = deps.input[Symbol.asyncIterator]()
  }

  /**
   * 发出 approval_request（wire v2：operation_id/kind/purpose/input_digest
   * 结构化）并等待决策行。抛 ApprovalStreamClosedError =
   * stdin EOF（调用方映射 deny + reason）。
   *
   * D8 绑定：不可变待批记录（approval_id + 不透明 operationId + 会话 +
   * 工具身份 + kind + 生命周期）；决策行校验闭集 {approved,denied,expired}、
   * 拒未知动词/额外字段/错会话/重复（旧 ID 不复活——resolved 集合恒持）；
   * 落钉 c：Edit/Write approved 决策 fail-closed 映射 deny（v1 wire 无内容
   * 字段，禁实现层自开旁路）。
   */
  async requestApproval(req: {
    toolName: string
    input: Record<string, unknown> | undefined
    sessionId: string
    /**
     * W4（0.1.156 候）：Always 候选（default 模式普通可记忆 ask + 合约 §4
     * 合格工具才组装；print.ts 注入）。在场时 approval_request 附 rule_offer。
     */
    ruleOffer?: RuleOffer
    /**
     * W-0138B（0.1.157 候）：审批触发原因（SDD §2.1 additive optional——
     * 复用 v2 面不设新旗标；print.ts ask 分支 mapAskReason 注入）。wire
     * 序列化经闭集校验（未知值 fail-closed → unknown，§2.5/B-T10——审批流
     * 不因 reason 面中断）。硬红线：policy_denied 永不入本载荷（分集）。
     */
    reason?: ApprovalRequestReason
    /**
     * W-P40-3 AC-05（0.1.164 候，工单 v1.3 §9+§10）：plan 臂（kind==='plan'
     * 时由 print.ts 组装传入；键闭集 {v,plan_file?,plan_slug?,version?,
     * content_state,content?}，buildPlanArm 保证——通道逐字发射零解释）。
     * 缺席（组装失败臂整弃）→ digest 面 unavailable/unknown fail-closed。
     */
    planArm?: PlanArm
    /**
     * W47-CD CD0（0.1.174 候，工单 v1.0 @1dcffe04 §1）：file_preview 臂
     *（kind==='file' 且 toolName ∈ {Write, Edit} 时由 print.ts
     * settleApprovalViaChannel 组装传入；键闭集见 FilePreviewArm——SDD
     * §CD0a 样本全形含 post_sha256/diff(≤128KiB)/binary 三字段）。缺席
     *（组装失败/非文件工具/NotebookEdit）→ digest 面 buildApprovalDigest
     * fail-closed 兜底（Write/Edit 恒 unavailable/sensitive）。
     */
    filePreviewArm?: FilePreviewArm
    /** False keeps an unreviewable Agent request on the existing unavailable route. */
    agentPreview?: AgentApprovalPreview | false
  }): Promise<StreamJsonApprovalDecision> {
    const approvalId = randomUUID()
    const operationId = randomUUID() // 不透明 operationId（D8 绑定面）
    const scopedAgent = req.toolName === 'Agent' && req.agentPreview !== undefined
    const agentPreview = scopedAgent ? req.agentPreview || undefined : undefined
    const kind = agentPreview ? 'agent' : classifyApprovalKind(req.toolName)
    const digest: ApprovalDigest = agentPreview
      ? { state: 'complete', fields: {} }
      : kind === 'plan' && req.planArm !== undefined
        ? digestFromPlanArm(req.planArm)
        : req.filePreviewArm !== undefined
          ? digestFromFilePreviewArm(req.filePreviewArm)
          : buildApprovalDigest(req.toolName, req.input)
    const purpose = scopedAgent ? undefined : sanitizePurpose(req.input?.['description'])
    await this.deps.write({
      type: 'approval_request',
      approval_id: approvalId,
      operation_id: operationId,
      tool_name: req.toolName,
      kind,
      input_digest: digest,
      ...(purpose !== undefined ? { purpose } : {}),
      // W-0138B：reason additive（§2.1——闭集校验 fail-closed unknown；恒发
      // 确定性形，旧消费者 feature-detect 零破坏 B-T07）。
      reason: serializeApprovalRequestReason(req.reason),
      // W4：Always 候选（§2 rule_offer 形；scopes 双形 + 候选有效期 +
      // 规则集 revision 绑定）。
      ...(!scopedAgent && req.ruleOffer !== undefined
        ? {
            rule_offer: {
              v: 1,
              ...req.ruleOffer,
              scopes: [...req.ruleOffer.scopes],
            },
          }
        : {}),
      // W-P40-3 AC-05：plan 臂（additive optional——kind==='plan' 且组装
      // 成功时在场；闭集键形由 buildPlanArm 保证，通道逐字发射零解释；
      // 组装失败臂整弃 = 键缺席，digest 面 fail-closed 兜底）。
      ...(req.planArm !== undefined ? { plan: req.planArm } : {}),
      // W47-CD CD0：file_preview 臂（additive optional——镜像 plan 臂展开形
      // :408 先例；闭集键形由 buildFilePreviewArm 保证，通道逐字发射零
      // 解释）。approval_response 键不变（CD-08 旧端无感知）。
      ...(req.filePreviewArm !== undefined
        ? { file_preview: req.filePreviewArm }
        : {}),
      ...(agentPreview ? { agent_preview: agentPreview } : {}),
      session_id: req.sessionId,
    })
    // pending-gated 消费窗：仅此处拉 stdin 行（C1-d）。
    for (;;) {
      const line = await this.nextLine()
      if (line === null) throw new ApprovalStreamClosedError()
      const trimmed = line.trim()
      if (trimmed === '') continue
      let parsed: unknown
      try {
        parsed = JSON.parse(trimmed)
      } catch {
        this.warn(`[approval-channel] non-JSON decision line ignored`)
        continue
      }
      if (
        parsed === null ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed)
      ) {
        this.warn(`[approval-channel] non-object decision line ignored`)
        continue
      }
      const rec = parsed as Record<string, unknown>
      // D8：额外规则字段拒绝（允许键面 = type/approval_id/decision/session_id
      // + W4 decide_and_save 面五键）。
      const isDecideAndSave = rec.type === 'approval_decide_and_save'
      const allowedKeys = isDecideAndSave
        ? new Set([
            'type',
            'approval_id',
            'operation_id',
            'offer_id',
            'scope',
            'expected_revision',
          ])
        : new Set([
            'type', 'approval_id', 'decision', 'session_id',
            ...(agentPreview ? ['operation_id', 'input_sha256'] : []),
          ])
      const extraKeys = Object.keys(rec).filter(k => !allowedKeys.has(k))
      if (extraKeys.length > 0) {
        this.warn(
          `[approval-channel] decision with extra fields ignored (${extraKeys.join(',')})`,
        )
        continue
      }
      if (rec.type !== 'approval_response' && !isDecideAndSave) {
        this.warn(
          `[approval-channel] non-approval_response line ignored (type=${String(rec.type)})`,
        )
        continue
      }
      if (rec.approval_id !== approvalId) {
        // 旧 ID 不复活（resolved 集合见下）；未知/已决 ID 一律忽略。
        this.warn(
          `[approval-channel] decision for unknown approval_id ignored`,
        )
        continue
      }
      // D8：错会话拒绝（显式 session_id 在场且 ≠ 本会话）。
      if (
        typeof rec.session_id === 'string' &&
        rec.session_id !== req.sessionId
      ) {
        this.warn(`[approval-channel] decision for wrong session ignored`)
        continue
      }
      if (
        rec.decision === 'approved' ||
        rec.decision === 'denied' ||
        rec.decision === 'expired'
      ) {
        // 落钉 c/D7（fail-closed，安全审查加固）：state≠complete 的
        // approved 一律禁旁路——正文片段未达，宿主无从核验即批 = fail-open
        // 缝。kind 级检查（Edit/Write/NotebookEdit sensitive、other 未登
        // 记）保留为纵深；truncated/unavailable 的 Bash/WebFetch/WebSearch/
        // Read 同门（判别测试覆盖）。写操作可批化须 wire 内容扩展先报审。
        if (rec.decision === 'approved' && digest.state !== 'complete') {
          this.warn(
            `[approval-channel] approval denied fail-closed (digest not complete — payload not fully visible)`,
          )
          return 'denied'
        }
        if (rec.decision === 'approved' && agentPreview &&
            (rec.session_id !== req.sessionId || rec.operation_id !== operationId ||
              rec.input_sha256 !== agentPreview.input_sha256)) {
          this.warn('[approval-channel] decision for unverified Agent input ignored')
          continue
        }
        // W47-CD CD0b：决策期重哈希（SDD §CD0b——approved 决策落定前对目标
        // 文件重哈希，与装配时 pre_sha256 比对；失配 = 目标在决策窗内被外部
        // 改动 → approved 映射 denied fail closed，决定至多一次语义保持）。
        if (rec.decision === 'approved' && req.filePreviewArm !== undefined) {
          if (this.isDecisionTimeTargetChanged(req.filePreviewArm)) {
            this.warn(
              `[approval-channel] file approval denied fail-closed (decision-time rehash mismatch — target changed since approval request)`,
            )
            return 'denied'
          }
        }
        return rec.decision
      }
      // W4：decide_and_save 分支（契约 §2——审批 + 保存一消息；禁附带旧
      // decision 字段已由 allowedKeys 面保证）。保存结果独立回执（落钉 A：
      // 失败事件 + 运行继续）；审批决策不受规则保存失败拖累（approved 继续）。
      if (isDecideAndSave) {
        const scope = rec.scope
        const expectedRevision = rec.expected_revision
        if (
          scopedAgent || this.deps.decideAndSave === undefined ||
          typeof rec.offer_id !== 'string' ||
          rec.operation_id !== operationId ||
          (scope !== 'session' && scope !== 'workspace') ||
          typeof expectedRevision !== 'number'
        ) {
          await this.deps.write({
            type: 'approval_rule_result',
            v: 1,
            approval_id: approvalId,
            operation_id: operationId,
            status: 'failed',
            error: 'invalid_request',
          })
          continue
        }
        const result = await this.deps.decideAndSave({
          approvalId,
          operationId,
          offerId: rec.offer_id,
          scope,
          expectedRevision,
        })
        // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === true 判别。
        if (result.ok === true) {
          await this.deps.write({
            type: 'approval_rule_result',
            v: 1,
            approval_id: approvalId,
            operation_id: operationId,
            status: 'committed',
            rule_id: result.ruleId,
            scope,
            revision: result.revision,
          })
        } else {
          // 落钉 A：失败 = 独立事件 + 运行继续（八枚举失败码）
          await this.deps.write({
            type: 'approval_rule_result',
            v: 1,
            approval_id: approvalId,
            operation_id: operationId,
            status: 'failed',
            error: result.errorCode,
          })
        }
        // 保存失败不拖累决策：视为 approved 继续（digest fail-closed 门
        // 同样适用——complete 前置不变；决策期重哈希同门——file 臂在场的
        // approved 决策落定前重哈希校验，与通用分支同语义）。
        if (digest.state !== 'complete') {
          this.warn(
            `[approval-channel] file-write approval denied fail-closed (v1 wire has no content fields)`,
          )
          return 'denied'
        }
        if (req.filePreviewArm !== undefined && this.isDecisionTimeTargetChanged(req.filePreviewArm)) {
          this.warn(
            `[approval-channel] file approval denied fail-closed (decision-time rehash mismatch — target changed since approval request)`,
          )
          return 'denied'
        }
        return 'approved'
      }
      this.warn(
        `[approval-channel] malformed decision value ignored (${String(rec.decision)})`,
      )
    }
  }

  private warn(line: string): void {
    if (this.deps.warn !== undefined) {
      this.deps.warn(line)
      return
    }
    process.stderr.write(`${line}\n`)
  }

  /**
   * W47-CD CD0b：决策期重哈希判定（approved 决策落定前调用）。注入面缺席
   *（无 filePreviewArm 请求路径恒 false）→ 不校验；注入面在场 → rehash
   * 结果与 arm.pre_sha256 严格比对（'absent' 哨兵对称——新文件被他人创建
   * 即失配）。rehash 抛错 = 基础设施故障 → fail closed（denied 语义，禁
   * 审批流崩溃）。
   */
  private isDecisionTimeTargetChanged(arm: FilePreviewArm): boolean {
    if (this.deps.rehashTarget === undefined) return false
    try {
      return this.deps.rehashTarget(arm.path_display) !== arm.pre_sha256
    } catch {
      return true
    }
  }

  /** 跨请求持久行缓冲读取（\n 分帧；EOF → null）。 */
  private async nextLine(): Promise<string | null> {
    for (;;) {
      const newline = this.lineBuffer.indexOf('\n')
      if (newline !== -1) {
        const line = this.lineBuffer.slice(0, newline)
        this.lineBuffer = this.lineBuffer.slice(newline + 1)
        return line
      }
      const next = await this.lineIterator.next()
      if (next.done === true) return null
      this.lineBuffer += next.value
    }
  }
}

/**
 * -p 结构化答案通道（W-P40-1 首卡 AC-06，工单 v1.0 @0aa748b2 + v1.1 实勘
 * 合流）：`--ask-channel=stream-json` opt-in flag 在场时，AskUserQuestion
 * 工具的 ask 权限决断改走独立 stdout 请求 + stdin 答案行（形态 (A)——与
 * 审批通道物理分立，红线 1「答案不写审批 stdin」结构性满足；审批面
 * StreamJsonApprovalChannel 零触碰）。
 *
 * wire 形（预注 4）：
 *   stdout: {"type":"ask_user_request","v":1,"ask_id","tool_name",
 *            "questions":[...全量结构化载荷],"session_id"}
 *   stdin:  {"type":"ask_user_response","ask_id",
 *            "answers":{<questionText>:<answer>},
 *            "annotations"?:{<questionText>:{preview?,notes?}},"session_id"?}
 *
 * 纪律（工单红线四条 + 预注 4）：
 *   - 红线 1 反向分集（双向不串）：答案行 allowedKeys 闭集
 *     {type,ask_id,answers,annotations,session_id}——任何审批语义字段
 *    （decision 等）= 额外键 → fail-closed 丢弃；approval_response 行进
 *     本通道读窗 → 非 ask_user_response 丢弃（hub 按 type 分派前置拦截）。
 *   - 红线 2 无默认代选：通道零独立超时（超时唯一权威 = kernel，C1-e
 *     镜像）；EOF（管道闭/宿主亡）= AskStreamClosedError → 调用方映射
 *     ask 失败（禁伪装默认答案）。
 *   - 红线 3 一次性答复：resolved 集合恒持——一次性约束在答案侧不在投递
 *     侧（预注 4③）：同 ask 重复投递合法（host 刷新重发同 ask_id 幂等），
 *     已决 ask_id 的迟到答案行 fail-closed 丢弃（旧 ask_id 不复活，D8 镜像）。
 *   - 多问题原子性（预注 4⑤）：answers 须覆盖全部 questionText 且零未知
 *     键——部分答案 / 缺题 / 键外答案 = invalid 禁部分采信（warn + 继续等待）。
 *   - pending-gated（C1-d 镜像）：stdin 读取仅在 ask_user_request 已发未决
 *     窗口内发生。
 *   - 双 pending 窗读序（预注 4①）：StreamJsonLineHub 单迭代器按 type
 *     分派（approval_response/ask_user_response 各归通道视图）+ 独立生命
 *     周期（队列化互不阻塞）+ 未知行 fail-closed（无注册通道的 type → warn
 *     丢弃，C1-d 沿用）。
 *   - 脱敏（工单 §4 同族）：问题/答案载荷禁入日志/导出/诊断——本通道
 *     warn 面仅记行类型与原因，零载荷内容。
 */
import { randomUUID } from 'node:crypto'

/** stdin 答案流 EOF（管道闭/宿主亡）：fail-closed 信号，调用方映射 ask 失败。 */
export class AskStreamClosedError extends Error {
  constructor() {
    super('ask stream closed before answer received')
    this.name = 'AskStreamClosedError'
  }
}

/** 单题注记（wire 答案行 annotations 值闭集形；engine QuestionAnnotation 同构）。 */
export type AskUserAnnotation = {
  preview?: string
  notes?: string
}

/** 通道返回的答案（engine AskUserQuestionToolInput answers/annotations 面）。 */
export type AskUserAnswer = {
  answers: Record<string, string>
  annotations?: Record<string, AskUserAnnotation>
}

/**
 * 答案回填（print.ts 路由支消费）：把 wire 答案合入原工具输入——
 * answers 恒覆写、annotations 仅在在场时合入（其余键 metadata 等原样
 * 保留；checkPermissions updatedInput 面 = 引擎 call(args) 的 answers
 * 消费契约，mapToolResult per-answer 模板逐字兼容）。
 */
export function buildAnsweredInput(
  input: unknown,
  answer: AskUserAnswer,
): Record<string, unknown> {
  const base: Record<string, unknown> =
    input !== null && typeof input === 'object' && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>) }
      : {}
  base['answers'] = { ...answer.answers }
  if (answer.annotations !== undefined) {
    base['annotations'] = { ...answer.annotations }
  }
  return base
}

interface StreamJsonAskChannelDeps {
  observe?(id: string, stage: import('./webTurn').AskStage, elapsed: number, alreadyClosed: boolean): Promise<void>
  sourceClosed?(): boolean
  /** stdout 写入口（print.ts = structuredIO.write，单写者纪律随其出队泵）。 */
  write(message: Record<string, unknown>): Promise<void>
  /** 答案行源（print.ts = hub 视图；DI 注入便于单测）。 */
  input: AsyncIterable<string>
  /** warn 面（非致命异常行；缺省 stderr）。零载荷内容（脱敏纪律）。 */
  warn?(line: string): void
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/**
 * stream-json 答案通道实例（每 -p 进程一个；顺序 await——-p 单回合串行，
 * pending-gated 语义 = 仅在 requestAnswers 挂起点消费 stdin）。
 */
export class StreamJsonAskChannel {
  private readonly lineIterator: AsyncIterator<string>
  private lineBuffer = ''
  /** 红线 3：已决 ask_id 恒持集合（旧 ask_id 不复活——迟到答案 fail-closed）。 */
  private readonly resolvedAskIds = new Set<string>()

  constructor(private readonly deps: StreamJsonAskChannelDeps) {
    this.lineIterator = deps.input[Symbol.asyncIterator]()
  }

  /**
   * 发出 ask_user_request（questions 全量结构化载荷）并等待答案行。
   * 抛 AskStreamClosedError = stdin EOF（调用方映射 ask 失败，无默认代选）。
   *
   * 答案行校验闭集：type/ask_id/session/allowedKeys/原子性全过才采信；
   * 任一不过 → warn + 继续等待（fail-closed，kernel/调用方权威）。
   */
  async requestAnswers(req: {
    toolName: string
    /** 全量结构化 questions 载荷（engine AskUserQuestion[] 原样上 wire）。 */
    questions: ReadonlyArray<{ question: string }>
    sessionId: string
  }): Promise<AskUserAnswer> {
    const askId = randomUUID()
    const started = performance.now()
    const closed = this.deps.sourceClosed?.() ?? false
    const observe = (stage: import('./webTurn').AskStage) =>
      this.deps.observe?.(askId, stage, Math.floor(performance.now() - started), closed)
    await this.deps.write({
      type: 'ask_user_request',
      v: 1,
      ask_id: askId,
      tool_name: req.toolName,
      questions: req.questions.map(q => ({ ...q })),
      session_id: req.sessionId,
    })
    await observe('request_emitted')
    const questionTexts = req.questions.map(q => q.question)
    // pending-gated 消费窗：仅此处拉 stdin 行（C1-d 镜像）。
    for (;;) {
      const line = await this.nextLine().catch(async error => {
        await observe('channel_error')
        throw error
      })
      if (line === null) {
        await observe('stdin_eof')
        throw new AskStreamClosedError()
      }
      const trimmed = line.trim()
      if (trimmed === '') continue
      let parsed: unknown
      try {
        parsed = JSON.parse(trimmed)
      } catch {
        this.warn(`[ask-channel] non-JSON answer line ignored`)
        continue
      }
      if (!isPlainObject(parsed)) {
        this.warn(`[ask-channel] non-object answer line ignored`)
        continue
      }
      const rec = parsed
      // 反向分集 A（纵深；hub 已按 type 前置分派）：非答案行丢弃。
      if (rec['type'] !== 'ask_user_response') {
        this.warn(
          `[ask-channel] non-ask_user_response line ignored`,
        )
        continue
      }
      // 反向分集 B：allowedKeys 闭集——审批语义字段（decision 等）= 额外键
      // → fail-closed 丢弃（答案载荷永不含审批语义，红线 1）。
      const allowedKeys = new Set([
        'type',
        'ask_id',
        'answers',
        'annotations',
        'session_id',
      ])
      const extraKeys = Object.keys(rec).filter(k => !allowedKeys.has(k))
      if (extraKeys.length > 0) {
        this.warn(
          `[ask-channel] answer with extra fields ignored`,
        )
        continue
      }
      if (rec['ask_id'] !== askId) {
        // 红线 3：旧 ask_id 不复活（resolved 恒持）；未知 ID 一律忽略。
        this.warn(`[ask-channel] answer for unknown or resolved ask_id ignored`)
        continue
      }
      // 错会话拒绝（D8 镜像：显式 session_id 在场且 ≠ 本会话）。
      // C1a（消费端审计，0.1.164 第三链）：closed set 内字段
      // present-but-invalid ≠ absent——session_id 在场须为与待答会话相同的
      // 字符串（非字符串值〔数字/null 等〕= invalid → 跳行继续读，禁视同
      // 省略放行；D8 镜像同向从严）。
      const recSessionId = rec['session_id']
      if (recSessionId !== undefined) {
        if (
          typeof recSessionId !== 'string' ||
          recSessionId !== req.sessionId
        ) {
          this.warn(`[ask-channel] answer for wrong session ignored`)
          continue
        }
      }
      // 多问题原子性（预注 4⑤）：answers 须为对象、全覆盖、零未知键、
      // 值全字符串——部分答案 invalid 禁部分采信。
      const rawAnswers = rec['answers']
      if (!isPlainObject(rawAnswers)) {
        this.warn(`[ask-channel] answer with non-object answers ignored`)
        continue
      }
      const answers: Record<string, string> = {}
      let answersInvalid = false
      for (const [key, value] of Object.entries(rawAnswers)) {
        if (!questionTexts.includes(key)) {
          this.warn(`[ask-channel] answer for unknown question ignored`)
          answersInvalid = true
          break
        }
        if (typeof value !== 'string') {
          this.warn(`[ask-channel] answer with non-string value ignored`)
          answersInvalid = true
          break
        }
        answers[key] = value
      }
      if (answersInvalid) continue
      // C1b（消费端审计，0.1.164 第三链）：全覆盖核验用自有属性判定——
      // `in` 走原型链，问题文本为 'constructor'/'toString' 等 Object
      // prototype 名时缺答即被误判「已答」（答案结算原子性破口）。
      // Object.prototype.hasOwnProperty.call = 自有属性单源（禁原型链）。
      const hasOwnAnswer = (t: string): boolean =>
        Object.prototype.hasOwnProperty.call(answers, t)
      const missing = questionTexts.filter(t => !hasOwnAnswer(t))
      if (missing.length > 0) {
        this.warn(
          `[ask-channel] partial answer ignored (missing ${missing.length} question(s))`,
        )
        continue
      }
      // annotations 可选；在场时键面 ⊆ questionTexts、值闭集 {preview?,notes?}。
      let annotations: Record<string, AskUserAnnotation> | undefined
      const rawAnnotations = rec['annotations']
      if (rawAnnotations !== undefined) {
        if (!isPlainObject(rawAnnotations)) {
          this.warn(`[ask-channel] answer with non-object annotations ignored`)
          continue
        }
        annotations = {}
        let annotationsInvalid = false
        for (const [key, value] of Object.entries(rawAnnotations)) {
          if (!questionTexts.includes(key) || !isPlainObject(value)) {
            this.warn(`[ask-channel] answer with invalid annotation ignored`)
            annotationsInvalid = true
            break
          }
          const entry: AskUserAnnotation = {}
          const preview = value['preview']
          const notes = value['notes']
          if (preview !== undefined) {
            if (typeof preview !== 'string') {
              this.warn(`[ask-channel] answer with invalid annotation ignored`)
              annotationsInvalid = true
              break
            }
            entry['preview'] = preview
          }
          if (notes !== undefined) {
            if (typeof notes !== 'string') {
              this.warn(`[ask-channel] answer with invalid annotation ignored`)
              annotationsInvalid = true
              break
            }
            entry['notes'] = notes
          }
          const extraAnnotationKeys = Object.keys(value).filter(
            k => k !== 'preview' && k !== 'notes',
          )
          if (extraAnnotationKeys.length > 0) {
            this.warn(`[ask-channel] answer with invalid annotation ignored`)
            annotationsInvalid = true
            break
          }
          annotations[key] = entry
        }
        if (annotationsInvalid) continue
      }
      // 红线 3：一次性约束在答案侧——首个合格答案行即决（窗口随 return
      // 关闭）；本 ask_id 入 resolved 集合，迟到重复行 fail-closed。
      this.resolvedAskIds.add(askId)
      await observe('response_consumed')
      return {
        answers,
        ...(annotations !== undefined ? { annotations } : {}),
      }
    }
  }

  private warn(line: string): void {
    if (this.deps.warn !== undefined) {
      this.deps.warn(line)
      return
    }
    process.stderr.write(`${line}\n`)
  }

  /** 跨窗口持久行缓冲读取（\n 分帧；EOF → null）。 */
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

interface HubView {
  readonly accepted: ReadonlySet<string>
  readonly queue: string[]
}

/**
 * 双 pending 窗读序分派器（预注 4①）：单源 stdin 行按 type 分派到注册
 * 视图（approval_response/approval_decide_and_save → 审批通道视图；
 * ask_user_response → 答案通道视图），队列化 = 独立生命周期互不阻塞；
 * 未知 type / 无注册通道的 type → warn 丢弃（fail-closed，C1-d 沿用）。
 *
 * 零触碰锚：审批通道单独在役（无 --ask-channel）时 hub 不构造，审批通道
 * 直连 process.stdin——现役行为逐字；hub 仅在双通道组合在场时夹入。
 * 审批面收到 filter 后视图 = 只含其注册 type 的行——其内部未知行 warn
 * 支在 hub 形下不可达（前置拦截），fail-closed 语义等价（hub 侧同因丢弃）。
 */
export class StreamJsonLineHub {
  private readonly views: HubView[] = []
  private readonly lineIterator: AsyncIterator<string>
  private lineBuffer = ''
  private sourceDone = false
  get closed(): boolean { return this.sourceDone }
  /** source 拉取串行化锁：单源迭代器禁并发 next()（并发双窗下防一行两消费）。 */
  private pullChain: Promise<void> = Promise.resolve()

  constructor(
    private readonly input: AsyncIterable<string>,
    private readonly warn: (line: string) => void,
  ) {
    this.lineIterator = input[Symbol.asyncIterator]()
  }

  /** 注册一个按 type 集过滤的行视图（每通道一次）。 */
  view(acceptedTypes: readonly string[]): AsyncIterable<string> {
    const registered: HubView = {
      accepted: new Set(acceptedTypes),
      queue: [],
    }
    this.views.push(registered)
    // 迭代器闭包引用 hub 实例（approvalChannel 形镜像；类方法内自捕获既定形）。
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return {
      [Symbol.asyncIterator]() {
        return {
          async next(): Promise<IteratorResult<string>> {
            for (;;) {
              const queued = registered.queue.shift()
              if (queued !== undefined) {
                return { value: queued, done: false }
              }
              if (self.sourceDone) {
                return { value: undefined, done: true }
              }
              // 串行段：单源拉取独占（他链阻塞在锁上；本链拉取期间把异通道
              // 行路由进其队列，拿到本通道行即释放——独立生命周期不互阻塞面
              // = 队列化交付，非并发拉取）。
              const prev = self.pullChain
              let release: () => void = () => {}
              self.pullChain = new Promise<void>(resolve => {
                release = resolve
              })
              await prev
              try {
                // 锁内重查：等待锁期间他链可能已为本视图队列了行。
                const queuedUnderLock = registered.queue.shift()
                if (queuedUnderLock !== undefined) {
                  return { value: queuedUnderLock, done: false }
                }
                if (self.sourceDone) {
                  return { value: undefined, done: true }
                }
                const line = await self.pumpInto(registered)
                if (line !== null) {
                  return { value: line, done: false }
                }
              } finally {
                release()
              }
              // pumpInto 返回 null = 行去了别的视图或被丢弃；继续拉源。
            }
          },
        }
      },
    }
  }

  /** 拉一行源；命中 requester 注册 type → 返回该行，否则分派/丢弃并返回 null。 */
  private async pumpInto(requester: HubView): Promise<string | null> {
    for (;;) {
      const chunk = await this.nextLineChunkFromSource()
      if (chunk === null) {
        this.sourceDone = true
        return null
      }
      const trimmed = chunk.trim()
      if (trimmed === '') continue
      let parsed: unknown
      try {
        parsed = JSON.parse(trimmed)
      } catch {
        this.warn(`[line-hub] non-JSON line ignored`)
        continue
      }
      if (!isPlainObject(parsed)) {
        this.warn(`[line-hub] non-object line ignored`)
        continue
      }
      const type = parsed['type']
      if (typeof type !== 'string') {
        this.warn(`[line-hub] line without type ignored`)
        continue
      }
      const target = this.views.find(view => view.accepted.has(type))
      if (target === undefined) {
        this.warn(`[line-hub] line type with no registered channel ignored`)
        continue
      }
      if (target === requester) {
        // 交付原始分帧块（含 \n 终止符）——下游通道按 \n 分帧语义消费
        //（StreamJsonApprovalChannel/StreamJsonAskChannel nextLine 同契约）。
        return chunk
      }
      // 独立生命周期：异通道行入其队列（其窗口开启时消费），本视图继续等。
      target.queue.push(chunk)
    }
  }

  /** 拉源下一块（\n 终止符**保留**在块尾；EOF → null）。 */
  private async nextLineChunkFromSource(): Promise<string | null> {
    for (;;) {
      const newline = this.lineBuffer.indexOf('\n')
      if (newline !== -1) {
        const chunk = this.lineBuffer.slice(0, newline + 1)
        this.lineBuffer = this.lineBuffer.slice(newline + 1)
        return chunk
      }
      const next = await this.lineIterator.next()
      if (next.done === true) return null
      this.lineBuffer += next.value
    }
  }
}

/**
 * W-P40-1 首卡 AC-06 结构化答案通道（工单 v1.0 @0aa748b2 §5 框架细化）。
 *
 * 腿面：通道 wire 形 / 答案回路闭合 / 反向分集双向 / 原子性 / 一次性 /
 * EOF ask 失败 / hub 按 type 分派 + 旧消费者守恒 / buildAnsweredInput。
 * 零网络零真 stdin——write 面捕获数组、input 面 feed 泵（行带 \n 终止符，
 * 真实 stdin 分帧语义同构）。
 */
import { describe, expect, test } from 'bun:test'
import {
  AskStreamClosedError,
  StreamJsonAskChannel,
  StreamJsonLineHub,
  buildAnsweredInput,
} from '../../src/cli/askChannel'
import { StreamJsonApprovalChannel } from '../../src/cli/approvalChannel'

const SESSION = 'sess-1'

const QUESTIONS = [
  {
    question: 'Which library should we use for date formatting?',
    header: 'Library',
    options: [
      { label: 'date-fns', description: 'Functional' },
      { label: 'dayjs', description: 'Tiny' },
    ],
    multiSelect: false,
  },
  {
    question: 'Enable strict mode?',
    header: 'Config',
    options: [
      { label: 'Yes', description: 'Strict' },
      { label: 'No', description: 'Loose' },
    ],
  },
]

/** 单问 fixture（回路闭合腿）。 */
const SINGLE = [QUESTIONS[0]!]

/**
 * feed 泵源：push(row) 入队 + flush() 唤醒读端（行带 \n——通道分帧契约）。
 */
function makeFeed() {
  const queue: string[] = []
  const wake: Array<() => void> = []
  let closed = false
  const src: AsyncIterable<string> = {
    [Symbol.asyncIterator]() {
      return {
        async next() {
          for (;;) {
            if (queue.length > 0) {
              return { value: queue.shift()!, done: false }
            }
            if (closed) {
              return { value: undefined, done: true }
            }
            await new Promise<void>(resolve => wake.push(resolve))
          }
        },
      }
    },
  }
  return {
    src,
    push(row: string): void {
      queue.push(row.endsWith('\n') ? row : `${row}\n`)
    },
    flush(): void {
      wake.splice(0).forEach(fn => fn())
    },
    /** EOF：置完结旗 + 唤醒（读端后续 next() 返回 done）。 */
    close(): void {
      closed = true
      this.flush()
    },
  }
}

function makeChannel(
  input: AsyncIterable<string>,
  onWrite: (message: Record<string, unknown>) => void = () => {},
  warns: string[] = [],
): StreamJsonAskChannel {
  return new StreamJsonAskChannel({
    write: async message => {
      onWrite(message)
    },
    input,
    warn: line => {
      warns.push(line)
    },
  })
}

function answerRow(
  askId: string,
  answers: Record<string, string>,
  extra: Record<string, unknown> = {},
): string {
  return JSON.stringify({
    type: 'ask_user_response',
    ask_id: askId,
    answers,
    session_id: SESSION,
    ...extra,
  })
}

describe('W-P40 AC-06 答案通道', () => {
  test('T1 wire 请求形：ask_user_request 全量结构化 questions + 零审批语义字段', async () => {
    const writes: Record<string, unknown>[] = []
    const feed = makeFeed()
    const channel = makeChannel(feed.src, m => {
      writes.push(m)
    })
    // push 无关行（ask_id 不匹配）→ 继续等待 → close = EOF → 抛（本腿只看请求形）
    feed.push(answerRow('x', {}))
    feed.flush()
    const rejected = channel
      .requestAnswers({
        toolName: 'AskUserQuestion',
        questions: QUESTIONS,
        sessionId: SESSION,
      })
      .then(
        () => 'resolved' as const,
        e => e,
      )
    await Bun.sleep(2)
    feed.close()
    expect(await rejected).toBeInstanceOf(AskStreamClosedError)
    expect(writes.length).toBe(1)
    const req = writes[0]!
    expect(req['type']).toBe('ask_user_request')
    expect(req['v']).toBe(1)
    expect(typeof req['ask_id']).toBe('string')
    expect(req['tool_name']).toBe('AskUserQuestion')
    expect(req['session_id']).toBe(SESSION)
    // questions 全量结构化载荷（question/header/options/multiSelect 在 wire）
    expect(JSON.stringify(req['questions'])).toBe(JSON.stringify(QUESTIONS))
    // 零审批语义字段（反向分集——请求面）
    const keys = Object.keys(req)
    expect(keys).not.toContain('decision')
    expect(keys).not.toContain('input_digest')
    expect(keys).not.toContain('approval_id')
  })

  test('T2 答案回路闭合：选项答案 + 自由文本 + annotations 全量采信', async () => {
    const askIds: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(feed.src, m => {
      askIds.push(String(m['ask_id']))
    })
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: QUESTIONS,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(
      answerRow(askIds[0]!, {
        'Which library should we use for date formatting?': 'date-fns',
        'Enable strict mode?': 'Yes',
      }),
    )
    feed.flush()
    const answer = await pending
    expect(answer.answers).toEqual({
      'Which library should we use for date formatting?': 'date-fns',
      'Enable strict mode?': 'Yes',
    })
    expect(answer.annotations).toBeUndefined()
  })

  test('T3 buildAnsweredInput：answers 覆写 + annotations 条件合入 + 其余键保留', () => {
    const input = {
      questions: SINGLE,
      metadata: { source: 'test' },
    }
    const merged = buildAnsweredInput(input, {
      answers: { [SINGLE[0]!.question]: 'date-fns' },
    })
    expect(merged['answers']).toEqual({
      [SINGLE[0]!.question]: 'date-fns',
    })
    expect(merged['metadata']).toEqual({ source: 'test' })
    expect('annotations' in merged).toBe(false)
    const withAnnotations = buildAnsweredInput(input, {
      answers: { [SINGLE[0]!.question]: 'dayjs' },
      annotations: {
        [SINGLE[0]!.question]: { notes: 'prefer tiny' },
      },
    })
    expect(withAnnotations['annotations']).toEqual({
      [SINGLE[0]!.question]: { notes: 'prefer tiny' },
    })
  })

  test('T4 多问题原子性：部分答案 invalid 禁部分采信 → 继续等待 → 全量采信', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: QUESTIONS,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    // 部分答案（缺第二问）→ invalid
    feed.push(
      answerRow(askIds[0]!, {
        'Which library should we use for date formatting?': 'date-fns',
      }),
    )
    feed.flush()
    await Bun.sleep(5)
    expect(warns.some(w => w.includes('partial answer'))).toBe(true)
    // 全量答案 → 采信
    feed.push(
      answerRow(askIds[0]!, {
        'Which library should we use for date formatting?': 'date-fns',
        'Enable strict mode?': 'No',
      }),
    )
    feed.flush()
    const answer = await pending
    expect(answer.answers['Enable strict mode?']).toBe('No')
  })

  test('T5/T6 原子性闭集：未知问题键 / 非字符串值 → invalid 继续等待', async () => {
    for (const bad of [
      { [SINGLE[0]!.question]: 'x', unknown: 'y' },
      { [SINGLE[0]!.question]: 42 },
    ]) {
      const askIds: string[] = []
      const warns: string[] = []
      const feed = makeFeed()
      const ch = makeChannel(
        feed.src,
        m => {
          askIds.push(String(m['ask_id']))
        },
        warns,
      )
      const pending = ch.requestAnswers({
        toolName: 'AskUserQuestion',
        questions: SINGLE,
        sessionId: SESSION,
      })
      await Bun.sleep(2)
      feed.push(answerRow(askIds[0]!, bad as Record<string, string>))
      feed.flush()
      await Bun.sleep(5)
      feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
      feed.flush()
      const answer = await pending
      expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
      expect(warns.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('T7 反向分集 A：approval_response 行进 ask 窗 → 丢弃 + 继续等待', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: 'a1',
        decision: 'approved',
      }),
    )
    feed.flush()
    await Bun.sleep(5)
    expect(warns.some(w => w.includes('non-ask_user_response'))).toBe(true)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
    feed.flush()
    const answer = await pending
    expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
  })

  test('T8 反向分集 B：答案行带审批语义字段（decision）= 额外键 fail-closed', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(
      answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'x' }, { decision: 'approved' }),
    )
    feed.flush()
    await Bun.sleep(5)
    expect(warns.some(w => w.includes('extra fields'))).toBe(true)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
    feed.flush()
    const answer = await pending
    expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
  })

  test('T9/T10 未知 type 行 / 错会话答案 → 丢弃继续等待', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(JSON.stringify({ type: 'something_else', v: 1 }))
    feed.push(
      answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'x' }, {
        session_id: 'other-session',
      }),
    )
    feed.flush()
    await Bun.sleep(5)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
    feed.flush()
    const answer = await pending
    expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
    expect(warns.some(w => w.includes('wrong session'))).toBe(true)
  })

  test('T11 EOF = ask 失败（AskStreamClosedError，无默认代选）', async () => {
    // 直连空生成器 = 启动即 EOF
    const eofChannel = makeChannel((async function* () {})())
    await expect(
      eofChannel.requestAnswers({
        toolName: 'AskUserQuestion',
        questions: SINGLE,
        sessionId: SESSION,
      }),
    ).rejects.toBeInstanceOf(AskStreamClosedError)
    // 挂起中源 feed.close() = EOF（读端从挂起点收到 done）
    const feed = makeFeed()
    const hungChannel = makeChannel(feed.src)
    const pending = hungChannel
      .requestAnswers({
        toolName: 'AskUserQuestion',
        questions: SINGLE,
        sessionId: SESSION,
      })
      .then(
        () => 'resolved' as const,
        e => e,
      )
    await Bun.sleep(2)
    feed.close()
    expect(await pending).toBeInstanceOf(AskStreamClosedError)
  })

  test('T12 一次性约束在答案侧：已决 ask_id 迟到答案丢弃（同 ask 重发投递幂等）', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const first = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'first' }))
    feed.flush()
    expect((await first).answers[SINGLE[0]!.question]).toBe('first')
    // 第二次 ask：先到一行已决 ask_id 的迟到重复答案 → 丢弃
    const second = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'stale' }))
    feed.flush()
    await Bun.sleep(5)
    feed.push(answerRow(askIds[1]!, { [SINGLE[0]!.question]: 'second' }))
    feed.flush()
    expect((await second).answers[SINGLE[0]!.question]).toBe('second')
    expect(warns.some(w => w.includes('unknown or resolved ask_id'))).toBe(
      true,
    )
  })

  test('T16 annotations 闭集：非法形状 → 丢弃继续；合法 → 采信', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(
      JSON.stringify({
        type: 'ask_user_response',
        ask_id: askIds[0]!,
        answers: { [SINGLE[0]!.question]: 'x' },
        annotations: { [SINGLE[0]!.question]: { preview: 7 } },
        session_id: SESSION,
      }),
    )
    feed.flush()
    await Bun.sleep(5)
    feed.push(
      JSON.stringify({
        type: 'ask_user_response',
        ask_id: askIds[0]!,
        answers: { [SINGLE[0]!.question]: 'ok' },
        annotations: {
          [SINGLE[0]!.question]: { preview: 'code', notes: 'fine' },
        },
        session_id: SESSION,
      }),
    )
    feed.flush()
    const answer = await pending
    expect(answer.annotations).toEqual({
      [SINGLE[0]!.question]: { preview: 'code', notes: 'fine' },
    })
    expect(warns.some(w => w.includes('invalid annotation'))).toBe(true)
  })
})

describe('W-P40 AC-06 hub 按 type 分派（双通道组合）', () => {
  test('T13 旧消费者守恒：审批通道经 hub 视图决策闭集逐字（approved）', async () => {
    const warns: string[] = []
    const feed = makeFeed()
    const hub = new StreamJsonLineHub(feed.src, line => {
      warns.push(line)
    })
    const writes: Record<string, unknown>[] = []
    const approval = new StreamJsonApprovalChannel({
      write: async m => {
        writes.push(m)
      },
      input: hub.view(['approval_response', 'approval_decide_and_save']),
      warn: line => {
        warns.push(line)
      },
    })
    const pending = approval.requestApproval({
      toolName: 'Bash',
      input: { command: 'ls -la' },
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    const approvalId = String(writes[0]!['approval_id'])
    feed.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'approved',
      }),
    )
    feed.flush()
    expect(await pending).toBe('approved')
    expect(writes[0]!['type']).toBe('approval_request')
  })

  test('T14 分派面：双 pending 窗并发——approval 行与 ask 行各归通道（互不串）', async () => {
    const feed = makeFeed()
    const hub = new StreamJsonLineHub(feed.src, () => {})
    const approvalView = hub.view([
      'approval_response',
      'approval_decide_and_save',
    ])
    const askView = hub.view(['ask_user_response'])
    const asks: Record<string, unknown>[] = []
    const askCh = new StreamJsonAskChannel({
      write: async m => {
        asks.push(m)
      },
      input: askView,
      warn: () => {},
    })
    const writes: Record<string, unknown>[] = []
    const approval = new StreamJsonApprovalChannel({
      write: async m => {
        writes.push(m)
      },
      input: approvalView,
      warn: () => {},
    })
    // 双窗并发开启（-p 串行外压力形——hub 独立生命周期验证）
    const pendingAsk = askCh.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    const pendingApproval = approval.requestApproval({
      toolName: 'Bash',
      input: { command: 'ls' },
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    // 先喂 approval 行（应入审批视图队列/直交），再喂 ask 行（各归通道）
    feed.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: writes[0]!['approval_id'],
        decision: 'denied',
      }),
    )
    feed.flush()
    await Bun.sleep(5)
    feed.push(
      answerRow(String(asks[0]!['ask_id']), {
        [SINGLE[0]!.question]: 'ok',
      }),
    )
    feed.flush()
    expect(await pendingApproval).toBe('denied')
    const answer = await pendingAsk
    expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
    // 双通道各自 wire 请求形在案
    expect(asks[0]!['type']).toBe('ask_user_request')
    expect(writes[0]!['type']).toBe('approval_request')
  })

  test('T15 hub：未知 type 无注册通道 → fail-closed 丢弃；答案正常采信', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const hub = new StreamJsonLineHub(feed.src, line => {
      warns.push(line)
    })
    const ch = makeChannel(
      hub.view(['ask_user_response']),
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    feed.push(JSON.stringify({ type: 'rogue_line', v: 1 }))
    feed.flush()
    await Bun.sleep(5)
    expect(warns.some(w => w.includes('no registered channel'))).toBe(true)
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
    feed.flush()
    expect((await pending).answers[SINGLE[0]!.question]).toBe('ok')
  })

  // ── C1 消费端审计双缺口（裁定单 @d5183840，0.1.164 第三链）──────────

  test('C1a session_id present-but-invalid ≠ absent：数字/null 值跳行继续等待（禁放行）', async () => {
    const askIds: string[] = []
    const warns: string[] = []
    const feed = makeFeed()
    const ch = makeChannel(
      feed.src,
      m => {
        askIds.push(String(m['ask_id']))
      },
      warns,
    )
    const pending = ch.requestAnswers({
      toolName: 'AskUserQuestion',
      questions: SINGLE,
      sessionId: SESSION,
    })
    await Bun.sleep(2)
    // 数字 session_id（present-but-invalid——旧 typeof 门视同省略放行）
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'bad' }, { session_id: 42 }))
    feed.flush()
    await Bun.sleep(5)
    // null 同形（present ≠ absent）
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'bad' }, { session_id: null }))
    feed.flush()
    await Bun.sleep(5)
    // 两次均未结算（未结束）→ 合法答案行结算
    feed.push(answerRow(askIds[0]!, { [SINGLE[0]!.question]: 'ok' }))
    feed.flush()
    const answer = await pending
    expect(answer.answers[SINGLE[0]!.question]).toBe('ok')
    expect(warns.filter(w => w.includes('wrong session')).length).toBe(2)
  })

  test('C1b prototype 名问题缺答不结算：constructor/toString/hasOwnProperty 全组负控 + 真答（自有属性）可结算', async () => {
    const protoNames = ['constructor', 'toString', 'hasOwnProperty']
    for (const name of protoNames) {
      const askIds: string[] = []
      const warns: string[] = []
      const feed = makeFeed()
      const ch = makeChannel(
        feed.src,
        m => {
          askIds.push(String(m['ask_id']))
        },
        warns,
      )
      const pending = ch.requestAnswers({
        toolName: 'AskUserQuestion',
        questions: [{ question: name, header: 'X', options: [{ label: 'a', description: 'd' }] }],
        sessionId: SESSION,
      })
      await Bun.sleep(2)
      // 空答案——旧 `in` 原型链判定使 prototype 名缺答被误判已答（破口复现形）
      feed.push(answerRow(askIds[0]!, {}))
      feed.flush()
      await Bun.sleep(5)
      expect(warns.some(w => w.includes('partial answer'))).toBe(true)
      // 真答（自有属性赋值经 entries 循环落 answers）→ 结算
      feed.push(answerRow(askIds[0]!, { [name]: 'ans' }))
      feed.flush()
      const answer = await pending
      expect(answer.answers[name]).toBe('ans')
    }
    // 多问题原子性跨 prototype 名：['constructor','toString'] 单答 → 不结算
    {
      const askIds: string[] = []
      const warns: string[] = []
      const feed = makeFeed()
      const ch = makeChannel(
        feed.src,
        m => {
          askIds.push(String(m['ask_id']))
        },
        warns,
      )
      const pending = ch.requestAnswers({
        toolName: 'AskUserQuestion',
        questions: [
          { question: 'constructor', header: 'A', options: [{ label: 'a', description: 'd' }] },
          { question: 'toString', header: 'B', options: [{ label: 'b', description: 'd' }] },
        ],
        sessionId: SESSION,
      })
      await Bun.sleep(2)
      feed.push(answerRow(askIds[0]!, { constructor: 'only-a' }))
      feed.flush()
      await Bun.sleep(5)
      expect(warns.some(w => w.includes('partial answer'))).toBe(true)
      feed.push(answerRow(askIds[0]!, { constructor: 'a', toString: 'b' }))
      feed.flush()
      const answer = await pending
      expect(answer.answers['constructor']).toBe('a')
      expect(answer.answers['toString']).toBe('b')
    }
  })
})

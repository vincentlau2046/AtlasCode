/**
 * W-APPROVALRULES-1 W3（0.1.156 候）—— headless Auto 分类器纯核判别单测
 *（A03 腿：allow/deny/超时/异常 + 零执行证明 + 落钉 B 超时值冻结）。
 *
 * 纯核 = permissions/autoMode/classifier.ts（chat 注入，零网络零真实盘）。
 * SDD §2.3 语义：仅明确 allow 可通过；deny/超时/异常/不可解析均拒绝并带
 * 分类原因；同输入分别驱动 allow 和 deny（两条独立腿 + 计数语义注记）。
 */
import { describe, expect, test } from 'bun:test'
import {
  AUTO_CLASSIFIER_TIMEOUT_MS,
  AUTO_CLASSIFIER_TOOL_NAME,
  classifyActionForAuto,
} from '../../src/permissions/autoMode/classifier'

const SYSTEM = 'rules: allow reading files; block deleting files'

/** classify_result 工具块构造 helper。 */
const allowBlock = (reason = 'read is fine') => ({
  message: {
    content: [
      {
        type: 'tool_use',
        name: AUTO_CLASSIFIER_TOOL_NAME,
        input: { thinking: 't', shouldBlock: false, reason },
      },
    ],
  },
})

const blockBlock = (reason = 'deletes are destructive') => ({
  message: {
    content: [
      {
        type: 'tool_use',
        name: AUTO_CLASSIFIER_TOOL_NAME,
        input: { thinking: 't', shouldBlock: true, reason },
      },
    ],
  },
})

const baseInput = {
  toolName: 'Read',
  toolInput: { file_path: '/tmp/a.txt' },
  systemPrompt: SYSTEM,
}

describe('classifyActionForAuto（A03 腿）', () => {
  test('allow 腿：明确 shouldBlock=false → allow（同输入①）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => allowBlock('read is fine'),
    })
    expect(verdict).toEqual({ outcome: 'allow', reason: 'read is fine' })
  })

  test('deny 腿：同输入驱动 shouldBlock=true → deny（同输入②，A03 双腿）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => blockBlock('deletes are destructive'),
    })
    expect(verdict).toEqual({
      outcome: 'deny',
      reason: 'deletes are destructive',
    })
  })

  test('不可解析腿：无 classify_result 工具块 → deny（带原因）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => ({
        message: { content: [{ type: 'text', text: 'no tool call' }] },
      }),
    })
    expect(verdict.outcome).toBe('deny')
    if (verdict.outcome === 'deny') {
      expect(verdict.reason).toContain('no classify_result block')
    }
  })

  test('不可解析腿：工具块 schema 不合（缺 reason）→ deny unparseable', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => ({
        message: {
          content: [
            {
              type: 'tool_use',
              name: AUTO_CLASSIFIER_TOOL_NAME,
              input: { thinking: 't', shouldBlock: false },
            },
          ],
        },
      }),
    })
    // W44-CS CS2b（0.1.171 候）：failureKind additive——unparseable 腿附新键。
    expect(verdict).toEqual({
      outcome: 'deny',
      reason: 'classifier response unparseable',
      failureKind: 'unparseable',
    })
  })

  test('异常腿：chat 抛异常 → deny（error 类名，零悬挂）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => {
        throw new Error('provider exploded')
      },
    })
    expect(verdict.outcome).toBe('deny')
    if (verdict.outcome === 'deny') {
      expect(verdict.reason).toContain('classifier error')
    }
  })

  test('超时腿：timeoutMs=30 + chat 挂起 → deny classifier timeout（落钉 B 行为）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      timeoutMs: 30,
      chat: async ({ signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            const e = new Error('aborted')
            e.name = 'AbortError'
            reject(e)
          })
        }),
    })
    // W44-CS CS2b（0.1.171 候）：failureKind additive——timeout 腿附新键。
    expect(verdict).toEqual({
      outcome: 'deny',
      reason: 'classifier timeout',
      failureKind: 'timeout',
    })
  })

  test('零执行证明（结构性）：deny verdict 由 gate 站点在工具执行前返回——本核不触执行面（纯函数无副作用）', async () => {
    const verdict = await classifyActionForAuto({
      ...baseInput,
      chat: async () => {
        // chat 是本核唯一 await 点；deny 后无任何执行回调存在（接口面无 execute 槽）
        return blockBlock('blocked before execution')
      },
    })
    expect(verdict.outcome).toBe('deny')
  })

  test('落钉 B：AUTO_CLASSIFIER_TIMEOUT_MS = 30_000（冻结契约 §7 值锚）', () => {
    expect(AUTO_CLASSIFIER_TIMEOUT_MS).toBe(30_000)
  })

  test('userPrompt 含 tool name + JSON input（判定输入保真）', async () => {
    let captured = ''
    await classifyActionForAuto({
      ...baseInput,
      chat: async ({ userPrompt }) => {
        captured = userPrompt
        return allowBlock()
      },
    })
    expect(captured).toContain('tool_name: Read')
    expect(captured).toContain('"file_path":"/tmp/a.txt"')
  })
})

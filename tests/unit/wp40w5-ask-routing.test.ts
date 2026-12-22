/**
 * W-P40-5 ask 通道模式短路——前置单支路由核腿（工单 v1.2 @a3a9fe9e §4
 * L-1 矩阵 + §8 两必改；SDD @1dc65e86 终裁案）。
 *
 * 腿面（routeAskUserQuestion 直测——print.ts 前置支单源）：
 *   L-1a  auto + 通道在场 → 通道结算（classifier 结构性移出——本核零
 *         分类器依赖，A03 列在 auto 两格结构性 0，e2e/gate 活体列）
 *   L-1b  对照：非 AskUserQuestion 工具 → fallthrough（分类器车道零回退）
 *   L-1c  bypass + 通道缺席 → deny user_consultation_unavailable_in_mode
 *   L-1d  auto + 通道缺席 → deny 同形
 *   L-1e  default + 通道缺席 + ask 决断 → fallthrough（D5 落穿零变）
 *   L-1f  default + 通道 + EOF → deny 'ask stream closed before answer'
 *         （AC-07 红线 2 回归——EOF = ask 失败零默认代选）
 *   L-1g  **bypass + 通道在场**（必改 2 = C2 原洞直证）→ 通道结算 +
 *         requestAnswers 收到正确载荷（ask_user_request 发射形由
 *         StreamJsonAskChannel 层 AC-06 套件承底）
 *   附加  显式模式 + 载荷非法 → deny（fail-closed 毯式——显式模式零
 *         空答执行）；default + 非 ask 决断 + 通道 → fallthrough（TUI
 *         answers 合入主车道零触）；default + ask 决断 + 通道 → 通道
 *         （原 :1847 行为平移）。
 */
import { describe, expect, test } from 'bun:test'
import {
  USER_CONSULTATION_UNAVAILABLE_REASON,
  routeAskUserQuestion,
} from '../../src/cli/askRouting'
import { AskStreamClosedError } from '../../src/cli/askChannel'

const TOOL = 'AskUserQuestion'
const OTHER = 'Bash'
const QUESTIONS = [{ question: 'q1?' }] as const
const VALID_INPUT = { questions: [{ question: 'q1?' }] }

function okChannel(calls: Array<unknown> = []) {
  return {
    requestAnswers: async (req: unknown) => {
      calls.push(req)
      return { answers: { 'q1?': 'a1' } }
    },
  }
}

function eofChannel() {
  return {
    requestAnswers: async () => {
      throw new AskStreamClosedError('eof')
    },
  }
}

const BASE = { toolName: TOOL, input: VALID_INPUT, verdictAsk: true, sessionId: 'sess-w5', hardDenied: false }

describe('W-P40-5 前置单支路由核（L-1 矩阵）', () => {
  test('L-1a auto + 通道在场 → 通道结算（分类器结构性移出）', async () => {
    const calls: Array<unknown> = []
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'auto', askChannel: okChannel(calls),
    })
    expect(out.route).toBe('channel')
    if (out.route === 'channel') {
      expect(out.updatedInput.answers).toEqual({ 'q1?': 'a1' })
    }
    expect(calls).toHaveLength(1)
  })

  test('L-1b 对照：非 AskUserQuestion → fallthrough（分类器车道零回退）', async () => {
    for (const mode of ['auto', 'bypass', 'default'] as const) {
      const out = await routeAskUserQuestion({
        ...BASE, toolName: OTHER, mode, askChannel: okChannel(),
      })
      expect(out.route).toBe('fallthrough')
    }
  })

  test('L-1c bypass + 通道缺席 → deny（reason 闭集单形）', async () => {
    const out = await routeAskUserQuestion({ ...BASE, mode: 'bypass', askChannel: undefined })
    expect(out).toEqual({ route: 'deny', reason: USER_CONSULTATION_UNAVAILABLE_REASON })
    expect(USER_CONSULTATION_UNAVAILABLE_REASON).toBe('user_consultation_unavailable_in_mode')
  })

  test('L-1d auto + 通道缺席 → deny 同形', async () => {
    const out = await routeAskUserQuestion({ ...BASE, mode: 'auto', askChannel: undefined })
    expect(out).toEqual({ route: 'deny', reason: USER_CONSULTATION_UNAVAILABLE_REASON })
  })

  test('L-1e default + 通道缺席 + ask 决断 → fallthrough（D5 落穿零变）', async () => {
    const out = await routeAskUserQuestion({ ...BASE, mode: 'default', askChannel: undefined })
    expect(out.route).toBe('fallthrough')
  })

  test('L-1f default + 通道 + EOF → deny（红线 2 零默认代选回归）', async () => {
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'default', askChannel: eofChannel(),
    })
    expect(out).toEqual({ route: 'deny', reason: 'ask stream closed before answer' })
  })

  test('L-1g bypass + 通道在场 → 通道结算（必改 2 = C2 原洞直证）', async () => {
    const calls: Array<unknown> = []
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'bypass', askChannel: okChannel(calls),
    })
    expect(out.route).toBe('channel')
    if (out.route === 'channel') {
      expect(out.updatedInput.answers).toEqual({ 'q1?': 'a1' })
    }
    // 载荷直证：requestAnswers 收到 AskUserQuestion + 原始 questions + sessionId
    expect(calls[0]).toEqual({
      toolName: 'AskUserQuestion',
      questions: QUESTIONS,
      sessionId: 'sess-w5',
    })
  })

  test('附加：显式模式 + 载荷非法 → deny（fail-closed 毯式，通道在场也不放行空答）', async () => {
    for (const mode of ['auto', 'bypass'] as const) {
      const out = await routeAskUserQuestion({
        ...BASE, mode, input: { questions: [] }, askChannel: okChannel(),
      })
      expect(out).toEqual({ route: 'deny', reason: USER_CONSULTATION_UNAVAILABLE_REASON })
    }
  })

  test('附加：default + 非 ask 决断 + 通道 → fallthrough（TUI answers 合入面零触）', async () => {
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'default', verdictAsk: false, askChannel: okChannel(),
    })
    expect(out.route).toBe('fallthrough')
  })

  test('附加：default + ask 决断 + 通道 → 通道（原 :1847 行为平移）', async () => {
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'default', askChannel: okChannel(),
    })
    expect(out.route).toBe('channel')
  })

  test('security-1 gate 硬拒胜过通道路由：bypass + 通道 + hardDenied → fallthrough（零通道调用，deny 保全）', async () => {
    const calls: Array<unknown> = []
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'bypass', askChannel: okChannel(calls), hardDenied: true,
    })
    expect(out.route).toBe('fallthrough')
    expect(calls).toHaveLength(0)
  })

  test('security-1 auto + 通道 + hardDenied → fallthrough（硬拒先于 unavailable 形）', async () => {
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'auto', askChannel: okChannel(), hardDenied: true,
    })
    expect(out.route).toBe('fallthrough')
  })

  test('security-1 default + hardDenied → fallthrough（deny 保全，路由链不触）', async () => {
    const out = await routeAskUserQuestion({
      ...BASE, mode: 'default', askChannel: okChannel(), hardDenied: true,
    })
    expect(out.route).toBe('fallthrough')
  })
})

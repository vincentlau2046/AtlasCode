/**
 * W-PRT-1 判别格（0.1.140）：headless result 消息 vs SDK 权威 schema 整体
 * 对齐（⑪ 主体 + ⑩ cosmetic 搭车）。工单
 * docs/2026-11-30-wprt1-result-schema-alignment-ticket.md §1 判别格五项：
 * ① aggregateResultUsage modelUsage 桶形；② extractFinalAssistantStopReason
 * 定位形；③ schema safeParse 基线锚（首用——schema 全树零消费直证，本测试
 * = 对齐回归锚）；④ ⑩ 字面账「六族注册」+ 旧词双形零出现；⑤ 真 emit 面
 * safeParse 归 e2e gate（runHeadless 真跑 JSON，不入单测）。全离线零网络。
 */
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  aggregateResultUsage,
  extractFinalAssistantStopReason,
  type AgentLoopResult,
} from '../../src/cli/print'
import { SDKResultMessageSchema } from '../../src/kernel/entrypoints/sdk/coreSchemas'

const REPO = join(import.meta.dir, '..', '..')

/** modelprovider yield 形 assistant 消息（嵌套 message.{model,usage,stop_reason}）。 */
function assistantMsg(
  model: unknown,
  usage: Record<string, number> | undefined,
  stopReason?: string,
): Record<string, unknown> {
  return {
    type: 'assistant',
    // 引擎产物 assistant 消息双标识在场：role（extractFinalAssistantText
    // 先例谓词）+ type（aggregateResultUsage 先例谓词）。
    role: 'assistant',
    uuid: `u-${Math.random()}`,
    ...(stopReason !== undefined ? { stop_reason: stopReason } : {}),
    message: {
      id: 'm1',
      model,
      role: 'assistant',
      ...(stopReason !== undefined ? { stop_reason: stopReason } : {}),
      type: 'message',
      ...(usage !== undefined ? { usage } : {}),
      content: [{ type: 'text', text: 'hi' }],
    },
  }
}

/** AgentLoopResult 最小包装（helper 只消费 messages）。 */
function loopResultOf(messages: unknown[]): AgentLoopResult {
  return { messages } as unknown as AgentLoopResult
}

// ── ① aggregateResultUsage modelUsage 桶形 ──

describe('W-PRT-1 ① · aggregateResultUsage modelUsage 桶形', () => {
  test('per-model 累加：同模型跨消息求和 + 异模型分桶', () => {
    const r = aggregateResultUsage([
      assistantMsg('model-a', {
        input_tokens: 10,
        output_tokens: 20,
        cache_read_input_tokens: 30,
        cache_creation_input_tokens: 40,
      }),
      assistantMsg('model-a', {
        input_tokens: 1,
        output_tokens: 2,
        cache_read_input_tokens: 3,
        cache_creation_input_tokens: 4,
      }),
      assistantMsg('model-b', {
        input_tokens: 100,
        output_tokens: 200,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      }),
    ])
    expect(Object.keys(r.modelUsage).sort()).toEqual(['model-a', 'model-b'])
    expect(r.modelUsage['model-a']).toMatchObject({
      inputTokens: 11,
      outputTokens: 22,
      cacheReadInputTokens: 33,
      cacheCreationInputTokens: 44,
    })
    expect(r.modelUsage['model-b']).toMatchObject({
      inputTokens: 100,
      outputTokens: 200,
      cacheReadInputTokens: 0,
      cacheCreationInputTokens: 0,
    })
  })

  test('三零字段恒在且钉 0（webSearchRequests/contextWindow/maxOutputTokens）', () => {
    const r = aggregateResultUsage([
      assistantMsg('model-a', {
        input_tokens: 5,
        output_tokens: 5,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      }),
    ])
    expect(r.modelUsage['model-a'].webSearchRequests).toBe(0)
    expect(r.modelUsage['model-a'].contextWindow).toBe(0)
    expect(r.modelUsage['model-a'].maxOutputTokens).toBe(0)
  })

  test('model 非 string 消息跳桶（主聚合零扰：usage 照累加）', () => {
    const r = aggregateResultUsage([
      assistantMsg(42, {
        input_tokens: 7,
        output_tokens: 8,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      }),
      assistantMsg(undefined, {
        input_tokens: 1,
        output_tokens: 1,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      }),
    ])
    expect(r.modelUsage).toEqual({})
    expect(r.usage.input_tokens).toBe(8)
    expect(r.usage.output_tokens).toBe(9)
  })

  test('空消息集 → 空 record（schema z.record 空 object 过）', () => {
    const r = aggregateResultUsage([])
    expect(r.modelUsage).toEqual({})
  })
})

// ── ② extractFinalAssistantStopReason 定位形 ──

describe('W-PRT-1 ② · extractFinalAssistantStopReason 定位形', () => {
  test('末 assistant 优先（last-wins：取末位 assistant 的 stop_reason）', () => {
    const r = extractFinalAssistantStopReason(
      loopResultOf([
        assistantMsg('m', undefined, 'end_turn'),
        { type: 'user', role: 'user' },
        assistantMsg('m', undefined, 'max_tokens'),
      ]),
    )
    expect(r).toBe('max_tokens')
  })

  test('嵌套双查：仅 message.stop_reason 在场 → 取嵌套值', () => {
    const r = extractFinalAssistantStopReason(
      loopResultOf([assistantMsg('m', undefined, 'end_turn')]),
    )
    expect(r).toBe('end_turn')
  })

  test('顶层 fallback 序：顶层 stop_reason 优先于嵌套', () => {
    const raw = assistantMsg('m', undefined, 'nested_value')
    raw.stop_reason = 'top_level_value'
    const r = extractFinalAssistantStopReason(loopResultOf([raw]))
    expect(r).toBe('top_level_value')
  })

  test('无 assistant 消息 → null（schema nullable 满足）', () => {
    const r = extractFinalAssistantStopReason(
      loopResultOf([{ type: 'user', role: 'user' }]),
    )
    expect(r).toBeNull()
  })

  test('非 string stop_reason → null（防御面）', () => {
    const raw = assistantMsg('m', undefined, 'end_turn')
    raw.stop_reason = 123
    const r = extractFinalAssistantStopReason(loopResultOf([raw]))
    expect(r).toBeNull()
  })
})

// ── ③ schema safeParse 基线锚（success 全必填手工样本，防漂移） ──

describe('W-PRT-1 ③ · SDKResultMessageSchema safeParse 基线锚', () => {
  test('success 全必填手工样本 safeParse PASS（schema 契约防漂移锚）', () => {
    const sample = {
      type: 'result',
      subtype: 'success',
      duration_ms: 12,
      duration_api_ms: 0,
      is_error: false,
      num_turns: 1,
      result: 'pong',
      stop_reason: 'end_turn',
      usage: {
        input_tokens: 1,
        output_tokens: 1,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
      modelUsage: {
        'model-a': {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadInputTokens: 0,
          cacheCreationInputTokens: 0,
          webSearchRequests: 0,
          contextWindow: 0,
          maxOutputTokens: 0,
        },
      },
      permission_denials: [
        { tool_name: 'Read', tool_use_id: 'u1', tool_input: {} },
      ],
      uuid: '123e4567-e89b-12d3-a456-426614174000',
      session_id: 'sess-1',
    }
    const parsed = SDKResultMessageSchema().safeParse(sample)
    expect(parsed.success).toBe(true)
  })

  test('error_max_turns 形（errors: [] 最小 additive）safeParse PASS', () => {
    const sample = {
      type: 'result',
      subtype: 'error_max_turns',
      duration_ms: 12,
      duration_api_ms: 0,
      is_error: true,
      num_turns: 3,
      result: '',
      stop_reason: null,
      usage: {
        input_tokens: 0,
        output_tokens: 0,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
      modelUsage: {},
      permission_denials: [],
      errors: [],
      uuid: '123e4567-e89b-12d3-a456-426614174001',
      session_id: 'sess-1',
    }
    const parsed = SDKResultMessageSchema().safeParse(sample)
    expect(parsed.success).toBe(true)
  })
})

// ── ④ ⑩ 字面账：cli.ts「五族注册」+ 旧词双形零出现 ──
// （W-DOC-1 @0.1.147 随事实更新：setup-token 死面裁除 → 前向清单六族→五族，
//   本账由 0.1.140 勘正形「六族」翻转为「五族」；工单 §3-1 有向 delta 采认。）

describe('W-PRT-1 ④ · ⑩ cosmetic 字面账（cli.ts 五族勘正，W-DOC-1 随事实翻转）', () => {
  const cliSource = readFileSync(
    join(REPO, 'src', 'atlascode', 'cli.ts'),
    'utf8',
  )

  test('「五族注册」在场（计 ≥1）', () => {
    expect(cliSource.split('五族注册').length - 1).toBeGreaterThanOrEqual(1)
  })

  test('旧词双形「四面注册」「六族注册」零出现（S3 裁除后旧勘正形随之退役）', () => {
    expect(cliSource.split('四面注册').length - 1).toBe(0)
    expect(cliSource.split('六族注册').length - 1).toBe(0)
  })

  test('清单标签「五族」窄形在场（前向清单行域）', () => {
    expect(cliSource.split('清单窄形——五族').length - 1).toBeGreaterThanOrEqual(1)
    expect(cliSource.split('清单窄形——六族').length - 1).toBe(0)
  })
})

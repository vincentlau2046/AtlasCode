/**
 * W-0138B（0.1.157 候）—— 审批 reason 闭集映射核 + capabilities --model
 * 解析面判别单测（SDD v1.2 @b0155a38 §4 B-T06/B-T07a/B-T08-parse/B-T10
 * 单测承载腿；live 腿归 tests/func/w0138b-approval-reason-fs.test.ts）。
 *
 * 覆盖面：
 *  - mapAskReason（§2.2 必改 1 互斥完备形）：dr 缺失→ordinary_ask（primary，
 *    R4-D 3 终端 fall-through）/ rule ask→explicit_ask（1b/1b-p/1f）/
 *    safetyCheck→safety_check（1g）/ 在场其他变体（mode/classifier/other，
 *    含 rule deny 形）→unknown fail-closed / B-T06 互斥对照；
 *  - mapDenyEvent（§2.3）：allowed!==false / ask:true（misattribute 防线——
 *    gate ask 支同形 allowed:false+ask:true 非 deny）→ null；rule deny →
 *    {policy_denied, hard_rule}（1a/1a-p）；dr 缺失 → {policy_denied,
 *    tool_self}（1d 裸形）；mode/hook/classifier 变体 → null（事件范围外，
 *    落钉 2a reserved）；
 *  - serializeApprovalRequestReason（§2.5 fail-closed）：闭集四值透传 /
 *    未知值与非字符串 → unknown（B-T10 禁降级红线——不拒发请求）；
 *  - 分集硬红线：policy_denial 值不入 approval_request 闭集（serialize
 *    ('policy_denied') → 'unknown'——硬拒绝不得经 reason 变可批准）；
 *  - parseCapabilitiesArgs --model（§2.4 additive optional）：带值 ok /
 *    缺值 rc2 语法形 / 未知参数仍拒 / help usage Δ；
 *  - readModelFace --model 不可解析 → invalidRequest 标记（§2.5 rc0
 *    invalid_request——handler 层分派；bare env 解析链同
 *    modelConfigQuery.test.ts 单测先例零真实盘）。
 */
import { describe, expect, test } from 'bun:test'
import {
  mapAskReason,
  mapDenyEvent,
  serializeApprovalRequestReason,
} from '../../src/cli/permissionsApprovalReason'
import {
  CAPABILITIES_USAGE,
  parseCapabilitiesArgs,
  readModelFace,
} from '../../src/cli/permissionsCapabilitiesCore'

describe('mapAskReason（§2.2 互斥完备）', () => {
  test('decisionReason 缺失 → ordinary_ask（primary；R4-D 腿形）', () => {
    expect(mapAskReason({ ask: true })).toBe('ordinary_ask')
    expect(mapAskReason({})).toBe('ordinary_ask')
  })

  test('rule(ruleBehavior:ask) → explicit_ask（1b/1b-p/1f 形）', () => {
    expect(
      mapAskReason({
        ask: true,
        decisionReason: { type: 'rule', rule: { ruleBehavior: 'ask' } },
      }),
    ).toBe('explicit_ask')
  })

  test('safetyCheck → safety_check（1g 形；R4-S 腿形）', () => {
    expect(
      mapAskReason({ ask: true, decisionReason: { type: 'safetyCheck' } }),
    ).toBe('safety_check')
  })

  test('在场其他变体 → unknown（fail-closed；B-T06 形）', () => {
    expect(
      mapAskReason({ ask: true, decisionReason: { type: 'mode' } }),
    ).toBe('unknown')
    expect(
      mapAskReason({ ask: true, decisionReason: { type: 'classifier' } }),
    ).toBe('unknown')
    expect(
      mapAskReason({ ask: true, decisionReason: { type: 'other' } }),
    ).toBe('unknown')
  })

  test('rule deny 形在 ask 上下文 → unknown（非 rule-ask 即 fail-closed）', () => {
    expect(
      mapAskReason({
        ask: true,
        decisionReason: { type: 'rule', rule: { ruleBehavior: 'deny' } },
      }),
    ).toBe('unknown')
  })
})

describe('mapDenyEvent（§2.3 事件范围）', () => {
  test('非 deny → null', () => {
    expect(mapDenyEvent({ allowed: true })).toBeNull()
    expect(mapDenyEvent({})).toBeNull()
  })

  test('ask verdict（allowed:false + ask:true）→ null（misattribute 防线）', () => {
    expect(mapDenyEvent({ allowed: false, ask: true })).toBeNull()
    expect(
      mapDenyEvent({
        allowed: false,
        ask: true,
        decisionReason: { type: 'rule', rule: { ruleBehavior: 'ask' } },
      }),
    ).toBeNull()
  })

  test('rule deny → {policy_denied, hard_rule}（1a/1a-p）', () => {
    expect(
      mapDenyEvent({
        allowed: false,
        decisionReason: { type: 'rule', rule: { ruleBehavior: 'deny' } },
      }),
    ).toEqual({ reason: 'policy_denied', source: 'hard_rule' })
  })

  test('dr 缺失 → {policy_denied, tool_self}（1d 裸形）', () => {
    expect(mapDenyEvent({ allowed: false })).toEqual({
      reason: 'policy_denied',
      source: 'tool_self',
    })
  })

  test('subcommandResults 聚合形：内层 rule-deny → hard_rule（Bash deny 规则实测形）', () => {
    const reasons = new Map([
      [
        'curl http://example.invalid',
        {
          behavior: 'deny',
          message: 'denied',
          decisionReason: {
            type: 'rule',
            rule: { ruleBehavior: 'deny', source: 'settings', ruleValue: {} },
          },
        },
      ],
    ])
    expect(
      mapDenyEvent({
        allowed: false,
        decisionReason: { type: 'subcommandResults', reasons },
      }),
    ).toEqual({ reason: 'policy_denied', source: 'hard_rule' })
  })

  test('subcommandResults 聚合形：内层非规则 deny（路径约束等）→ null（fail-closed）', () => {
    const reasons = new Map([
      [
        'ls /etc',
        {
          behavior: 'deny',
          message: 'denied',
          decisionReason: { type: 'other' },
        },
      ],
    ])
    expect(
      mapDenyEvent({
        allowed: false,
        decisionReason: { type: 'subcommandResults', reasons },
      }),
    ).toBeNull()
  })

  test('mode/hook/classifier 变体 → null（事件范围外；落钉 2a）', () => {
    expect(
      mapDenyEvent({
        allowed: false,
        decisionReason: { type: 'mode', mode: 'plan' } as never,
      }),
    ).toBeNull()
    expect(
      mapDenyEvent({ allowed: false, decisionReason: { type: 'hook' } }),
    ).toBeNull()
    expect(
      mapDenyEvent({ allowed: false, decisionReason: { type: 'classifier' } }),
    ).toBeNull()
  })
})

describe('serializeApprovalRequestReason（§2.5 fail-closed）', () => {
  test('闭集四值透传', () => {
    for (const v of ['ordinary_ask', 'explicit_ask', 'safety_check', 'unknown']) {
      expect(serializeApprovalRequestReason(v)).toBe(v)
    }
  })

  test('未知值 / 缺失 / 非字符串 → unknown（B-T10 不拒发请求）', () => {
    expect(serializeApprovalRequestReason('totally_bogus')).toBe('unknown')
    expect(serializeApprovalRequestReason(undefined)).toBe('unknown')
    expect(serializeApprovalRequestReason(null)).toBe('unknown')
    expect(serializeApprovalRequestReason(42)).toBe('unknown')
    expect(serializeApprovalRequestReason({})).toBe('unknown')
  })

  test('分集硬红线：policy_denied 永不进可批准载荷（→ unknown）', () => {
    expect(serializeApprovalRequestReason('policy_denied')).toBe('unknown')
  })
})

describe('parseCapabilitiesArgs --model（§2.4 additive）', () => {
  test('带值 ok（args.model 透传）', () => {
    const r = parseCapabilitiesArgs([
      '--json',
      '--version-contract',
      '1',
      '--model',
      'fake/fake-model',
    ])
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.args.model).toBe('fake/fake-model')
  })

  test('缺值 → rc2 语法形（reason 面）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '1', '--model'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--model')
  })

  test('旧调用（无 --model）零新增必填（v1 兼容）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '1'])
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.args.model).toBeUndefined()
  })

  test('未知参数仍拒（严格形不放松；fixture 换真未知参——W-P39-1 G2 起 --session-id 转正 additive）', () => {
    const r = parseCapabilitiesArgs([
      '--json',
      '--version-contract',
      '1',
      '--advisor',
      'x',
    ])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--advisor')
  })

  test('help usage Δ：--model 进 usage（§5-⑥ 预注册）', () => {
    expect(CAPABILITIES_USAGE).toContain('[--model <id>]')
  })
})

describe('readModelFace --model（§2.5 requested 投影）', () => {
  test('不可解析 ref → invalidRequest 标记（handler 层 rc0 invalid_request）', () => {
    const face = readModelFace('no-such-provider/no-such-model-xyz')
    expect(face.invalidRequest).toBe(true)
    expect(face.model).toBeNull()
    expect(face.modelSupported).toBe(false)
  })

  test('缺省面（无 ref）无 invalidRequest 标记（v1 行为不变）', () => {
    const face = readModelFace()
    expect(face.invalidRequest).toBeUndefined()
  })
})

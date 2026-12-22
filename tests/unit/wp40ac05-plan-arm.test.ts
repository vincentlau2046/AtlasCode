/**
 * W-P40-3 AC-05 plan 臂（工单 v1.3 @a1f4edb8 §9+§10 = 验收腿本体 P-1–P8）。
 *
 * 零网络——StreamJsonApprovalChannel DI 替身（QueueInput/write 捕获，
 * cli-approval-channel 先例同形）；planDomain 身份面经显式 sessionId 注入。
 */
import { describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import {
  PLAN_ARM_MAX_BYTES,
  StreamJsonApprovalChannel,
  buildApprovalDigest,
  buildPlanArm,
  classifyApprovalKind,
  digestFromPlanArm,
} from '../../src/cli/approvalChannel'
import { peekPlanSlug, setPlanSlug } from '../../src/engine/tools/plan'

/** 可编程 stdin 替身（cli-approval-channel.test.ts 同形）。 */
class QueueInput implements AsyncIterable<string> {
  private queue: string[] = []
  private wake: (() => void) | null = null
  private ended = false

  push(line: string): void {
    this.queue.push(line.endsWith('\n') ? line : line + '\n')
    this.wake?.()
  }

  end(): void {
    this.ended = true
    this.wake?.()
  }

  [Symbol.asyncIterator](): AsyncIterator<string> {
    return {
      next: async () => {
        for (;;) {
          if (this.queue.length > 0) {
            return { done: false, value: this.queue.shift()! }
          }
          if (this.ended) return { done: true, value: undefined }
          await new Promise<void>(resolve => (this.wake = resolve))
          this.wake = null
        }
      },
    }
  }
}

function makeChannel(input: QueueInput, warns: string[] = []) {
  const written: Array<Record<string, unknown>> = []
  const channel = new StreamJsonApprovalChannel({
    write: async message => {
      written.push(message)
    },
    input,
    warn: line => warns.push(line),
  })
  return { channel, written }
}

const PLAN_TEXT = '# Implementation Plan\n\n1. Parse config\n2. Write parser\n'
const sha256 = (s: string): string =>
  createHash('sha256').update(s, 'utf8').digest('hex')

describe('W-P40 AC-05 kind 判别 + planDomain 只读窥视（P-2/P-7 前置）', () => {
  test('classifyApprovalKind 增 plan：ExitPlanMode → plan；other 面零变', () => {
    expect(classifyApprovalKind('ExitPlanMode')).toBe('plan')
    expect(classifyApprovalKind('Bash')).toBe('command')
    expect(classifyApprovalKind('SomeMcpTool')).toBe('other')
  })

  test('peekPlanSlug 只读窥视：在场返回 / 缺席 undefined 禁铸造（P-7）', () => {
    setPlanSlug('ac05-seed', 'purple-otter')
    expect(peekPlanSlug('ac05-seed')).toBe('purple-otter')
    // 禁铸造：未设 slug 的 session → undefined（getPlanSlug 会铸造新 slug）
    expect(peekPlanSlug('ac05-never-seen')).toBeUndefined()
  })
})

describe('W-P40 AC-05 plan 臂（P-1–P8）', () => {
  test('P-1 基线：complete 臂 + kind plan + digest complete + 决策面零变', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const arm = buildPlanArm(
      { plan: PLAN_TEXT },
      { slug: 'purple-otter', file: '/cfg/plans/purple-otter.md' },
    )
    const pending = channel.requestApproval({
      toolName: 'ExitPlanMode',
      input: { plan: PLAN_TEXT },
      sessionId: 's1',
      planArm: arm,
    })
    // 臂发射后回决策行（approval_id 动态捕获）
    await Promise.resolve()
    const req = written[0]!
    expect(req['type']).toBe('approval_request')
    expect(req['kind']).toBe('plan')
    expect(req['input_digest']).toEqual({ state: 'complete', fields: {} })
    const plan = req['plan'] as Record<string, unknown>
    expect(plan['v']).toBe(1)
    expect(plan['plan_slug']).toBe('purple-otter')
    expect(plan['plan_file']).toBe('/cfg/plans/purple-otter.md')
    expect(plan['version']).toBe(sha256(PLAN_TEXT))
    expect(plan['content_state']).toBe('complete')
    expect(plan['content']).toBe(PLAN_TEXT)
    const approvalId = req['approval_id'] as string
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'approved',
        session_id: 's1',
      }),
    )
    expect(await pending).toBe('approved')
  })

  test('P-2 空态：plan=null → absent 臂（version 省略禁谎报）+ 全可见可批', async () => {
    const arm = buildPlanArm(
      { plan: null },
      { slug: 'purple-otter', file: '/cfg/plans/purple-otter.md' },
    )
    expect(arm.content_state).toBe('absent')
    expect('version' in arm).toBe(false)
    expect('content' in arm).toBe(false)
    expect(arm.plan_slug).toBe('purple-otter')
    expect(digestFromPlanArm(arm).state).toBe('complete')
    // 身份不可解析 → 键省略（禁捏造）
    const bare = buildPlanArm({ plan: null })
    expect('plan_slug' in bare).toBe(false)
    expect('plan_file' in bare).toBe(false)
    // 通道面：absent 臂可批（无计划提交全可见）
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({
      toolName: 'ExitPlanMode',
      input: { plan: null },
      sessionId: 's1',
      planArm: arm,
    })
    await Promise.resolve()
    const approvalId = written[0]!['approval_id'] as string
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'approved',
        session_id: 's1',
      }),
    )
    expect(await pending).toBe('approved')
  })

  test('P-3 改版失效：同文 version 恒等（幂等）/ 改文 version 变（宿主绑定依据）', () => {
    const a1 = buildPlanArm({ plan: PLAN_TEXT })
    const a2 = buildPlanArm({ plan: PLAN_TEXT })
    expect(a1.version).toBe(a2.version)
    const a3 = buildPlanArm({ plan: PLAN_TEXT + '\n3. Tests\n' })
    expect(a3.version).not.toBe(a1.version)
  })

  test('P-4 生命周期：臂随 request 发射即 pending；决策后零残响（恰一次写）', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({
      toolName: 'ExitPlanMode',
      input: { plan: PLAN_TEXT },
      sessionId: 's1',
      planArm: buildPlanArm({ plan: PLAN_TEXT }),
    })
    await Promise.resolve()
    const approvalId = written[0]!['approval_id'] as string
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'denied',
        session_id: 's1',
      }),
    )
    expect(await pending).toBe('denied')
    // 零 ack 零 mutation：通道恰发射一次（request 本体），无后续写
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(written.length).toBe(1)
  })

  test('P-5 批准≠提权：臂键闭集 + 零授权语义键', () => {
    const arm = buildPlanArm(
      { plan: PLAN_TEXT },
      { slug: 's', file: '/p/s.md' },
    )
    const closedSet = new Set([
      'v',
      'plan_file',
      'plan_slug',
      'version',
      'content_state',
      'content',
    ])
    for (const key of Object.keys(arm)) {
      expect(closedSet.has(key)).toBe(true)
    }
    for (const key of Object.keys(arm)) {
      expect(/permission|mode|capabilit|grant|privile/i.test(key)).toBe(false)
    }
  })

  test('P-6 脱敏：warn 面零载荷（计划正文不进诊断/warn）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({
      toolName: 'ExitPlanMode',
      input: { plan: PLAN_TEXT },
      sessionId: 's1',
      planArm: buildPlanArm({ plan: PLAN_TEXT }),
    })
    await Promise.resolve()
    const approvalId = written[0]!['approval_id'] as string
    // 非 JSON 行 + 未知 type 行（含载荷字段）→ warn 面仅行类型，零载荷内容
    input.push('not-json-at-all')
    input.push(JSON.stringify({ type: 'unknown_kind_line', plan: PLAN_TEXT }))
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'denied',
        session_id: 's1',
      }),
    )
    expect(await pending).toBe('denied')
    expect(warns.length).toBeGreaterThanOrEqual(2)
    for (const w of warns) {
      expect(w.includes('Implementation Plan')).toBe(false)
      expect(w.includes('Parse config')).toBe(false)
    }
  })

  test('P-7 只读：臂组装零 fs 面（无 ATLAS_CONFIG_DIR 亦纯函数可算）', () => {
    // buildPlanArm 纯函数（身份注入）——无 config 目录依赖
    const arm = buildPlanArm({ plan: 'x' })
    expect(arm.content_state).toBe('complete')
    expect(arm.content).toBe('x')
    expect(arm.version).toBe(sha256('x'))
  })

  test('P-8 失败闭集：too_large → fail-closed 不可批（approved→deny）+ 禁半形臂', async () => {
    const bigPlan = 'x'.repeat(PLAN_ARM_MAX_BYTES + 1)
    const arm = buildPlanArm({ plan: bigPlan })
    expect(arm.content_state).toBe('too_large')
    expect('content' in arm).toBe(false) // content 省略（禁截断进审批）
    expect(arm.version).toBe(sha256(bigPlan)) // 身份面全文 hash 不降级
    expect(digestFromPlanArm(arm)).toEqual({
      state: 'unavailable',
      reason: 'plan_too_large',
      fields: {},
    })
    // 通道面：too_large + approved 决策 → fail-closed deny（落钉 c 通用门）
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({
      toolName: 'ExitPlanMode',
      input: { plan: bigPlan },
      sessionId: 's1',
      planArm: arm,
    })
    await Promise.resolve()
    expect(written[0]!['input_digest']).toEqual({
      state: 'unavailable',
      reason: 'plan_too_large',
      fields: {},
    })
    const approvalId = written[0]!['approval_id'] as string
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: approvalId,
        decision: 'approved',
        session_id: 's1',
      }),
    )
    expect(await pending).toBe('denied')
    // 边界值：恰在上限内 → complete（<= 65536 可批）
    const edgeArm = buildPlanArm({ plan: 'y'.repeat(PLAN_ARM_MAX_BYTES) })
    expect(edgeArm.content_state).toBe('complete')
    // 无臂路径（组装失败臂数）→ digest 面 unavailable/unknown（禁半形臂）
    expect(buildApprovalDigest('ExitPlanMode', { plan: PLAN_TEXT })).toEqual({
      state: 'unavailable',
      reason: 'unknown',
      fields: {},
    })
  })
})

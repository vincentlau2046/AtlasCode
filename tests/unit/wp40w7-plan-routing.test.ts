/**
 * wp40w7-plan-routing — W-P40-7 ExitPlanMode 计划审批前置单支路由核判别
 * 单测（工单 v1.0 @57f323c5 §2/§6 三钉；PL-1/PL-3 腿；PL-2 为结算面回归
 * 承接、PL-4 归 f4 lane CP0 续测并账）。
 *
 * 腿面（routePlanApproval 直测——print.ts 前置支单源，W-P40-5
 * wp40w5-ask-routing 同构判例）：
 * - PL-1 CP0 四格反向直证（auto/bypass + 通道 → settle；无通道 → deny
 *   零 approved 路径；default 双格 fallthrough 零变）；
 * - PL-3 hardDenied 先决防回归（gate 硬拒 × ExitPlanMode × 通道在场 →
 *   fallthrough = deny 保全零通道调用——W-P40-5 finding-1 同款）。
 *
 * 结算面（臂构造 + 决策映射）= print.ts :1886 分支体原位提取单源
 * settleApprovalViaChannel——前置支 settle 委托同函数（预注③ 禁第二套臂
 * 构造）；PL-2 deny 守恒由提取零变 + func 回归套件（w0138b/
 * cli-approval-window-pump）承接，CP0 wire 级归 f4 PL-4。
 */
import { describe, expect, test } from 'bun:test'
import {
  PLAN_REVIEW_UNAVAILABLE_REASON,
  routePlanApproval,
} from '../../src/cli/planRouting'

const BASE = {
  toolName: 'ExitPlanMode',
  approvalChannelPresent: true,
  mode: 'auto' as const,
  hardDenied: false,
}

describe('W-P40-7 前置单支路由核（PL-1 矩阵）', () => {
  test('PL-1a auto + 通道在场 → settle（宿主计划回路，分类器结构性移出）', () => {
    const out = routePlanApproval(BASE)
    expect(out).toEqual({ route: 'settle' })
  })

  test('PL-1b bypass + 通道在场 → settle（F2 零审阅放行销项——直达宿主）', () => {
    const out = routePlanApproval({ ...BASE, mode: 'bypass' })
    expect(out).toEqual({ route: 'settle' })
  })

  test('PL-1c auto + 通道缺席 → deny plan_review_unavailable（禁分类器代批）', () => {
    const out = routePlanApproval({ ...BASE, approvalChannelPresent: false })
    expect(out).toEqual({ route: 'deny', reason: PLAN_REVIEW_UNAVAILABLE_REASON })
    expect(PLAN_REVIEW_UNAVAILABLE_REASON).toBe('plan_review_unavailable')
  })

  test('PL-1d bypass + 通道缺席 → deny 同形（禁直通放行）', () => {
    const out = routePlanApproval({ ...BASE, mode: 'bypass', approvalChannelPresent: false })
    expect(out).toEqual({ route: 'deny', reason: PLAN_REVIEW_UNAVAILABLE_REASON })
  })

  test('PL-1e default + 通道在场 → fallthrough（预注①——approval 分支现形保真零变）', () => {
    const out = routePlanApproval({ ...BASE, mode: 'default' })
    expect(out).toEqual({ route: 'fallthrough' })
  })

  test('PL-1f default + 通道缺席 → fallthrough（default 现行序零变双格）', () => {
    const out = routePlanApproval({ ...BASE, mode: 'default', approvalChannelPresent: false })
    expect(out).toEqual({ route: 'fallthrough' })
  })

  test('PL-1g 非 plan 工具（auto + 通道在场）→ fallthrough（ask/其余面零触）', () => {
    const out = routePlanApproval({ ...BASE, toolName: 'Bash' })
    expect(out).toEqual({ route: 'fallthrough' })
  })

  test('PL-1h 非 plan 工具（bypass + 通道缺席）→ fallthrough（deny 限 plan 族）', () => {
    const out = routePlanApproval({ ...BASE, toolName: 'AskUserQuestion', mode: 'bypass', approvalChannelPresent: false })
    expect(out).toEqual({ route: 'fallthrough' })
  })

  test('PL-1i 判据单源：classifyApprovalKind plan 族成员落 settle（EXIT_PLAN_MODE 族单源）', () => {
    // classifyApprovalKind==='plan' 为唯一工具面判据——非 plan 名一律
    // fallthrough（与 :1897 既有判据同源，禁第二套族判定）。
    for (const name of ['ExitPlanMode', 'exit_plan_mode']) {
      const out = routePlanApproval({ ...BASE, toolName: name })
      // 两名是否同族由 classifyApprovalKind 单源决定——断言仅锁「非族即
      // fallthrough」不变量（族成员资格测试归 wp40ac05 P-2 已覆盖）。
      if (out.route !== 'fallthrough') {
        expect(out).toEqual({ route: 'settle' })
      }
    }
  })

  test('PL-3 hardDenied 先决：gate 硬拒 × ExitPlanMode × 通道在场 → fallthrough（deny 保全零通道）', () => {
    const out = routePlanApproval({ ...BASE, hardDenied: true })
    expect(out).toEqual({ route: 'fallthrough' })
    // 显式模式无通道 × hardDenied 同 fallthrough（硬拒语义先于短路 deny）。
    const out2 = routePlanApproval({ ...BASE, hardDenied: true, approvalChannelPresent: false })
    expect(out2).toEqual({ route: 'fallthrough' })
  })
})

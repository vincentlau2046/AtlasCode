/**
 * W-APPROVALRULES-1 W1 — resolvePermissions 判定单源判别单测（工单 v1.1
 * @d20b2f59 §1A + 冻结契约 v1 @c454dcbf §6）。A01（capabilities 只读查询
 * 判定形）+ A02（稳定 reason 五枚举）判定核心。
 */
import { describe, expect, test } from 'bun:test'
import {
  projectCapabilityModes,
  resolvePermissions,
  type PermissionSnapshotInput,
} from '../../src/permissions/resolvePermissions.js'

const autoOk = (): PermissionSnapshotInput => ({
  requested: 'auto',
  policyForcePromptMode: false,
  workspaceTrusted: true,
  modelSupported: true,
  classifierAvailable: true,
  scopeUnambiguous: true,
})

describe('resolvePermissions 判定单源（W1）', () => {
  test('requested 缺省 → default 可用（reason 无）', () => {
    const r = resolvePermissions({ ...autoOk(), requested: null })
    expect(r).toEqual({ available: true, effective: 'default' })
  })

  test('五值（非 auto）→ 可用（该值）', () => {
    for (const m of [
      'acceptEdits',
      'bypassPermissions',
      'default',
      'dontAsk',
      'plan',
    ] as const) {
      const r = resolvePermissions({ ...autoOk(), requested: m })
      expect(r.available).toBe(true)
      if (r.available) expect(r.effective).toBe(m)
    }
  })

  test('auto 全过 → 可用（auto）', () => {
    const r = resolvePermissions(autoOk())
    expect(r).toEqual({ available: true, effective: 'auto' })
  })

  test('auto 不可用五腿——reason 五枚举逐一定谳 + effective=default', () => {
    // policyForcePromptMode 拒绝触发值 = true（强制策略在场）；其余四者 = false（能力缺席）。
    const legs: Array<[PermissionSnapshotInput, string]> = [
      [{ ...autoOk(), policyForcePromptMode: true }, 'policy_denied'],
      [{ ...autoOk(), workspaceTrusted: false }, 'workspace_untrusted'],
      [{ ...autoOk(), modelSupported: false }, 'model_unsupported'],
      [{ ...autoOk(), classifierAvailable: false }, 'classifier_unavailable'],
      [{ ...autoOk(), scopeUnambiguous: false }, 'scope_denied'],
    ]
    for (const [input, reason] of legs) {
      const r = resolvePermissions(input)
      expect(r.available).toBe(false)
      if (!r.available) {
        expect(r.reason).toBe(reason)
        expect(r.effective).toBe('default')
      }
    }
  })

  test('判定优先序：多因素同败 → 依序取先（policy > trust > model > classifier > scope）', () => {
    const allBad = { ...autoOk(), policyForcePromptMode: true, workspaceTrusted: false, modelSupported: false, classifierAvailable: false, scopeUnambiguous: false }
    expect(resolvePermissions(allBad)).toMatchObject({ reason: 'policy_denied' })
    expect(
      resolvePermissions({ ...allBad, policyForcePromptMode: false }),
    ).toMatchObject({ reason: 'workspace_untrusted' })
    expect(
      resolvePermissions({ ...allBad, policyForcePromptMode: false, workspaceTrusted: true }),
    ).toMatchObject({ reason: 'model_unsupported' })
  })

  test('未知请求值 fail-closed → scope_denied（类型外防御）', () => {
    const r = resolvePermissions({
      ...autoOk(),
      requested: 'yolo' as unknown as PermissionSnapshotInput['requested'],
    })
    expect(r).toMatchObject({ available: false, reason: 'scope_denied' })
  })
})

describe('projectCapabilityModes 全量投影（W1b，SDD §2 modes 形）', () => {
  test('六键并行条目；bypass × 强制策略 → policy_denied；auto × 缺分类器 → classifier_unavailable', () => {
    const modes = projectCapabilityModes({
      requested: null as never,
      policyForcePromptMode: true,
      workspaceTrusted: true,
      modelSupported: true,
      classifierAvailable: true,
      scopeUnambiguous: true,
    })
    expect(Object.keys(modes).sort()).toEqual(
      ['acceptEdits', 'auto', 'bypassPermissions', 'default', 'dontAsk', 'plan'].sort(),
    )
    expect(modes['bypassPermissions']).toEqual({ available: false, reason: 'policy_denied' })
    expect(modes['auto']).toEqual({ available: false, reason: 'policy_denied' })
    expect(modes['default']).toEqual({ available: true })
    // 分类器缺席仅伤 auto
    const m2 = projectCapabilityModes({
      requested: null as never,
      policyForcePromptMode: false,
      workspaceTrusted: true,
      modelSupported: true,
      classifierAvailable: false,
      scopeUnambiguous: true,
    })
    expect(m2['auto']).toEqual({ available: false, reason: 'classifier_unavailable' })
    expect(m2['bypassPermissions']).toEqual({ available: true })
  })
})

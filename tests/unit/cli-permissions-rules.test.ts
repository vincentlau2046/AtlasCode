// W-APPROVALRULES-1 W5 单测（0.1.156 候；冻结契约 §5 D6 形）：
// parseRulesArgs 严格形（--version-contract 1 --json 强制 + 子命令专属参）
// / list 安全预览（禁原始 params + workspace 过滤）/ revoke 事务响应形
//（not_found 扩展码 Ruling）/ result 本进程查询（未知 → expired 落钉 C 族）
// / handler 源码钉（D6 rc 表 + dispatch 双命令早拦截缝位）。
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// 源码钉路径以本文件为锚（cwd 无关——canon cd tests 形与仓根形两可）。
const ROOT = join(import.meta.dir, '..', '..')
import {
  RULES_USAGE,
  buildRulesListResponse,
  buildRulesRevokeResponse,
  buildRulesResultResponse,
  parseRulesArgs,
} from '../../src/cli/permissionsRulesCore'
import {
  recordLastRuleResult,
  resetApprovalRuleStoreDepsForTests,
  resetLastRuleResultsForTests,
} from '../../src/cli/approvalRulesStore'
import type {
  ApprovalRuleStore,
  ApprovalRuleStoreDeps,
} from '../../src/permissions/approvalRules'

function makeMemDeps(initial?: ApprovalRuleStore): {
  deps: ApprovalRuleStoreDeps
  store: ApprovalRuleStore
} {
  const store: ApprovalRuleStore =
    initial ?? { v: 1, revision: 0, rules: [] }
  const deps: ApprovalRuleStoreDeps = {
    readStore: async () =>
      JSON.parse(JSON.stringify(store)) as ApprovalRuleStore,
    writeStore: async next => {
      store.v = next.v
      store.revision = next.revision
      store.rules = next.rules
    },
    withLock: async fn => await fn(),
    now: () => new Date(),
  }
  return { deps, store }
}

describe('parseRulesArgs 严格形', () => {
  test('list 合规形', () => {
    const parsed = parseRulesArgs(['list', '--version-contract', '1', '--json'])
    expect(parsed).toEqual({ ok: true, command: 'list' })
  })
  test('revoke 合规形（--rule-id）', () => {
    expect(
      parseRulesArgs([
        'revoke',
        '--version-contract',
        '1',
        '--json',
        '--rule-id',
        'r-1',
      ]),
    ).toEqual({ ok: true, command: 'revoke', ruleId: 'r-1' })
  })
  test('result 合规形（--operation-id）', () => {
    expect(
      parseRulesArgs([
        'result',
        '--version-contract',
        '1',
        '--json',
        '--operation-id',
        'op-1',
      ]),
    ).toEqual({ ok: true, command: 'result', operationId: 'op-1' })
  })
  test('缺 --json → invalid_request', () => {
    expect(parseRulesArgs(['list', '--version-contract', '1'])).toEqual({
      ok: false,
      reason: '--json required',
    })
  })
  test('错 version-contract → invalid_request', () => {
    expect(parseRulesArgs(['list', '--version-contract', '2', '--json'])).toEqual(
      { ok: false, reason: '--version-contract 1 required' },
    )
  })
  test('未知子命令/未知参数 → invalid_request', () => {
    expect(parseRulesArgs(['nope', '--version-contract', '1', '--json']).ok).toBe(
      false,
    )
    expect(
      parseRulesArgs(['list', '--version-contract', '1', '--json', 'extra']).ok,
    ).toBe(false)
  })
  test('revoke 缺 --rule-id / result 缺 --operation-id → invalid_request', () => {
    expect(parseRulesArgs(['revoke', '--version-contract', '1', '--json']).ok).toBe(
      false,
    )
    expect(parseRulesArgs(['result', '--version-contract', '1', '--json']).ok).toBe(
      false,
    )
  })
})

describe('list/revoke/result 响应体', () => {
  test('list：安全预览字段面 + 禁原始 params + workspace 过滤', async () => {
    const { deps } = makeMemDeps({
      v: 1,
      revision: 1,
      rules: [
        {
          rule_id: 'r-1',
          version_contract: 1,
          display_name: 'n',
          tool_name: 'WebSearch',
          params: { query: 'secret-query' },
          scope: 'session',
          workspace_id: 'w-other',
          session_id: 's-1',
          created_at: '2026-12-20T00:00:00.000Z',
          revision: 1,
        },
      ],
    })
    resetApprovalRuleStoreDepsForTests(deps)
    const line = await buildRulesListResponse()
    const body = JSON.parse(line) as Record<string, unknown>
    expect(body['v']).toBe(1)
    // 本工作区过滤后空集（w-other ≠ 本 cwd workspace_id）
    expect((body['rules'] as unknown[])).toEqual([])
    expect(body['revision']).toBe(1)
  })
  test('list：本工作区规则出预览面、params 不出域', async () => {
    // 注入 computeWorkspaceId 同源 workspace：经 handleDecideAndSave 全链
    // 组装-保存（workspace_id 由 offer 固化 = 本 cwd），再 list。
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const { assembleRuleOffer, handleDecideAndSave } = await import(
      '../../src/cli/approvalRulesStore'
    )
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'atlas' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-list',
      offerId: offer.offer_id,
      scope: 'workspace',
      expectedRevision: offer.revision,
    })
    const body = JSON.parse(await buildRulesListResponse()) as {
      rules: Array<Record<string, unknown>>
    }
    expect(body.rules).toHaveLength(1)
    expect(body.rules[0]!['tool_name']).toBe('WebSearch')
    expect(body.rules[0]!['display_name']).toBeTypeOf('string')
    expect(body.rules[0]!['params']).toBeUndefined()
    expect(JSON.stringify(body)).not.toContain('atlas')
  })
  test('revoke：committed → {v,revoked,revision}；再撤 → not_found 扩展码', async () => {
    const { deps } = makeMemDeps()
    resetApprovalRuleStoreDepsForTests(deps)
    const { assembleRuleOffer, handleDecideAndSave } = await import(
      '../../src/cli/approvalRulesStore'
    )
    const offer = await assembleRuleOffer({
      toolName: 'WebSearch',
      toolInput: { query: 'x' },
      sessionId: 's-1',
    })
    if (offer === undefined) throw new Error('offer missing')
    const saved = await handleDecideAndSave({
      approvalId: 'a',
      operationId: 'op-rv',
      offerId: offer.offer_id,
      scope: 'workspace',
      expectedRevision: offer.revision,
    })
    if (saved.ok !== true) throw new Error('save failed')
    const ok = JSON.parse(
      await buildRulesRevokeResponse(saved.ruleId),
    ) as Record<string, unknown>
    expect(ok['revoked']).toBe(true)
    const nf = JSON.parse(
      await buildRulesRevokeResponse(saved.ruleId),
    ) as Record<string, unknown>
    expect(nf['error']).toBe('not_found')
  })
  test('result：committed 记录出 rule_id/revision；未知 operation → expired', () => {
    resetLastRuleResultsForTests()
    recordLastRuleResult('op-x', {
      status: 'committed',
      rule_id: 'r-9',
      revision: 4,
    })
    const body = JSON.parse(buildRulesResultResponse('op-x')) as Record<
      string,
      unknown
    >
    expect(body['status']).toBe('committed')
    expect(body['rule_id']).toBe('r-9')
    expect(body['revision']).toBe(4)
    const missing = JSON.parse(buildRulesResultResponse('op-nope')) as Record<
      string,
      unknown
    >
    expect(missing['error']).toBe('expired')
  })
  test('result：failed 记录出业务码', () => {
    resetLastRuleResultsForTests()
    recordLastRuleResult('op-f', { status: 'failed', error: 'stale' })
    const body = JSON.parse(buildRulesResultResponse('op-f')) as Record<
      string,
      unknown
    >
    expect(body['status']).toBe('failed')
    expect(body['error']).toBe('stale')
  })
})

describe('W5 缝位钉（源码断言——handler/壳接线）', () => {
  test('handler D6 三出口形（rc0 单行/rc2 usage/rc1 安全诊断）', () => {
    const src = readFileSync(
      join(ROOT, 'src/cli/handlers/permissionsRules.ts'),
      'utf8',
    )
    expect(src).toContain('process.exit(0)')
    expect(src).toContain('process.exit(2)')
    expect(src).toContain('process.exit(1)')
    expect(src).toContain('parseRulesArgs')
    expect(src).toContain('internal error')
  })
  test('bin 壳 rules 早拦截缝位（capabilities 同形）', () => {
    const src = readFileSync(join(ROOT, 'src/atlascode/cli.ts'), 'utf8')
    expect(src).toContain("argv[0] === 'permissions' && argv[1] === 'rules'")
    expect(src).toContain('dispatchPermissionsRules')
  })
  test('usage 单源常量在场', () => {
    expect(RULES_USAGE).toContain('--version-contract 1')
    expect(RULES_USAGE).toContain('--json')
  })
})

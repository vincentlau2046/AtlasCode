// W-APPROVALRULES-1 W4 纯核单测（0.1.156 候；冻结契约 §3/§8）：
// stableStringify（键序无关/数组序敏感/undefined 滤）、paramsMatchExactly
// 逐字、ruleScopeMatches 双形、matchApprovalRule 窄匹配、save/revoke 事务
//（expectedRevision 校验/stale/storage_error/lock 串行）、list 过滤面。
import { describe, expect, test } from 'bun:test'
import {
  listApprovalRules,
  matchApprovalRule,
  paramsMatchExactly,
  revokeApprovalRule,
  ruleScopeMatches,
  saveApprovalRule,
  stableStringify,
  type ApprovalRuleStore,
  type ApprovalRuleStoreDeps,
  type SavedApprovalRule,
} from '../../src/permissions/approvalRules'

/** 内存 store 替身（withLock 串行语义保真）。 */
function makeMemDeps(initial?: ApprovalRuleStore): {
  deps: ApprovalRuleStoreDeps
  store: ApprovalRuleStore
} {
  const store: ApprovalRuleStore =
    initial ?? { v: 1, revision: 0, rules: [] }
  const deps: ApprovalRuleStoreDeps = {
    readStore: async () => JSON.parse(JSON.stringify(store)) as ApprovalRuleStore,
    writeStore: async next => {
      store.v = next.v
      store.revision = next.revision
      store.rules = next.rules
    },
    withLock: async fn => await fn(),
    now: () => new Date('2026-12-20T00:00:00.000Z'),
  }
  return { deps, store }
}

function ruleOf(overrides: Partial<SavedApprovalRule>): SavedApprovalRule {
  return {
    rule_id: 'r-1',
    version_contract: 1,
    display_name: 'engine name',
    tool_name: 'WebSearch',
    params: { query: 'atlas' },
    scope: 'session',
    workspace_id: 'w-a',
    session_id: 's-1',
    created_at: '2026-12-20T00:00:00.000Z',
    revision: 1,
    ...overrides,
  }
}

describe('stableStringify 匹配底座', () => {
  test('键序无关', () => {
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }))
  })
  test('数组序敏感', () => {
    expect(stableStringify([1, 2])).not.toBe(stableStringify([2, 1]))
  })
  test('undefined 值滤除（键序面等价）', () => {
    expect(stableStringify({ a: 1, b: undefined })).toBe(
      stableStringify({ a: 1 }),
    )
  })
  test('嵌套对象键序无关递归', () => {
    expect(
      paramsMatchExactly({ q: { a: 1, b: [1, 2] } }, { q: { b: [1, 2], a: 1 } }),
    ).toBe(true)
  })
  test('值恒等（子集不匹配——禁前缀/通配/子集匹配）', () => {
    expect(paramsMatchExactly({ q: 'a' }, { q: 'a', limit: 5 })).toBe(false)
  })
})

describe('ruleScopeMatches 契约 §3 双形', () => {
  test('session：同 workspace + 同 session 命中', () => {
    expect(
      ruleScopeMatches(ruleOf({}), { workspaceId: 'w-a', sessionId: 's-1' }),
    ).toBe(true)
  })
  test('session：异 session 不继承（fork/新会话）', () => {
    expect(
      ruleScopeMatches(ruleOf({}), { workspaceId: 'w-a', sessionId: 's-2' }),
    ).toBe(false)
  })
  test('workspace：同 workspace 任意 session 命中', () => {
    expect(
      ruleScopeMatches(ruleOf({ scope: 'workspace', session_id: undefined }), {
        workspaceId: 'w-a',
        sessionId: 's-9',
      }),
    ).toBe(true)
  })
  test('跨 workspace 一律不命中（用户隔离边界）', () => {
    expect(
      ruleScopeMatches(ruleOf({ scope: 'workspace', session_id: undefined }), {
        workspaceId: 'w-b',
        sessionId: 's-1',
      }),
    ).toBe(false)
  })
})

describe('matchApprovalRule 窄匹配', () => {
  test('tool_name + scope + 逐字参数全命中', () => {
    const rules = [ruleOf({})]
    expect(
      matchApprovalRule(rules, {
        toolName: 'WebSearch',
        input: { query: 'atlas' },
        workspaceId: 'w-a',
        sessionId: 's-1',
      }),
    ).not.toBeNull()
  })
  test('tool 名不符不命中', () => {
    expect(
      matchApprovalRule([ruleOf({})], {
        toolName: 'WebFetch',
        input: { query: 'atlas' },
        workspaceId: 'w-a',
        sessionId: 's-1',
      }),
    ).toBeNull()
  })
  test('参数非逐字（键增）不命中', () => {
    expect(
      matchApprovalRule([ruleOf({})], {
        toolName: 'WebSearch',
        input: { query: 'atlas', other: 1 },
        workspaceId: 'w-a',
        sessionId: 's-1',
      }),
    ).toBeNull()
  })
  test('空规则集 → null（不放宽）', () => {
    expect(
      matchApprovalRule([], {
        toolName: 'WebSearch',
        input: {},
        workspaceId: 'w-a',
        sessionId: 's-1',
      }),
    ).toBeNull()
  })
})

describe('saveApprovalRule 事务', () => {
  test('committed：追加 + revision+1 + session scope 带 session_id', async () => {
    const { deps, store } = makeMemDeps()
    const result = await saveApprovalRule(deps, {
      display_name: 'n',
      tool_name: 'WebSearch',
      params: { query: 'x' },
      scope: 'session',
      workspace_id: 'w-a',
      session_id: 's-1',
      expected_revision: 0,
    })
    expect(result.status).toBe('committed')
    if (result.status !== 'committed') return
    expect(result.revision).toBe(1)
    expect(store.rules).toHaveLength(1)
    expect(store.rules[0]!.session_id).toBe('s-1')
    expect(store.rules[0]!.version_contract).toBe(1)
  })
  test('workspace scope 恒缺 session_id', async () => {
    const { deps } = makeMemDeps()
    const result = await saveApprovalRule(deps, {
      display_name: 'n',
      tool_name: 'WebSearch',
      params: {},
      scope: 'workspace',
      workspace_id: 'w-a',
      session_id: 's-1',
      expected_revision: 0,
    })
    if (result.status !== 'committed') throw new Error(String(result.status))
    expect(result.rule.session_id).toBeUndefined()
  })
  test('expectedRevision 不符 → stale（不带新 revision 写入）', async () => {
    const { deps, store } = makeMemDeps({ v: 1, revision: 3, rules: [] })
    const result = await saveApprovalRule(deps, {
      display_name: 'n',
      tool_name: 'WebSearch',
      params: {},
      scope: 'session',
      workspace_id: 'w-a',
      session_id: 's-1',
      expected_revision: 0,
    })
    expect(result.status).toBe('stale')
    if (result.status !== 'stale') return
    expect(result.revision).toBe(3)
    expect(store.revision).toBe(3)
    expect(store.rules).toHaveLength(0)
  })
  test('writeStore 抛 → storage_error（不拖累调用方异常面）', async () => {
    const mem = makeMemDeps()
    const deps: ApprovalRuleStoreDeps = {
      ...mem.deps,
      writeStore: async () => {
        throw new Error('disk full')
      },
    }
    const result = await saveApprovalRule(deps, {
      display_name: 'n',
      tool_name: 'WebSearch',
      params: {},
      scope: 'session',
      workspace_id: 'w-a',
      session_id: 's-1',
      expected_revision: 0,
    })
    expect(result.status).toBe('storage_error')
  })
})

describe('revokeApprovalRule 事务', () => {
  test('committed：删除 + revision+1', async () => {
    const initial = {
      v: 1 as const,
      revision: 1,
      rules: [ruleOf({ revision: 1 })],
    }
    const { deps, store } = makeMemDeps(initial)
    const result = await revokeApprovalRule(deps, {
      rule_id: 'r-1',
      expected_revision: 1,
    })
    expect(result.status).toBe('committed')
    expect(store.rules).toHaveLength(0)
    expect(store.revision).toBe(2)
  })
  test('未知 rule_id → not_found（不推进 revision）', async () => {
    const { deps, store } = makeMemDeps()
    const result = await revokeApprovalRule(deps, {
      rule_id: 'missing',
      expected_revision: 0,
    })
    expect(result.status).toBe('not_found')
    expect(store.revision).toBe(0)
  })
  test('expectedRevision 不符 → stale', async () => {
    const { deps } = makeMemDeps({ v: 1, revision: 5, rules: [] })
    const result = await revokeApprovalRule(deps, {
      rule_id: 'r-1',
      expected_revision: 4,
    })
    expect(result.status).toBe('stale')
  })
})

describe('listApprovalRules 过滤面', () => {
  test('workspace_id 过滤（用户隔离边界）', async () => {
    const initial = {
      v: 1 as const,
      revision: 2,
      rules: [
        ruleOf({ rule_id: 'a', workspace_id: 'w-a' }),
        ruleOf({ rule_id: 'b', workspace_id: 'w-b', session_id: undefined }),
      ],
    }
    const { deps } = makeMemDeps(initial)
    const { matched } = await listApprovalRules(deps, { workspace_id: 'w-a' })
    expect(matched.map(r => r.rule_id)).toEqual(['a'])
  })
})

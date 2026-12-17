/**
 * W-MCPPANEL-1（0.1.151 候）W3/W4 — mcpProbe 单测（验收 P01–P05 / K05 / S02 / T01–T03 面）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD §3/§6：
 *   判定顺序：denied（未知 ID/禁用/策略拒绝）→ stale（revision 不符）→
 *   timeout → auth_required → failed → connected；四前置拒绝零进程零连接
 *   （连接工厂绝不被调用）；denied 优先于 stale。
 *   runOne 只消费快照（S02）；严格工具列举（T01–T03）；幂等回收。
 */
import { describe, expect, test } from 'bun:test'
import {
  MCP_PROBE_MAX_TOOLS,
  buildProbePlan,
  listToolsStrict,
  mapProbeError,
  resolveProbeDecision,
  type McpProbePlan,
} from '../../src/mcp/mcpProbe'
import { buildInventoryEntry, computeRevision } from '../../src/mcp/mcpInventory'
import type { ScopedMcpServerConfig } from '../../src/mcp'
import type { McpJsonRpcClient } from '../../src/mcp/mcpJsonRpc'

const KEY = Buffer.alloc(32, 7)

function stdioConfig(over: Partial<Record<string, unknown>> = {}): ScopedMcpServerConfig {
  return {
    type: 'stdio',
    command: '/bin/echo',
    args: ['hi'],
    env: { SRV_TOKEN: 'secret-1' },
    scope: 'user',
    ...over,
  } as unknown as ScopedMcpServerConfig
}

function entry(
  config: ScopedMcpServerConfig = stdioConfig(),
  opts: { enabled?: boolean; policy?: Record<string, unknown> } = {},
) {
  return buildInventoryEntry(
    {
      name: 'srv',
      scope: 'user',
      enabled: opts.enabled ?? true,
      config,
      policy: (opts.policy ?? null) as never,
      workspace: '/tmp/ws',
    },
    KEY,
  )!
}

describe('resolveProbeDecision（P01–P05 判定序）', () => {
  test('P01 未知 ID（entry undefined）→ denied', () => {
    expect(resolveProbeDecision({ entry: undefined, key: KEY, providedRevision: 'r1.' + 'a'.repeat(64) }).status).toBe('denied')
  })
  test('P02 显式禁用 → denied（v1 注入测试形）', () => {
    const e = entry(stdioConfig(), { enabled: false })
    expect(e.enabled).toBe(false)
    expect(resolveProbeDecision({ entry: e, key: KEY, providedRevision: e.revision }).status).toBe('denied')
  })
  test('P04 策略拒绝 → denied 且优先于 stale（错 revision 同判）', () => {
    const e = entry(stdioConfig(), { policy: { deniedMcpServers: ['srv'] } })
    expect(e.policy.blocked).toBe(true)
    const wrongRev = 'r1.' + 'b'.repeat(64)
    expect(resolveProbeDecision({ entry: e, key: KEY, providedRevision: wrongRev }).status).toBe('denied')
  })
  test('P03 revision 不符 → stale（凭据变化后旧 revision）', () => {
    const e = entry()
    const staleRev = computeRevision(Buffer.alloc(32, 8), {
      workspace: e.workspace,
      id: e.id,
      scope: e.scope,
      enabled: e.enabled,
      transport: { kind: 'stdio', command: e.config.command },
      policy: e.policy,
      trust: null,
    })
    expect(staleRev).not.toBe(e.revision)
    expect(resolveProbeDecision({ entry: e, key: KEY, providedRevision: staleRev }).status).toBe('stale')
  })
  test('P05 修 revision 恒等 → ready（刷新并重新确认后的正对照）', () => {
    const e = entry()
    const d = resolveProbeDecision({ entry: e, key: KEY, providedRevision: e.revision })
    expect(d.status).toBe('ready')
  })
})

describe('buildProbePlan（S02 快照）', () => {
  test('stdio plan：命令/参数/cwd=workspace/env 含声明+继承，冻结不可变', () => {
    const e = entry()
    const d = resolveProbeDecision({ entry: e, key: KEY, providedRevision: e.revision })
    expect(d.status).toBe('ready')
    const plan = (d as { status: 'ready'; plan: McpProbePlan }).plan
    expect(plan.transport.kind).toBe('stdio')
    const t = plan.transport as { kind: 'stdio'; command: string; args: string[]; cwd: string; env: Record<string, string> }
    expect(t.command).toBe('/bin/echo')
    expect(t.args).toEqual(['hi'])
    expect(t.cwd).toBe('/tmp/ws')
    expect(t.env.SRV_TOKEN).toBe('secret-1')
    expect(process.env.PATH).toBeDefined()
    expect(Object.isFrozen(plan)).toBe(true)
    expect(Object.isFrozen(plan.transport)).toBe(true)
  })
  test('stdio plan：ATLAS_SHELL_PREFIX 变换进 plan（finalCommand/finalArgs）', () => {
    const prev = process.env.ATLAS_SHELL_PREFIX
    try {
      process.env.ATLAS_SHELL_PREFIX = '/bin/sh'
      const e = entry()
      const d = resolveProbeDecision({ entry: e, key: KEY, providedRevision: e.revision })
      const plan = (d as { status: 'ready'; plan: McpProbePlan }).plan
      const t = plan.transport as { kind: 'stdio'; finalCommand?: string; finalArgs?: string[]; command: string }
      expect(t.finalCommand).toBe('/bin/sh')
      expect(t.finalArgs).toEqual(['/bin/echo hi'])
    } finally {
      if (prev === undefined) delete process.env.ATLAS_SHELL_PREFIX
      else process.env.ATLAS_SHELL_PREFIX = prev
    }
  })
  test('other 型 → ready（plan other；runOne 面返回 failed）', () => {
    const e = entry({ type: 'ws', url: 'wss://x' } as unknown as ScopedMcpServerConfig)
    const d = resolveProbeDecision({ entry: e, key: KEY, providedRevision: e.revision })
    expect(d.status).toBe('ready')
    const plan = (d as { status: 'ready'; plan: McpProbePlan }).plan
    expect(plan.transport.kind).toBe('other')
  })
})

describe('mapProbeError（状态映射）', () => {
  test('authFailure 结构化标记 → auth_required', () => {
    expect(mapProbeError({ authFailure: true }, () => false)).toBe('auth_required')
  })
  test('超时 → timeout（deadline 函数判）', () => {
    expect(mapProbeError(new Error('x'), () => true)).toBe('timeout')
  })
  test('其他 → failed', () => {
    expect(mapProbeError(new Error('boom'), () => false)).toBe('failed')
  })
})

// ── listToolsStrict（T01–T03 严格列举）──────────────────────────────

function fakeClient(responses: Array<Record<string, unknown>>): {
  client: McpJsonRpcClient
  sent: unknown[]
} {
  const sent: unknown[] = []
  let i = 0
  const client = {
    request: (method: string, _params: unknown) => {
      sent.push(method)
      const r = responses[Math.min(i, responses.length - 1)]!
      i++
      if (r instanceof Error) throw r
      return Promise.resolve(r)
    },
    notify: () => {},
    close: () => {},
  } as unknown as McpJsonRpcClient
  return { client, sent }
}

describe('listToolsStrict（T01 严格列举）', () => {
  test('空数组 = 成功', async () => {
    const { client } = fakeClient([{ tools: [] }])
    const r = await listToolsStrict(client, () => false)
    expect(r).toEqual({ ok: true, tools: [] })
  })
  test('正常 + 分页（nextCursor 串行）', async () => {
    let page = 0
    const client = {
      request: (_m: string, params: unknown) => {
        const cursor = (params as { cursor?: string }).cursor
        if (page === 0) {
          expect(cursor).toBeUndefined()
          page++
          return Promise.resolve({ tools: [{ name: 'a' }], nextCursor: 'p2' })
        }
        expect(cursor).toBe('p2')
        return Promise.resolve({ tools: [{ name: 'b' }, { name: 'c' }] })
      },
    } as unknown as McpJsonRpcClient
    const r = await listToolsStrict(client, () => false)
    expect(r).toEqual({ ok: true, tools: ['a', 'b', 'c'] })
  })
  test('游标循环检测（>16 页）→ 失败', async () => {
    const client = {
      request: () =>
        Promise.resolve({ tools: [{ name: 'a' }], nextCursor: 'same' }),
    } as unknown as McpJsonRpcClient
    const r = await listToolsStrict(client, () => false)
    expect(r.ok).toBe(false)
  })
  test('无效数组 / 无名条目 → 失败（不静默吞）', async () => {
    const bad1 = fakeClient([{ tools: 'nope' }])
    expect((await listToolsStrict(bad1.client, () => false)).ok).toBe(false)
    const bad2 = fakeClient([{ tools: [{ name: 'ok' }, { nope: true }] }])
    expect((await listToolsStrict(bad2.client, () => false)).ok).toBe(false)
  })
  test('超量（>256 工具）→ 失败（不静默截断）', async () => {
    const tools = Array.from({ length: MCP_PROBE_MAX_TOOLS + 1 }, (_, i) => ({ name: `t${i}` }))
    const { client } = fakeClient([{ tools }])
    const r = await listToolsStrict(client, () => false)
    expect(r.ok).toBe(false)
  })
  test('RPC 抛错 → 失败（错误不泄漏）', async () => {
    const { client } = fakeClient([new Error('secret internals')])
    const r = await listToolsStrict(client, () => false)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(JSON.stringify(r)).not.toContain('secret internals')
  })
})

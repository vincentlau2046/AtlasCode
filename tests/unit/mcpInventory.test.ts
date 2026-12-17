/**
 * W-MCPPANEL-1（0.1.151 候）W2 — mcpInventory 单测（验收 I01–I04 / S01 面）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD §5.3：
 *   id = "i1." + hex(SHA256(canonical(["mcp-id-v1", exactName])))
 *   revision = "r1." + hex(HMAC-SHA256(K, canonical([
 *     "mcp-rev-v1", workspace, id, scope, enabled, effectiveTransport,
 *     relevantPolicy, applicableTrustOrNull])))
 *   两结果均 67 ASCII；ID 不绑 K（重启后 stale 而非 unknown）；键序/空白/
 *   缺省值等价 → revision 不变；有效输入（参数次序/凭据/来源/相关策略）
 *   变化 → revision 变。输出白名单投影（I04 脱敏）。
 */
import { describe, expect, test } from 'bun:test'
import {
  MCP_INVENTORY_MAX_SERVERS,
  buildInventoryIndex,
  canonicalize,
  computeRevision,
  computeServerId,
  mapWireScope,
  mapWireTransport,
  projectInventoryRows,
  type McpInventoryEntryInput,
} from '../../src/mcp/mcpInventory'
import { projectMcpPolicyForServer } from '../../src/mcp/mcpPolicy'
import type { ScopedMcpServerConfig } from '../../src/mcp'

const KEY_A = Buffer.alloc(32, 1)
const KEY_B = Buffer.alloc(32, 2)

function stdioConfig(over: Partial<Record<string, unknown>> = {}): ScopedMcpServerConfig {
  return {
    type: 'stdio',
    command: 'npx',
    args: ['-y', 'srv'],
    env: { A: '1' },
    scope: 'user',
    ...over,
  } as unknown as ScopedMcpServerConfig
}

function entryInput(
  name: string,
  config: ScopedMcpServerConfig,
  over: Partial<McpInventoryEntryInput> = {},
): McpInventoryEntryInput {
  return {
    name,
    scope: 'user',
    enabled: true,
    config,
    policy: projectMcpPolicyForServer(name, config, {}),
    workspace: '/tmp/ws',
    ...over,
  }
}

describe('canonicalize（S01 规范化）', () => {
  test('对象键序无关（递归）', () => {
    expect(canonicalize({ b: 1, a: { d: 2, c: [3, { z: 1, y: 2 }] } })).toBe(
      canonicalize({ a: { c: [3, { y: 2, z: 1 }], d: 2 }, b: 1 }),
    )
  })
  test('数组序保真（argv 序不许重排）', () => {
    expect(canonicalize(['-y', 'srv'])).not.toBe(canonicalize(['srv', '-y']))
  })
  test('标量 JSON 逐字', () => {
    expect(canonicalize('a"b')).toBe('"a\\"b"')
    expect(canonicalize(null)).toBe('null')
    expect(canonicalize(true)).toBe('true')
  })
})

describe('computeServerId（ID 不绑 K）', () => {
  test('确定性 + 格式（i1. + 64 hex = 67 ASCII）', () => {
    const id = computeServerId('Example')
    expect(id).toMatch(/^i1\.[0-9a-f]{64}$/)
    expect(id.length).toBe(67)
    expect(computeServerId('Example')).toBe(id)
  })
  test('不同名不同 id', () => {
    expect(computeServerId('a')).not.toBe(computeServerId('b'))
  })
})

describe('mapWireScope / mapWireTransport（I02 映射）', () => {
  test('scope 7 值全映射（dynamic/claudeai 省略 = null）', () => {
    expect(mapWireScope('user')).toBe('user')
    expect(mapWireScope('project')).toBe('project')
    expect(mapWireScope('local')).toBe('local')
    expect(mapWireScope('enterprise')).toBe('policy')
    expect(mapWireScope('managed')).toBe('policy')
    expect(mapWireScope('dynamic')).toBeNull()
    expect(mapWireScope('claudeai')).toBeNull()
  })
  test('transport 缺省 stdio / ws → other', () => {
    for (const [type, want] of [
      [undefined, 'stdio'],
      ['stdio', 'stdio'],
      ['http', 'http'],
      ['sse', 'sse'],
      ['ws', 'other'],
    ] as const) {
      const cfg = (
        type === undefined ? { command: 'x' } : { type, url: 'https://x' }
      ) as unknown as ScopedMcpServerConfig
      expect(mapWireTransport(cfg)).toBe(want)
    }
  })
})

describe('computeRevision（S01 有效输入变化面）', () => {
  const base = {
    workspace: '/tmp/ws',
    id: 'i1.' + 'a'.repeat(64),
    scope: 'user' as const,
    enabled: true,
    transport: { kind: 'stdio', command: 'npx', args: ['-y', 'srv'], env: { A: '1' } },
    policy: { blocked: false, allowlistConfigured: false, deniedEntries: [], allowedEntries: [], matchBasis: 'command' as const },
    trust: null,
  }
  test('确定性 + 格式（r1. + 64 hex = 67 ASCII）', () => {
    const rev = computeRevision(KEY_A, base)
    expect(rev).toMatch(/^r1\.[0-9a-f]{64}$/)
    expect(rev.length).toBe(67)
    expect(computeRevision(KEY_A, base)).toBe(rev)
  })
  test('密钥变化 → revision 变（K 生命周期）', () => {
    expect(computeRevision(KEY_B, base)).not.toBe(computeRevision(KEY_A, base))
  })
  test('workspace / scope / enabled 变化 → revision 变', () => {
    expect(computeRevision(KEY_A, { ...base, workspace: '/tmp/other' })).not.toBe(
      computeRevision(KEY_A, base),
    )
    expect(computeRevision(KEY_A, { ...base, scope: 'project' as const })).not.toBe(
      computeRevision(KEY_A, base),
    )
    expect(computeRevision(KEY_A, { ...base, enabled: false })).not.toBe(
      computeRevision(KEY_A, base),
    )
  })
  test('参数次序变化 → revision 变（argv 序语义）', () => {
    expect(
      computeRevision(KEY_A, {
        ...base,
        transport: { ...base.transport, args: ['srv', '-y'] },
      }),
    ).not.toBe(computeRevision(KEY_A, base))
  })
  test('凭据（env 值）变化 → revision 变', () => {
    expect(
      computeRevision(KEY_A, {
        ...base,
        transport: { ...base.transport, env: { A: '2' } },
      }),
    ).not.toBe(computeRevision(KEY_A, base))
  })
  test('相关策略变化 → revision 变（仍允许形）', () => {
    expect(
      computeRevision(KEY_A, {
        ...base,
        policy: { ...base.policy, allowedEntries: ['name:srv'], allowlistConfigured: true },
      }),
    ).not.toBe(computeRevision(KEY_A, base))
  })
})

describe('buildInventoryEntry（快照投影）', () => {
  test('stdio：ATLAS_SHELL_PREFIX 进入摘要（前缀变换保真）', () => {
    const prev = process.env.ATLAS_SHELL_PREFIX
    try {
      const e1 = entryInput('srv', stdioConfig())
      const { buildInventoryEntry } = require('../../src/mcp/mcpInventory') as typeof import('../../src/mcp/mcpInventory')
      const revBefore = buildInventoryEntry(e1, KEY_A)!.revision
      process.env.ATLAS_SHELL_PREFIX = '/bin/sh'
      const e2 = entryInput('srv', stdioConfig())
      // 同 key 同配置，前缀出现 → revision 变（经 entry revision 面）
      expect(buildInventoryEntry(e2, KEY_A)!.revision).not.toBe(revBefore)
    } finally {
      if (prev === undefined) delete process.env.ATLAS_SHELL_PREFIX
      else process.env.ATLAS_SHELL_PREFIX = prev
    }
  })
  test('http：头名大小写归一（等价 → revision 不变）', () => {
    const { buildInventoryEntry } = require('../../src/mcp/mcpInventory') as typeof import('../../src/mcp/mcpInventory')
    const a = entryInput('srv', {
      type: 'http',
      url: 'https://x',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
    } as unknown as ScopedMcpServerConfig)
    const b = entryInput('srv', {
      type: 'http',
      url: 'https://x',
      headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
    } as unknown as ScopedMcpServerConfig)
    expect(buildInventoryEntry(b, KEY_A).revision).toBe(buildInventoryEntry(a, KEY_A).revision)
  })
  test('http：url 变化 → revision 变', () => {
    const { buildInventoryEntry } = require('../../src/mcp/mcpInventory') as typeof import('../../src/mcp/mcpInventory')
    const a = entryInput('srv', { type: 'http', url: 'https://x' } as unknown as ScopedMcpServerConfig)
    const b = entryInput('srv', { type: 'http', url: 'https://y' } as unknown as ScopedMcpServerConfig)
    expect(buildInventoryEntry(b, KEY_A).revision).not.toBe(buildInventoryEntry(a, KEY_A).revision)
  })
  test('同名跨 scope：id 相同、revision 不同（scope 入摘要）', () => {
    const { buildInventoryEntry } = require('../../src/mcp/mcpInventory') as typeof import('../../src/mcp/mcpInventory')
    const a = buildInventoryEntry(entryInput('srv', stdioConfig()), KEY_A)
    const b = buildInventoryEntry(
      entryInput('srv', stdioConfig(), { scope: 'project' }),
      KEY_A,
    )
    expect(b.id).toBe(a.id)
    expect(b.revision).not.toBe(a.revision)
  })
})

describe('buildInventoryIndex + projectInventoryRows（I01/I03/I04）', () => {
  test('白名单行投影恰 6 字段（无 command/url/env 泄漏）', () => {
    const index = buildInventoryIndex(
      { srv: stdioConfig(), web: { type: 'http', url: 'https://x', headers: { Authorization: 'Bearer t' }, scope: 'user' } as unknown as ScopedMcpServerConfig },
      {},
      '/tmp/ws',
      KEY_A,
    )
    const rows = projectInventoryRows(index)
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual([
        'enabled',
        'id',
        'name',
        'revision',
        'scope',
        'transport',
      ])
      expect(row.enabled).toBe(true)
      expect(row.id).toMatch(/^i1\.[0-9a-f]{64}$/)
      expect(row.revision).toMatch(/^r1\.[0-9a-f]{64}$/)
    }
    const web = rows.find(r => r.name === 'web')!
    expect(web.transport).toBe('http')
  })
  test('同名 project 覆盖 user → 一行 scope=project（I01）', () => {
    // buildMcpServerConfigs 语义前置（2 源合并后同名仅一条）——索引面
    // 对单条输入产一行；此处锁行投影 scope 如实。
    const index = buildInventoryIndex(
      { srv: { ...stdioConfig(), scope: 'project' } as unknown as ScopedMcpServerConfig },
      {},
      '/tmp/ws',
      KEY_A,
    )
    const rows = projectInventoryRows(index)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.scope).toBe('project')
  })
  test('控制字符名 / 超长名 → 行省略（脱敏拒出）', () => {
    const index = buildInventoryIndex(
      {
        'bad\nname': stdioConfig(),
        ['x'.repeat(257)]: stdioConfig(),
        good: stdioConfig(),
      },
      {},
      '/tmp/ws',
      KEY_A,
    )
    const rows = projectInventoryRows(index)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.name).toBe('good')
  })
  test('服务数 > 256 → 内部失败（不静默截断）', () => {
    const configs: Record<string, ScopedMcpServerConfig> = {}
    for (let i = 0; i <= MCP_INVENTORY_MAX_SERVERS; i++) configs[`s${i}`] = stdioConfig()
    expect(() => buildInventoryIndex(configs, {}, '/tmp/ws', KEY_A)).toThrow()
  })
  test('256 服务恰在限内', () => {
    const configs: Record<string, ScopedMcpServerConfig> = {}
    for (let i = 0; i < MCP_INVENTORY_MAX_SERVERS; i++) configs[`s${i}`] = stdioConfig()
    expect(() => buildInventoryIndex(configs, {}, '/tmp/ws', KEY_A)).not.toThrow()
  })
})

describe('projectMcpPolicyForServer（策略投影，SDD §5.3）', () => {
  test('未配置 allowlist → blocked=false、allowedEntries=[]', () => {
    const p = projectMcpPolicyForServer('srv', stdioConfig(), {})
    expect(p.blocked).toBe(false)
    expect(p.allowlistConfigured).toBe(false)
    expect(p.allowedEntries).toEqual([])
  })
  test('deny 命中 → blocked + deniedEntries 记载', () => {
    const p = projectMcpPolicyForServer('srv', stdioConfig(), {
      deniedMcpServers: ['srv'],
    })
    expect(p.blocked).toBe(true)
    expect(p.deniedEntries).toContain('name:srv')
  })
  test('空 allowlist → blocked（全封）', () => {
    const p = projectMcpPolicyForServer('srv', stdioConfig(), { allowedMcpServers: [] })
    expect(p.blocked).toBe(true)
    expect(p.allowlistConfigured).toBe(true)
  })
  test('command 条目命中 allowlist → 放行 + 条目投影去重排序', () => {
    const cfg = stdioConfig({ command: 'npx', args: ['-y', 'srv'] })
    const p = projectMcpPolicyForServer('srv', cfg, {
      allowedMcpServers: [
        { serverCommand: ['npx', '-y', 'srv'] },
        { serverCommand: ['npx', '-y', 'srv'] },
        'other',
      ],
    })
    expect(p.blocked).toBe(false)
    expect(p.allowedEntries).toEqual(['command:npx,-y,srv', 'name:other'])
  })
  test('url 拒绝命中 remote（deny 绝对优先）', () => {
    const cfg = { type: 'http', url: 'https://x' } as unknown as ScopedMcpServerConfig
    const p = projectMcpPolicyForServer('web', cfg, {
      deniedMcpServers: [{ serverUrl: 'https://*' }],
    })
    expect(p.blocked).toBe(true)
    expect(p.matchBasis).toBe('url')
  })
})

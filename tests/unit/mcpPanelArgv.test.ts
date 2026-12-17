/**
 * W-MCPPANEL-1（0.1.151 候）W1b — mcp panel argv 严格解析单测（验收 C01）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD §3：
 *   - 各必填项恰一次，拒绝重复、漏值、未知选项、额外位置参数、非 1 版本
 *   - id/revision 全串匹配 ^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$（末尾换行
 *     不接受；128 字符合法、129 拒绝）
 *   - 合法调用选项顺序自由
 *   - 参数错误优先于缺钥（C01：即使同时缺钥也优先报告参数错误——解析
 *     层先于密钥通道读面结算，本文件为纯解析面单测；进程级 rc 断言在
 *     user-e2e/B02 实包面）
 */
import { describe, expect, test } from 'bun:test'
import {
  McpPanelUsageError,
  parseMcpPanelArgv,
} from '../../src/cli/handlers/mcpPanel'

describe('mcp panel argv 严格解析（C01）', () => {
  // ── inventory ──────────────────────────────────────────────────────
  test('inventory 合法形（--json --schema-version 1）', () => {
    expect(parseMcpPanelArgv('inventory', ['--json', '--schema-version', '1'])).toEqual({
      kind: 'inventory',
    })
  })
  test('inventory 选项顺序自由', () => {
    expect(parseMcpPanelArgv('inventory', ['--schema-version', '1', '--json'])).toEqual({
      kind: 'inventory',
    })
  })
  test('inventory 缺 --json → 拒绝', () => {
    expect(() => parseMcpPanelArgv('inventory', ['--schema-version', '1'])).toThrow(
      McpPanelUsageError,
    )
  })
  test('inventory 缺 --schema-version → 拒绝', () => {
    expect(() => parseMcpPanelArgv('inventory', ['--json'])).toThrow(McpPanelUsageError)
  })
  test('inventory 错误版本 2 → 拒绝', () => {
    expect(() => parseMcpPanelArgv('inventory', ['--json', '--schema-version', '2'])).toThrow(
      McpPanelUsageError,
    )
  })
  test('inventory 重复 --json → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('inventory', ['--json', '--json', '--schema-version', '1']),
    ).toThrow(McpPanelUsageError)
  })
  test('inventory 重复 --schema-version → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('inventory', ['--json', '--schema-version', '1', '--schema-version', '1']),
    ).toThrow(McpPanelUsageError)
  })
  test('inventory 未知选项 → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('inventory', ['--json', '--schema-version', '1', '--verbose']),
    ).toThrow(McpPanelUsageError)
  })
  test('inventory 额外位置参数 → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('inventory', ['--json', '--schema-version', '1', 'extra']),
    ).toThrow(McpPanelUsageError)
  })
  test('inventory --schema-version 漏值 → 拒绝', () => {
    expect(() => parseMcpPanelArgv('inventory', ['--json', '--schema-version'])).toThrow(
      McpPanelUsageError,
    )
  })

  // ── probe ──────────────────────────────────────────────────────────
  test('probe 合法形（四项齐）', () => {
    expect(
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a',
        '--revision',
        'r1.b',
      ]),
    ).toEqual({ kind: 'probe', serverId: 'i1.a', revision: 'r1.b' })
  })
  test('probe 选项顺序自由', () => {
    expect(
      parseMcpPanelArgv('probe', [
        '--revision',
        'r1.b',
        '--server-id',
        'i1.a',
        '--schema-version',
        '1',
        '--json',
      ]),
    ).toEqual({ kind: 'probe', serverId: 'i1.a', revision: 'r1.b' })
  })
  test('probe 缺 --revision → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', ['--json', '--schema-version', '1', '--server-id', 'i1.a']),
    ).toThrow(McpPanelUsageError)
  })
  test('probe 空 revision → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a',
        '--revision',
        '',
      ]),
    ).toThrow(McpPanelUsageError)
  })
  test('probe 缺 --server-id → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', ['--json', '--schema-version', '1', '--revision', 'r1.b']),
    ).toThrow(McpPanelUsageError)
  })
  test('probe 重复 --server-id → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a',
        '--server-id',
        'i1.b',
        '--revision',
        'r1.b',
      ]),
    ).toThrow(McpPanelUsageError)
  })

  // ── id / revision 字符集与长度（全串匹配，末尾换行不接受）──────────
  test('id 128 字符合法', () => {
    const id = 'a' + 'b'.repeat(127)
    expect(
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        id,
        '--revision',
        'r1.b',
      ]),
    ).toEqual({ kind: 'probe', serverId: id, revision: 'r1.b' })
  })
  test('id 129 字符 → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'a'.repeat(129),
        '--revision',
        'r1.b',
      ]),
    ).toThrow(McpPanelUsageError)
  })
  test('id 末尾换行 → 拒绝（全串匹配）', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a\n',
        '--revision',
        'r1.b',
      ]),
    ).toThrow(McpPanelUsageError)
  })
  test('id 非法字符（空格/斜杠/加号）→ 拒绝', () => {
    for (const bad of ['a b', 'a/b', 'a+b']) {
      expect(() =>
        parseMcpPanelArgv('probe', [
          '--json',
          '--schema-version',
          '1',
          '--server-id',
          bad,
          '--revision',
          'r1.b',
        ]),
      ).toThrow(McpPanelUsageError)
    }
  })
  test('id 首字符必须字母数字（- 开头拒）', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        '-abc',
        '--revision',
        'r1.b',
      ]),
    ).toThrow(McpPanelUsageError)
  })
  test('revision 129 字符 → 拒绝', () => {
    expect(() =>
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a',
        '--revision',
        'r'.repeat(129),
      ]),
    ).toThrow(McpPanelUsageError)
  })
  test('id/revision 含合法特殊字符（._:-）通过', () => {
    expect(
      parseMcpPanelArgv('probe', [
        '--json',
        '--schema-version',
        '1',
        '--server-id',
        'i1.a-b_c:d',
        '--revision',
        'r1.b-2_c',
      ]),
    ).toEqual({ kind: 'probe', serverId: 'i1.a-b_c:d', revision: 'r1.b-2_c' })
  })

  // ── help（models resolve 先例同形）────────────────────────────────
  test('-h/--help → help 形', () => {
    expect(parseMcpPanelArgv('inventory', ['--help'])).toEqual({ kind: 'help' })
    expect(parseMcpPanelArgv('probe', ['-h'])).toEqual({ kind: 'help' })
  })
})

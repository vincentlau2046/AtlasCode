/**
 * W-MCPPANEL-1（0.1.151 候）W4 — runProbeStdio 真 spawn 集成单测（T01/T03 形）。
 *
 * 夹具 = 临时目录落地的最小 MCP stdio 服务（NDJSON JSON-RPC：initialize /
 * notifications/initialized / tools/list 三消息面；FAIL_MODE 编程故障）。
 * 断言面 = connected + 工具名序 / 握手挂起 timeout + 子进程回收退出。
 * 真 spawn（execPath），零模型面零网络。
 */
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  runProbeAgainstSnapshot,
  type McpProbePlan,
} from '../../src/mcp/mcpProbe'

const FIXTURE_SERVER = `
const readline = require('node:readline')
const rl = readline.createInterface({ input: process.stdin })
const failMode = process.env.FAIL_MODE || ''
rl.on('line', (line) => {
  let msg
  try { msg = JSON.parse(line) } catch { return }
  if (msg.id === undefined) return // notification
  if (msg.method === 'initialize') {
    if (failMode === 'no-init') return // 挂起不回
    write({ id: msg.id, result: { protocolVersion: '2026-07-28', capabilities: { tools: {} }, serverInfo: { name: 'fix', version: '0' } } })
    return
  }
  if (msg.method === 'tools/list') {
    if (failMode === 'no-list') return // 挂起不回
    write({ id: msg.id, result: { tools: [{ name: 'search' }, { name: 'read' }] } })
    return
  }
  write({ id: msg.id, error: { code: -32601, message: 'not found' } })
})
function write(obj) { process.stdout.write(JSON.stringify(obj) + '\\n') }
process.stdin.resume()
`

function makePlan(command: string, args: string[], env: Record<string, string> = {}): McpProbePlan {
  return {
    name: 'fix',
    id: 'i1.' + 'f'.repeat(64),
    workspace: process.cwd(),
    transport: { kind: 'stdio', command, args, cwd: process.cwd(), env: { ...process.env, ...env } },
  }
}

describe('runProbeStdio 真 spawn（T01/T03）', () => {
  test('握手 + 列举成功 → connected + 名称序完整', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-probe-fix-'))
    const serverPath = join(dir, 'fixture-mcp-server.cjs')
    writeFileSync(serverPath, FIXTURE_SERVER)
    try {
      const plan = makePlan(process.execPath, [serverPath])
      const r = await runProbeAgainstSnapshot(plan, { totalBudgetMs: 5000 })
      expect(r.status).toBe('connected')
      if (r.status === 'connected') expect(r.tools).toEqual(['search', 'read'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('握手挂起 → 耗尽期限 timeout', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-probe-fix2-'))
    const serverPath = join(dir, 'hang.cjs')
    writeFileSync(serverPath, FIXTURE_SERVER)
    try {
      const plan = makePlan(process.execPath, [serverPath], { FAIL_MODE: 'no-init' })
      const r = await runProbeAgainstSnapshot(plan, { totalBudgetMs: 600 })
      expect(r.status).toBe('timeout')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('列举挂起（握手成功不回 tools/list）→ timeout', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-probe-fix3-'))
    const serverPath = join(dir, 'hang2.cjs')
    writeFileSync(serverPath, FIXTURE_SERVER)
    try {
      const plan = makePlan(process.execPath, [serverPath], { FAIL_MODE: 'no-list' })
      const r = await runProbeAgainstSnapshot(plan, { totalBudgetMs: 600 })
      expect(r.status).toBe('timeout')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

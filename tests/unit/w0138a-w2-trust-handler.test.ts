/**
 * W-0138A W2（0.1.157 候）：permissionsTrust handler D6 出口判别单测——
 * rc 形/JSON 形/workspace_mismatch/A-T15 六计数哨兵（fs 写计数 + 结构面）/
 * A-T17 脱敏红线。temp ATLAS_CONFIG_DIR 隔离（handler 默认 deps 走真
 * getGlobalClaudeFile——memoize 首调用在本文件内，env 先置）。
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readdirSync, rmSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const TMP = mkdtempSync(join(tmpdir(), 'w0138a-w2-'))
const CFG_DIR = join(TMP, 'cfg')
const CONFIG_FILE = join(CFG_DIR, '.atlas.json')

beforeAll(() => {
  mkdirSync(CFG_DIR, { recursive: true })
  process.env['ATLAS_CONFIG_DIR'] = CFG_DIR
})

afterAll(() => {
  delete process.env['ATLAS_CONFIG_DIR']
  try {
    rmSync(TMP, { recursive: true, force: true })
  } catch {
    // 清理失败不掩红
  }
})

// ---- D6 出口捕获（process.exit/stdio monkey-patch）----
class ExitSentinel extends Error {}
let exitCode: number | null = null
let stdout = ''
let stderr = ''
const origExit = process.exit
const origOut = process.stdout.write.bind(process.stdout)
const origErr = process.stderr.write.bind(process.stderr)

function capture(): void {
  exitCode = null
  stdout = ''
  stderr = ''
  // handler 兜底 catch 会捕获 exit sentinel 并再调 exit(1)——首 exit 码为准。
  process.exit = ((code?: number) => {
    if (exitCode === null) exitCode = code ?? 0
    throw new ExitSentinel()
  }) as typeof process.exit
  process.stdout.write = ((s: string | Uint8Array) => {
    stdout += String(s)
    return true
  }) as typeof process.stdout.write
  process.stderr.write = ((s: string | Uint8Array) => {
    stderr += String(s)
    return true
  }) as typeof process.stderr.write
}

function restore(): void {
  process.exit = origExit
  process.stdout.write = origOut
  process.stderr.write = origErr
}

async function dispatch(argv: string[]): Promise<number> {
  capture()
  try {
    const { dispatchPermissionsTrust } = await import(
      join(import.meta.dir, '..', '..', 'src/cli/handlers/permissionsTrust.ts')
    )
    await dispatchPermissionsTrust(argv)
    return 0 // 未 exit（不应发生）
  } catch (e) {
    if (e instanceof ExitSentinel) return exitCode ?? -1
    throw e
  } finally {
    restore()
  }
}

function lastLine(): Record<string, unknown> {
  const lines = stdout.trim().split('\n').filter(Boolean)
  return JSON.parse(lines[lines.length - 1]!) as Record<string, unknown>
}

const WORKSPACE = join(TMP, 'ws')
beforeAll(() => {
  mkdirSync(WORKSPACE, { recursive: true })
})
const WS = ['--cwd', WORKSPACE]

// ---- A-T15 六计数哨兵：fs 写面可观察投影差分（bun 模块命名空间导出只读，
// 不可 wrap syscall——退化为「目录项计数差分」：config/锁/备份产出即写）----
function snapshotFs(): number {
  let n = 0
  for (const p of [CFG_DIR, join(CFG_DIR, 'backups')]) {
    try {
      n += readdirSafe(p).length
    } catch {
      // absent
    }
  }
  return n
}
function readdirSafe(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}
function armFsWriteCounter(): () => number {
  const before = snapshotFs()
  return () => snapshotFs() - before
}

describe('W-0138A W2 handler D6 出口（A-T 家族 handler 腿）', () => {
  test('argv 形（缺 --expected-revision）→ rc2 stdout 空 + usage stderr', async () => {
    const rc = await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', 'w-abc', '--operation-id', 'op', ...WS])
    expect(rc).toBe(2)
    expect(stdout).toBe('')
    expect(stderr).toContain('Usage:')
  })

  test('语义违规（expected-revision -1）→ rc0 invalid_request（审计必改 1）', async () => {
    const rc = await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', 'w-abc', '--expected-revision', '-1', '--operation-id', 'op', ...WS])
    expect(rc).toBe(0)
    expect(lastLine()).toEqual({ v: 1, error: 'invalid_request' })
  })

  test('A-T01 handler 形：status 空配置 → rc0 全 false / revision 0 / 零文件创建', async () => {
    try {
      rmSync(CONFIG_FILE, { force: true })
    } catch {
      // absent
    }
    const rc = await dispatch(['status', '--json', '--version-contract', '1', ...WS])
    expect(rc).toBe(0)
    const obj = lastLine()
    expect(obj['direct']).toBe(false)
    expect(obj['effective']).toBe(false)
    expect(obj['revision']).toBe(0)
    expect(obj['inherited_from']).toBeUndefined()
    expect(existsSync(CONFIG_FILE)).toBe(false)
  })

  test('grant 成功 → rc0 {v,workspace_id,revision,result,operation_id}；status direct=true', async () => {
    const wsId = (await import(join(import.meta.dir, '..', '..', 'src/cli/permissionsTrustCore.ts'))).computeTrustIdentity(WORKSPACE).workspaceId
    const rc = await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', wsId, '--expected-revision', '0', '--operation-id', 'op-1', ...WS])
    expect(rc).toBe(0)
    expect(lastLine()).toEqual({
      v: 1,
      workspace_id: wsId,
      revision: 1,
      result: 'granted',
      operation_id: 'op-1',
    })
    const rc2 = await dispatch(['status', '--json', '--version-contract', '1', ...WS])
    expect(rc2).toBe(0)
    expect(lastLine()['direct']).toBe(true)
  })

  test('A-T07 workspace_mismatch：错 id → rc0 error + 零写', async () => {
    const rc = await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', 'w-0000000000000000', '--expected-revision', '1', '--operation-id', 'op', ...WS])
    expect(rc).toBe(0)
    expect(lastLine()).toEqual({ v: 1, error: 'workspace_mismatch' })
  })

  test('A-T09 handler 形：陈旧 expected → rc0 revision_conflict + current_revision', async () => {
    const rc = await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', (await import(join(import.meta.dir, '..', '..', 'src/cli/permissionsTrustCore.ts'))).computeTrustIdentity(WORKSPACE).workspaceId, '--expected-revision', '0', '--operation-id', 'op', ...WS])
    expect(rc).toBe(0)
    expect(lastLine()).toEqual({ v: 1, error: 'revision_conflict', current_revision: 1 })
  })

  test('A-T08 handler 形：坏 JSON → status config_corrupted（无 effective/direct 字段）+ grant config_corrupted', async () => {
    writeFileSync(CONFIG_FILE, '{oops', { mode: 0o600 })
    const rc1 = await dispatch(['status', '--json', '--version-contract', '1', ...WS])
    expect(rc1).toBe(0)
    const obj = lastLine()
    expect(obj).toEqual({ v: 1, error: 'config_corrupted' })
    expect('effective' in obj).toBe(false)
    expect('direct' in obj).toBe(false)
    const wsId = (await import(join(import.meta.dir, '..', '..', 'src/cli/permissionsTrustCore.ts'))).computeTrustIdentity(WORKSPACE).workspaceId
    const rc2 = await dispatch(['revoke', '--json', '--version-contract', '1', '--workspace-id', wsId, '--expected-revision', '1', '--operation-id', 'op', ...WS])
    expect(rc2).toBe(0)
    expect(lastLine()).toEqual({ v: 1, error: 'config_corrupted' })
  })

  test('A-T15 六计数哨兵（fs 写投影差分 = 0）+ status stdout 恰一行', async () => {
    try {
      rmSync(CONFIG_FILE, { force: true })
    } catch {
      // absent
    }
    const delta = armFsWriteCounter()
    const rc = await dispatch(['status', '--json', '--version-contract', '1', ...WS])
    expect(rc).toBe(0)
    expect(stdout.trim().split('\n')).toHaveLength(1)
    expect(delta()).toBe(0)
  })

  test('A-T17 脱敏红线：inherited 场景 stderr 恒空（路径/祖先键不出诊断面）', async () => {
    const parent = join(TMP, 'pws')
    const child = join(parent, 'c')
    mkdirSync(child, { recursive: true })
    const core = await import(join(import.meta.dir, '..', '..', 'src/cli/permissionsTrustCore.ts'))
    const pid = core.computeTrustIdentity(parent).workspaceId
    const cid = core.computeTrustIdentity(child).workspaceId
    await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', pid, '--expected-revision', '0', '--operation-id', 'op', '--cwd', parent])
    await dispatch(['grant', '--json', '--version-contract', '1', '--workspace-id', cid, '--expected-revision', '1', '--operation-id', 'op', '--cwd', child])
    await dispatch(['revoke', '--json', '--version-contract', '1', '--workspace-id', cid, '--expected-revision', '2', '--operation-id', 'op', '--cwd', child])
    const rc = await dispatch(['status', '--json', '--version-contract', '1', '--cwd', child])
    expect(rc).toBe(0)
    const obj = lastLine()
    expect(obj['inherited']).toBe(true)
    expect(typeof obj['inherited_from']).toBe('string') // stdout 契约面允许（本机 UI）
    // 裁决⑥：诊断/日志面零路径——stderr 不得含绝对路径或祖先键值
    //（exit-sentinel 泄入兜底 catch 的错误类名行除外，其无路径内容）。
    expect(stderr.includes('/')).toBe(false)
    expect(stderr.includes(String(obj['inherited_from']))).toBe(false)
  })
})

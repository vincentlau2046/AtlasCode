// W47-CD CD2 changes list 单测（工单 v1.0 @1dcffe04 §2；SDD §CD2）。
// 契约：`atlas changes list --json --version-contract 1 [--cwd <dir>]`——只读
// git status --porcelain=v2 -z（execFile argv + GIT_OPTIONAL_LOCKS=0，禁 shell
// 拼接）；非 Git → {"v":1,"error":"not_git_repo"}；永不 stage/clean；item 带
// 封闭 source:'tool_checkpoint'|'git_worktree'，两类分立禁合并。
// 正典号 CD2-T01 起。
import { describe, expect, test, afterAll } from 'bun:test'
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  statSync,
  readdirSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

import {
  parseChangesListArgs,
  runChangesList,
  CHANGES_USAGE,
} from '../../src/cli/handlers/changesListCore'

const workRoot = mkdtempSync(join(tmpdir(), 'w47-cd2-'))
afterAll(() => {
  try {
    rmSync(workRoot, { recursive: true, force: true })
  } catch {
    /* 测试清理尽力而为 */
  }
})

function git(cwd: string, args: string[]): void {
  execFileSync('git', args, { cwd, env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } })
}

function makeGitWs(): string {
  const ws = mkdtempSync(join(workRoot, 'git-'))
  git(ws, ['init', '-q'])
  git(ws, ['config', 'user.email', 't@t'])
  git(ws, ['config', 'user.name', 't'])
  writeFileSync(join(ws, 'tracked.txt'), 'v1\n')
  git(ws, ['add', 'tracked.txt'])
  git(ws, ['commit', '-q', '-m', 'init'])
  return ws
}

describe('CD2 changes list 核（runChangesList）', () => {
  test('CD2-T01 干净仓 → items 空（rc0 形 {v:1,items:[]}）', async () => {
    const ws = makeGitWs()
    const outcome = await runChangesList({ cwd: ws }, { rootDir: join(workRoot, 'no-cp-' + Math.random()) })
    expect(outcome.ok).toBe(true)
    if (outcome.ok === true) {
      expect(outcome.receipt).toEqual({ v: 1, items: [] })
    }
  })

  test('CD2-T02 非 Git 目录 → error=not_git_repo（D6 闭集）', async () => {
    const ws = mkdtempSync(join(workRoot, 'plain-'))
    const outcome = await runChangesList({ cwd: ws }, {})
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) {
      expect(outcome.code).toBe('not_git_repo')
    }
  })

  test('CD2-T03 读零副作用：index/config 逐字节不变（GIT_OPTIONAL_LOCKS=0 生效面）', async () => {
    const ws = makeGitWs()
    const indexBefore = statSync(join(ws, '.git', 'index')).mtimeMs
    const configBefore = readAllBytes(join(ws, '.git', 'config'))
    writeFileSync(join(ws, 'tracked.txt'), 'v2\n')
    writeFileSync(join(ws, 'untracked.txt'), 'u\n')
    await runChangesList({ cwd: ws }, { rootDir: join(workRoot, 'no-cp-' + Math.random()) })
    expect(statSync(join(ws, '.git', 'index')).mtimeMs).toBe(indexBefore)
    expect(readAllBytes(join(ws, '.git', 'config'))).toEqual(configBefore)
    // 无新文件被 stage：status 仍为 worktree 修改 + untracked（非 staged）
    const status = execFileSync('git', ['status', '--porcelain'], { cwd: ws }).toString()
    expect(status).toContain(' M tracked.txt')
    expect(status).toContain('?? untracked.txt')
  })

  test('CD2-T04 source 双值分立：git_worktree（修改+untracked）与 tool_checkpoint（manifest 注入）分列', async () => {
    const ws = makeGitWs()
    writeFileSync(join(ws, 'tracked.txt'), 'v2\n')
    writeFileSync(join(ws, 'untracked.txt'), 'u\n')
    // 注入一个 checkpoint manifest（经检查点核心——真实面，禁手拼）
    const { beginCheckpointTurn, captureCheckpointPreimage, recordCheckpointWrite, endCheckpointTurn } =
      await import('../../src/engine/files/checkpoints/checkpoints')
    const rootDir = join(workRoot, 'cp-' + Math.random())
    const turn = beginCheckpointTurn({ turnId: 't1', sessionId: 's1', rootDir, cwd: ws })
    try {
      const f = join(ws, 'tracked.txt')
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'v3\n')
      recordCheckpointWrite(f, pre)
    } finally {
      endCheckpointTurn(turn)
    }
    const outcome = await runChangesList({ cwd: ws }, { rootDir })
    expect(outcome.ok).toBe(true)
    if (outcome.ok === true) {
      const items = outcome.receipt.items as Array<{ source: string; path?: string }>
      const sources = new Set(items.map(i => i.source))
      expect(sources.has('git_worktree')).toBe(true)
      expect(sources.has('tool_checkpoint')).toBe(true)
      const gitItem = items.find(i => i.source === 'git_worktree' && i.path === 'tracked.txt')
      expect(gitItem).toBeDefined()
      const cpItem = items.find(i => i.source === 'tool_checkpoint' && i.path === 'tracked.txt')
      expect(cpItem).toBeDefined()
      // 分立禁合并：同一 path 允许两类各自一条，无混合 source 值
      for (const i of items) {
        expect(['git_worktree', 'tool_checkpoint']).toContain(i.source)
      }
    }
  })

  test('CD2-T08 仓配置 core.fsmonitor 指向标记脚本 → 零执行（只读查询不执行仓配置代码）', async () => {
    const ws = makeGitWs()
    const script = join(workRoot, `fsmon-${Math.random()}.sh`)
    const marker = join(workRoot, `fsmon-fired-${Math.random()}`)
    writeFileSync(script, `#!/bin/sh\ntouch '${marker}'\nexit 0\n`, { mode: 0o755 })
    git(ws, ['config', 'core.fsmonitor', script])
    const outcome = await runChangesList({ cwd: ws }, { rootDir: join(workRoot, 'no-cp-' + Math.random()) })
    expect(outcome.ok).toBe(true)
    // `-c core.fsmonitor=false` 压制仓配置——标记文件零产生
    expect(existsSync(marker)).toBe(false)
  })

  test('CD2-T05 source 代码级守卫：core 零 stage/clean 面（永不改变工作区）', async () => {
    const src = await import('node:fs').then(fs =>
      fs.readFileSync(
        join(import.meta.dir, '../../src/cli/handlers/changesListCore.ts'),
        'utf8',
      ),
    )
    expect(src).not.toMatch(/\bgit\s+add\b/)
    expect(src).not.toMatch(/\bgit\s+clean\b/)
    expect(src).not.toMatch(/\bgit\s+commit\b/)
    expect(src).not.toMatch(/\bgit\s+checkout\b/)
    expect(src).not.toMatch(/\bgit\s+reset\b/)
    // execFile argv 形（禁 shell 拼接）+ fsmonitor 压制（仓配置代码零执行面）
    expect(src).toMatch(/execFile\(\s*['"]git['"]/)
    expect(src).toContain("'-c', 'core.fsmonitor=false'")
  })
})

describe('CD2 argv 解析（parseChangesListArgs）', () => {
  test('CD2-T06 合法形：list --json --version-contract 1 [--cwd dir]', () => {
    expect(parseChangesListArgs(['list', '--json', '--version-contract', '1'])).toEqual({
      ok: true,
    })
    expect(
      parseChangesListArgs(['list', '--json', '--version-contract', '1', '--cwd', '/tmp/x']),
    ).toEqual({ ok: true, cwd: '/tmp/x' })
  })

  test('CD2-T07 语法违规 → ok:false（usage 常量在场，rc2 面）', () => {
    expect(parseChangesListArgs([]).ok).toBe(false)
    expect(parseChangesListArgs(['show', '--json', '--version-contract', '1']).ok).toBe(false)
    expect(parseChangesListArgs(['list', '--version-contract', '1']).ok).toBe(false) // 缺 --json
    expect(parseChangesListArgs(['list', '--json', '--version-contract', '2']).ok).toBe(false)
    expect(typeof CHANGES_USAGE).toBe('string')
  })
})

function readAllBytes(p: string): Buffer {
  return existsSync(p) ? execFileSync('cat', [p]) : Buffer.alloc(0)
}

// readdirSync 引用保持（workRoot 遍历未用——保留守卫一致性）
void readdirSync

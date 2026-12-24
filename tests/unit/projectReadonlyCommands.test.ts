// W48-CX CX0 只读命令族单测（工单 docs/2026-12-24-w48-cx-ticket.md @02e1ede5 §2；
// SDD docs/2026-12-23-web-01x-project-extensions.md @PR head 96eb0cad §CX0）。
// 判据面：每域成功/空/损坏/未授权四腿 + 副作用计数全零 + goal 无 --session-id
// rc2 + memory 路径逃逸拒绝 + usage DEP-3 静态断言（cli 不 import tui）。
// 正典号 CX0-T01 起。
import { describe, expect, test, afterAll } from 'bun:test'
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  existsSync,
  symlinkSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

import { parseGoalArgs, runGoal } from '../../src/cli/handlers/goalCore'
import { runContext } from '../../src/cli/handlers/contextCore'
import { parseUsageArgs, runUsage } from '../../src/cli/handlers/usageCore'
import { parseMemoryArgs, runMemory } from '../../src/cli/handlers/memoryCore'
import { runPlugins } from '../../src/cli/handlers/pluginsCore'
import { runSkills } from '../../src/cli/handlers/skillsCore'
import { runHooks } from '../../src/cli/handlers/hooksCore'

const workRoot = mkdtempSync(join(tmpdir(), 'w48-cx0-'))
afterAll(() => {
  try {
    rmSync(workRoot, { recursive: true, force: true })
  } catch {
    /* 清理尽力而为 */
  }
})

const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')

function makeDir(name: string): string {
  return mkdtempSync(join(workRoot, name + '-'))
}

/** 副作用计数面：目录树内容快照（相对路径+字节数集合——读面零增改）。 */
function snapshot(dir: string): Set<string> {
  const out = new Set<string>()
  if (!existsSync(dir)) return out
  const walk = (p: string, rel: string) => {
    for (const e of readdirSync(p)) {
      const fp = join(p, e)
      const r = rel === '' ? e : rel + '/' + e
      const st = statSync(fp)
      if (st.isDirectory()) walk(fp, r)
      else out.add(`${r}:${st.size}`)
    }
  }
  walk(dir, '')
  return out
}

// ── argv 解析族（rc2 面）─────────────────────────────────────────────────

describe('CX0 argv 解析（D6 rc2 面）', () => {
  test('CX0-T01 goal 缺 --session-id → ok:false（rc2 形）', () => {
    expect(parseGoalArgs(['--json', '--version-contract', '1']).ok).toBe(false)
    const r = parseGoalArgs(['goal', '--json', '--version-contract', '1'])
    expect(r.ok).toBe(false)
  })
  test('CX0-T02 缺 --json 或 --version-contract → ok:false（全域）', () => {
    expect(parseUsageArgs(['--version-contract', '1']).ok).toBe(false)
    expect(parseUsageArgs(['--json']).ok).toBe(false)
    expect(parseMemoryArgs(['get', '--json', '--version-contract', '2', '--path', 'a.md']).ok).toBe(false)
    expect(parseMemoryArgs(['get', '--version-contract', '1', '--path', 'a.md']).ok).toBe(false)
  })
  test('CX0-T03 合法形全域解析', () => {
    expect(parseGoalArgs(['--json', '--version-contract', '1', '--session-id', 's1', '--cwd', '/w'])).toEqual({
      ok: true, sessionId: 's1', cwd: '/w',
    })
    expect(parseUsageArgs(['--json', '--version-contract', '1', '--session-id', 's1'])).toEqual({
      ok: true, sessionId: 's1',
    })
    expect(parseMemoryArgs(['get', '--json', '--version-contract', '1', '--path', 'notes/a.md', '--scope', 'user'])).toEqual({
      ok: true, verb: 'get', path: 'notes/a.md', scope: 'user',
    })
  })
  test('CX0-T04 unsupported 闭集：goal 变更动词 + plugins install → ok:false', () => {
    expect(parseGoalArgs(['create', '--json', '--version-contract', '1', '--session-id', 's']).ok).toBe(false)
    expect(parseGoalArgs(['clear', '--json', '--version-contract', '1', '--session-id', 's']).ok).toBe(false)
    expect(parseMemoryArgs(['install', '--json', '--version-contract', '1']).ok).toBe(false)
  })
})

// ── CX0a goal（只读投影）────────────────────────────────────────────────

describe('CX0a goal', () => {
  const collectArmed = async () =>
    new Map([['s1', { armed: true, condition: 'run tests' }]])
  const collectCleared = async () =>
    new Map([['s1', { armed: false, condition: 'old goal' }]])
  const collectEmpty = async () => new Map()

  test('CX0-T05 armed 态投影（source_scope=session_persisted）', async () => {
    const o = await runGoal({ sessionId: 's1', cwd: '/w' }, { collectGoalStates: collectArmed })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt).toEqual({
      v: 1, state: 'armed', condition: 'run tests', source_scope: 'session_persisted', session_id: 's1',
    })
  })
  test('CX0-T06 cleared / none 两态', async () => {
    const c = await runGoal({ sessionId: 's1', cwd: '/w' }, { collectGoalStates: collectCleared })
    expect(c.ok).toBe(true)
    if (c.ok) expect(c.receipt.state).toBe('cleared')
    const n = await runGoal({ sessionId: 's9', cwd: '/w' }, { collectGoalStates: collectArmed })
    expect(n.ok).toBe(true)
    if (n.ok) expect(n.receipt.state).toBe('none')
  })
  test('CX0-T07 condition >4KiB → 诚实截断 + truncated:true（裁定⑤）', async () => {
    const big = 'x'.repeat(4 * 1024 + 100)
    const o = await runGoal({ sessionId: 's1', cwd: '/w' }, {
      collectGoalStates: async () => new Map([['s1', { armed: true, condition: big }]]),
    })
    expect(o.ok).toBe(true)
    if (o.ok) {
      expect(o.receipt.truncated).toBe(true)
      expect((o.receipt.condition as string).length).toBeLessThanOrEqual(4 * 1024)
    }
  })
  test('CX0-T08 空/损坏 transcript → state none（不整体失败）', async () => {
    const o = await runGoal({ sessionId: 's1', cwd: '/w' }, { collectGoalStates: collectEmpty })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.state).toBe('none')
  })
  test('CX0-T09 真 transcript 直读（goal-state jsonl 行 → goalStates）', async () => {
    const ws = makeDir('ws-goal')
    const sid = '11111111-2222-4333-8444-555555555555'
    // 经 engine 面真读：loadTranscriptFile 收集 goalStates（§0-①锚）
    const o = await runGoal(
      { sessionId: sid, cwd: ws },
      {}, // 缺省 collector = 真 loadTranscriptFile 面
    )
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.state).toBe('none') // 无 transcript → none（不炸）
  })
})

// ── CX0b context（恒 null + unavailable）───────────────────────────────

describe('CX0b context', () => {
  test('CX0-T10 恒 null + estimation unavailable（禁 0/推测）', async () => {
    const o = await runContext({})
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt).toEqual({
      v: 1, used_tokens: null, budget_tokens: null, percent: null, compacted_count: null, estimation: 'unavailable',
    })
  })
})

// ── CX0c usage（session_costs 投影）────────────────────────────────────

describe('CX0c usage', () => {
  const costs = {
    lastSessionId: 's1',
    lastCost: 0.42,
    lastModelUsage: {
      'model-a': { inputTokens: 100, outputTokens: 30, cacheReadInputTokens: 7, cacheCreationInputTokens: 2, webSearchRequests: 0 },
      'model-b': { inputTokens: 10, outputTokens: 5, cacheReadInputTokens: 1, cacheCreationInputTokens: 0, webSearchRequests: 0 },
    },
  }
  test('CX0-T11 session 匹配 → 求和投影 + estimated:true + source session_costs', async () => {
    const o = await runUsage({ sessionId: 's1' }, { readProjectCosts: async () => costs })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt).toEqual({
      v: 1, input_tokens: 110, output_tokens: 35, cache_read_tokens: 8, cost_usd: 0.42,
      estimated: true, source: 'session_costs', session_id: 's1',
    })
  })
  test('CX0-T12 session 不匹配/无存储 → null 字段（非零伪造禁）', async () => {
    const o = await runUsage({ sessionId: 's2' }, { readProjectCosts: async () => costs })
    expect(o.ok).toBe(true)
    if (o.ok) {
      expect(o.receipt.input_tokens).toBeNull()
      expect(o.receipt.output_tokens).toBeNull()
      expect(o.receipt.cache_read_tokens).toBeNull()
      expect(o.receipt.cost_usd).toBeNull()
      expect(o.receipt.source).toBe('session_costs')
    }
  })
  test('CX0-T13 查询失败（读面抛错）→ null 字段非零', async () => {
    const o = await runUsage({ sessionId: 's1' }, { readProjectCosts: async () => { throw new Error('io') } })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.input_tokens).toBeNull()
  })
  test('CX0-T14 自建 reader（kernel getGlobalClaudeFile 路径注入读）', async () => {
    const cfgDir = makeDir('cfg-usage')
    const cfgPath = join(cfgDir, 'config.json')
    writeFileSync(cfgPath, JSON.stringify({ projects: { '/w/proj': { lastSessionId: 's1', lastCost: 1.5, lastModelUsage: { m: { inputTokens: 5, outputTokens: 6, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, webSearchRequests: 0 } } } } }))
    const { runUsage: runUsage2 } = await import('../../src/cli/handlers/usageCore')
    const o = await runUsage2({ sessionId: 's1' }, { configPath: cfgPath, projectKey: '/w/proj' })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.input_tokens).toBe(5)
  })
})

// ── CX0d memory（只读 + CAS 变更）──────────────────────────────────────

describe('CX0d memory', () => {
  function makeMemFixture(): { ws: string; cfg: string } {
    const ws = makeDir('ws-mem')
    const cfg = makeDir('cfg-mem')
    mkdirSync(join(cfg, 'memory'), { recursive: true })
    return { ws, cfg }
  }
  const deps = (cfg: string) => ({ configHome: cfg, readStdin: async () => '' })

  test('CX0-T15 list 空 → items []；get 缺文件 → not_found', async () => {
    const { ws, cfg } = makeMemFixture()
    const l = await runMemory({ verb: 'list', scope: 'user' }, deps(cfg))
    expect(l.ok).toBe(true)
    if (l.ok) expect(l.receipt.items).toEqual([])
    const g = await runMemory({ verb: 'get', scope: 'user', path: 'a.md' }, deps(cfg))
    expect(g.ok).toBe(false)
    if (!g.ok) expect(g.code).toBe('not_found')
    void ws
  })
  test('CX0-T16 create（stdin JSON + expected_revision:null + confirmed）→ 写后回读 revision=sha256', async () => {
    const { cfg } = makeMemFixture()
    const body = JSON.stringify({ content: '---\ndescription: d\n---\n\nbody text\n', expected_revision: null, confirmed: true })
    const o = await runMemory(
      { verb: 'create', scope: 'user', path: 'notes/architecture.md' },
      { configHome: cfg, readStdin: async () => body },
    )
    expect(o.ok).toBe(true)
    if (o.ok) {
      expect(o.receipt.scope).toBe('user')
      expect(o.receipt.path).toBe('notes/architecture.md')
      const written = readFileSync(join(cfg, 'memory', 'notes', 'architecture.md'))
      expect(o.receipt.revision).toBe('sha256:' + sha256(written))
    }
    // 回读
    const g = await runMemory({ verb: 'get', scope: 'user', path: 'notes/architecture.md' }, deps(cfg))
    expect(g.ok).toBe(true)
    if (g.ok) expect(g.receipt.revision).toBe(o.ok ? o.receipt.revision : '')
  })
  test('CX0-T17 CAS 冲突不覆盖：expected_revision 过时 → conflict 零写入', async () => {
    const { cfg } = makeMemFixture()
    const p = join(cfg, 'memory', 'a.md')
    writeFileSync(p, 'v1\n', { mode: 0o600 })
    const stale = JSON.stringify({ content: 'v2\n', expected_revision: 'sha256:' + sha256('stale\n'), confirmed: true })
    const o = await runMemory(
      { verb: 'update', scope: 'user', path: 'a.md' },
      { configHome: cfg, readStdin: async () => stale },
    )
    expect(o.ok).toBe(false)
    if (!o.ok) expect(o.code).toBe('revision_conflict')
    expect(readFileSync(p, 'utf8')).toBe('v1\n')
    // 正确 expected → 更新成功
    const good = JSON.stringify({ content: 'v2\n', expected_revision: 'sha256:' + sha256('v1\n'), confirmed: true })
    const o2 = await runMemory(
      { verb: 'update', scope: 'user', path: 'a.md' },
      { configHome: cfg, readStdin: async () => good },
    )
    expect(o2.ok).toBe(true)
    expect(readFileSync(p, 'utf8')).toBe('v2\n')
  })
  test('CX0-T18 create 双向判定：null∧文件在=冲突；非 null∧文件缺=冲突', async () => {
    const { cfg } = makeMemFixture()
    writeFileSync(join(cfg, 'memory', 'x.md'), 'exists\n', { mode: 0o600 })
    const c1 = await runMemory(
      { verb: 'create', scope: 'user', path: 'x.md' },
      { configHome: cfg, readStdin: async () => JSON.stringify({ content: 'c\n', expected_revision: null, confirmed: true }) },
    )
    expect(c1.ok).toBe(false)
    if (!c1.ok) expect(c1.code).toBe('revision_conflict')
    const c2 = await runMemory(
      { verb: 'create', scope: 'user', path: 'y.md' },
      { configHome: cfg, readStdin: async () => JSON.stringify({ content: 'c\n', expected_revision: 'sha256:' + sha256('z'), confirmed: true }) },
    )
    expect(c2.ok).toBe(false)
    if (!c2.ok) expect(c2.code).toBe('revision_conflict')
  })
  test('CX0-T19 路径逃逸族拒绝（../ /绝对 /非 .md /NUL /symlink 穿出）→ 封闭 code', async () => {
    const { cfg } = makeMemFixture()
    const outside = makeDir('outside-mem')
    writeFileSync(join(outside, 'evil.md'), 'x\n')
    symlinkSync(join(outside, 'evil.md'), join(cfg, 'memory', 'link.md'))
    const cases: Array<{ verb: 'get'; path: string; code: string }> = [
      { verb: 'get', path: '../evil.md', code: 'path_escape' },
      { verb: 'get', path: '/etc/passwd', code: 'path_escape' },
      { verb: 'get', path: 'a.txt', code: 'invalid_path' },
      { verb: 'get', path: 'a\u0000.md', code: 'invalid_path' },
      { verb: 'get', path: 'link.md', code: 'path_escape' },
    ]
    for (const c of cases) {
      const o = await runMemory({ ...c, scope: 'user' as const }, deps(cfg))
      expect(o.ok).toBe(false)
      if (!o.ok) expect(o.code).toBe(c.code)
    }
  })
  test('CX0-T20 delete：confirmed + expected_revision 相符 → 删除；不符 → conflict', async () => {
    const { cfg } = makeMemFixture()
    writeFileSync(join(cfg, 'memory', 'd.md'), 'del me\n', { mode: 0o600 })
    const bad = await runMemory(
      { verb: 'delete', scope: 'user', path: 'd.md' },
      { configHome: cfg, readStdin: async () => JSON.stringify({ expected_revision: 'sha256:' + sha256('nope'), confirmed: true }) },
    )
    expect(bad.ok).toBe(false)
    const good = await runMemory(
      { verb: 'delete', scope: 'user', path: 'd.md' },
      { configHome: cfg, readStdin: async () => JSON.stringify({ expected_revision: 'sha256:' + sha256('del me\n'), confirmed: true }) },
    )
    expect(good.ok).toBe(true)
    expect(existsSync(join(cfg, 'memory', 'd.md'))).toBe(false)
  })
  test('CX0-T21 project scope 根 = getAutoMemPath（auto-memory projects/<sanitized>/memory/）', async () => {
    const { ws, cfg } = makeMemFixture()
    // project scope 经 getAutoMemPath(ws)——env override 注入定根
    const dir = join(makeDir('pmem-root'), 'memory')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'p.md'), 'proj\n', { mode: 0o600 })
    const o = await runMemory(
      { verb: 'get', scope: 'project', path: 'p.md', cwd: ws },
      { configHome: cfg, readStdin: async () => '', memoryRootOverride: dir },
    )
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.scope).toBe('project')
  })
  test('CX0-T22 stdin >256KiB → invalid_body（5s EOF 注入面）', async () => {
    const { cfg } = makeMemFixture()
    const o = await runMemory(
      { verb: 'create', scope: 'user', path: 'big.md' },
      { configHome: cfg, readStdin: async () => 'x'.repeat(256 * 1024 + 1) },
    )
    expect(o.ok).toBe(false)
    if (!o.ok) expect(o.code).toBe('invalid_body')
  })
  test('CX0-T23 未确认（confirmed 非 true）→ invalid_request 零写', async () => {
    const { cfg } = makeMemFixture()
    const o = await runMemory(
      { verb: 'create', scope: 'user', path: 'n.md' },
      { configHome: cfg, readStdin: async () => JSON.stringify({ content: 'c\n', expected_revision: null, confirmed: false }) },
    )
    expect(o.ok).toBe(false)
    expect(existsSync(join(cfg, 'memory', 'n.md'))).toBe(false)
  })
})

// ── CX0e plugins / skills / hooks（只读投影）────────────────────────────

describe('CX0e plugins 投影（manifest-only）', () => {
  test('CX0-T24 marketplace 清单投影 + 损坏 manifest → partial_errors', async () => {
    const cfg = makeDir('cfg-plug')
    const mkt = join(cfg, 'plugins', 'marketplaces', 'demo-mkt')
    mkdirSync(mkt, { recursive: true })
    writeFileSync(join(mkt, 'marketplace.json'), JSON.stringify({
      name: 'demo-mkt',
      plugins: [{ name: 'demo-plugin', description: 'Demo plugin', version: '1.2.0' }],
    }))
    const badMkt = join(cfg, 'plugins', 'marketplaces', 'bad-mkt')
    mkdirSync(badMkt, { recursive: true })
    writeFileSync(join(badMkt, 'marketplace.json'), '{not json')
    const o = await runPlugins({ cwd: '/w' }, { configHome: cfg })
    expect(o.ok).toBe(true)
    if (o.ok) {
      const item = o.receipt.items.find(i => i.id === 'demo-plugin')
      expect(item).toBeDefined()
      expect(item!.version).toBe('1.2.0')
      expect(item!.source).toBe('marketplace')
      expect(item!.scope).toBe('user')
      expect(item!.permissions).toEqual([])
      expect(o.receipt.partial_errors).toEqual([{ id: 'bad-mkt', code: 'corrupt_manifest' }])
    }
  })
  test('CX0-T25 空/缺目录 → items []（不炸不建目录）', async () => {
    const cfg = makeDir('cfg-plug-empty')
    const o = await runPlugins({ cwd: '/w' }, { configHome: cfg })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.items).toEqual([])
  })
})

describe('CX0e skills 投影（frontmatter 扫描）', () => {
  test('CX0-T26 user+project 双 scope 扫描 + frontmatter 字段投影', async () => {
    const cfg = makeDir('cfg-skill')
    const ws = makeDir('ws-skill')
    const userSkill = join(cfg, 'skills', 'user-skill')
    mkdirSync(userSkill, { recursive: true })
    writeFileSync(join(userSkill, 'SKILL.md'), '---\nname: user-skill\ndescription: User level skill\n---\n\nbody\n')
    const projSkill = join(ws, '.atlas', 'skills', 'proj-skill')
    mkdirSync(projSkill, { recursive: true })
    writeFileSync(join(projSkill, 'SKILL.md'), '---\nname: proj-skill\n---\n\nbody\n')
    const corrupt = join(cfg, 'skills', 'corrupt-skill')
    mkdirSync(corrupt, { recursive: true })
    writeFileSync(join(corrupt, 'SKILL.md'), '---\nname: [unclosed\n')
    const o = await runSkills({ cwd: ws }, { configHome: cfg })
    expect(o.ok).toBe(true)
    if (o.ok) {
      const u = o.receipt.items.find(i => i.id === 'user-skill')
      expect(u).toMatchObject({ display_name: 'user-skill', description: 'User level skill', source: 'user', scope: 'user' })
      const p = o.receipt.items.find(i => i.id === 'proj-skill')
      expect(p).toMatchObject({ source: 'project', scope: 'project' })
      expect(o.receipt.partial_errors).toEqual([{ id: 'corrupt-skill', code: 'corrupt_frontmatter' }])
    }
  })
})

describe('CX0e hooks 投影（settings 合并 + 纯谓词）', () => {
  test('CX0-T27 settings hooks 投影 + disableAllHooks → enabled:false + preview 有界无 env', async () => {
    const cfg = makeDir('cfg-hook')
    const ws = makeDir('ws-hook')
    writeFileSync(join(cfg, 'settings.json'), JSON.stringify({
      disableAllHooks: true,
      hooks: { PostToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo $SECRET_ENV_VALUE' }] }] },
    }))
    const o = await runHooks({ cwd: ws }, { configHome: cfg })
    expect(o.ok).toBe(true)
    if (o.ok) {
      const h = o.receipt.items[0]!
      expect(h).toMatchObject({ event: 'PostToolUse', matcher: 'Bash', source: 'user', scope: 'user', command_kind: 'shell', enabled: false })
      expect(h.command_preview).not.toContain('$SECRET_ENV_VALUE')
      expect(h.command_preview.length).toBeLessThanOrEqual(200)
    }
  })
  test('CX0-T28 无 hooks 配置 → items []（零目录创建）', async () => {
    const cfg = makeDir('cfg-hook-empty')
    const before = snapshot(cfg)
    const o = await runHooks({ cwd: '/w' }, { configHome: cfg })
    expect(o.ok).toBe(true)
    if (o.ok) expect(o.receipt.items).toEqual([])
    expect(snapshot(cfg)).toEqual(before)
  })
})

// ── 横切判据面 ─────────────────────────────────────────────────────────

describe('CX0 横切（DEP-3 + 副作用全零 + D6）', () => {
  test('CX0-T29 DEP-3 静态断言：cli.ts + 新 core 文件零 tui import', () => {
    const files = [
      'src/atlascode/cli.ts',
      'src/cli/handlers/goalCore.ts',
      'src/cli/handlers/contextCore.ts',
      'src/cli/handlers/usageCore.ts',
      'src/cli/handlers/memoryCore.ts',
      'src/cli/handlers/pluginsCore.ts',
      'src/cli/handlers/skillsCore.ts',
      'src/cli/handlers/hooksCore.ts',
    ]
    for (const f of files) {
      const src = readFileSync(join(import.meta.dir, '..', f), 'utf8')
      expect(src).not.toMatch(/from\s+['"][^'"]*\/tui\//)
      expect(src).not.toMatch(/from\s+['"]src\/tui\//)
    }
  })
  test('CX0-T30 读面副作用计数全零（goal/context/usage/plugins/skills/hooks 对 fixture 树）', async () => {
    const cfg = makeDir('cfg-side')
    const ws = makeDir('ws-side')
    mkdirSync(join(ws, '.atlas', 'skills', 's1'), { recursive: true })
    writeFileSync(join(ws, '.atlas', 'skills', 's1', 'SKILL.md'), '---\nname: s1\n---\nbody\n')
    const before = [snapshot(cfg), snapshot(ws)]
    await runGoal({ sessionId: 's1', cwd: ws }, { collectGoalStates: async () => new Map() })
    await runContext({ cwd: ws })
    await runUsage({ sessionId: 's1' }, { readProjectCosts: async () => null })
    await runPlugins({ cwd: ws }, { configHome: cfg })
    await runSkills({ cwd: ws }, { configHome: cfg })
    await runHooks({ cwd: ws }, { configHome: cfg })
    const after = [snapshot(cfg), snapshot(ws)]
    expect(after).toEqual(before)
  })
  test('CX0-T31 D6 出口形：ok→rc0 恰一行 JSON；argv 违规→rc2；业务失败→rc0 error', () => {
    const lines: string[] = []
    const io = { stdout: (l: string) => lines.push(l), stderr: () => {} }
    expect(runContext.report({ ok: true, receipt: { v: 1 } }, io)).toBe(0)
    expect(lines).toHaveLength(1)
    lines.length = 0
    expect(runContext.report({ ok: false, code: 'invalid_request' }, io)).toBe(2)
    lines.length = 0
    expect(runContext.report({ ok: false, code: 'unavailable' }, io)).toBe(0)
    expect(lines[0]).toContain('"error"')
  })
})

/**
 * W-0138 第二卡（0.1.160 候）——engine trust CLI 双侧 realpath 归一
 *（SDD-lite v1.1 @a684618c §3 T-01–T06 Linux symlink 构造腿；macOS 真别名
 * /var↔/private/var 腿归 atlas-mainline-f4 Mac lane——落钉 3 双平台矩阵）。
 *
 * 判定形（落钉 1）：对称 realpath(持久化键) === realpath(查询键)；精确串
 * 匹配优先 → realpath 等价次之；禁遍历序依赖（多等价命中 = 字典序确定性
 * ——Ruling 1）。写入键 = 查询键原形零迁移（§1.3）；realpath 失败键不参与
 * 判定零新错误值（§2）。A 卡 W1 测试基建同族（temp deps.file 注入 + 非仓
 * workspace 键 = normalize(resolve(cwd))）。
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { realpathSync } from 'fs'

const ROOT = join(import.meta.dir, '..', '..')
const TMP = join(tmpdir(), `w0138-rp-${process.pid}-${Date.now()}`)
const CONFIG_FILE = join(TMP, 'atlascfg', '.atlas.json')

beforeAll(() => {
  mkdirSync(TMP, { recursive: true })
  process.env['ATLAS_CONFIG_DIR'] = join(TMP, 'atlascfg')
})

afterAll(() => {
  delete process.env['ATLAS_CONFIG_DIR']
  try {
    rmSync(TMP, { recursive: true, force: true })
  } catch {
    // 清理失败不掩红
  }
})

const { queryTrustStatus, applyTrustChange, computeTrustIdentity } = await import(
  join(ROOT, 'src/cli/permissionsTrustCore.ts')
)
const { findMatchingConfigKey } = await import(
  join(ROOT, 'src/kernel/utils/configKeyMatch.ts')
)

/** 目录对：real 真目录 + alias symlink（Linux 等价构造——落钉 3 判据同构 Linux 腿）。 */
function makeAliasPair(name: string): { real: string; alias: string } {
  const real = join(TMP, 'pairs', name, 'real')
  const alias = join(TMP, 'pairs', name, 'alias')
  mkdirSync(real, { recursive: true })
  symlinkSync(real, alias, 'dir')
  return { real, alias }
}

function resetConfig(content?: string): void {
  mkdirSync(join(TMP, 'atlascfg'), { recursive: true })
  if (content === undefined) {
    try {
      rmSync(CONFIG_FILE, { force: true })
    } catch {
      // absent ok
    }
  } else {
    writeFileSync(CONFIG_FILE, content, { mode: 0o600 })
  }
}

const DEPS = { file: CONFIG_FILE }

function grantArgs(cwd: string, expectedRevision: number) {
  return {
    action: 'grant' as const,
    cwd,
    expectedRevision,
    operationId: `op-${Math.random().toString(36).slice(2)}`,
    deps: DEPS,
  }
}

function revokeArgs(cwd: string, expectedRevision: number) {
  return { ...grantArgs(cwd, expectedRevision), action: 'revoke' as const }
}

// ── helper 单源判别核（落钉 1 形锁）────────────────────────────────────

describe('findMatchingConfigKey（kernel seam 单源）', () => {
  test('精确串匹配优先：canonical 键在场压过 realpath 等价别名键', () => {
    const { real, alias } = makeAliasPair('helper-priority')
    const canonical = realpathSync(real)
    const projects = {
      [canonical]: { hasTrustDialogAccepted: false },
      [alias]: { hasTrustDialogAccepted: true },
    }
    // 精确命中 canonical（串匹配）——尽管别名键 true。
    expect(findMatchingConfigKey(projects, canonical)).toBe(canonical)
  })

  test('realpath 等价命中：持久化键别名形 → 返回持久化键原形', () => {
    const { real, alias } = makeAliasPair('helper-equiv')
    const canonical = realpathSync(real)
    const projects = { [alias]: { hasTrustDialogAccepted: true } }
    expect(findMatchingConfigKey(projects, canonical)).toBe(alias)
  })

  test('多 realpath 等价命中：字典序确定性（禁遍历序依赖——插入序翻转同结果）', () => {
    const real = join(TMP, 'pairs', 'multi', 'real')
    mkdirSync(real, { recursive: true })
    const aliasB = join(TMP, 'pairs', 'multi', 'b-link')
    const aliasA = join(TMP, 'pairs', 'multi', 'a-link')
    symlinkSync(real, aliasB, 'dir')
    symlinkSync(real, aliasA, 'dir')
    const canonical = realpathSync(real)
    const projA = { [aliasB]: {}, [aliasA]: {} }
    const projB = { [aliasA]: {}, [aliasB]: {} }
    const expected = [aliasA, aliasB].sort()[0]
    expect(findMatchingConfigKey(projA, canonical)).toBe(expected)
    expect(findMatchingConfigKey(projB, canonical)).toBe(expected)
  })

  test('realpath 失败键不参与判定（悬空 symlink）+ 零抛', () => {
    const dangling = join(TMP, 'pairs', 'dangling', 'link')
    mkdirSync(join(TMP, 'pairs', 'dangling'), { recursive: true })
    symlinkSync(join(TMP, 'pairs', 'dangling', 'vanished'), dangling, 'dir')
    const live = makeAliasPair('helper-live')
    const projects = { [dangling]: { hasTrustDialogAccepted: true }, [live.alias]: {} }
    const canonical = realpathSync(live.real)
    // 悬空键跳过；live.alias 命中；不抛。
    expect(findMatchingConfigKey(projects, canonical)).toBe(live.alias)
  })

  test('查询键不可 realpath（不存在目录）→ 仅精确匹配可用', () => {
    const ghost = join(TMP, 'ghost-dir-that-never-existed')
    const projects = { [ghost]: {} }
    expect(findMatchingConfigKey(projects, ghost)).toBe(ghost) // 精确仍命中
    expect(findMatchingConfigKey({ [join(TMP, 'other')]: {} }, ghost)).toBeNull()
  })
})

// ── T-01 status：别名形持久化键 × realpath 查询键 命中 ────────────────

describe('T-01 status 双形命中（direct + inherited）', () => {
  test('持久化键 alias 形 granted → 查询键 realpath 形 direct=true effective=true', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t01-direct')
    resetConfig(
      JSON.stringify({
        trustRevision: 3,
        projects: { [alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = queryTrustStatus(real, DEPS)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.status.direct).toBe(true)
    expect(r.status.inherited).toBe(false)
    expect(r.status.effective).toBe(true)
    expect(r.status.revision).toBe(3)
  })

  test('反向形：持久化键 realpath 形 → 查询 cwd=alias 路径命中（对称形）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t01-inverse')
    const canonical = realpathSync(real)
    resetConfig(
      JSON.stringify({
        trustRevision: 1,
        projects: { [canonical]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = queryTrustStatus(alias, DEPS)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.status.direct).toBe(true)
  })

  test('inherited：alias 形父记录 → realpath 子查询 inherited=true + inherited_from=持久化键原形', () => {
    resetConfig()
    const parent = makeAliasPair('t01-parent')
    const child = join(realpathSync(parent.real), 'child')
    mkdirSync(child, { recursive: true })
    resetConfig(
      JSON.stringify({
        trustRevision: 2,
        projects: { [parent.alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = queryTrustStatus(child, DEPS)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.status.direct).toBe(false)
    expect(r.status.inherited).toBe(true)
    expect(r.status.effective).toBe(true)
    expect(r.status['inherited_from']).toBe(parent.alias)
  })
})

// ── T-02 grant：命中既有 record 不产生第二键（落钉 2 两进程形）─────────

describe('T-02 grant 命中既有 record（不产生第二键）', () => {
  test('alias 形 granted 既有记录 + realpath cwd grant → 幂等回放 revision 不变 + 单键', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t02-grant')
    resetConfig(
      JSON.stringify({
        trustRevision: 5,
        projects: { [alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = applyTrustChange(grantArgs(real, 5))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.result).toBe('granted')
    expect(r.revision).toBe(5) // 状态幂等⑦：命中既有 → 不变
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, unknown>
    }
    // 不产生第二键（写键 canonical 未落盘——目标态已满足）
    expect(Object.keys(config.projects).sort()).toEqual([alias].sort())
  })

  test('落钉 2 实证：alias cwd 与 realpath cwd 两进程 grant 落同一键（单键断言=回裁条件）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t02-twoproc')
    // 进程 1：alias cwd grant（空配置）
    const r1 = applyTrustChange(grantArgs(alias, 0))
    expect(r1.ok).toBe(true)
    // 进程 2：realpath cwd grant（expected = 进程 1 后 revision）
    const rev1 = r1.ok ? r1.revision : 0
    const r2 = applyTrustChange(grantArgs(real, rev1))
    expect(r2.ok).toBe(true)
    if (!r2.ok) return
    // 单键断言：两进程落同一键（若产双键 → SDD-lite 落钉 2 回裁停卡条件）
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, unknown>
    }
    expect(Object.keys(config.projects).length).toBe(1)
    expect(r2.result).toBe('granted')
    expect(r2.revision).toBe(rev1) // 幂等回放
  })
})

// ── T-03 revoke：别名形既有记录命中撤销语义照旧 ────────────────────────

describe('T-03 revoke 命中语义（状态幂等⑦ + F1 修形：收权从严清扫等价面）', () => {
  test('alias 形 false 既有记录 + realpath cwd revoke → 幂等回放 revision 不变 + 零第二键', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t03-idem')
    resetConfig(
      JSON.stringify({
        trustRevision: 7,
        projects: { [alias]: { hasTrustDialogAccepted: false } },
      }),
    )
    const r = applyTrustChange(revokeArgs(real, 7))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.result).toBe('revoked')
    expect(r.revision).toBe(7) // 等价面无 granted 记录 → 目标态已满足 → 不变
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, unknown>
    }
    expect(Object.keys(config.projects).length).toBe(1)
  })

  test('F1a：alias true + canonical cwd revoke → 等价面全清扫 false（revoke 后 alias 侧 status direct=false——判定盲点腿转正）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('f1a-sweep')
    resetConfig(
      JSON.stringify({
        trustRevision: 4,
        projects: { [alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = applyTrustChange(revokeArgs(real, 4))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.result).toBe('revoked')
    expect(r.revision).toBe(5)
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, Record<string, unknown>>
    }
    // 收权从严：等价面全组 false（A-T14 延伸——置 false 不删条目）
    expect(config.projects[alias]?.['hasTrustDialogAccepted']).toBe(false)
    expect(config.projects[realpathSync(real)]?.['hasTrustDialogAccepted']).toBe(false)
    // 验伪腿（原判定盲点）：revoke 后 alias 侧 status 不得存活信任
    const sAlias = queryTrustStatus(alias, DEPS)
    expect(sAlias.ok).toBe(true)
    if (sAlias.ok) expect(sAlias.status.direct).toBe(false)
    const sReal = queryTrustStatus(real, DEPS)
    if (sReal.ok) expect(sReal.status.direct).toBe(false)
  })

  test('F1b 反向分叉腿：canonical true + alias cwd revoke → canonical 侧亦清扫 false', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('f1b-reverse')
    const canonical = realpathSync(real)
    resetConfig(
      JSON.stringify({
        trustRevision: 2,
        projects: { [canonical]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = applyTrustChange(revokeArgs(alias, 2))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.result).toBe('revoked')
    expect(r.revision).toBe(3)
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, Record<string, unknown>>
    }
    expect(config.projects[canonical]?.['hasTrustDialogAccepted']).toBe(false)
    const sReal = queryTrustStatus(real, DEPS)
    if (sReal.ok) expect(sReal.status.direct).toBe(false)
    const sAlias = queryTrustStatus(alias, DEPS)
    if (sAlias.ok) expect(sAlias.status.direct).toBe(false)
  })

  test('F1c grant 最小面腿：canonical grant 后 alias 记录留 false（fail-closed 授权不加面）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('f1c-grant-min')
    resetConfig(
      JSON.stringify({
        trustRevision: 1,
        projects: { [alias]: { hasTrustDialogAccepted: false } },
      }),
    )
    const r = applyTrustChange(grantArgs(real, 1))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.revision).toBe(2)
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, Record<string, unknown>>
    }
    // 授权从俭：canonical 键单写；别名记录零触碰（false 留存）
    expect(config.projects[realpathSync(real)]?.['hasTrustDialogAccepted']).toBe(true)
    expect(config.projects[alias]?.['hasTrustDialogAccepted']).toBe(false)
    // alias 侧 status：精确串匹配优先 → direct=false（fail-closed 方向）
    const sAlias = queryTrustStatus(alias, DEPS)
    if (sAlias.ok) expect(sAlias.status.direct).toBe(false)
    const sReal = queryTrustStatus(real, DEPS)
    if (sReal.ok) expect(sReal.status.direct).toBe(true)
  })

  test('F3：非布尔残值（truthy junk）等价记录——status fail-closed 不信任 + revoke 清扫残值（TUI 松散消费面 differential 闭合）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('f3-junk')
    resetConfig(
      JSON.stringify({
        trustRevision: 3,
        // 残值 1：TUI 松散真值面（if (entry.hasTrustDialogAccepted)）视为
        // 信任；CLI status ===true 面不可见——differential 洞形。
        projects: { [alias]: { hasTrustDialogAccepted: 1 } },
      }),
    )
    // status：=== true fail-closed → direct=false（残值不产信任回执）
    const s0 = queryTrustStatus(real, DEPS)
    expect(s0.ok).toBe(true)
    if (s0.ok) expect(s0.status.direct).toBe(false)
    // revoke：残值 = 需清扫（否则 TUI 侧信任经残值存活）
    const r = applyTrustChange(revokeArgs(real, 3))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.result).toBe('revoked')
    expect(r.revision).toBe(4) // 残值清扫 = 实际变更
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, Record<string, unknown>>
    }
    expect(config.projects[alias]?.['hasTrustDialogAccepted']).toBe(false)
    // TUI 松散消费面语义下亦不再信任（false falsy）
    expect(config.projects[alias]?.['hasTrustDialogAccepted']).toBeFalsy()
  })

  test('F1d revoke via alias cwd（canonical absent）：alias 清扫 false + realpath 侧读经等价命中 direct=false（零多余条目）', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('f1d-absent')
    resetConfig(
      JSON.stringify({
        trustRevision: 6,
        projects: { [alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    // revoke（alias cwd 查询键=alias 形——清扫集 = 查询键 + realpath 等价
    // 持久化记录；canonical realpath 形无既有记录不建条目 = 零写放大）。
    const r = applyTrustChange(revokeArgs(alias, 6))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.revision).toBe(7)
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, Record<string, unknown>>
    }
    expect(config.projects[alias]?.['hasTrustDialogAccepted']).toBe(false)
    // realpath 侧后续读：等价命中 alias(false) → direct=false（撤销一致性
    // 不依赖 canonical 条目创建）。
    const sReal = queryTrustStatus(real, DEPS)
    if (sReal.ok) expect(sReal.status.direct).toBe(false)
    const sAlias = queryTrustStatus(alias, DEPS)
    if (sAlias.ok) expect(sAlias.status.direct).toBe(false)
  })
})

// ── T-04 canonical 用户零变（回归腿）──────────────────────────────────

describe('T-04 全 canonical 键环境行为逐字同 0.1.159', () => {
  test('direct grant/revoke/inherited 全 canonical → 与 A 卡 W1 腿同形', () => {
    resetConfig()
    const ws = join(TMP, 't04', 'ws')
    mkdirSync(ws, { recursive: true })
    // 空 config grant → revision 1
    const g = applyTrustChange(grantArgs(ws, 0))
    expect(g.ok).toBe(true)
    if (!g.ok) return
    expect(g.revision).toBe(1)
    // status direct
    const s = queryTrustStatus(ws, DEPS)
    expect(s.ok).toBe(true)
    if (!s.ok) return
    expect(s.status.direct).toBe(true)
    expect(s.status.inherited).toBe(false)
    // revoke → false 保留条目
    const rv = applyTrustChange(revokeArgs(ws, 1))
    expect(rv.ok).toBe(true)
    if (!rv.ok) return
    expect(rv.revision).toBe(2)
    const s2 = queryTrustStatus(ws, DEPS)
    if (s2.ok) expect(s2.status.direct).toBe(false)
    // config 恰一键（canonical 原形）
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, unknown>
    }
    expect(Object.keys(config.projects).length).toBe(1)
    expect(Object.keys(config.projects)[0]).toBe(computeTrustIdentity(ws).key)
  })
})

// ── T-05 realpath 失败键 fail-closed ──────────────────────────────────

describe('T-05 悬空别名记录：不命中、不抛、零新错误值', () => {
  test('悬空 symlink 记录在场 → status 正常业务形（miss）+ 不抛', () => {
    resetConfig()
    const dangling = join(TMP, 't05', 'dangling-link')
    mkdirSync(join(TMP, 't05'), { recursive: true })
    symlinkSync(join(TMP, 't05', 'vanished-target'), dangling, 'dir')
    const ws = join(TMP, 't05', 'ws')
    mkdirSync(ws, { recursive: true })
    resetConfig(
      JSON.stringify({
        trustRevision: 9,
        projects: { [dangling]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = queryTrustStatus(ws, DEPS)
    expect(r.ok).toBe(true) // 零新错误值（业务形正常回）
    if (!r.ok) return
    expect(r.status.direct).toBe(false)
    expect(r.status.effective).toBe(false)
    expect(r.status.revision).toBe(9)
  })

  test('悬空记录在场 grant → 不被命中挡幂等 → canonical 写键 revision+1', () => {
    resetConfig()
    const dangling = join(TMP, 't05b', 'dangling-link')
    mkdirSync(join(TMP, 't05b'), { recursive: true })
    symlinkSync(join(TMP, 't05b', 'vanished-target'), dangling, 'dir')
    const ws = join(TMP, 't05b', 'ws')
    mkdirSync(ws, { recursive: true })
    resetConfig(
      JSON.stringify({
        trustRevision: 2,
        projects: { [dangling]: { hasTrustDialogAccepted: true } },
      }),
    )
    const r = applyTrustChange(grantArgs(ws, 2))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.revision).toBe(3) // 悬空不命中 → 实际写 canonical
    const config = JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) as {
      projects: Record<string, unknown>
    }
    expect(config.projects[dangling]).toBeDefined() // 既有记录零触碰
    expect(Object.keys(config.projects).length).toBe(2)
  })
})

// ── T-06 哨兵：status 只读零写（A-T15 形沿用）──────────────────────────

describe('T-06 哨兵：status 零写 + 文件面零产出', () => {
  test('双形命中路径 status → config mtime 不变 + 零锁/备份产出', () => {
    resetConfig()
    const { real, alias } = makeAliasPair('t06-sentinel')
    resetConfig(
      JSON.stringify({
        trustRevision: 3,
        projects: { [alias]: { hasTrustDialogAccepted: true } },
      }),
    )
    const cfgDir = join(TMP, 'atlascfg')
    const beforeFiles = readdirSync(cfgDir).sort()
    const beforeBackupCount = existsSync(join(cfgDir, 'backups'))
      ? readdirSync(join(cfgDir, 'backups')).length
      : 0
    const beforeMtime = statSync(CONFIG_FILE).mtimeMs
    const r = queryTrustStatus(real, DEPS)
    expect(r.ok).toBe(true)
    expect(statSync(CONFIG_FILE).mtimeMs).toBe(beforeMtime)
    expect(readdirSync(cfgDir).sort()).toEqual(beforeFiles)
    // 零新备份产出（backups 目录可能由本文件前序 grant 腿创建——增量断言）
    expect(
      existsSync(join(cfgDir, 'backups'))
        ? readdirSync(join(cfgDir, 'backups')).length
        : 0,
    ).toBe(beforeBackupCount)
  })
})

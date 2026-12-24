/**
 * 存储键+CT2 并波卡 2（工单 @cbb5d653）：CT2 realpath 入键 + getAutoMemBase
 * canonical 履行 + 迁移面②③ + 三代读链。
 *
 * 判据腿（登记 a：②canonical 面 / ③tasks realpath 面各自独立）：
 *   - CT2 本体：findCanonicalGitRoot realpath 解析（双副本 kernel+engine）——
 *     symlink 别名入站与 realpath 入站同键同列（CT0 发现 1 销项活体）
 *   - 别名入站同列：resolveProjectConfigKey(alias) ≡ resolveProjectConfigKey(real)
 *   - memory 三代读链：[canonical+单射]→[字面+单射]→[字面+lossy] newest-first
 *     有界（禁递归，链长=3）；窗组合腿=卡 2 窗内 lossy 末链回退在场
 *   - tasks 迁移面③：[realpath 键]→[字面键] 两代，判据腿独立
 *   - getTaskPath UUID 族零变（0.1.154 落钉）
 *
 * tmp git 仓（git init 本地无网络）+ symlink 别名活体。无 PTY。
 */
import { describe, test, expect, afterEach } from 'bun:test'
import { execFileSync } from 'child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  existsSync,
} from 'fs'
import { tmpdir } from 'os'
import { join, resolve, sep } from 'path'

import { findCanonicalGitRoot as engineCanonical } from '../../src/engine/worktree/git'
import { findCanonicalGitRootLexical as engineLexical } from '../../src/engine/worktree/git'
import { findCanonicalGitRoot as kernelCanonical } from '../../src/kernel/utils/git'
import { findCanonicalGitRootLexical as kernelLexical } from '../../src/kernel/utils/git'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore'
import {
  getAutoMemPath,
  projectKeyDirName,
  getAutoMemLegacyDirName,
  resolveAutoMemReadDir,
  AUTO_MEM_MIGRATION_WINDOW_MS,
  AUTO_MEM_MIGRATION_ANCHOR_MS,
} from '../../src/memory'
import { getTaskPath, getTasksDir } from '../../src/engine/tasks/tasks'
import {
  resolveTaskListReadKey,
  TASKS_MIGRATION_WINDOW_MS,
  TASKS_MIGRATION_ANCHOR_MS,
} from '../../src/cli/handlers/tasksListCore'
import { normalizePathForConfigKey } from '../../src/kernel/utils/pathKey'

const IN_WINDOW = AUTO_MEM_MIGRATION_ANCHOR_MS + 1000
const BEYOND = AUTO_MEM_MIGRATION_ANCHOR_MS + AUTO_MEM_MIGRATION_WINDOW_MS + 1000
// tasks 面③锚独立（卡 2 链级锚 2026-12-27）——判据腿各自独立用自有窗常数
const TASKS_BEYOND = TASKS_MIGRATION_ANCHOR_MS + TASKS_MIGRATION_WINDOW_MS + 1000

let tmpDirs: string[] = []
function makeTmp(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), `atlas-ct2-${prefix}-`))
  tmpDirs.push(d)
  return d
}
afterEach(() => {
  for (const d of tmpDirs) rmSync(d, { recursive: true, force: true })
  tmpDirs = []
})

/** tmp 内建 git 仓 + symlink 别名：real=<base>/realdir/repo，alias=<base>/link/repo。 */
function makeRepoWithAlias(): { real: string; alias: string; linkRoot: string } {
  const base = makeTmp('repo')
  const real = join(base, 'realdir', 'repo')
  mkdirSync(real, { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: real, stdio: 'ignore' })
  symlinkSync(join(base, 'realdir'), join(base, 'link'))
  return { real, alias: join(base, 'link', 'repo'), linkRoot: join(base, 'link') }
}

describe('CT2 本体：findCanonicalGitRoot realpath 入键（双副本）', () => {
  test('engine 副本：symlink 别名入站 → realpath canonical（≠词法形）', () => {
    const { real, alias } = makeRepoWithAlias()
    const realReal = realpathOf(real)
    expect(engineCanonical(alias)).toBe(realReal)
    expect(engineCanonical(real)).toBe(realReal)
    // 词法变体保持 0.1.180 前形（迁移面③ gen2 读源）
    expect(engineLexical(alias)).toBe(normalizeLexical(alias))
    expect(engineCanonical(alias)).not.toBe(engineLexical(alias))
  })

  test('kernel 副本：同构 realpath（trust/列键同源收敛面）', () => {
    const { real, alias } = makeRepoWithAlias()
    const realReal = realpathOf(real)
    expect(kernelCanonical(alias)).toBe(realReal)
    expect(kernelCanonical(real)).toBe(realReal)
    expect(kernelLexical(alias)).toBe(normalizeLexical(alias))
  })

  test('别名入站同列活体（CT0 发现 1 销项）：resolveProjectConfigKey(alias) ≡ (real)', () => {
    const { real, alias } = makeRepoWithAlias()
    expect(resolveProjectConfigKey(alias)).toBe(resolveProjectConfigKey(real))
    expect(resolveProjectConfigKey(alias)).toBe(normalizePathForConfigKey(realpathOf(real)))
  })
})

describe('memory 迁移面②：getAutoMemBase canonical 履行 + 三代读链', () => {
  test('gen1 写面：getAutoMemPath 目录名 = projectKeyDirName(canonical root)', () => {
    const { real, alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    const expectDir = projectKeyDirName(realpathOf(real))
    expect(getAutoMemPath(alias)).toContain(`/projects/${expectDir}/memory/`)
    expect(getAutoMemPath(real)).toBe(getAutoMemPath(alias))
  })

  test('三代链序 + 有界：gen1→gen2→gen3 newest-first，链长=3（禁递归）', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    // gen2 = [字面+单射]（卡 1 era）；gen3 = [字面+lossy]（0.1.179 前）
    const gen2Dir = join(cfg, 'projects', projectKeyDirName(alias), 'memory')
    const gen3Dir = join(cfg, 'projects', getAutoMemLegacyDirName(alias), 'memory')
    expect(gen2Dir).not.toBe(gen3Dir)
    // 仅 gen3 在场（窗组合腿：卡 2 窗内 lossy 末链回退在场）
    mkdirSync(gen3Dir, { recursive: true })
    writeFileSync(join(gen3Dir, 'MEMORY.md'), 'gen3-lossy-content')
    const rd = resolveAutoMemReadDir(alias, IN_WINDOW)
    expect(rd).toContain(getAutoMemLegacyDirName(alias))
    expect(readMemoryMd(rd)).toBe('gen3-lossy-content')
    // gen2 在场 → gen2 优先于 gen3（newest-first）
    mkdirSync(gen2Dir, { recursive: true })
    writeFileSync(join(gen2Dir, 'MEMORY.md'), 'gen2-content')
    expect(resolveAutoMemReadDir(alias, IN_WINDOW)).toBe(gen2Dir + sep)
    // gen1（canonical+单射）在场 → 最优先
    const gen1Dir = join(cfg, 'projects', projectKeyDirName(realpathOf(alias)), 'memory')
    mkdirSync(gen1Dir, { recursive: true })
    expect(resolveAutoMemReadDir(alias, IN_WINDOW)).toBe(gen1Dir + sep)
  })

  test('窗外全链关闭：超窗 → 恒 gen1（gen2/gen3 在场也不回退）', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    mkdirSync(join(cfg, 'projects', projectKeyDirName(alias), 'memory'), { recursive: true })
    mkdirSync(join(cfg, 'projects', getAutoMemLegacyDirName(alias), 'memory'), {
      recursive: true,
    })
    const rd = resolveAutoMemReadDir(alias, BEYOND)
    expect(rd).toContain(projectKeyDirName(realpathOf(alias)))
    expect(rd).not.toContain(getAutoMemLegacyDirName(alias))
  })

  test('副作用零 + gen1 缺省：无任何目录 → gen1（新键自建=惰性重键写面）', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    const rd = resolveAutoMemReadDir(alias, IN_WINDOW)
    expect(rd).toContain(projectKeyDirName(realpathOf(alias)))
    expect(existsSync(join(cfg, 'projects'))).toBe(false)
  })
})

describe('tasks 迁移面③：realpath 键两代读链（判据腿独立）', () => {
  test('gen1 在场优先：realpath 键目录在场 → gen1（gen2 在场也不回退）', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    const k1 = resolveProjectConfigKey(alias)
    const k2 = normalizePathForConfigKey(resolve(alias)) // 词法 canonical 键
    expect(k1).not.toBe(k2)
    mkdirSync(getTasksDir(k1), { recursive: true })
    mkdirSync(getTasksDir(k2), { recursive: true })
    expect(resolveTaskListReadKey(alias, IN_WINDOW)).toBe(k1)
  })

  test('窗内回退在场：gen1 缺席+gen2（词法键）在场 → gen2', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    const k1 = resolveProjectConfigKey(alias)
    const k2 = normalizePathForConfigKey(resolve(alias))
    mkdirSync(getTasksDir(k2), { recursive: true })
    expect(resolveTaskListReadKey(alias, IN_WINDOW)).toBe(k2)
    expect(k2).not.toBe(k1)
  })

  test('窗外关闭：超窗 → 恒 gen1', () => {
    const { alias } = makeRepoWithAlias()
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    const k2 = normalizePathForConfigKey(resolve(alias))
    mkdirSync(getTasksDir(k2), { recursive: true })
    expect(resolveTaskListReadKey(alias, TASKS_BEYOND)).toBe(resolveProjectConfigKey(alias))
  })

  test('非 git cwd：键无 realpath 分歧（resolve 词法恒等）→ gen1≡gen2', () => {
    const base = makeTmp('nongit')
    const cwd = join(base, 'proj')
    mkdirSync(cwd, { recursive: true })
    const cfg = makeTmp('cfg')
    process.env.ATLAS_CONFIG_DIR = cfg
    expect(resolveTaskListReadKey(cwd, IN_WINDOW)).toBe(resolveProjectConfigKey(cwd))
  })

  test('getTaskPath UUID 族零变（0.1.154 落钉，卡 2 零触）', () => {
    const p = getTaskPath('550e8400-e29b-41d4-a716-446655440000', 't1')
    expect(p).toContain('550e8400-e29b-41d4-a716-446655440000/t1.json')
  })
})

// -- helpers ----------------------------------------------------------------

function realpathOf(p: string): string {
  return realpathSync(p)
}

function normalizeLexical(p: string): string {
  return resolve(p)
}

function readMemoryMd(dir: string): string {
  return readFileSync(dir + 'MEMORY.md', 'utf-8')
}

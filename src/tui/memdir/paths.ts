import { existsSync } from 'fs'
import memoize from 'lodash-es/memoize.js'
import { homedir } from 'os'
import { isAbsolute, join, normalize, sep } from 'path'
import { getIsNonInteractiveSession, getProjectRoot } from 'src/bootstrap'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import {
  getAtlasConfigHomeDir,
  isEnvDefinedFalsy,
  isEnvTruthy,
} from '../../kernel/utils/envUtils.js'
import { findCanonicalGitRoot } from '../../kernel/utils/git.js'
import { projectKeyDirName, sanitizePath } from '../utils/path.js'
// 测试/消费面经本副本取 shared 单源 helper（双副本同构换装直证面）
export { projectKeyDirName }
import {
  getInitialSettings,
  getSettingsForSource,
} from '../utils/settings/settings.js'

/**
 * Whether auto-memory features are enabled (memdir, agent memory, past session search).
 * Enabled by default. Priority chain (first defined wins):
 *   1. ATLAS_DISABLE_AUTO_MEMORY env var (1/true → OFF, 0/false → ON)
 *   2. ATLAS_SIMPLE (--bare) → OFF
 *   3. CCR without persistent storage → OFF (no ATLAS_REMOTE_MEMORY_DIR)
 *   4. autoMemoryEnabled in settings.json (supports project-level opt-out)
 *   5. Default: enabled
 */
export function isAutoMemoryEnabled(): boolean {
  const envVal = (process.env.ATLAS_DISABLE_AUTO_MEMORY)
  if (isEnvTruthy(envVal)) {
    return false
  }
  if (isEnvDefinedFalsy(envVal)) {
    return true
  }
  // --bare / SIMPLE: prompts.ts already drops the memory section from the
  // system prompt via its SIMPLE early-return; this gate stops the other half
  // (extractMemories turn-end fork, autoDream, /remember, /dream, team sync).
  if (isEnvTruthy((process.env.ATLAS_SIMPLE))) {
    return false
  }
  if (
    isEnvTruthy((process.env.ATLAS_REMOTE)) &&
    !(process.env.ATLAS_REMOTE_MEMORY_DIR)
  ) {
    return false
  }
  const settings = getInitialSettings()
  if (settings.autoMemoryEnabled !== undefined) {
    return settings.autoMemoryEnabled
  }
  return true
}

/**
 * Whether the extract-memories background agent will run this session.
 *
 * The main agent's prompt always has full save instructions regardless of
 * this gate — when the main agent writes memories, the background agent
 * skips that range (hasMemoryWritesSince in extractMemories.ts); when it
 * doesn't, the background agent catches anything missed.
 *
 * Callers must also gate on feature('EXTRACT_MEMORIES') — that check cannot
 * live inside this helper because feature() only tree-shakes when used
 * directly in an `if` condition.
 */
export function isExtractModeActive(): boolean {
  if (!getFeatureValue_CACHED_MAY_BE_STALE('atlas_passport_quail', false)) {
    return false
  }
  return (
    !getIsNonInteractiveSession() ||
    getFeatureValue_CACHED_MAY_BE_STALE('atlas_slate_thimble', false)
  )
}

/**
 * Returns the base directory for persistent memory storage.
 * Resolution order:
 *   1. ATLAS_REMOTE_MEMORY_DIR env var (explicit override, set in CCR)
 *   2. ~/.atlas (default config home)
 */
export function getMemoryBaseDir(): string {
  if ((process.env.ATLAS_REMOTE_MEMORY_DIR)) {
    return (process.env.ATLAS_REMOTE_MEMORY_DIR)
  }
  return getAtlasConfigHomeDir()
}

const AUTO_MEM_DIRNAME = 'memory'
const AUTO_MEM_ENTRYPOINT_NAME = 'MEMORY.md'

/**
 * Normalize and validate a candidate auto-memory directory path.
 *
 * SECURITY: Rejects paths that would be dangerous as a read-allowlist root
 * or that normalize() doesn't fully resolve:
 * - relative (!isAbsolute): "../foo" — would be interpreted relative to CWD
 * - root/near-root (length < 3): "/" → "" after strip; "/a" too short
 * - Windows drive-root (C: regex): "C:\" → "C:" after strip
 * - UNC paths (\\server\share): network paths — opaque trust boundary
 * - null byte: survives normalize(), can truncate in syscalls
 *
 * Returns the normalized path with exactly one trailing separator,
 * or undefined if the path is unset/empty/rejected.
 */
function validateMemoryPath(
  raw: string | undefined,
  expandTilde: boolean,
): string | undefined {
  if (!raw) {
    return undefined
  }
  let candidate = raw
  // Settings.json paths support ~/ expansion (user-friendly). The env var
  // override does not (it's set programmatically by Cowork/SDK, which should
  // always pass absolute paths). Bare "~", "~/", "~/.", "~/..", etc. are NOT
  // expanded — they would make isAutoMemPath() match all of $HOME or its
  // parent (same class of danger as "/" or "C:\").
  if (
    expandTilde &&
    (candidate.startsWith('~/') || candidate.startsWith('~\\'))
  ) {
    const rest = candidate.slice(2)
    // Reject trivial remainders that would expand to $HOME or an ancestor.
    // normalize('') = '.', normalize('.') = '.', normalize('foo/..') = '.',
    // normalize('..') = '..', normalize('foo/../..') = '..'
    const restNorm = normalize(rest || '.')
    if (restNorm === '.' || restNorm === '..') {
      return undefined
    }
    candidate = join(homedir(), rest)
  }
  // normalize() may preserve a trailing separator; strip before adding
  // exactly one to match the trailing-sep contract of getAutoMemPath()
  const normalized = normalize(candidate).replace(/[/\\]+$/, '')
  if (
    !isAbsolute(normalized) ||
    normalized.length < 3 ||
    /^[A-Za-z]:$/.test(normalized) ||
    normalized.startsWith('\\\\') ||
    normalized.startsWith('//') ||
    normalized.includes('\0')
  ) {
    return undefined
  }
  return (normalized + sep).normalize('NFC')
}

/**
 * Direct override for the full auto-memory directory path via env var.
 * When set, getAutoMemPath()/getAutoMemEntrypoint() return this path directly
 * instead of computing `{base}/projects/{sanitized-cwd}/memory/`.
 *
 * Used by Cowork to redirect memory to a space-scoped mount where the
 * per-session cwd (which contains the VM process name) would otherwise
 * produce a different project-key for every session.
 */
function getAutoMemPathOverride(): string | undefined {
  return validateMemoryPath(
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE,
    false,
  )
}

/**
 * env：ATLAS_COWORK_MEMORY_PATH_OVERRIDE（v0.2 切硬：CLAUDE_ 旧名兜底已移除）。
 * 2.4 配置端口化：`DefaultMemoryConfig.getCoworkPathOverride()` 委托此处；
 * 校验逻辑与私有 `getAutoMemPathOverride()` 一致（env 覆盖不展开 ~）。
 */
export function getCoworkMemoryPathOverride(): string | undefined {
  return validateMemoryPath(
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE,
    false,
  )
}

/**
 * Settings.json override for the full auto-memory directory path.
 * Supports ~/ expansion for user convenience.
 *
 * SECURITY: projectSettings (.atlas/settings.json committed to the repo) is
 * intentionally excluded — a malicious repo could otherwise set
 * autoMemoryDirectory: "~/.ssh" and gain silent write access to sensitive
 * directories via the filesystem.ts write carve-out (which fires when
 * isAutoMemPath() matches and hasAutoMemPathOverride() is false). This follows
 * the same pattern as hasSkipDangerousModePermissionPrompt() etc.
 */
function getAutoMemPathSetting(): string | undefined {
  const dir =
    getSettingsForSource('policySettings')?.autoMemoryDirectory ??
    getSettingsForSource('flagSettings')?.autoMemoryDirectory ??
    getSettingsForSource('localSettings')?.autoMemoryDirectory ??
    getSettingsForSource('userSettings')?.autoMemoryDirectory
  return validateMemoryPath(dir, true)
}

/**
 * Check if ATLAS_COWORK_MEMORY_PATH_OVERRIDE is set to a valid override.
 * Use this as a signal that the SDK caller has explicitly opted into
 * the auto-memory mechanics — e.g. to decide whether to inject the
 * memory prompt when a custom system prompt replaces the default.
 */
export function hasAutoMemPathOverride(): boolean {
  return getAutoMemPathOverride() !== undefined
}

/**
 * Returns the canonical git repo root if available, otherwise falls back to
 * the stable project root. Uses findCanonicalGitRoot so all worktrees of the
 * same repo share one auto-memory directory (anthropics/claude-code#24382).
 */
function getAutoMemBase(projectRoot?: string): string {
  const root = projectRoot ?? getProjectRoot()
  return findCanonicalGitRoot(root) ?? root
}

/**
 * Returns the auto-memory directory path.
 *
 * Resolution order:
 *   1. ATLAS_COWORK_MEMORY_PATH_OVERRIDE env var (full-path override, used by Cowork)
 *   2. autoMemoryDirectory in settings.json (trusted sources only: policy/local/user)
 *   3. <memoryBase>/projects/<sanitized-git-root>/memory/
 *      where memoryBase is resolved by getMemoryBaseDir()
 *
 * Memoized: render-path callers (collapseReadSearchGroups → isAutoManagedMemoryFile)
 * fire per tool-use message per Messages re-render; each miss costs
 * getSettingsForSource × 4 → parseSettingsFile (realpathSync + readFileSync).
 * Keyed on projectRoot so tests that change its mock mid-block recompute;
 * env vars / settings.json / ATLAS_CONFIG_DIR are session-stable in
 * production and covered by per-test cache.clear.
 */
export const getAutoMemPath = memoize(
  (): string => {
    const override = getAutoMemPathOverride() ?? getAutoMemPathSetting()
    if (override) {
      return override
    }
    const projectsDir = join(getMemoryBaseDir(), 'projects')
    return (
      join(projectsDir, projectKeyDirName(getAutoMemBase()), AUTO_MEM_DIRNAME) + sep
    ).normalize('NFC')
  },
  () => getProjectRoot(),
)

// ---------------------------------------------------------------------------
// 迁移面①（存储键单射化卡 1，工单 @cbb5d653）——与 engine 副本
// src/memory/paths.ts 逐构件同构（双副本同形换装；保真对树直证）。
// ---------------------------------------------------------------------------

/** 过渡窗常数（裁定②：30 天；文档钉=本注记 + 工单 §5②）。 */
export const AUTO_MEM_MIGRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

/**
 * 链级窗锚 = 最新卡发布时刻（工单登记 1：链级窗以最新卡发布为锚——卡 2
 * 发布刷新全链回退有效期，lossy 末链承卡 2 锚=用户利益最大化）。时钟/版本
 * 注入隔离：消费与测试以
 * now 参显式注入，不读全局可变态。
 */
export const AUTO_MEM_MIGRATION_ANCHOR_MS = Date.parse('2026-12-27T00:00:00Z')

export function autoMemMigrationWindowOpen(now: number = Date.now()): boolean {
  return now - AUTO_MEM_MIGRATION_ANCHOR_MS < AUTO_MEM_MIGRATION_WINDOW_MS
}

/**
 * 旧 lossy 键目录名（三代链 gen3 = 0.1.179 前在役形 [字面+lossy]，含超长
 * 哈希后缀分支——回退读必须逐字节复现旧形才能命中存量目录）。字面
 * projectRoot（非 canonical——canonical 面是卡 2 才引入的键源）。与 engine
 * 副本逐构件同构。
 */
export function getAutoMemLegacyDirName(projectRoot?: string): string {
  return sanitizePath(projectRoot ?? getProjectRoot())
}

/**
 * 过渡读回退（迁移面①②，副作用零）——三代读链（newest-first，链长=3
 * 有界禁递归，写恒当前键；与 engine 副本逐构件同构）：
 *   gen1 [canonical+单射] = projectKeyDirName(getAutoMemBase(root))（卡 2 当前写键）
 *   gen2 [字面+单射]      = projectKeyDirName(root)（卡 1 era）
 *   gen3 [字面+lossy]     = sanitizePath(root)（0.1.179 前）
 * 链级窗以最新卡发布为锚（窗组合语义）：窗内 gen2/gen3 依序回退；窗外恒
 * gen1。只读判定（existsSync），不建目录不写盘——写面恒走 getAutoMemPath。
 * now 参=时钟注入面。
 */
export function resolveAutoMemReadDir(
  projectRoot?: string,
  now: number = Date.now(),
): string {
  const override = getAutoMemPathOverride() ?? getAutoMemPathSetting()
  if (override) {
    return override
  }
  const root = projectRoot ?? getProjectRoot()
  const projectsDir = join(getMemoryBaseDir(), 'projects')
  const dirOf = (dirName: string): string =>
    (join(projectsDir, dirName, AUTO_MEM_DIRNAME) + sep).normalize('NFC')
  const current = dirOf(projectKeyDirName(getAutoMemBase(root)))
  if (existsSync(current)) {
    return current
  }
  if (!autoMemMigrationWindowOpen(now)) {
    return current
  }
  // 有界三代（禁递归）：gen2 → gen3
  for (const dirName of [projectKeyDirName(root), sanitizePath(root)]) {
    const dir = dirOf(dirName)
    if (existsSync(dir)) {
      return dir
    }
  }
  return current
}

/**
 * entrypoint（MEMORY.md）内容读径 = 读回退目录直下（迁移面①内容注入接线
 * 点：memoryFiles.ts 用户上下文注入面）。注意与 getAutoMemEntrypoint
 * （提示文本/写面，恒新键）分立。
 */
export function getAutoMemEntrypointReadPath(
  projectRoot?: string,
  now: number = Date.now(),
): string {
  return resolveAutoMemReadDir(projectRoot, now) + AUTO_MEM_ENTRYPOINT_NAME
}


/**
 * Returns the auto-memory entrypoint (MEMORY.md inside the auto-memory dir).
 * Follows the same resolution order as getAutoMemPath().
 */
export function getAutoMemEntrypoint(): string {
  return join(getAutoMemPath(), AUTO_MEM_ENTRYPOINT_NAME)
}

/**
 * Check if an absolute path is within the auto-memory directory.
 *
 * When ATLAS_COWORK_MEMORY_PATH_OVERRIDE is set, this matches against the
 * env-var override directory. Note that a true return here does NOT imply
 * write permission in that case — the filesystem.ts write carve-out is gated
 * on !hasAutoMemPathOverride() (it exists to bypass DANGEROUS_DIRECTORIES).
 *
 * The settings.json autoMemoryDirectory DOES get the write carve-out: it's the
 * user's explicit choice from a trusted settings source (projectSettings is
 * excluded — see getAutoMemPathSetting), and hasAutoMemPathOverride() remains
 * false for it.
 */
export function isAutoMemPath(absolutePath: string): boolean {
  // SECURITY: Normalize to prevent path traversal bypasses via .. segments
  const normalizedPath = normalize(absolutePath)
  return normalizedPath.startsWith(getAutoMemPath())
}

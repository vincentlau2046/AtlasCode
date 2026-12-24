/**
 * memory 路径解析 — 从旧仓 memdir/paths.ts 收进域内
 *
 * charter L3 memory 自治 + DEP-3：以下外部依赖全部断开——
 *   • growthbook（getFeatureValue_CACHED_MAY_BE_STALE）→ Port 8 FeatureConfigPort，
 *     B 波未接线：isExtractModeActive() 桩返 false（TODO: Port 8 注入后接真实实验门控）。
 *   • settings（getInitialSettings/getSettingsForSource）→ settings port，
 *     B 波未接线：getAutoMemPathSetting() 桩返 undefined，isAutoMemoryEnabled() 的
 *     settings.autoMemoryEnabled 分支跳过（TODO: settings port 接线后恢复）。
 *   • bootstrap/state（getProjectRoot/getIsNonInteractiveSession）→ 改为 projectRoot
 *     参数（默认 process.cwd()），无隐藏 bootstrap 依赖。
 *   • utils/git（findCanonicalGitRoot）→ 卡 2 已接线（engine/worktree/git，
 *     CT2 realpath 形）：getAutoMemBase 返 canonical git root（worktree/别名
 *     入站共享记忆目录，anthropics/claude-code#24382）。
 *   • lodash-es/memoize → 域本地 memoize（键 projectRoot）。
 *
 * env 优先级链（isAutoMemoryEnabled）：
 *   1. ATLAS_DISABLE_AUTO_MEMORY（1/true→OFF，0/false→ON）
 *   2. ATLAS_SIMPLE（--bare）→ OFF
 *   3. ATLAS_REMOTE 且无 ATLAS_REMOTE_MEMORY_DIR → OFF
 *   4. settings.autoMemoryEnabled（B 波未接线，跳过）
 *   5. 默认 ON
 */
import { existsSync } from 'fs'
import { homedir } from 'os'
import { isAbsolute, join, normalize, sep } from 'path'

import { isEnvDefinedFalsy, isEnvTruthy, projectKeyDirName, sanitizePath } from '../shared'
import { findCanonicalGitRoot } from '../engine/worktree/git.js'
import { getAtlasConfigHomeDir } from './envUtils'

const AUTO_MEM_DIRNAME = 'memory'
const AUTO_MEM_ENTRYPOINT_NAME = 'MEMORY.md'

// ---------------------------------------------------------------------------
// 域本地 memoize（替代 lodash-es/memoize，键 projectRoot）
// ---------------------------------------------------------------------------

function memoizeOnProjectRoot<T>(fn: (projectRoot: string) => T): (projectRoot?: string) => T {
  let cachedKey: string | undefined
  let cachedVal: T | undefined
  return (projectRoot?: string) => {
    const key = projectRoot ?? process.cwd()
    if (key === cachedKey && cachedVal !== undefined) {
      return cachedVal
    }
    cachedKey = key
    cachedVal = fn(key)
    return cachedVal
  }
}

// ---------------------------------------------------------------------------
// 启用门控
// ---------------------------------------------------------------------------

/**
 * auto-memory 是否启用（memdir / agent memory / past session search）。
 * 默认启用。优先级链见模块头注。
 */
export function isAutoMemoryEnabled(): boolean {
  const envVal = process.env.ATLAS_DISABLE_AUTO_MEMORY
  if (isEnvTruthy(envVal)) {
    return false
  }
  if (isEnvDefinedFalsy(envVal)) {
    return true
  }
  // --bare / SIMPLE：关掉 extractMemories / autoDream / /remember / team sync
  if (isEnvTruthy(process.env.ATLAS_SIMPLE)) {
    return false
  }
  if (
    isEnvTruthy(process.env.ATLAS_REMOTE) &&
    !process.env.ATLAS_REMOTE_MEMORY_DIR
  ) {
    return false
  }
  // TODO: settings port 接线后恢复 settings.autoMemoryEnabled 分支
  return true
}

/**
 * extract-memories 后台代理是否本会话运行。
 *
 * B 波：growthbook 未接线（Port 8 FeatureConfigPort），桩返 false。
 * TODO: Port 8 注入后接 atlas_passport_quail / atlas_slate_thimble 实验门控。
 */
export function isExtractModeActive(): boolean {
  return false
}

// ---------------------------------------------------------------------------
// 基础目录
// ---------------------------------------------------------------------------

/**
 * 持久记忆存储基目录。
 *   1. ATLAS_REMOTE_MEMORY_DIR env（CCR 显式覆盖）
 *   2. ~/.atlas（默认配置主目录）
 */
export function getMemoryBaseDir(): string {
  if (process.env.ATLAS_REMOTE_MEMORY_DIR) {
    return process.env.ATLAS_REMOTE_MEMORY_DIR
  }
  return getAtlasConfigHomeDir()
}

// ---------------------------------------------------------------------------
// 路径安全校验
// ---------------------------------------------------------------------------

/**
 * 归一化并校验候选 auto-memory 目录路径。
 *
 * SECURITY：拒绝作为读白名单根有危险的路径——
 *   - 相对（!isAbsolute）："../foo" 会按 CWD 解释
 *   - 根/近根（length < 3）：" "/"  /a"
 *   - Windows 盘根（C: 正则）
 *   - UNC（\\server\share）：网络路径，不透明信任边界
 *   - null 字节：syscall 截断
 *
 * 返回带恰好一个尾分隔符的归一化路径，未设/空/拒绝则 undefined。
 */
export function validateMemoryPath(
  raw: string | undefined,
  expandTilde: boolean,
): string | undefined {
  if (!raw) {
    return undefined
  }
  let candidate = raw
  if (
    expandTilde &&
    (candidate.startsWith('~/') || candidate.startsWith('~\\'))
  ) {
    const rest = candidate.slice(2)
    const restNorm = normalize(rest || '.')
    if (restNorm === '.' || restNorm === '..') {
      return undefined
    }
    candidate = join(homedir(), rest)
  }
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
 * ATLAS_COWORK_MEMORY_PATH_OVERRIDE 的直接覆盖（不展开 ~）。
 * Cowork 用它把记忆重定向到空间级挂载。
 */
export function getCoworkMemoryPathOverride(): string | undefined {
  return validateMemoryPath(
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE,
    false,
  )
}

/** ATLAS_COWORK_MEMORY_PATH_OVERRIDE 是否设了有效覆盖。 */
export function hasAutoMemPathOverride(): boolean {
  return getCoworkMemoryPathOverride() !== undefined
}

/**
 * settings.json 的 autoMemoryDirectory 覆盖。
 *
 * B 波：settings port 未接线，桩返 undefined。
 * TODO: settings port 接线后恢复 policy/local/user 源读取（projectSettings 出于安全排除）。
 */
function getAutoMemPathSetting(): string | undefined {
  return undefined
}

// ---------------------------------------------------------------------------
// auto-memory 目录
// ---------------------------------------------------------------------------

/**
 * 返回 auto-memory 目录基（用于键目录名推导的项目根）。
 *
 * 卡 2（@cbb5d653）：canonical git root 履行（paths.ts:192 TODO 销项）——
 * findCanonicalGitRoot（CT2 realpath 形）使同仓所有 worktree/别名入站共享
 * 一个记忆目录（anthropics/claude-code#24382）；git 缺失回落 projectRoot。
 * 迁移面②：三代读链兜存量（resolveAutoMemReadDir）。
 */
function getAutoMemBase(projectRoot: string): string {
  return findCanonicalGitRoot(projectRoot) ?? projectRoot
}

/**
 * auto-memory 目录路径。优先级：
 *   1. ATLAS_COWORK_MEMORY_PATH_OVERRIDE env（Cowork 全路径覆盖）
 *   2. settings.json autoMemoryDirectory（B 波未接线）
 *   3. <memoryBase>/projects/<sanitized-project-root>/memory/
 *
 * memoizeOnProjectRoot：渲染路径调用者（collapseReadSearchGroups → isAutoManagedMemoryFile）
 * 每个 tool-use 消息触发；miss 成本是 settings × 4。键 projectRoot，测试改 mock 后重算。
 */
export const getAutoMemPath = memoizeOnProjectRoot(
  (projectRoot: string): string => {
    const override = getCoworkMemoryPathOverride() ?? getAutoMemPathSetting()
    if (override) {
      return override
    }
    const projectsDir = join(getMemoryBaseDir(), 'projects')
    return (
      join(projectsDir, projectKeyDirName(getAutoMemBase(projectRoot)), AUTO_MEM_DIRNAME) + sep
    ).normalize('NFC')
  },
)

// ---------------------------------------------------------------------------
// 迁移面①（存储键单射化卡 1，工单 @cbb5d653）：lossy 碰撞面惰性重键 +
// 过渡读回退。旧目录孤儿化保留只读（禁批量迁移/禁清理——诊断≠清理授权）。
// ---------------------------------------------------------------------------

/** 过渡窗常数（裁定②：30 天；文档钉=本注记 + 工单 §5②）。 */
export const AUTO_MEM_MIGRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

/**
 * 链级窗锚 = 最新卡发布时刻（工单登记 1：链级窗以最新卡发布为锚——卡 2
 * 发布刷新全链回退有效期，lossy 末链承卡 2 锚=用户利益最大化）。时钟/版本
 * 注入隔离：消费与测试以 now 参显式注入，不读全局可变态。
 */
export const AUTO_MEM_MIGRATION_ANCHOR_MS = Date.parse('2026-12-26T00:00:00Z')

export function autoMemMigrationWindowOpen(now: number = Date.now()): boolean {
  return now - AUTO_MEM_MIGRATION_ANCHOR_MS < AUTO_MEM_MIGRATION_WINDOW_MS
}

/**
 * 旧 lossy 键目录名（三代链 gen3 = 0.1.179 前在役形 [字面+lossy]，含超长
 * 哈希后缀分支——回退读必须逐字节复现旧形才能命中存量目录）。字面
 * projectRoot（非 canonical——canonical 面是卡 2 才引入的键源）。
 */
export function getAutoMemLegacyDirName(projectRoot: string): string {
  return sanitizePath(projectRoot)
}

function getAutoMemProjectsDir(): string {
  return join(getMemoryBaseDir(), 'projects')
}

/**
 * 过渡读回退（迁移面①②，副作用零）——三代读链（newest-first，链长=3
 * 有界禁递归，写恒当前键）：
 *   gen1 [canonical+单射] = projectKeyDirName(findCanonicalGitRoot(root))（卡 2 当前写键）
 *   gen2 [字面+单射]      = projectKeyDirName(root)（卡 1 era）
 *   gen3 [字面+lossy]     = sanitizePath(root)（0.1.179 前）
 * 链级窗以最新卡发布为锚（窗组合语义）：窗内 gen2/gen3 依序回退（lossy
 * 末链承卡 2 锚在证=窗组合腿）；窗外恒 gen1。只读判定（existsSync），不建
 * 目录不写盘——写面恒走 getAutoMemPath（新键自建=惰性重键）。now 参=时钟
 * 注入面。
 */
export function resolveAutoMemReadDir(
  projectRoot?: string,
  now: number = Date.now(),
): string {
  const root = projectRoot ?? process.cwd()
  const override = getCoworkMemoryPathOverride() ?? getAutoMemPathSetting()
  if (override) {
    return override
  }
  const projectsDir = getAutoMemProjectsDir()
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
 * entrypoint（MEMORY.md）内容读径 = 读回退目录直下（迁移面①唯一内容注入
 * 接线点：memoryFiles.ts 用户上下文注入面）。注意与 getAutoMemEntrypoint
 * （提示文本/写面，恒新键）分立。
 */
export function getAutoMemEntrypointReadPath(
  projectRoot?: string,
  now: number = Date.now(),
): string {
  return resolveAutoMemReadDir(projectRoot, now) + AUTO_MEM_ENTRYPOINT_NAME
}

/**
 * auto-memory 入口（auto-memory 目录内的 MEMORY.md）。
 */
export function getAutoMemEntrypoint(projectRoot?: string): string {
  return join(getAutoMemPath(projectRoot), AUTO_MEM_ENTRYPOINT_NAME)
}

/**
 * 绝对路径是否在 auto-memory 目录内。
 *
 * 设了 ATLAS_COWORK_MEMORY_PATH_OVERRIDE 时匹配覆盖目录（此时 true 不意味写权限——
 * filesystem 写豁免门控在 !hasAutoMemPathOverride()）。
 */
export function isAutoMemPath(absolutePath: string, projectRoot?: string): boolean {
  // SECURITY: 归一化防 .. 穿透
  const normalizedPath = normalize(absolutePath)
  return normalizedPath.startsWith(getAutoMemPath(projectRoot))
}

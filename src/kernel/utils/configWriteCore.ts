/* eslint-disable custom-rules/no-sync-fs -- W4 全量 lint 复原（§8.74.21）：legacy-debt 豁免随源文件迁移（TUI saveConfigWithLock 原体即 sync fs；sync→async 改写违行为零改动纪律，W-opt 波再议） */
/* W-0138A W0（0.1.157 候）：saveConfigWithLock 参数化核（落钉 3 审计纪律——TUI 车道函数体逐字保持；
 * CLI 信任命令车道经 deps 注入严格读（parse err → throw → config_corrupted fail-closed）+ 零 auth 守卫。
 * 同核同锁同原子写；pickBy 过滤行为差异（CLI 保留盘面全字段 vs TUI 剥 default 等值字段）随 createDefault 注入面自然出现，零丢失零键漂移。）
 *
 * result 契约：返回 true=已写（'written'）/ false=跳过（'skipped'：no-change 或 auth 守卫触发）；
 * readConfig 抛出即原样上抛（CLI 车道映射 config_corrupted / storage_error，禁在核内吞错重建覆盖）。
 */
import { basename, dirname, join, resolve } from 'path'
import pickBy from 'lodash-es/pickBy.js'
import { logForDebugging } from './debug'
import { getConfigBackupDir } from './configBackup.js'
import { getErrnoCode } from './errors.js'
import { writeFileSyncAndFlush_DEPRECATED } from './fileFlush.js'
import { findCanonicalGitRoot } from './git.js'
import { getFsImplementation } from './fsOperations'
import { normalizePathForConfigKey } from './pathKey.js'
import { jsonStringify } from './slowOperations.js'
import * as lockfile from './lockfile.js'

export type ConfigWriteDeps<A extends object> = {
  file: string
  createDefault: () => A
  mergeFn: (current: A) => A
  /** 锁内重读当前配置。TUI 车道 = getConfig(file, createDefault)；CLI 车道 = 严格读（解析失败 throw）。 */
  readConfig: (file: string) => A
  /** 重读配置丢失 auth 时返回 true 拒写（GH #3117）。TUI = wouldLoseAuthState；CLI = () => false。 */
  authLossGuard?: (current: A) => boolean
  /** 陈写检查基线（仅全局 config 车道注入；undefined = 跳过陈写检查）。 */
  staleCheckStats?: { mtime: number; size: number } | null
  /** 写成功后回调（TUI globalConfigWriteCount++ 计数）。 */
  onWritten?: () => void
}

export function writeConfigWithLockCore<A extends object>(
  deps: ConfigWriteDeps<A>,
): boolean {
  const {
    file,
    createDefault,
    mergeFn,
    readConfig,
    authLossGuard,
    staleCheckStats,
    onWritten,
  } = deps
  const defaultConfig = createDefault()
  const dir = dirname(file)
  const fs = getFsImplementation()

  // Ensure directory exists (mkdirSync is already recursive in FsOperation)
  fs.mkdirSync(dir)

  let release
  try {
    const lockFilePath = `${file}.lock`
    const startTime = Date.now()
    release = lockfile.lockSync(file, {
      lockfilePath: lockFilePath,
      onCompromised: err => {
        // Default onCompromised throws from a setTimeout callback, which
        // becomes an unhandled exception. Log instead -- the lock being
        // stolen (e.g. after a 10s event-loop stall) is recoverable.
        logForDebugging(`Config lock compromised: ${err}`, { level: 'error' })
      },
    })
    const lockTime = Date.now() - startTime
    if (lockTime > 100) {
      logForDebugging(
        'Lock acquisition took longer than expected - another Atlas instance may be running',
      )
    }

    // Check for stale write - file changed since we last read it
    // Only check for global config file since lastReadFileStats tracks that specific file
    if (staleCheckStats) {
      try {
        const currentStats = fs.statSync(file)
        if (
          currentStats.mtimeMs !== staleCheckStats.mtime ||
          currentStats.size !== staleCheckStats.size
        ) {
        }
      } catch (e) {
        const code = getErrnoCode(e)
        if (code !== 'ENOENT') {
          throw e
        }
        // File doesn't exist yet, no stale check needed
      }
    }

    // Re-read the current config to get latest state. If the file is
    // momentarily corrupted (concurrent writes, kill-during-write), this
    // returns defaults -- we must not write those back over good config.
    const currentConfig = readConfig(file)
    if (authLossGuard && authLossGuard(currentConfig)) {
      logForDebugging(
        'saveConfigWithLock: re-read config is missing auth that cache has; refusing to write to avoid wiping ~/getConfigDirNameForProject().json. See GH #3117.',
        { level: 'error' },
      )
      return false
    }

    // Apply the merge function to get the updated config
    const mergedConfig = mergeFn(currentConfig)

    // Skip write if no changes (same reference returned)
    if (mergedConfig === currentConfig) {
      return false
    }

    // Filter out any values that match the defaults
    const filteredConfig = pickBy(
      mergedConfig,
      (value, key) =>
        jsonStringify(value) !== jsonStringify(defaultConfig[key as keyof A]),
    )

    // Create timestamped backup of existing config before writing
    // We keep multiple backups to prevent data loss if a reset/corrupted config
    // overwrites a good backup. Backups are stored in ~/getConfigDirName()/backups/ to
    // keep the home directory clean.
    try {
      const fileBase = basename(file)
      const backupDir = getConfigBackupDir()

      // Ensure backup directory exists
      try {
        fs.mkdirSync(backupDir)
      } catch (mkdirErr) {
        const mkdirCode = getErrnoCode(mkdirErr)
        if (mkdirCode !== 'EEXIST') {
          throw mkdirErr
        }
      }

      // Check existing backups first -- skip creating a new one if a recent
      // backup already exists. During startup, many saveGlobalConfig calls fire
      // within milliseconds of each other; without this check, each call
      // creates a new backup file that accumulates on disk.
      const MIN_BACKUP_INTERVAL_MS = 60_000
      const existingBackups = fs
        .readdirStringSync(backupDir)
        .filter(f => f.startsWith(`${fileBase}.backup.`))
        .sort()
        .reverse() // Most recent first (timestamps sort lexicographically)

      const mostRecentBackup = existingBackups[0]
      const mostRecentTimestamp = mostRecentBackup
        ? Number(mostRecentBackup.split('.backup.').pop())
        : 0
      const shouldCreateBackup =
        Number.isNaN(mostRecentTimestamp) ||
        Date.now() - mostRecentTimestamp >= MIN_BACKUP_INTERVAL_MS

      if (shouldCreateBackup) {
        const backupPath = join(backupDir, `${fileBase}.backup.${Date.now()}`)
        fs.copyFileSync(file, backupPath)
      }

      // Clean up old backups, keeping only the 5 most recent
      const MAX_BACKUPS = 5
      // Re-read if we just created one; otherwise reuse the list
      const backupsForCleanup = shouldCreateBackup
        ? fs
            .readdirStringSync(backupDir)
            .filter(f => f.startsWith(`${fileBase}.backup.`))
            .sort()
            .reverse()
        : existingBackups

      for (const oldBackup of backupsForCleanup.slice(MAX_BACKUPS)) {
        try {
          fs.unlinkSync(join(backupDir, oldBackup))
        } catch {
          // Ignore cleanup errors
        }
      }
    } catch (e) {
      const code = getErrnoCode(e)
      if (code !== 'ENOENT') {
        logForDebugging(`Failed to backup config: ${e}`, {
          level: 'error',
        })
      }
      // No file to backup or backup failed, continue with write
    }

    // Write config file with secure permissions - mode only applies to new files
    writeFileSyncAndFlush_DEPRECATED(
      file,
      jsonStringify(filteredConfig, null, 2),
      {
        encoding: 'utf-8',
        mode: 0o600,
      },
    )
    onWritten?.()
    return true
  } finally {
    if (release) {
      release()
    }
  }
}

/**
 * W-0138A W0 键同源收敛（落钉 2）：项目配置键解析 = findCanonicalGitRoot → normalizePathForConfigKey；
 * git 缺失回落 resolve(cwd)。与 memoized getProjectPathForConfig body 逐字同语义——
 * 调用方参数化直调 cwd（禁复用 memoized 实例：--cwd 被吞/跨调用污染陷阱）。
 */
export function resolveProjectConfigKey(cwd: string): string {
  const gitRoot = findCanonicalGitRoot(cwd)

  if (gitRoot) {
    // Normalize for consistent JSON keys (forward slashes on all platforms)
    // This ensures paths like C:\Users\... and C:/Users/... map to the same key
    return normalizePathForConfigKey(gitRoot)
  }

  // Not in a git repo
  return normalizePathForConfigKey(resolve(cwd))
}

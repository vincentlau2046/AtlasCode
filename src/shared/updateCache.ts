/**
 * update-check 磁盘缓存 port（W-ISS-B 格 2 自 tui/utils/updateCheck.ts 提升
 * 至 shared——cli bin 面 updateHandler 回写与 tui nudge 读面共用同一 port；
 * cli 域边界禁入 tui/kernel，shared = 唯一两域共同叶子）。
 *
 * ~/.atlas/update-check.json 写方 = 本 port；读方 = tui statusline nudge
 * （updateStore.ts resolveLatestVersion cache-first 24h TTL）+ cli update
 * 回写（W-ISS-B 格 2：--check live 成功后 / npm 通道升级成功后）。
 *
 * 去漂移挂账：resolveAtlasConfigHomeDir 与 kernel/utils/envUtils
 * getAtlasConfigHomeDir 同形（ATLAS_CONFIG_DIR ?? join(homedir(),
 * getConfigDirName()) + NFC normalize；getConfigDirName 单源 =
 * shared/configDir，kernel 侧经 re-export 同源）。非 memoize（低频路径，
 * 读 env 每次取活值）；三行 join 公式复制的去漂移归后续波
 * （identity.ts UA 版本 walk 同款先例）。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { getConfigDirName } from './configDir.js'

/** 与 kernel/utils/envUtils getAtlasConfigHomeDir 同形（见头注去漂移挂账）。 */
function resolveAtlasConfigHomeDir(): string {
  return (
    process.env.ATLAS_CONFIG_DIR ?? join(homedir(), getConfigDirName())
  ).normalize('NFC')
}

/** 缓存条目（磁盘 JSON 形状；latest=null 表检查失败，亦缓存以免失败态反复打网）。 */
export interface UpdateCacheEntry {
  latest: string | null
  checkedAtMs: number
}

/** 缓存 port——抽象磁盘读写，测试注内存 fake（unit 无真盘）。 */
export interface UpdateCachePort {
  read(): Promise<UpdateCacheEntry | null>
  write(entry: UpdateCacheEntry): Promise<void>
}

/** 24h 磁盘缓存（低频版本检查，避免每次启动打 registry；B-1 缓存过期语义可测）。 */
export const UPDATE_CHECK_CACHE_TTL_MS = 24 * 60 * 60 * 1000

/** 缓存文件路径（~/.atlas/update-check.json；dir 注入供测试/非常规 home）。 */
export function getUpdateCachePath(dir?: string): string {
  const root = dir ?? resolveAtlasConfigHomeDir()
  return join(root, 'update-check.json')
}

/** 缓存新鲜判定（纯函数；B-1 缓存过期语义：now- checkedAtMs < TTL 才用缓存）。 */
export function isUpdateCacheFresh(
  checkedAtMs: number,
  nowMs: number,
  ttlMs: number = UPDATE_CHECK_CACHE_TTL_MS,
): boolean {
  return nowMs - checkedAtMs < ttlMs
}

/** 真盘缓存 port（fs/promises 异步，autoUpdater.ts 同源 idiom；读/写失败 = 静默不阻塞）。 */
export function createDiskUpdateCache(dir?: string): UpdateCachePort {
  return {
    async read(): Promise<UpdateCacheEntry | null> {
      try {
        const raw = await readFile(getUpdateCachePath(dir), 'utf8')
        const parsed = JSON.parse(raw) as Partial<UpdateCacheEntry>
        if (
          (parsed.latest === null || typeof parsed.latest === 'string') &&
          typeof parsed.checkedAtMs === 'number'
        ) {
          return { latest: parsed.latest, checkedAtMs: parsed.checkedAtMs }
        }
        return null
      } catch {
        return null
      }
    },
    async write(entry: UpdateCacheEntry): Promise<void> {
      try {
        const root = dir ?? resolveAtlasConfigHomeDir()
        await mkdir(root, { recursive: true })
        await writeFile(getUpdateCachePath(dir), JSON.stringify(entry), 'utf8')
      } catch {
        // 缓存写失败 = 静默（不阻塞 session）
      }
    },
  }
}

/** 缺省真盘缓存 port（~/.atlas）。 */
export const diskUpdateCache: UpdateCachePort = createDiskUpdateCache()

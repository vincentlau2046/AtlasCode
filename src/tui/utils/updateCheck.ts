/**
 * 0.1.71 块 B（用户主诉②「自动升级未实现」）——版本检查 / nudge / opt-in 核心。
 *
 * 三件（工单 §2）：
 *  - B-1 版本检查：当前版本 vs npm latest（`npm view` 固定 registry + **24h 磁盘
 *    缓存** + timeout + 检查失败**静默**永不阻塞 session + `ATLAS_UPDATE_CHECK`
 *    env 覆盖 registry〔gate/沙箱可测面〕）；新版 → nudge「新版本 X 可用（当前 Y）」。
 *  - B-2 升级命令行（提示模式，默认）：nudge 携带可复制升级命令
 *    `npm install -g <安装根派生包名> --registry https://registry.npmjs.org`
 *    （registry 恒 npmjs = 0.1.43 npmmirror CN 只读坑教训固化；0.1.171 起
 *    派生名 = @atlaswork/atlascode 单组织）。
 *  - B-3 opt-in 自动升级（零默认行为）：`ATLAS_AUTO_UPDATE=1`（env）或
 *    `settings.autoUpdate` → 才后台自动装；**默认（未设）= 仅提示**（恒等锚）。
 *
 * 判别单测可测性（unit 层纪律：无网络/无真盘/无 PTY）：nudge 文案 / opt-in 门 /
 * semver 比较 / 缓存新鲜度 = 纯函数；缓存与 `npm view` 皆经**可注入 seam**
 * （cache port + fetchLatest）——测试注内存 fake cache + fake fetch，零网络/零真盘。
 */
import { homedir } from 'node:os'
import { execFileNoThrowWithCwd } from '../../kernel/utils/execFileNoThrow.js'
import { isEnvTruthy } from '../../kernel/utils/envUtils.js'
import { gt } from '../../kernel/utils/semver.js'
import {
  PACKAGE_NAME,
  UPDATE_CHECK_CACHE_TTL_MS,
  diskUpdateCache,
  isUpdateCacheFresh,
  resolveInstallRootPackage,
  type UpdateCacheEntry,
  type UpdateCachePort,
} from '../../shared/index.js'

// W-ISS-B 格 2：缓存 port 族提升至 shared/updateCache（cli bin 面 updateHandler
// 回写与 tui nudge 读面共用同一 port；域边界 cli 禁入 tui/kernel，shared = 唯一
// 共同叶子）——此处 re-export 保面（既有消费方 updateStore/tests 零 diff）。
export {
  createDiskUpdateCache,
  diskUpdateCache,
  getUpdateCachePath,
  isUpdateCacheFresh,
  UPDATE_CHECK_CACHE_TTL_MS,
  type UpdateCacheEntry,
  type UpdateCachePort,
} from '../../shared/updateCache.js'

/** registry 恒 npmjs（0.1.43 npmmirror CN 只读坑教训固化；B-2 命令行 registry 段必在场）。 */
export const UPDATE_NPM_REGISTRY = 'https://registry.npmjs.org'
/**
 * 包 spec（W-ISS-B 格 1，issue #7①：安装根 package.json name 自识别派生——
 * 与 cli bin 面 updateHandler 同源 walk（shared/installRoot）；解析失败回落
 * identity PACKAGE_NAME（dev/异常态保守回落，行为面显文）。
 * W44-CS §5-④（0.1.171 候）：单组织发布——@atlaswork 唯一通道（镜像纪律
 * 废止）。两代安装源 update 语义：≤0.1.170 的 @atlasharness 安装 = 终版，
 * 其 update 查 @atlasharness latest 恒无更新（正确终态，零迁移动作）；
 * 0.1.171+ 安装查 @atlaswork 自然续链。in-place 派生语义零特判不变。
 * 与 MACRO.PACKAGE_URL 同源（tui/main.tsx polyfill 即取本常量）。
 */
export const UPDATE_PKG_SPEC =
  resolveInstallRootPackage()?.name ?? PACKAGE_NAME
/** 版本检查超时（ms）——有界，永不阻塞 session（B-1 检查失败静默面）。 */
const UPDATE_CHECK_TIMEOUT_MS = 5_000

/**
 * B-2：可复制升级命令行（提示模式）。registry 段（`--registry https://registry.npmjs.org`）
 * 必在场（字符串级判别锚）。
 */
export function buildUpdateUpgradeCommand(): string {
  return `npm install -g ${UPDATE_PKG_SPEC} --registry ${UPDATE_NPM_REGISTRY}`
}

/**
 * B-1 + B-2：nudge 文案（纯函数）。
 *  - latest 更新于 current（gt）→ 「新版本 ${latest} 可用（当前 ${current}）· <升级命令>」。
 *  - 同版本 / 检查失败（latest=null）/ current 缺失 → null（nudge 缺席，恒等锚）。
 */
export function getUpdateNudgeText(
  current: string,
  latest: string | null,
): string | null {
  if (!latest || !current) return null
  if (!gt(latest, current)) return null
  return `新版本 ${latest} 可用（当前 ${current}）· ${buildUpdateUpgradeCommand()}`
}

/**
 * B-3：opt-in 自动升级门（纯函数，零默认行为）。
 * `ATLAS_AUTO_UPDATE=1`（env，isEnvTruthy 五态：未设/1/true→开，0/false→关）或
 * `settings.autoUpdate === true` → true；**默认（均未设）= false（仅提示模式）**。
 */
export function isAutoUpdateOptedIn(
  env: NodeJS.ProcessEnv = process.env,
  settings?: { autoUpdate?: boolean },
): boolean {
  if (isEnvTruthy(env?.ATLAS_AUTO_UPDATE)) return true
  return settings?.autoUpdate === true
}

// ── 缓存 port：族本体已提升 shared/updateCache（见顶部 re-export）──────────

/**
 * B-1：解析 latest 版本（缓存优先 + 过期重查 + 失败静默）。
 *  - 缓存新鲜（< 24h）→ 直接用缓存（不 fetch，fromCache=true）。
 *  - 缓存过期/缺失 → fetchLatest（可注入；缺省 = 固定 registry `npm view`）→ 写缓存。
 *  - fetch 失败 → latest=null（fromCache=false），静默（nudge 缺席）。
 * 全可注入（fetchLatest/cache/nowMs）→ unit 判别单测零网络/零真盘。
 */
export async function resolveLatestVersion(opts: {
  fetchLatest?: () => Promise<string | null>
  cache?: UpdateCachePort
  nowMs?: number
} = {}): Promise<{ latest: string | null; fromCache: boolean }> {
  const now = opts.nowMs ?? Date.now()
  const cache = opts.cache ?? diskUpdateCache
  const cached = await cache.read()
  if (cached && isUpdateCacheFresh(cached.checkedAtMs, now)) {
    return { latest: cached.latest, fromCache: true }
  }
  let latest: string | null
  try {
    latest = await (opts.fetchLatest ?? defaultFetchLatest)()
  } catch {
    // 0.1.71 修波 r2（D-2，gate r-20261015-gate-071-r2）：fetch 层抛异常面
    // （execa TypeError / spawn 失败族）→ latest=null 负缓存 + 静默（nudge
    // 缺席），与 fetch 返回 null 面同形（失败态 < 24h 不反复打网）。
    latest = null
  }
  await cache.write({ latest, checkedAtMs: now })
  return { latest, fromCache: false }
}

/**
 * 缺省 fetch：`npm view <pkg> version --registry <registry>`（registry 恒 npmjs，
 * `ATLAS_UPDATE_CHECK` env 覆盖〔gate/沙箱可测面〕；homedir 运行免项目级 .npmrc
 * 恶意重定向，对齐 autoUpdater 安全裁断；5s 有界超时）。失败 = null（静默）。
 */
async function defaultFetchLatest(): Promise<string | null> {
  const registry = process.env.ATLAS_UPDATE_CHECK || UPDATE_NPM_REGISTRY
  const result = await execFileNoThrowWithCwd(
    'npm',
    ['view', UPDATE_PKG_SPEC, 'version', '--registry', registry],
    { abortSignal: AbortSignal.timeout(UPDATE_CHECK_TIMEOUT_MS), cwd: homedir() },
  )
  if (result.code !== 0) return null
  const v = result.stdout.trim()
  return v ? v : null
}

/**
 * 安装根自识别（W-ISS-B 格 1，issue #7①：TUI 面更新目标名单源化）。
 *
 * 自 process.argv[1] realpath 向上找「含 name 的最近 package.json」= 包根。
 * 零硬编码包名（self-identifying）——@atlasharness / @atlaswork 双 org 镜像
 * 纪律（同 tgz 仅 package.json name 行异）下，安装哪个 org 即派生哪个 org
 * 的更新目标名（in-place 语义），零特判零分支。
 *
 * 同源谱系（同为 argv[1] 上行 walk，去漂移归后续波——identity.ts 头注先例）：
 *   - engine/session/paths.ts getVersion（版本段）
 *   - shared/identity.ts buildUserAgent 版本段（模块级同步 IIFE）
 *   - cli/parse.ts resolveCliVersion
 *   - 原 cli/handlers/update.ts resolvePackageRoot（本函数同形提升至此，
 *     cli bin 面 + tui 面两车道共用单源）
 */
/* eslint-disable custom-rules/no-sync-fs -- W-ISS-B 格 1：resolveInstallRootPackage
 * 必须同步（UPDATE_PKG_SPEC / MACRO.PACKAGE_URL 模块加载期派生，async 化破坏
 * 求值序不变量——工单格 1 守恒条款；W4 豁免登记纪律，owner = W-ISS-B 波） */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'

export interface InstallRootPackage {
  root: string
  name: string
  version: string
}

/**
 * 解析安装根包（root/name/version；版本缺省 'unknown'）。
 * 定位失败（argv[1] 所在树无 package.json 祖先）→ null——调用方回落
 * identity PACKAGE_NAME（dev/异常态保守回落，行为面显文）。
 */
export function resolveInstallRootPackage(): InstallRootPackage | null {
  let current: string
  try {
    current = dirname(realpathSync(process.argv[1] ?? ''))
  } catch {
    return null
  }
  for (let dir = current; ; dir = dirname(dir)) {
    const pkgPath = join(dir, 'package.json')
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
          name?: string
          version?: string
        }
        if (typeof pkg.name === 'string' && pkg.name.length > 0) {
          return {
            root: dir,
            name: pkg.name,
            version: typeof pkg.version === 'string' ? pkg.version : 'unknown',
          }
        }
      } catch {
        // 不可解析 package.json —— 继续向上找
      }
    }
    if (dir === dirname(dir)) break // 到文件系统根
  }
  return null
}

/* eslint-disable custom-rules/no-sync-fs -- W-0138 第二卡（0.1.160 候）：同键判定 realpath 同步判别核——trust 写核锁内 mergeFn 为同步车道（writeConfigWithLockCore mergeFn 禁 async），sync realpath 为唯一可行形（kernel legacy-debt 豁免先例同型，头注 owner 登记） */
/**
 * configKeyMatch — 全局 config projects 键「同键判定」共享 helper（kernel
 * seam 单源；W-0138A 键同源链同域——normalizePathForConfigKey /
 * resolveProjectConfigKey 邻位；SDD-lite v1.1 @a684618c §1.2）。
 *
 * 消费面：engine trust CLI status/grant/revoke 读侧命中判定（三处共用本
 * helper，禁各写一份——SDD §1.2 单源纪律）。查询键 canonical 化
 *（resolveProjectConfigKey，git root 归并）为语义分立的另一面——本 helper
 * 零触碰该面（落钉：两语义分立不合并）。
 *
 * 判定形（落钉 1 对称化）：
 *   realpath(持久化键) === realpath(查询键)
 * 查询键已 canonical 时第二次 realpath 幂等零成本（findCanonicalGitRoot =
 * git root 归并非路径 realpath，对称比较消残留环境差）。
 *
 * 命中确定性（落钉 1 多命中规则）：
 *   1. 精确串匹配优先（projects[queryKey] 在场即命中）；
 *   2. realpath 等价次之；多等价命中（双形记录并存、状态可能分叉）→
 *      字典序最小键（Ruling 1——禁遍历序依赖，Object.keys 序依插入序，
 *      平台/时序不稳定，不可作判定源）。
 *
 * fail-closed 边缘（SDD §2）：realpath throw（悬空 symlink/已消失目录/
 * 无权限祖先）→ 该键不参与同键判定（视同未命中）——零新错误值；查询键
 * 不可 realpath → 等价判定整面不可用，仅精确串匹配可用（既有记录精确键
 * 形命中不受累）。
 */
import { realpathSync } from 'fs'
import { normalizePathForConfigKey } from './pathKey.js'

/**
 * projects 键枚举同键判定：返回命中记录的持久化键原形（继承/回显面用
 * 原形——wire 形逐字不变），无命中 → null。
 */
export function findMatchingConfigKey<T>(
  projects: Record<string, T>,
  queryKey: string,
): string | null {
  // 精确串匹配优先（落钉 1 规则 1——O(1)，canonical 环境零 realpath 开销）。
  if (projects[queryKey] !== undefined) return queryKey
  let queryReal: string
  try {
    queryReal = normalizePathForConfigKey(realpathSync(queryKey))
  } catch {
    // 查询键不可 realpath → 等价判定不可用（fail-closed，仅精确匹配面）。
    return null
  }
  const candidates: string[] = []
  for (const key of Object.keys(projects)) {
    try {
      if (normalizePathForConfigKey(realpathSync(key)) === queryReal) {
        candidates.push(key)
      }
    } catch {
      // realpath 失败键不参与判定（悬空/消失/权限——SDD §2 fail-closed）。
      continue
    }
  }
  if (candidates.length === 0) return null
  // 多等价命中：字典序最小（Ruling 1——禁遍历序依赖的确定性规则）。
  return candidates.sort()[0]
}

/**
 * 等价面全组枚举（W-0138 第二卡 F1 修形——f4 裁定「收权从严、授权从俭」）：
 * revoke 操作域 = canonical 写键 + 全部 realpath 等价持久化键。realpath
 * 失败键不入组（fail-closed——与读侧命中同构：不可读键不参与等价判定）。
 * canonical 写键恒在组内（revoke 建/置 false 条目语义保留——A-T14 延伸）。
 */
export function findEquivalentConfigKeys<T>(
  projects: Record<string, T>,
  queryKey: string,
): string[] {
  const keys = new Set<string>([queryKey])
  let queryReal: string
  try {
    queryReal = normalizePathForConfigKey(realpathSync(queryKey))
  } catch {
    // 查询键不可 realpath → 等价面不可用（仅 canonical 写键在操作域）。
    return [...keys]
  }
  for (const key of Object.keys(projects)) {
    try {
      if (normalizePathForConfigKey(realpathSync(key)) === queryReal) {
        keys.add(key)
      }
    } catch {
      // realpath 失败键不参与（fail-closed 同构读侧）。
      continue
    }
  }
  return [...keys]
}

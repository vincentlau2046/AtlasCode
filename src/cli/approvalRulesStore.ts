/**
 * approvalRulesStore — Always 持久规则存储 wiring（W-APPROVALRULES-1 W4，
 * 0.1.156 候；cli 域内——permissions 纯核 approvalRules 的真实 fs/lock 注入）。
 *
 * 存储引擎定形（落钉）：单 JSON 文件 `<configHome>/approval-rules.json`
 * （configHome = shared getAtlasConfigHomeDir 同源镜像——ATLAS_CONFIG_DIR ??
 * homedir/getConfigDirName，W1b-ii trust 投影同款 mirror 登记）+
 * proper-lockfile（package.json dependencies 在案——打包验证证据面）对
 * configHome 目录互斥 + tmp+rename 原子写。
 *
 * 读面（list/match）无锁直读（单写者事务写保证原子可见性）；写面
 * （save/revoke）withLock 串行。
 */

import { join } from 'path'
import { homedir } from 'os'
import { getConfigDirName, getFsImplementation } from '../shared'
import {
  saveApprovalRule,
  revokeApprovalRule,
  listApprovalRules,
  matchApprovalRule,
  type ApprovalRuleStore,
  type ApprovalRuleStoreDeps,
  type SavedApprovalRule,
} from '../permissions'

export function getApprovalRulesStorePath(): string {
  const configHome =
    process.env.ATLAS_CONFIG_DIR ?? join(homedir(), getConfigDirName())
  return join(configHome, 'approval-rules.json')
}

function parseStore(raw: string): ApprovalRuleStore {
  const parsed = JSON.parse(raw) as Partial<ApprovalRuleStore>
  if (
    parsed.v !== 1 ||
    typeof parsed.revision !== 'number' ||
    !Array.isArray(parsed.rules)
  ) {
    throw new Error('malformed rule store')
  }
  return { v: 1, revision: parsed.revision, rules: parsed.rules }
}

/** 共享 deps 单例（进程级；第二进程经文件锁互斥——契约 §5「第二进程可调」）。 */
let cachedDeps: ApprovalRuleStoreDeps | undefined

export function getApprovalRuleStoreDeps(): ApprovalRuleStoreDeps {
  if (cachedDeps !== undefined) return cachedDeps
  const fs = getFsImplementation()
  const storePath = getApprovalRulesStorePath()
  const dir = storePath.replace(/[/\\][^/\\]+$/, '')
  cachedDeps = {
    readStore: async () => {
      try {
        const raw = await fs.readFile(storePath, { encoding: 'utf8' })
        return parseStore(raw)
      } catch (e) {
        const code = (e as { code?: string }).code
        if (code === 'ENOENT') return null
        throw e
      }
    },
    writeStore: async (store) => {
      // 原子写：tmp + rename（同目录保证同文件系统）。FsOperations 无
      // async rename 成员——node:fs/promises 直用（async，lint 合规；
      // 登记面：rename face 缺席为 shared FsOperations 加法候选）。
      const fsp = await import('node:fs/promises')
      const tmp = `${storePath}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      await fsp.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8')
      await fsp.rename(tmp, storePath)
    },
    withLock: async <T,>(fn: () => Promise<T>): Promise<T> => {
      // proper-lockfile 对 configHome 目录互斥（package.json dependencies
      // 在案——打包验证证据）。锁失败重试后 → 抛（storage_error 上层映射）。
      const { default: lockfile } = await import('proper-lockfile')
      const release = await lockfile.lock(dir, {
        retries: { retries: 5, minTimeout: 50, maxTimeout: 500 },
      })
      try {
        return await fn()
      } finally {
        await release()
      }
    },
    now: () => new Date(),
  }
  return cachedDeps
}

/** 测试复位（deps 单例重置——注入面）。 */
export function resetApprovalRuleStoreDepsForTests(
  deps: ApprovalRuleStoreDeps | undefined,
): void {
  cachedDeps = deps
}

export {
  saveApprovalRule,
  revokeApprovalRule,
  listApprovalRules,
  matchApprovalRule,
  type ApprovalRuleStore,
  type SavedApprovalRule,
}

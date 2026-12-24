/**
 * messaging 域 — proper-lockfile 访问器（E-7 S-7e d1，§8.50；P1 rider 修形
 * A 换装 2026-12-25）。
 *
 * 旧仓来源（a8af45b）：src/utils/lockfile.ts 43L 随迁（mailbox 写锁面；
 * lock/lockSync/unlock/check 四导出签名逐字）。
 *
 * 随迁 delta 登记（H6 前向接缝，复审勿当遗漏重提）：
 *   - 新仓新增依赖 proper-lockfile@^4.1.2（对齐旧仓版本；bun.lock 已同步）。
 *   - 旧文件 eslint-disable @typescript-eslint/no-require-imports 注释删
 *     （新仓 eslint 配置未启用该规则，unused-disable 隐患规避）。
 *
 * 修形 A 换装裁定（P1 root-cause 定谳，f4 判定单 §九 @e0f7f5d5）：随迁时
 * 曾将旧 `require('proper-lockfile')` 惰性访问器换为
 * `createRequire(import.meta.url)` 动态形（「统一走 Node 正确路径」）——
 * 该形 bun build 无法静态解析、**不内联**：发布 tgz 裸解包布局（无
 * node_modules）下运行时解析 MODULE_NOT_FOUND → engine/tasks 列锁抛 →
 * D6 封闭面吞成 bare storage_error（stderr 空），伪装成引擎败因
 * （0.1.163+ 全版本同缺；npm install 布局依赖树 hoisted 解析照常故健康）。
 * 静态 `import * as` 形 bun 内联 → 裸解包自包含。代价 = 放弃「--help 零
 * 锁成本」惰性优化（graceful-fs monkey-patch ~8ms 进启动路径；proper-
 * lockfile 本就随 kernel 访问器内联在 bundle 内，实增量≈0）。反回归判别
 * 腿 = tests/unit/p1-lockfile-static-import.test.ts L1（源码无
 * createRequire）；gate 伪影腿 = dist 无动态形 + 裸解包复跑 create ✓。
 */

import * as lockfile from 'proper-lockfile'
import type { CheckOptions, LockOptions, UnlockOptions } from 'proper-lockfile'

export function lock(
  file: string,
  options?: LockOptions,
): Promise<() => Promise<void>> {
  return lockfile.lock(file, options)
}

export function lockSync(file: string, options?: LockOptions): () => void {
  return lockfile.lockSync(file, options)
}

export function unlock(file: string, options?: UnlockOptions): Promise<void> {
  return lockfile.unlock(file, options)
}

export function check(file: string, options?: CheckOptions): Promise<boolean> {
  return lockfile.check(file, options)
}

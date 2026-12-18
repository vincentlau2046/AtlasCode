/* eslint-disable custom-rules/no-sync-fs -- W-PROVIDERSETTINGS-1 W2：本模块即同步写事务原语本体（两入口 updateSettingsForSource 同步签名系 53 文件调用面冻结契约，async 化违行为零改动纪律；文件面操作经 getFsImplementation 抽象、fsync 为 best-effort 直 fd——同步原语为设计约束非 legacy 债，gate 判定单披露） */
/**
 * 跨进程 settings 写入事务原语（W-PROVIDERSETTINGS-1，0.1.152 候 W2）。
 *
 * 契约锚：SDD v1.1 §5（跨进程事务与 TUI 互操作）+ 冻结 schema §3（事务红线）
 * + docs/2026-12-18-provider-settings-writer-inventory.md（写者清点单 53 文件，
 * 统一事务收口两入口 updateSettingsForSource——engine :405 与 TUI 副本 :412）。
 *
 * 语义（SDD §5 逐条）：
 *   - 锁目标 = 规范 settings 文件路径（父目录 realpath + basename，覆盖路径
 *     别名），**不锁被 rename 替换的旧 inode**；锁文件 `<file>.lock`（proper-
 *     lockfile 目录锁，真 fs 面）；读/测试命令零锁零临时件（仅写者消费）
 *   - 等待有界（wait budget 缺省 10s；★proper-lockfile 同步 API 不支持
 *     retries——自管重试环，2026-12-18 实测「Cannot use retries with the
 *     sync api」）；异常释放（finally）；陈旧锁恢复（stale mtime 判定——
 *     持锁进程崩溃后可接管）；首次无文件支持（realpath:false）
 *   - 原子替换：同目录独占临时件 → 完整写入 → rename（fsImpl 抽象面，
 *     mock-fs 单测兼容）；fsync 为 best-effort 直 fd（fsImpl 无 fd 面——
 *     平台/实现不支持 = 可接受，rename 已原子）；替换前失败保原件清临时件；
 *     替换后故障可能已提交（调用面重读判定，禁承诺回滚）
 *   - 权限：新文件 0600（含 apiKey 面不放宽）；已存在文件保原 mode；
 *     符号链接 write-through（lstat 判定 → realpath 目标原子替换）
 *
 * 逃生门（显式 opt-out，仅测试/极端环境）：ATLAS_SETTINGS_WRITE_LOCK=off
 * 跳过锁（fail-open 仅显式设真时生效；生产缺省恒上锁）。mock-fs 单测
 * （/mock-home 虚拟路径）下 proper-lockfile 真 fs 锁不可行——测试侧设此 env。
 *
 * 域面：kernel（engine 与 tui 双消费，boundaries 双 allow 先例）；锁访问器
 * 经 engine barrel（proper-lockfile ^4.1.2 直依赖，惰性加载）；文件面经
 * getFsImplementation()（两入口既有抽象，mock-fs 单测兼容）。
 */
import { basename, dirname, join, resolve } from 'path'
import { chmodSync, closeSync, fsyncSync, openSync } from 'node:fs'
import { lockSync } from '../../../engine'
import { getFsImplementation } from '../../../shared'

/** 锁等待预算（缺省 ≤10s 有界；超预算 = SettingsWriteLockError）。 */
export const SETTINGS_WRITE_LOCK_WAIT_BUDGET_MS = 10_000
/** 重试步长（同步 API 无内建 retries——自管重试环步长）。 */
export const SETTINGS_WRITE_LOCK_STEP_MS = 100
/** 陈旧锁判定窗（持锁进程崩溃后可被接管；测试缩时注入口）。 */
export const SETTINGS_WRITE_LOCK_STALE_MS = 30_000

/** 锁等待超时（区别于文件内容冲突——handler 面映射 exit 1）。 */
export class SettingsWriteLockError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SettingsWriteLockError'
  }
}

export interface SettingsWriteLockOptions {
  staleMs?: number
  /** 总等待预算（缺省 10s 有界；测试缩时注入）。 */
  waitBudgetMs?: number
  /** 重试步长（缺省 100ms；测试缩时注入）。 */
  stepMs?: number
}

/** 逃生门（显式设 'off' 才跳过锁；生产缺省恒上锁 fail-closed）。 */
function lockDisabledByEnv(): boolean {
  return process.env['ATLAS_SETTINGS_WRITE_LOCK'] === 'off'
}

/** 锁目标规范形：父目录 realpath（经 fsImpl；不存在回落 resolve 形）。 */
function canonicalSettingsTarget(filePath: string): string {
  const fs = getFsImplementation()
  const dir = resolve(dirname(filePath))
  try {
    return join(fs.realpathSync(dir), basename(filePath))
  } catch {
    return join(dir, basename(filePath))
  }
}

/** 同步睡眠（Atomics.wait 挂钟等待；禁用回退忙等兜底）。 */
function sleepSync(ms: number): void {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
    return
  } catch {
    const deadline = Date.now() + ms
    while (Date.now() < deadline) {
      /* spin */
    }
  }
}

/**
 * settings 写锁（同步形——两入口 updateSettingsForSource 均为同步签名，
 * 53 文件调用面透传零改写）。fn 在锁内执行；异常路径 finally 释放。
 */
export function withSettingsWriteLockSync<T>(
  filePath: string,
  fn: () => T,
  opts: SettingsWriteLockOptions = {},
): T {
  if (lockDisabledByEnv()) {
    return fn()
  }
  const canonical = canonicalSettingsTarget(filePath)
  const staleMs = opts.staleMs ?? SETTINGS_WRITE_LOCK_STALE_MS
  const stepMs = opts.stepMs ?? SETTINGS_WRITE_LOCK_STEP_MS
  const budgetMs = opts.waitBudgetMs ?? SETTINGS_WRITE_LOCK_WAIT_BUDGET_MS
  const deadline = Date.now() + budgetMs
  let release: (() => void) | undefined
  for (;;) {
    try {
      release = lockSync(canonical, {
        realpath: false, // 目标文件可不存在（首次建档）；目录别名已由 canonical 消化
        stale: staleMs,
      })
      break
    } catch (error) {
      if (Date.now() >= deadline) {
        throw new SettingsWriteLockError(
          `settings write lock unavailable after ${budgetMs}ms: ${
            error instanceof Error ? error.message : String(error)
          }`,
        )
      }
      sleepSync(Math.min(stepMs, deadline - Date.now()))
    }
  }
  try {
    return fn()
  } finally {
    try {
      release()
    } catch {
      // 释放失败不吞 fn 结果；陈旧锁判定兜底（stale 窗后可恢复）
    }
  }
}

/**
 * 原子替换写（同目录临时件 → rename；文件面经 getFsImplementation〔shared
 * 抽象，mock-fs 单测兼容〕；fsync/chmod 为 best-effort 直 fd）。替换前失败：
 * 原件不变 + 临时件清理。符号链接 write-through。
 * 权限：新文件 best-effort chmod 0600（含 apiKey 面收紧，SDD §5「不得放宽
 * 密钥文件权限」）；已存在文件 best-effort 保原 mode——抽象面无 chmod，
 * 直 fd 实现于真 fs（mock/虚拟路径静默跳过）。
 */
export function atomicWriteFileSync(filePath: string, content: string): void {
  const fs = getFsImplementation()
  const dir = resolve(dirname(filePath))
  const base = basename(filePath)
  fs.mkdirSync(dir) // 调用方（两入口）已先建目录；此处幂等兜底
  // 目标形（符号链接 write-through；缺失 = 普通路径新档）
  let target = resolve(filePath)
  let preMode: number | undefined
  try {
    if (fs.lstatSync(target).isSymbolicLink()) target = fs.realpathSync(target)
  } catch {
    // ENOENT 首次建档
  }
  try {
    preMode = fs.statSync(target).mode & 0o777
  } catch {
    // ENOENT
  }
  const tmp = join(
    dir,
    `.${base}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 14)}`,
  )
  try {
    fs.writeFileSync(tmp, content)
  } catch (error) {
    // 替换前失败：清临时件 + 原件不变
    try {
      fs.unlinkSync(tmp)
    } catch {
      /* 幂等 */
    }
    throw error
  }
  try {
    fs.renameSync(tmp, target)
  } catch (error) {
    try {
      fs.unlinkSync(tmp)
    } catch {
      /* 幂等 */
    }
    throw error
  }
  // 权限 best-effort（真 fs；mock/虚拟路径抛错静默跳过）
  try {
    chmodSync(target, preMode ?? 0o600)
  } catch {
    /* 抽象面无 chmod / 虚拟路径 */
  }
  // 目录 fsync（best-effort 直 fd；mock/虚拟路径 ENOENT = 静默跳过——
  // rename 已原子，fsync 仅掉电窗口收窄）
  try {
    const dfd = openSync(dir, 'r')
    try {
      fsyncSync(dfd)
    } finally {
      closeSync(dfd)
    }
  } catch {
    // 平台不支持目录 fsync / 虚拟路径 = 可接受
  }
}

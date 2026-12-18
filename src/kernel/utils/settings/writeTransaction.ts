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
import {
  chmodSync,
  closeSync,
  fsyncSync,
  openSync,
  renameSync,
  unlinkSync,
  writeSync,
} from 'node:fs'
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

/**
 * 单次解析同一性（安全审查 ③：锁/读/写绑同一稳定目标身份）：
 * 符号链接 write-through 解析一次（v1 兼容既有行为——settings 位于用户
 * 自有配置目录，同用户威胁模型；跨界拒绝登记 gate 判定单）；目标目录
 * realpath 消化路径别名；目标文件缺失 = 目录别名形（首次建档支持）。
 */
export interface SettingsWriteTarget {
  /** 锁身份（规范目标路径——proper-lockfile 在其上加 .lock 目录锁）。 */
  lockIdentity: string
  /** 发布目标（符号链接已解析；rename 落点）。 */
  target: string
  /** staging 目录（= 发布目标所属目录——pathname 替换不能改道提交）。 */
  stageDir: string
  /** 已存在文件的原 mode（absent = 新档，发布前 0600）。 */
  preMode?: number
}

export function resolveSettingsWriteTarget(filePath: string): SettingsWriteTarget {
  const fs = getFsImplementation()
  const abs = resolve(filePath)
  let target = abs
  try {
    if (fs.lstatSync(abs).isSymbolicLink()) target = resolve(fs.realpathSync(abs))
  } catch {
    // ENOENT 首次建档（或虚拟路径）
  }
  let preMode: number | undefined
  try {
    preMode = fs.statSync(target).mode & 0o777
  } catch {
    // ENOENT
  }
  const dir = resolve(dirname(target))
  let canonicalDir = dir
  try {
    canonicalDir = resolve(fs.realpathSync(dir))
  } catch {
    // 目录未建（调用方先 mkdir；虚拟路径回落 resolve 形）
  }
  return {
    lockIdentity: join(canonicalDir, basename(target)),
    target,
    stageDir: canonicalDir,
    preMode,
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
  const { lockIdentity } = resolveSettingsWriteTarget(filePath)
  const staleMs = opts.staleMs ?? SETTINGS_WRITE_LOCK_STALE_MS
  const stepMs = opts.stepMs ?? SETTINGS_WRITE_LOCK_STEP_MS
  const budgetMs = opts.waitBudgetMs ?? SETTINGS_WRITE_LOCK_WAIT_BUDGET_MS
  const deadline = Date.now() + budgetMs
  let release: (() => void) | undefined
  for (;;) {
    try {
      release = lockSync(lockIdentity, {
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
 * 原子替换写（安全审查 ①②③ 采纳形）：staging 于发布目标所属目录；真 fs
 * 快路径 = 独占创建 0600 临时件 → 完整写入 → fsync → **发布前 chmod 落
 * 权限**（目标 mode 或新档 0600——内容可见面永不宽于终态权限）→ rename；
* mock/虚拟路径回落抽象面（writeFileSync + renameSync，chmod/fsync 静默
 * 跳过）。替换前失败：原件不变 + 临时件清理。真失败（EACCES/EEXIST 等）
 * 直接上抛（fail-closed）。EACCES 注入腿原件保持不变。
 */
export function atomicWriteFileSync(filePath: string, content: string): void {
  const fs = getFsImplementation()
  const { target, stageDir, preMode } = resolveSettingsWriteTarget(filePath)
  fs.mkdirSync(stageDir)
  const mode = preMode ?? 0o600
  const tmp = join(
    stageDir,
    `.${basename(target)}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 14)}`,
  )
  // ── 真 fs 快路径（独占 0600 + fsync + 预发布 chmod + rename）──────────
  const realResult = atomicWriteReal(tmp, target, content, mode, stageDir)
  if (realResult === 'committed') return
  // ── 抽象面回落（mock/虚拟路径）──────────────────────────────────────
  try {
    fs.writeFileSync(tmp, content)
  } catch (error) {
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
}

/** 真 fs 快路径返回：committed = 已提交；fallback = 虚拟路径回落；其余上抛。 */
function atomicWriteReal(
  tmp: string,
  target: string,
  content: string,
  mode: number,
  stageDir: string,
): 'committed' | 'fallback' {
  try {
    const fd = openSync(tmp, 'wx', 0o600) // 独占创建即受限权限（审查 ①）
    try {
      const buf = Buffer.from(content, 'utf8')
      let written = 0
      while (written < buf.length) {
        written += writeSync(fd, buf, written, buf.length - written)
      }
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    // 发布前落终态权限（内容可见面永不宽于终态——审查 ①）
    chmodSync(tmp, mode)
    renameSync(tmp, target)
    // 目录 fsync best-effort（rename 已原子；掉电窗口收窄）
    try {
      const dfd = openSync(stageDir, 'r')
      try {
        fsyncSync(dfd)
      } finally {
        closeSync(dfd)
      }
    } catch {
      /* 平台不支持 = 可接受 */
    }
    return 'committed'
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code
    if (code === 'ENOENT') {
      // 真 fs 上目录已建而 ENOENT = 虚拟/受限命名空间（mock-fs）→ 抽象面回落
      return 'fallback'
    }
    // 真失败（EACCES 只读目录 / EEXIST 碰撞 / ENOSPC…）：清临时件上抛
    try {
      unlinkSync(tmp)
    } catch {
      /* 幂等 */
    }
    throw error
  }
}

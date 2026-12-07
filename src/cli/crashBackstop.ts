/**
 * 全局崩溃兜底（loop-robustness 缺口①，#262）：headless/CLI 车道装全局
 * uncaughtException / unhandledRejection 处理器，对齐 TUI 车道。
 *
 * 根因：TUI 车道经 setupGracefulShutdown（src/tui/utils/gracefulShutdown.ts，
 * 仅 TUI 入口 entrypoints/init.ts:79 调）注册了 uncaught/unhandledRejection
 * log 处理器 → 长跑中单次 uncaught 被 log + 存活；headless 车道
 * （cli.ts binMain headless 支 → dispatch.main → print.ts）无此兜底 → Node
 * 默认 uncaught 直接 FATAL 崩（进程亡），击穿「coding agent 持续长时间不
 * 中断」基本要求（用户点名最高优先，#262）。
 *
 * 域裁定：落 cli（CLI 公共域）= headless 车道生命周期面（本缺口为 headless
 * 车道特有，非通用 bootstrap 面）。React-free、零 import（leaf），不 import
 * src/tui（cli 公共域不引 tui 域，见 dispatch.ts / cli.ts 边界纪律）。TUI 车道
 * 保留其更富的 setupGracefulShutdown（终端清理 + resume hint + SessionEnd
 * hooks），本模块只在 headless 支调用（不触 TUI/dev 支，避免 TUI 双 handler
 * 语义漂移）。
 *
 * 语义：注册处理器 = Node 不再走默认崩溃，改为 log（stderr）+ 存活。幂等
 * （memoize）：重复调用不重复注册。
 */

let registered = false

/**
 * stdio 死对端（EPIPE 族）后置位：diag 静音守卫。宿主亡后 stderr 写出去
 * 也没人读——静音不是丢功能，是止损（自旋环断根后的第二道闸）。
 */
let stdioDead = false

/** 是否已装（判别单测 / 活探针用；headless 支调用后 = true）。 */
export function isCrashBackstopRegistered(): boolean {
  return registered
}

/**
 * 装全局崩溃兜底（幂等）。headless 支入口 binMain() 首段调用，早于任何命令
 * 执行，使 mount / 命令 / agent loop 全程的 uncaught / unhandledRejection 均
 * 被 log + 存活兜住（长跑不中断）。
 */
export function registerGlobalCrashBackstop(): void {
  if (registered) {
    return
  }
  registered = true

  // ── E1 定级（2026-12-07 孤儿引擎死 socket 100% 自旋，T1 bisect 根因）──
  // stdio 死对端（宿主亡 → EPIPE）的 error 事件是异步派发，写面 try/catch
  // 挡不住（只挡同步 throw）；无 listener 时升级 uncaughtException → 本兜底
  // writeCrashDiag 再写 stderr → stderr 亦亡 → 再 uncaughtException →
  // error→write 无限自旋（现场实证恰满 1 核，300 ticks/3s；inspector 抓栈
  // writeCrashDiag ↔ Socket.write 互喂）。装 no-op 'error' listener = Node
  // 语义下 stream error 有 listener 即不升级 uncaught，自旋环从根拆断；
  // 配合 stdioDead 静音（写了也没人读）。快速退语义由 print.ts 宿主亡
  // abort 接线承担（本模块只管「不崩不自旋」，log+存活不变）。
  for (const stream of [process.stdout, process.stderr]) {
    stream.on('error', () => {
      stdioDead = true
    })
  }

  process.on('uncaughtException', error => {
    writeCrashDiag('uncaughtException', error)
  })

  process.on('unhandledRejection', reason => {
    writeCrashDiag('unhandledRejection', reason)
  })
}

/**
 * log + 存活（非 Node 默认崩溃）。stderr 写失败忽略——注意原注释（SIGHUP 后 /
 * PTY 断）只对同步 throw 成立；死管道异步 EPIPE error 事件由注册时的 no-op
 * listener 吞掉 + stdioDead 静音守卫兜底（否则 uncaughtException 自旋环，
 * 见注册处 E1 注）。
 */
function writeCrashDiag(kind: string, value: unknown): void {
  const formatted =
    value instanceof Error
      ? `${value.name}: ${value.message}\n${value.stack ?? ''}`.trim()
      : String(value)
  if (
    stdioDead ||
    process.stderr.destroyed ||
    process.stderr.writableEnded
  ) {
    return
  }
  try {
    process.stderr.write(`[atlas][${kind}] ${formatted}\n`)
  } catch {
    // 兜底目标（log + 存活）已达成，stderr 写失败忽略。
  }
}

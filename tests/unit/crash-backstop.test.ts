import { describe, expect, test } from 'bun:test'
import {
  isCrashBackstopRegistered,
  registerGlobalCrashBackstop,
} from 'src/cli/crashBackstop'

// loop-robustness 缺口①（#262）：headless 车道全局崩溃兜底（对齐 TUI 的
// setupGracefulShutdown uncaught/unhandledRejection log+存活 处理器）。判别
// 单测（mechanism 面；行为面 crash 存活由 func/crash-backstop-wiring 活探针验）。
// mutation-red：删任一 process.on → ① 的 +1 断言 / ③④ 的 stderr 断言 RED。
describe('crashBackstop（headless 车道全局崩溃兜底）', () => {
  test('① 装兜底：恰好 +1 uncaughtException +1 unhandledRejection 处理器', () => {
    expect(isCrashBackstopRegistered()).toBe(false)
    const beforeU = process.listenerCount('uncaughtException')
    const beforeR = process.listenerCount('unhandledRejection')
    registerGlobalCrashBackstop()
    expect(isCrashBackstopRegistered()).toBe(true)
    expect(process.listenerCount('uncaughtException')).toBe(beforeU + 1)
    expect(process.listenerCount('unhandledRejection')).toBe(beforeR + 1)
  })

  test('② 幂等：二次调用不重复注册（listener 数不变）', () => {
    const u1 = process.listenerCount('uncaughtException')
    const r1 = process.listenerCount('unhandledRejection')
    registerGlobalCrashBackstop()
    expect(process.listenerCount('uncaughtException')).toBe(u1)
    expect(process.listenerCount('unhandledRejection')).toBe(r1)
    expect(isCrashBackstopRegistered()).toBe(true)
  })

  test('③ uncaughtException 处理器 log 到 stderr + 进程存活（非 Node 默认崩）', () => {
    const orig = process.stderr.write
    const chunks: string[] = []
    ;(process.stderr as unknown as { write: (...a: unknown[]) => boolean }).write = (
      ...a: unknown[]
    ) => {
      chunks.push(String(a[0]))
      return true
    }
    try {
      // 已装 handler → emit 只调 handler（log），不触发 Node 默认崩溃；测试能继续
      // 跑到断言 = 存活证明。
      process.emit('uncaughtException', new Error('unit-uncaught-probe'))
    } finally {
      process.stderr.write = orig
    }
    const out = chunks.join('')
    expect(out).toContain('[atlas][uncaughtException]')
    expect(out).toContain('unit-uncaught-probe')
  })


  test('④ unhandledRejection 处理器 log 到 stderr + 进程存活', () => {
    const orig = process.stderr.write
    const chunks: string[] = []
    ;(process.stderr as unknown as { write: (...a: unknown[]) => boolean }).write = (
      ...a: unknown[]
    ) => {
      chunks.push(String(a[0]))
      return true
    }
    try {
      process.emit('unhandledRejection', new Error('unit-rejection-probe'))
    } finally {
      process.stderr.write = orig
    }
    const out = chunks.join('')
    expect(out).toContain('[atlas][unhandledRejection]')
    expect(out).toContain('unit-rejection-probe')
  })
  test('⑤ stdio 死对端防自旋（E1 定级 2026-12-07）：stderr EPIPE 风暴下写次数有界', async () => {
    // 根因（T1 bisect 定谳）：兜底 writeCrashDiag → stderr 写 → 死管道异步
    // EPIPE error 事件无 listener → 升级 uncaughtException → 兜底再写 →
    // error→write 无限自旋（现场孤儿恰满 1 核，300 ticks/3s）。修复形 =
    // 注册时装 no-op 'error' listener（emit 不再升级）+ stdioDead 静音守卫
    // （写了也没人读）→ 恰 1 次写即止。缺陷形 = 写次数无界。
    registerGlobalCrashBackstop() // 幂等（①已装）
    const orig = process.stderr.write
    const epipe = Object.assign(new Error('write EPIPE'), { code: 'EPIPE' })
    let writes = 0
    ;(process.stderr as unknown as { write: (...a: unknown[]) => boolean }).write = () => {
      writes += 1
      // 模拟死管道异步 EPIPE：write 后异步派发 stream 'error' 事件（真实
      // 形态；try/catch 只挡同步 throw，挡不住异步 error 事件）。缺陷形下
      // 无 listener → 抛 → uncaughtException → 兜底再写 → 环（宏任务驱动，
      // 本测试可观察）。
      setTimeout(() => {
        ;(
          process.stderr as unknown as {
            emit: (event: string, error: Error) => boolean
          }
        ).emit('error', epipe)
      }, 0)
      return true
    }
    try {
      process.emit('uncaughtException', epipe) // 首爆：mid-turn 宿主亡 EPIPE 落兜底
      await Bun.sleep(50)
    } finally {
      process.stderr.write = orig
    }
    expect(writes).toBeLessThanOrEqual(2)
  })

})

/**
 * P0 崩面修形波（W-CRASH-1，0.1.138 候）判别单测 腿 2 —— armed
 * factory-first 序（未过 compose）：build 本身不抛，首次
 * getKernelBootstrapState() 抛未注入错 = 序违反 fail-closed 直证。
 *
 * 工单 docs/2026-11-30-p0-tui-boot-crash-ticket.md §2-1② + §1-2：B' 卸除
 * factory kernel 槽重注入后，不存在 factory-first 产品序旁路（launcher.ts
 * 亦 compose-first 逐字）；若未来出现 factory-first 序，首次 read 即硬错
 * （injection.ts:64 未注入显式抛错，fail-fast）非静默。
 *
 * 落位显文：armed 终态不可复位——独立进程车道，与腿 1 文件互斥（各自
 * armed 首注序）。I/O 面：只读 src + 进程内注入态 → unit 层。
 */
import { describe, test, expect } from 'bun:test'
import {
  armKernelInjectionGuard,
  getKernelBootstrapState,
  getKernelBootstrapNoopSeam,
} from '../../src/kernel/state/injection.js'
import { getCoreDependencies } from '../../src/tui/factory.js'

describe('P0 崩面修形腿 2：armed factory-first fail-closed（B\'）', () => {
  test('armed 未过 compose 直构 factory 根：build 不抛 + 首次 read 抛未注入错', () => {
    // fresh 进程 armed（无 compose 注入）——factory-first 序直构：
    armKernelInjectionGuard()

    // B' 修形后 build 不抛（kernel 槽零 set；修形前 = armed 首注合法注入
    // factory port → read 不抛 → RED）。
    let deps: ReturnType<typeof getCoreDependencies>
    expect(() => {
      deps = getCoreDependencies()
    }).not.toThrow()
    expect(deps!).toBeDefined()

    // fail-closed 直证：未过 compose 的序违反在首次 read 显式暴露。
    expect(() => getKernelBootstrapState()).toThrow(/未注入/)
    // noopSeam 缺省合法（S3b 原设计明文，与真状态缺省语义相反）。
    expect(getKernelBootstrapNoopSeam()).toBeDefined()
  })
})

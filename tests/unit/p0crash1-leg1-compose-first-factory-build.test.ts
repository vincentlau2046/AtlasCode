/**
 * P0 崩面修形波（W-CRASH-1，0.1.138 候）判别单测 腿 1 —— armed compose-first
 * 序 + factory 首建不抛 + kernel port 单源同引用。
 *
 * 工单 docs/2026-11-30-p0-tui-boot-crash-ticket.md §2-1①：compose-first 序
 * （armed，compose 注入后）+ factory.getCoreDependencies 首建 → 不抛，
 * getKernelBootstrapState() 返回即 compose 注入 port（同一 port 引用直证
 * 单源）。修形 = B'（factory.ts 卸两 kernel 槽 set 调用，回归 S3b lane②
 * 「全仓唯一装配点」原设计）。
 *
 * 落位显文（工单 §2-1②）：armed 终态不可复位（armed reset = 硬错）——
 * 本文件为独立进程车道，与 injection-setonce.test.ts 末位 armed 块同文件
 * 互斥（同进程第二次 armed 首注 = 硬错），故腿 1/2 各占独立新文件。
 * I/O 面：只读 src + 进程内注入态（armed 首注序）→ unit 层。
 */
import { describe, test, expect } from 'bun:test'
import {
  armKernelInjectionGuard,
  setKernelBootstrapState,
  getKernelBootstrapState,
} from '../../src/kernel/state/injection.js'
import { createKernelBootstrapStatePort } from '../../src/tui/bootstrapStatePort.js'
import { getCoreDependencies } from '../../src/tui/factory.js'

describe('P0 崩面修形腿 1：armed compose-first + factory 首建不抛（B\'）', () => {
  test('compose 先注 port 后 factory 首建不抛，read 门返同一 port 引用', () => {
    // 模拟 compose 组合根序（compose.ts:591 arm → :239 注入）：
    armKernelInjectionGuard()
    const composePort = createKernelBootstrapStatePort()
    setKernelBootstrapState(composePort)

    // factory 首建（LogoV2 → getSandboxManager 触达路径的产品序落点）：
    // B' 修形后不重注 kernel 槽 → 不抛；修形前 = armed 二次 claim 硬错（RED）。
    let deps: ReturnType<typeof getCoreDependencies>
    expect(() => {
      deps = getCoreDependencies()
    }).not.toThrow()
    expect(deps!).toBeDefined()

    // 单源直证：read 门返回即 compose 注入 port（同一引用，非 factory 重注品）。
    expect(getKernelBootstrapState()).toBe(composePort)
  })
})

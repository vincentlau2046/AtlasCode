/**
 * W-ISS-C C2（0.1.136 候）判别单测：格 4（#13 stdin EOF 停流）/ 格 5（#14
 * --fork-session 三触面）/ 格 6（#15 --agents fail-loud）/ 格 7（#16 MCP
 * spawn stderr 显形）。
 *
 * 工单判据环境条款：格 4/7 无模型形可判（源级断言 + 活探针在 e2e gate 面）；
 * 格 5 行为面 = buildHeadlessOptions 透传映射；格 6 行为面 =
 * parseHeadlessAgentsJson（print.ts 导出测试面）+ 源级合成序锚。
 * 单元层纪律：无网络 / 无真盘 / 无真 PTY。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import { readFileSync } from 'fs'
import { buildHeadlessOptions } from '../../src/cli/parse'
import { parseHeadlessAgentsJson } from '../../src/cli/print'

const DISPATCH_SRC = readFileSync(
  new URL('../../src/cli/dispatch.ts', import.meta.url),
  'utf8',
)
const PRINT_SRC = readFileSync(
  new URL('../../src/cli/print.ts', import.meta.url),
  'utf8',
)

// process.exit / stderr stub（隔离进程内赋值 + afterAll 恢复；mock.module
// 泄漏教训回避——不动模块注册面，只动实例属性并恢复）
const realExit = process.exit
const realStderrWrite = process.stderr.write
let exitCalls: Array<number | undefined> = []
let stderrOut = ''
;(process as { exit: (code?: number) => never }).exit = ((code?: number) => {
  exitCalls.push(code)
  throw new Error('__TEST_EXIT__')
}) as unknown as (code?: number) => never
process.stderr.write = ((chunk: string) => {
  stderrOut += chunk
  return true
}) as typeof process.stderr.write
afterAll(() => {
  process.exit = realExit
  process.stderr.write = realStderrWrite
}, 60_000)

describe('W-ISS-C C2 格 5：--fork-session 透传映射（#14）', () => {
  test('flag 在场 → true 入契约', () => {
    expect(buildHeadlessOptions({ forkSession: true }).forkSession).toBe(true)
  })
  test('flag 缺席 → undefined（零行为变更锚）', () => {
    expect(buildHeadlessOptions({}).forkSession).toBeUndefined()
  })
  test('flag 显式 false → undefined（=== true 判别）', () => {
    expect(buildHeadlessOptions({ forkSession: false }).forkSession).toBeUndefined()
  })
  test('agents JSON 原串透传', () => {
    expect(
      buildHeadlessOptions({ agents: '{"a":{"description":"d","prompt":"p"}}' })
        .agents,
    ).toBe('{"a":{"description":"d","prompt":"p"}}')
  })
  test('agents 缺席 → undefined', () => {
    expect(buildHeadlessOptions({}).agents).toBeUndefined()
  })
  test('resume 接线点消费 options.forkSession（源级锚：恒 false 字面离场）', () => {
    expect(PRINT_SRC).toContain('forkSession: options.forkSession ?? false')
    expect(PRINT_SRC).not.toContain('{ forkSession: false, sessionIdOverride')
  })
})

describe('W-ISS-C C2 格 6：--agents fail-loud 解析（#15）', () => {
  test('合法 JSON → AgentDefinition[]（source user / 闭包 prompt）', () => {
    exitCalls = []
    const defs = parseHeadlessAgentsJson(
      '{"reviewer":{"description":"Reviews code","prompt":"You are a reviewer"}}',
    )
    expect(defs).toHaveLength(1)
    expect(defs[0]!.agentType).toBe('reviewer')
    expect(defs[0]!.source).toBe('user')
    expect(defs[0]!.whenToUse).toBe('Reviews code')
    expect(defs[0]!.getSystemPrompt({})).toBe('You are a reviewer')
    expect(exitCalls).toHaveLength(0)
  })
  test('whenToUse 键名兼容（S1 #243 双形式同语义）', () => {
    exitCalls = []
    const defs = parseHeadlessAgentsJson(
      '{"a":{"whenToUse":"desc","prompt":"p"}}',
    )
    expect(defs[0]!.whenToUse).toBe('desc')
  })
  test('坏 JSON → stderr Error + exit 1（fail-loud，非静默 no-op）', () => {
    exitCalls = []
    stderrOut = ''
    expect(() => parseHeadlessAgentsJson('{not json')).toThrow('__TEST_EXIT__')
    expect(exitCalls).toEqual([1])
    expect(stderrOut).toContain('Error: invalid --agents JSON')
  })
  test('数组形 → exit 1', () => {
    exitCalls = []
    stderrOut = ''
    expect(() => parseHeadlessAgentsJson('[1,2]')).toThrow('__TEST_EXIT__')
    expect(exitCalls).toEqual([1])
    expect(stderrOut).toContain('must be a JSON object')
  })
  test('条目缺 prompt → 定向报错 exit 1', () => {
    exitCalls = []
    stderrOut = ''
    expect(() =>
      parseHeadlessAgentsJson('{"a":{"description":"d"}}'),
    ).toThrow('__TEST_EXIT__')
    expect(exitCalls).toEqual([1])
    expect(stderrOut).toContain("entry 'a'")
  })
})

describe('W-ISS-C C2 格 6：agent 查找与 prompt 合成序（源级锚）', () => {
  test('agent > custom(--system-prompt) > base 合成序在 print.ts 消费点', () => {
    // TUI buildEffectiveSystemPrompt 序：agent 最高优先，append 恒追加
    expect(PRINT_SRC).toContain('headlessAgentPrompt')
    expect(PRINT_SRC).toContain('resolveHeadlessAgentPrompt(options)')
    expect(PRINT_SRC).toMatch(
      /systemPrompt: headlessAgentPrompt[\s\S]*?resolveHeadlessSystemPrompt\(options\)/,
    )
  })
  test('未知 agent fail-loud 句形在码面', () => {
    expect(PRINT_SRC).toContain("not found (available agents: ")
  })
})

describe('W-ISS-C C2 格 4：stdin EOF 停流（#13，源级 + 谓词面）', () => {
  test('timedOut 支 pause + 守卫 unref 在码面（pause 非 destroy 择稳）', () => {
    expect(DISPATCH_SRC).toContain('process.stdin.pause()')
    // 守卫形：bun /dev/null 已闭 stdin 无 unref（实勘 2026-11-30），裸调
    // TypeError crash 回归
    expect(DISPATCH_SRC).toContain(
      "if (typeof process.stdin.unref === 'function')",
    )
    expect(DISPATCH_SRC).toContain('process.stdin.unref()')
    // destroy 裁除：不触发 EPIPE/EBADF（工单修形择稳条款）
    expect(DISPATCH_SRC).not.toContain('process.stdin.destroy()')
  })
  test('停流仅在超时支内（有数据支与 stream-json 直透支零变）', () => {
    const timeoutBranch = DISPATCH_SRC.slice(
      DISPATCH_SRC.indexOf('if (timedOut) {'),
      DISPATCH_SRC.indexOf('return [prompt, data]'),
    )
    expect(timeoutBranch).toContain('process.stdin.pause()')
  })
  test('0.1.143 审批通道门控：approval-channel 剖面超时支不 pause/unref（持环保 pending 窗活）', () => {
    expect(DISPATCH_SRC).toContain('if (timedOut && approvalChannelActive) {')
    // 门控支内零 pause/unref（截到非 approval 支边界）
    const gateBranch = DISPATCH_SRC.slice(
      DISPATCH_SRC.indexOf('if (timedOut && approvalChannelActive) {'),
      DISPATCH_SRC.indexOf('} else if (timedOut) {'),
    )
    expect(gateBranch).not.toContain('process.stdin.pause()')
    expect(gateBranch).not.toContain('process.stdin.unref()')
    // 非 approval 剖面保 #13 修形原形（held-pipe 悬挂防复发）
    expect(DISPATCH_SRC).toContain('} else if (timedOut) {')
  })
})

describe('W-ISS-C C2 格 7：MCP spawn stderr 显形（#16，二态谓词源级锚）', () => {
  test('failed 态二态警告句形在码面', () => {
    expect(PRINT_SRC).toContain("failed to start (")
    expect(PRINT_SRC).toContain("blocked by policy (")
    expect(PRINT_SRC).toContain("— its tools are unavailable")
  })
  test('警告仅 blocking 支（non-blocking 支登记不扩）', () => {
    // 格 7 逐台 stderr 循环位于 else（blocking await）支内、nonBlocking 支前
    const nonBlockingIdx = PRINT_SRC.indexOf('if (nonBlocking) {')
    const warningIdx = PRINT_SRC.indexOf("failed to start (")
    expect(nonBlockingIdx).toBeGreaterThan(-1)
    expect(warningIdx).toBeGreaterThan(nonBlockingIdx)
  })
})

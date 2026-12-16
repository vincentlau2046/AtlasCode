/**
 * W-MODELCFG-1（0.1.148 候）— 主 loop fallback 对外信号 store 单测
 *
 * 三态语义（契约 ModelMetadata.fallback）：loop 入口 clear → 'not_used'
 * （可排除基线）；fallback 分支实发 → 'used'（已确认）；未武装（undefined）
 * → 消费面转 'unknown'。无网络/无磁盘/无 PTY。
 */
import { describe, test, expect, beforeEach } from 'bun:test'
import {
  clearLoopFallback,
  recordLoopFallbackUsed,
  getLastLoopFallback,
  resetLoopFallbackForTesting,
} from '../../src/engine/query/loopFallbackStore'

beforeEach(() => {
  resetLoopFallbackForTesting()
})

describe('loopFallbackStore 三态', () => {
  test('未武装 = undefined（消费面转 unknown）', () => {
    expect(getLastLoopFallback()).toBeUndefined()
  })

  test('clear = not_used（loop 入口武装基线）', () => {
    clearLoopFallback()
    expect(getLastLoopFallback()).toBe('not_used')
  })

  test('record = used（fallback 实发确认）', () => {
    clearLoopFallback()
    recordLoopFallbackUsed()
    expect(getLastLoopFallback()).toBe('used')
  })

  test('record 先于 clear → clear 覆盖（下轮 loop 重武装语义）', () => {
    recordLoopFallbackUsed()
    clearLoopFallback()
    expect(getLastLoopFallback()).toBe('not_used')
  })

  test('reset 恢复未武装态（teardown 隔离）', () => {
    clearLoopFallback()
    resetLoopFallbackForTesting()
    expect(getLastLoopFallback()).toBeUndefined()
  })
})

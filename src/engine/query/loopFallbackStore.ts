/**
 * 主 loop fallback 对外信号 store（W-MODELCFG-1 工单 v1.2 §1-M4）
 *
 * 契约 ModelMetadata.fallback 三值语义：「A fallback is `used` only when the
 * execution path confirms it, and `not_used` only when that path can rule it
 * out. Otherwise return `unknown`.」主 loop 回合级 fallback（0.1.59 C 簇，
 * loop.ts triedFallbackRefs）此前无对外信号 → print.ts 构造 modelMetadata 时
 * 无法判 used/not_used。
 *
 * 三态模板 = roleFallbackStore.ts 同形（module-level tri-state 先例）：
 *   - undefined = loop 未武装（未跑/早夭于 loop 入口前）→ 消费面转 'unknown'
 *   - 'not_used' = loop 入口 clear 且全程未触发 fallback 分支 → 可排除
 *   - 'used'    = fallback 分支实发（triedFallbackRefs.add 同点位）→ 已确认
 */

export type LoopFallbackState = 'used' | 'not_used'

let state: LoopFallbackState | undefined

/** loop 入口武装（agentLoop for(;;) 前）：清态为 not_used（可排除基线）。 */
export function clearLoopFallback(): void {
  state = 'not_used'
}

/** fallback 分支实发点位（triedFallbackRefs.add 同点位）：确认 used。 */
export function recordLoopFallbackUsed(): void {
  state = 'used'
}

/** 消费面读（print.ts modelMetadata 构造）：undefined → 消费面转 'unknown'。 */
export function getLastLoopFallback(): LoopFallbackState | undefined {
  return state
}

/** 测试复位（teardown 用，防模块态跨 case 泄漏）。 */
export function resetLoopFallbackForTesting(): void {
  state = undefined
}

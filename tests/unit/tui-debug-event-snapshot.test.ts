import { expect, test } from 'bun:test'
import {
  getDebugEventSnapshot,
  pushDebugEvent,
  resetDebugBuffer,
  subscribeToDebugEvents,
} from '../../src/tui/components/DebugPanel/debugEventBuffer.js'

test('fullscreen debug panel only receives a new store snapshot when events change', () => {
  resetDebugBuffer()
  const initial = getDebugEventSnapshot()
  expect(getDebugEventSnapshot()).toBe(initial)

  const event = { type: 'tool_call' as const, toolName: 'Read', toolUseId: 'read-1', timestamp: 1 }
  const snapshots: unknown[] = []
  const unsubscribe = subscribeToDebugEvents(() => snapshots.push(getDebugEventSnapshot()))
  try {
    pushDebugEvent(event)
    const next = getDebugEventSnapshot()
    expect(next).not.toBe(initial)
    expect(next).toEqual([event])
    expect(getDebugEventSnapshot()).toBe(next)
    expect(snapshots[0]).toBe(next)
  } finally {
    unsubscribe()
    resetDebugBuffer()
  }
})

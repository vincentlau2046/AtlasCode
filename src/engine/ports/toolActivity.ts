import type { Tool } from '../../shared'

export type ToolActivityTerminal = 'succeeded' | 'failed' | 'not_started' | 'deferred'

export interface ToolActivityHandle {
  started(input: unknown): void
  settled(status: ToolActivityTerminal): void
}

export type ToolActivityObserver = (tool: Tool) => ToolActivityHandle | undefined

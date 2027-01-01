export type AgentCompletionFailure = 'empty_response' | 'turn_limit' | 'output_limit' | 'deferred'

export type DirectAgentOutcome =
  | { status: 'completed' }
  | { status: 'cancelled' }
  | { status: 'failed'; reason: AgentCompletionFailure | 'execution_error' }

/** Injected into the parent tool context only. Child agents never inherit it. */
export interface DirectAgentControlPort {
  launch(
    agent: { id: string; name: string },
    run: (signal: AbortSignal) => Promise<DirectAgentOutcome>,
  ): Promise<void>
}

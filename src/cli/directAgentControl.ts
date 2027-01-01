import type { DirectAgentControlPort, DirectAgentOutcome } from '../engine'
import { computeWorkspaceId } from '../permissions'
import type { WebTurnBinding } from './webTurn'

const MAX_AGENTS = 128
const MAX_REQUESTS = 128
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const KEYS = new Set([
  'type', 'v', 'workspace_id', 'session_id', 'turn_id', 'run_id',
  'request_id', 'action', 'agent_id',
])

type AgentState = {
  agent_id: string
  parent_agent_id: null
  name: string
  status: 'running' | 'stopping' | DirectAgentOutcome['status']
  reason?: string
}
type AgentEntry = {
  state: AgentState
  controller: AbortController
}

/** Direct background Agent executions owned by a single headless turn. */
export class DirectAgentControl implements DirectAgentControlPort {
  private readonly agents = new Map<string, AgentEntry>()
  private readonly pending = new Set<Promise<void>>()
  private readonly receipts = new Map<string, {
    action: 'list' | 'stop'; agentId?: string; frame: Record<string, unknown>
  }>()
  private sequence = 0

  constructor(
    private readonly binding: WebTurnBinding,
    private readonly parentSignal: AbortSignal,
    private readonly send: (event: Record<string, unknown>) => Promise<void>,
  ) {
    parentSignal.addEventListener('abort', this.abortChildren, { once: true })
  }

  ready(): Promise<void> {
    return this.send({
      type: 'system', subtype: 'direct_agents_ready', ...this.binding, scope: 'direct_background',
    })
  }

  launch(
    agent: { id: string; name: string },
    run: (signal: AbortSignal) => Promise<DirectAgentOutcome>,
  ): Promise<void> {
    this.parentSignal.throwIfAborted()
    if (this.agents.size >= MAX_AGENTS) throw new Error('direct_agent_limit')
    const controller = new AbortController()
    const entry: AgentEntry = {
      controller,
      state: {
        agent_id: agent.id,
        parent_agent_id: null,
        name: Array.from(agent.name.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim()).slice(0, 140).join('') || 'Agent',
        status: 'running',
      },
    }
    this.agents.set(agent.id, entry)
    this.emitState(entry.state)
    const execution = Promise.resolve().then(() => run(controller.signal)).then(
      outcome => this.finishAgent(entry, outcome),
      () => this.finishAgent(entry, controller.signal.aborted
        ? { status: 'cancelled' }
        : { status: 'failed', reason: 'execution_error' }),
    )
    this.pending.add(execution)
    void execution.then(() => this.pending.delete(execution))
    return execution
  }

  async drain(): Promise<void> {
    await Promise.allSettled(this.pending)
  }

  close(): void {
    this.parentSignal.removeEventListener('abort', this.abortChildren)
  }

  receive(value: Record<string, unknown>): void {
    const requestId = value.request_id
    if (typeof requestId !== 'string' || !UUID.test(requestId)) return
    const action = value.action === 'list' || value.action === 'stop' ? value.action : undefined
    const id = value.agent_id
    const agentId = typeof id === 'string' && id.startsWith('agent-') && UUID.test(id.slice(6)) ? id : undefined
    const frame = {
      type: 'system', subtype: 'direct_agent_receipt', ...this.binding,
      request_id: requestId, ...(action ? { action } : {}), ...(agentId ? { agent_id: agentId } : {}),
    }
    if (value.v !== 1 || !action || (action === 'list' ? id !== undefined : !agentId) ||
        Object.keys(value).some(key => !KEYS.has(key))) {
      this.emit({ ...frame, status: 'invalid_request' })
      return
    }
    if (!this.isCurrent(value)) {
      this.emit({ ...frame, status: 'out_of_scope' })
      return
    }
    const previous = this.receipts.get(requestId)
    if (previous) {
      this.emit(previous.action === action && previous.agentId === agentId
        ? previous.frame
        : { ...frame, status: 'id_conflict' })
      return
    }
    if (this.receipts.size >= MAX_REQUESTS) {
      this.emit({ ...frame, status: 'request_limit' })
      return
    }
    const reply = (status: string, data?: Record<string, unknown>) => {
      const receipt = { ...frame, status, ...data }
      this.receipts.set(requestId, { action, agentId, frame: receipt })
      this.emit(receipt)
    }
    if (action === 'list') {
      reply('ok', {
        sequence: this.sequence,
        agents: [...this.agents.values()].map(entry => ({ ...entry.state })),
      })
      return
    }
    const entry = this.agents.get(agentId!)
    if (!entry) {
      reply('not_found')
    } else if (entry.state.status === 'stopping') {
      reply('already_stopping', { agent_status: entry.state.status })
    } else if (entry.state.status !== 'running') {
      reply('already_settled', { agent_status: entry.state.status })
    } else {
      reply('accepted', { agent_status: 'stopping' })
      this.stopAgent(entry, 'stop_requested')
    }
  }

  private isCurrent(value: Record<string, unknown>): boolean {
    const { workspace_id, session_id, turn_id, run_id } = this.binding
    if (value.workspace_id !== workspace_id || value.session_id !== session_id ||
        value.turn_id !== turn_id || value.run_id !== run_id) return false
    try {
      return computeWorkspaceId(process.cwd()) === workspace_id
    } catch {
      return false
    }
  }

  private readonly abortChildren = (): void => {
    for (const entry of this.agents.values()) {
      if (entry.state.status === 'running') this.stopAgent(entry, 'parent_cancelled')
    }
  }

  private stopAgent(entry: AgentEntry, reason: string): void {
    entry.state.status = 'stopping'
    entry.state.reason = reason
    this.emitState(entry.state)
    entry.controller.abort()
  }

  private finishAgent(entry: AgentEntry, outcome: DirectAgentOutcome): void {
    const currentReason = entry.state.reason
    entry.state.status = outcome.status
    entry.state.reason = outcome.status === 'cancelled'
      ? currentReason
      : outcome.status === 'failed' ? outcome.reason : undefined
    this.emitState(entry.state)
  }

  private emitState(state: AgentState): void {
    this.emit({
      type: 'system', subtype: 'direct_agent_event', ...this.binding, sequence: ++this.sequence, ...state,
    })
  }

  private emit(frame: Record<string, unknown>): void {
    // StructuredIO writes the complete NDJSON frame before its promise settles.
    void this.send(frame).catch(() => process.stderr.write('[direct-agents] event unavailable\n'))
  }
}

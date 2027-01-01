import { computeWorkspaceId } from '../permissions'
import type { WebTurnBinding } from './webTurn'

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const requestKeys = new Set(['type', 'v', 'workspace_id', 'session_id', 'turn_id', 'run_id', 'request_id'])

export class TurnCancel {
  private acceptedId?: string

  constructor(
    private readonly binding: WebTurnBinding,
    private readonly send: (event: Record<string, unknown>) => Promise<void>,
  ) {}

  get requestId(): string | undefined { return this.acceptedId }

  ready(): Promise<void> {
    return this.send({ type: 'system', subtype: 'turn_cancel_ready', ...this.binding })
  }

  receive(value: Record<string, unknown>, active: boolean, stop: () => void): void {
    const rawId = value.request_id
    const request_id = typeof rawId === 'string' && requestIdPattern.test(rawId) ? rawId : ''
    const receipt = (reason?: string) => {
      void this.send({
        type: 'system', subtype: 'turn_cancel_receipt', ...this.binding, request_id,
        status: reason ? 'rejected' : 'accepted', ...(reason ? { reason } : {}),
      }).catch(() => process.stderr.write('[turn-cancel] receipt unavailable\n'))
    }
    if (!request_id || value.v !== 1 || Object.keys(value).some(key => !requestKeys.has(key))) {
      receipt('invalid_request')
      return
    }
    const { workspace_id, session_id, turn_id, run_id } = this.binding
    if (value.workspace_id !== workspace_id || value.session_id !== session_id ||
        value.turn_id !== turn_id || value.run_id !== run_id || !this.isCurrentWorkspace()) {
      receipt('stale_binding')
      return
    }
    if (this.acceptedId) {
      receipt(this.acceptedId === request_id ? undefined : 'stop_in_progress')
      return
    }
    if (!active) {
      receipt('turn_settled')
      return
    }
    this.acceptedId = request_id
    receipt()
    stop()
  }

  isCurrentWorkspace(): boolean {
    try {
      return computeWorkspaceId(process.cwd()) === this.binding.workspace_id
    } catch {
      return false
    }
  }
}

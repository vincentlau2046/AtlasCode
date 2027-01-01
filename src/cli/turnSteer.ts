import { computeWorkspaceId } from '../permissions'
import type { Message } from '../shared'
import type { WebTurnBinding } from './webTurn'

const MAX_STEER_TEXT_BYTES = 16 * 1024
const MAX_PENDING_STEERS = 16
const MAX_STEERS_PER_TURN = 128
const MAX_CONTROL_QUEUE = 32
const MAX_FRAME_BYTES = 256 * 1024
const STEER_ID = /^[a-zA-Z0-9_-]{1,128}$/
const STEER_KEYS = new Set([
  'type', 'v', 'workspace_id', 'session_id', 'turn_id', 'run_id', 'steer_id', 'text',
])

type TerminalReason = 'turn_cancelled' | 'turn_failed' | 'turn_settled'
type ReceiptReason = TerminalReason | 'invalid_request' | 'stale_binding' | 'id_conflict' | 'queue_full'
type ReceiptStatus = 'accepted' | 'applied' | 'rejected' | 'not_applied'
type Steer = { id: string; text: string; status: ReceiptStatus; reason?: ReceiptReason }

/** A channel's request owns its typed inbox until the matching response settles. */
export function serializeTurnControl<Request, Response>(
  request: (input: Request) => Promise<Response>,
  signal: AbortSignal,
  closedError: () => Error,
): (input: Request) => Promise<Response> {
  let tail = Promise.resolve()
  let queued = 0
  return input => {
    if (signal.aborted || queued >= MAX_CONTROL_QUEUE) return Promise.reject(closedError())
    queued++
    const result = tail.then(() => {
      if (signal.aborted) throw closedError()
      return request(input)
    }).finally(() => { queued-- })
    tail = result.then(() => {}, () => {})
    return result
  }
}

export class TurnSteer {
  private readonly accepted = new Map<string, Steer>()
  private readonly pending: Steer[] = []
  private readonly inFlight = new Map<Message, Steer>()
  private terminal?: TerminalReason

  constructor(
    private readonly binding: WebTurnBinding,
    private readonly signal: AbortSignal,
    private readonly send: (event: Record<string, unknown>) => Promise<void>,
  ) {}

  async ready(): Promise<void> {
    await this.send({ type: 'system', subtype: 'turn_steer_ready', ...this.binding })
  }

  private currentWorkspace(): boolean {
    try {
      return computeWorkspaceId(process.cwd()) === this.binding.workspace_id
    } catch {
      return false
    }
  }

  canApply(): boolean {
    if (this.currentWorkspace()) return this.inFlight.size > 0
    for (const steer of this.inFlight.values()) this.settle(steer, 'not_applied', 'stale_binding')
    this.inFlight.clear()
    return false
  }

  receive(value: Record<string, unknown>): void {
    const rawId = value.steer_id
    // An invalid identifier is never reflected in stdout.
    const id = typeof rawId === 'string' && STEER_ID.test(rawId) ? rawId : ''
    const reject = (reason: ReceiptReason) => this.receipt(id, 'rejected', reason)
    const text = value.text
    if (!id || value.v !== 1 || typeof text !== 'string' || !text.trim() ||
        Buffer.byteLength(text) > MAX_STEER_TEXT_BYTES || Object.keys(value).some(key => !STEER_KEYS.has(key))) {
      reject('invalid_request')
      return
    }
    const { workspace_id, session_id, turn_id, run_id } = this.binding
    if (value.workspace_id !== workspace_id || value.session_id !== session_id ||
        value.turn_id !== turn_id || value.run_id !== run_id) {
      reject('stale_binding')
      return
    }
    const existing = this.accepted.get(id)
    if (existing) {
      if (existing.text !== text) reject('id_conflict')
      else this.receipt(id, existing.status, existing.reason)
      return
    }
    if (this.signal.aborted || this.terminal) {
      reject(this.signal.aborted ? 'turn_cancelled' : 'turn_settled')
      return
    }
    if (!this.currentWorkspace()) {
      reject('stale_binding')
      return
    }
    if (this.pending.length >= MAX_PENDING_STEERS || this.accepted.size >= MAX_STEERS_PER_TURN) {
      reject('queue_full')
      return
    }
    const steer: Steer = { id, text, status: 'accepted' }
    this.accepted.set(id, steer)
    this.pending.push(steer)
    this.receipt(id, 'accepted')
  }

  take(makeMessage: (text: string) => Message): Message[] {
    if (this.signal.aborted || this.terminal || this.pending.length === 0) return []
    if (!this.currentWorkspace()) {
      for (const steer of this.pending.splice(0)) this.settle(steer, 'not_applied', 'stale_binding')
      return []
    }
    return this.pending.splice(0).map(steer => {
      const message = makeMessage(steer.text)
      this.inFlight.set(message, steer)
      return message
    })
  }

  applied(messages: readonly Message[]): void {
    for (const message of messages) {
      const steer = this.inFlight.get(message)
      if (!steer) continue
      this.inFlight.delete(message)
      this.settle(steer, 'applied')
    }
  }

  finish(reason: TerminalReason): void {
    if (this.terminal) return
    this.terminal = reason
    for (const steer of this.accepted.values()) {
      if (steer.status === 'accepted') this.settle(steer, 'not_applied', reason)
    }
    this.pending.length = 0
    this.inFlight.clear()
  }

  private settle(steer: Steer, status: ReceiptStatus, reason?: ReceiptReason): void {
    steer.status = status
    steer.reason = reason
    this.receipt(steer.id, status, reason)
  }

  private receipt(steer_id: string, status: ReceiptStatus, reason?: ReceiptReason): void {
    // StructuredIO writes each NDJSON frame to stdout before returning its promise.
    void this.send({
      type: 'system', subtype: 'turn_steer_receipt', ...this.binding, steer_id, status,
      ...(reason ? { reason } : {}),
    }).catch(() => process.stderr.write('[turn-steer] receipt unavailable\n'))
  }
}

/** One opt-in stdin reader. Channel iterators release independently on EOF. */
export class TurnSteerInput {
  private readonly views: Array<{
    types: ReadonlySet<string>
    queue: string[]
    waiters: Array<(result: IteratorResult<string>) => void>
    overflowed: boolean
  }> = []
  private readonly frame = Buffer.alloc(MAX_FRAME_BYTES)
  private frameSize = 0
  private oversized = false
  private ended = false
  private listening = false
  private receive?: (value: Record<string, unknown>) => void
  private onSourceClosed?: () => void

  constructor(private readonly closeOnOversizedFrame = false) {}

  get closed(): boolean { return this.ended }

  view(types: readonly string[]): AsyncIterable<string> {
    const view: (typeof this.views)[number] = {
      types: new Set(types), queue: [], waiters: [], overflowed: false,
    }
    this.views.push(view)
    return {
      [Symbol.asyncIterator]: () => ({
        next: () => {
          const value = view.queue.shift()
          if (value !== undefined) return Promise.resolve({ value, done: false })
          if (view.overflowed || view.waiters.length >= MAX_CONTROL_QUEUE) {
            return Promise.reject(new Error('control_input_queue_full'))
          }
          if (this.ended) return Promise.resolve({ value: undefined, done: true })
          return new Promise<IteratorResult<string>>(resolve => { view.waiters.push(resolve) })
        },
      }),
    }
  }

  start(receive: (value: Record<string, unknown>) => void, onSourceClosed?: () => void): void {
    if (this.ended || this.listening) return
    this.onSourceClosed = onSourceClosed
    const stdin = process.stdin
    if (stdin.readableEnded || stdin.destroyed) {
      this.sourceClosed()
      return
    }
    this.receive = receive
    this.listening = true
    stdin.on('end', this.sourceClosed)
    stdin.on('close', this.sourceClosed)
    stdin.on('error', this.sourceClosed)
    stdin.on('data', this.onData)
  }

  private readonly sourceClosed = (): void => {
    this.close()
    this.onSourceClosed?.()
  }

  readonly close = (): void => {
    if (this.ended) return
    this.ended = true
    if (this.listening) {
      const stdin = process.stdin
      stdin.pause()
      stdin.off('data', this.onData)
      stdin.off('end', this.sourceClosed)
      stdin.off('close', this.sourceClosed)
      stdin.off('error', this.sourceClosed)
      process.stdout.off('drain', this.resumeInput)
    }
    for (const view of this.views) {
      for (const waiter of view.waiters.splice(0)) waiter({ value: undefined, done: true })
    }
  }

  cancel(): void {
    for (const view of this.views) view.queue.length = 0
    this.close()
  }

  private readonly resumeInput = (): void => {
    if (!this.ended) process.stdin.resume()
  }

  private readonly onData = (data: Buffer | string): void => {
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data)
    let offset = 0
    while (offset < bytes.length) {
      const newline = bytes.indexOf(10, offset)
      const end = newline < 0 ? bytes.length : newline
      if (!this.oversized) {
        if (this.frameSize + end - offset > this.frame.length) {
          if (this.closeOnOversizedFrame) {
            process.stderr.write('[control-input] oversized stdin frame closed\n')
            this.cancel()
            this.onSourceClosed?.()
            return
          }
          this.oversized = true
        } else {
          bytes.copy(this.frame, this.frameSize, offset, end)
          this.frameSize += end - offset
        }
      }
      if (newline < 0) break
      if (this.oversized) {
        process.stderr.write('[turn-steer] oversized stdin frame ignored\n')
      } else {
        this.route(this.frame.toString('utf8', 0, this.frameSize))
        if (this.ended) return
      }
      this.oversized = false
      this.frameSize = 0
      offset = newline + 1
    }
    if (process.stdout.writableNeedDrain) {
      process.stdin.pause()
      process.stdout.once('drain', this.resumeInput)
    }
  }

  private route(line: string): void {
    let parsed: unknown
    try { parsed = JSON.parse(line) } catch { return }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    const value = parsed as Record<string, unknown>
    if (value.type === 'turn_steer' || value.type === 'turn_cancel_request' || value.type === 'direct_agent_control') {
      this.receive?.(value)
      return
    }
    if (typeof value.type !== 'string') return
    const type = value.type
    const view = this.views.find(candidate => candidate.types.has(type))
    if (!view || view.overflowed) return
    const waiter = view.waiters.shift()
    if (waiter) {
      waiter({ value: line + '\n', done: false })
    } else if (view.queue.length >= MAX_CONTROL_QUEUE) {
      // Stop only the overflowing channel. The other views keep running.
      view.overflowed = true
      view.queue.length = 0
    } else {
      view.queue.push(line + '\n')
    }
  }
}

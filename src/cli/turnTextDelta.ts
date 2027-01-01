import type { WebTurnBinding } from './webTurn'

// A slow reader must not block approvals or accumulate an unbounded queue of
// preview text. The normal turn result and persisted conversation are authoritative.
const MAX_PENDING_TEXT = 8192

export function createTurnTextDelta(
  binding: WebTurnBinding,
  send: (event: Record<string, unknown>) => Promise<void>,
) {
  let sequence = 0
  let pending = ''
  let accepting = true
  let waiting = false

  const flush = () => {
    process.stdout.off('drain', flush)
    waiting = false
    if (!pending || process.stdout.destroyed) return
    const text = pending
    pending = ''
    void send({
      type: 'system',
      subtype: 'turn_text_delta',
      ...binding,
      sequence: ++sequence,
      text,
    }).catch(() => { accepting = false })
  }

  return {
    push(text: string) {
      if (!accepting || !text || process.stdout.destroyed) return
      if (pending.length + text.length > MAX_PENDING_TEXT) {
        // Stop at a prefix rather than reporting contiguously numbered frames
        // with a missing middle section. The terminal transcript fills the gap.
        accepting = false
        return
      }
      pending += text
      if (!process.stdout.writableNeedDrain) {
        flush()
      } else if (!waiting) {
        waiting = true
        process.stdout.once('drain', flush)
      }
    },
    finish() {
      accepting = false
      // At most one bounded frame left. Queue it ahead of the terminal result
      // without awaiting a host that may no longer be reading the pipe.
      flush()
    },
  }
}

/**
 * contextCore — `atlas context --json --version-contract 1` 命令核（W48-CX CX0b，
 * 工单 docs/2026-12-24-w48-cx-ticket.md @02e1ede5 §1；SDD
 * docs/2026-12-23-web-01x-project-extensions.md @96eb0cad §CX0b）。
 *
 * 契约（SDD 冻结面）：一次性 CLI 进程无活会话计数——未知一律 null +
 * estimation:'unavailable'，**禁 0 或推测值**（裁定③：不实现估算面）；
 * 不暴露隐藏推理。
 */

export const CONTEXT_VERSION = '1'

export type ContextReceipt = {
  v: 1
  used_tokens: null
  budget_tokens: null
  percent: null
  compacted_count: null
  estimation: 'unavailable'
}

export type ContextOutcome =
  | { ok: true; receipt: ContextReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

/** context 读核（恒 null——一次性进程无活会话计数，诚实不伪造）。 */
export const runContext = Object.assign(
  async (_args: { cwd?: string }): Promise<ContextOutcome> => {
    return {
      ok: true,
      receipt: {
        v: 1,
        used_tokens: null,
        budget_tokens: null,
        percent: null,
        compacted_count: null,
        estimation: 'unavailable',
      },
    }
  },
  { report: reportContextOutcome },
)

/** D6 出口（0=恰一行 JSON；2=argv 违规；1=内部）。 */
export function reportContextOutcome(
  outcome: ContextOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.ok === true) {
    io.stdout(JSON.stringify(outcome.receipt))
    return 0
  }
  if (outcome.code === 'invalid_request') return 2
  io.stdout(JSON.stringify({ v: 1, error: outcome.code }))
  return 0
}

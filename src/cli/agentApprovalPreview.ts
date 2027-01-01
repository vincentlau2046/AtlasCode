import { createHash } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { describeDirectBackgroundAgent } from '../engine'
import { computeWorkspaceId } from '../permissions'
import { DIGEST_COMPLETE_MAX_BYTES, isSafeDisplayValue, PURPOSE_MAX_BYTES } from './approvalChannel'
import type { WebTurnBinding } from './webTurn'

// Use a distinct full-content arm. Recognizable credentials and invisible
// characters make the request unreviewable; partial redaction cannot approve it.
const CREDENTIAL_VALUE = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-(?:ant-)?)[\w-]{12,}|\bAKIA[A-Z0-9]{16}\b|\bBearer\s+[\w.+/=-]{12,}|\b(?:api[_ -]?key|password|passwd|client[_ -]?secret|access[_ -]?token)\s*[:=]\s*["']?[^\s"']{8,}/i
function reviewableText(value: unknown, maxBytes: number): value is string {
  return typeof value === 'string' && !!value.trim() && Buffer.byteLength(value, 'utf8') <= maxBytes &&
    isSafeDisplayValue(value) && !/[\p{Cf}\p{Cs}]/u.test(value) && !CREDENTIAL_VALUE.test(value)
}

export type AgentApprovalPreview = WebTurnBinding & {
  agent_type: string
  description: string
  prompt: string
  model_role: 'premium' | 'fast' | 'small'
  model_source: 'requested' | 'agent_default' | 'inherited'
  run_in_background: true
  input_sha256: string
}

export async function readAgentApprovalWorkspace(binding: WebTurnBinding): Promise<string | undefined> {
  try {
    const cwd = process.cwd()
    if (computeWorkspaceId(cwd) !== binding.workspace_id) return
    const [named, current] = await Promise.all([
      stat(cwd, { bigint: true }), stat('.', { bigint: true }),
    ])
    if (!named.isDirectory() || named.dev !== current.dev || named.ino !== current.ino) return
    return `${current.dev}:${current.ino}`
  } catch {
    return undefined
  }
}

export function buildAgentApprovalPreview(input: unknown, binding: WebTurnBinding) {
  if (input === null || typeof input !== 'object') return
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== Object.prototype && prototype !== null) return
  const keys = Reflect.ownKeys(input)
  if (keys.some(key => {
    if (typeof key !== 'string') return true
    const descriptor = Object.getOwnPropertyDescriptor(input, key)
    return !descriptor?.enumerable || !('value' in descriptor)
  })) return
  const definition = describeDirectBackgroundAgent(input)
  if (!definition) return
  const snapshot = Object.freeze(Object.fromEntries(Object.entries(input).sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  )))
  const { description, prompt } = snapshot
  if (!reviewableText(description, PURPOSE_MAX_BYTES) || /[\n\t]/.test(description) ||
      !reviewableText(prompt, DIGEST_COMPLETE_MAX_BYTES)) return
  const arm: AgentApprovalPreview = {
    ...binding,
    ...definition,
    description,
    prompt,
    run_in_background: true,
    input_sha256: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
  }
  return { arm, snapshot }
}

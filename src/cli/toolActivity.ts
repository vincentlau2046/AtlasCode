import { randomUUID } from 'node:crypto'
import { lstatSync, realpathSync } from 'node:fs'
import { isAbsolute, join, relative, sep } from 'node:path'
import { getCwd } from '../bootstrap'
import { getToolActivityCategory, type ToolActivityCategory, type ToolActivityObserver,
  type ToolActivityTerminal } from '../engine'
import { expandPath, type Tools } from '../shared'
import type { WebTurnBinding } from './webTurn'

type Actor = { actor: 'main' } | { actor: 'direct_agent'; agent_id: string }
type Status = ToolActivityTerminal | 'requested' | 'started'
type ActivityEvent = WebTurnBinding & Actor & {
  type: 'system'
  subtype: 'tool_activity'
  sequence: number
  activity_id: string
  category: ToolActivityCategory
  status: Status
  path?: string
}

const MAX_ACTIVITIES_PER_TURN = 256
const safeSegment = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/
const sensitiveName = /(?:secret|credential|password|passwd|passphrase|token|api[-_.]?key|access[-_.]?key|private[-_.]?key|auth|cookie|session|keychain|id[-_](?:rsa|ed25519|ecdsa|dsa)|kubeconfig|service[-_.]?account|firebase[-_.]?adminsdk|\.(?:env|pem|key|p12|pfx|ppk|jks|kdbx|tfvars|tfstate)(?:\.|$))/i
const privateConfig = /^(?:aws|azure|gcp|ssh|gnupg|netrc|pgpass|htpasswd|shadow|keys?|(?:settings|config)\.(?:json|ya?ml|toml))$/i
const encodedValue = /(?:[a-z0-9]{20,}|(?:[a-z0-9]{4,}[-_]){3}[a-z0-9]{4,})/i

export function isPublicToolActivityPath(path: string): boolean {
  const parts = path.split('/')
  return path.length <= 160 && parts.length <= 12 && parts.every(part =>
    safeSegment.test(part) && !sensitiveName.test(part) && !privateConfig.test(part) && !encodedValue.test(part))
}

export function selectDirectAgentReadTools(tools: Tools): Tools {
  return tools.filter(tool => {
    const category = getToolActivityCategory(tool)
    return category === 'read' || category === 'search' || category === 'list'
  })
}

/* eslint-disable custom-rules/no-sync-fs -- Bounded metadata checks run next to the actual tool call to avoid asynchronous reordering or stale path projection. */
function createPathProjection(cwd: string) {
  let root: string
  let initial: ReturnType<typeof lstatSync>
  try {
    root = realpathSync(cwd)
    initial = lstatSync(root)
  } catch {
    return () => undefined
  }
  return (category: ToolActivityCategory, input: unknown): string | undefined => {
    if (category === 'shell' || category === 'agent' || input === null || typeof input !== 'object') return
    const key = category === 'search' || category === 'list' ? 'path' : 'file_path'
    const path = (input as Record<string, unknown>)[key]
    if (typeof path !== 'string' || path.length > 4096 || !/^[\x21-\x7e]+$/.test(path) ||
        path.includes('\\') || path.startsWith('~') || path.split('/').some(part => part === '..' || part === '.')) return
    try {
      // Relative paths follow the tool's actual cwd. A changed scope cannot borrow the original root.
      if (getCwd() !== root) return
      const workspace = lstatSync(root)
      if (!workspace.isDirectory() || workspace.ino !== initial.ino || workspace.dev !== initial.dev) return
      const absolute = expandPath(path, root)
      const rel = relative(root, absolute)
      if (isAbsolute(rel)) return
      const parts = rel.split(sep)
      const displayPath = parts.join('/')
      if (!isPublicToolActivityPath(displayPath)) return
      let current = root
      for (const [index, part] of parts.entries()) {
        current = join(current, part)
        const entry = lstatSync(current)
        if (index < parts.length - 1 ? !entry.isDirectory() : !entry.isDirectory() && !entry.isFile()) return
      }
      return realpathSync(absolute) === absolute ? displayPath : undefined
    } catch {
      return undefined
    }
  }
}
/* eslint-enable custom-rules/no-sync-fs */

export function createToolActivity(
  binding: WebTurnBinding,
  cwd: string,
  send: (event: ActivityEvent) => Promise<void>,
) {
  const projectPath = createPathProjection(cwd)
  let opened = true
  let count = 0
  let sequence = 0

  const observer = (actor: Actor): ToolActivityObserver => tool => {
    if (!opened || count >= MAX_ACTIVITIES_PER_TURN) return
    const category = getToolActivityCategory(tool)
    if (!category) return
    count++
    const identity = { ...binding, ...actor, activity_id: randomUUID(), category }
    const emit = (status: Status, path?: string): void => {
      if (!opened) return
      // StructuredIO enqueues immediately. The admission cap bounds all writes for this turn.
      void send({
        type: 'system', subtype: 'tool_activity', ...identity, sequence: ++sequence, status,
        ...(path === undefined ? {} : { path }),
      }).catch(() => {})
    }
    emit('requested')
    return {
      started: input => emit('started', projectPath(category, input)),
      settled: status => emit(status),
    }
  }

  return {
    main: observer({ actor: 'main' }),
    direct: (agent_id: string) => observer({ actor: 'direct_agent', agent_id }),
    finish: () => { opened = false },
  }
}

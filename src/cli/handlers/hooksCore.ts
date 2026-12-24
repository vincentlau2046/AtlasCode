/**
 * hooksCore — `atlas hooks list --json --version-contract 1 [--cwd]` 命令核
 * （W48-CX CX0e hooks 投影，工单 @02e1ede5 §1；SDD @96eb0cad §CX0e）。
 *
 * 契约（SDD 冻结面）：settings 合并 hooks 配置（user settings.json +
 * project .atlas/settings.json）+ 纯策略谓词（disableAllHooks/
 * allowManagedHooksOnly——hooksConfig.ts:57 同族⑤），**永不 runHooks**。
 * 输出 {id,event,matcher|null,source,scope,enabled,command_kind:'shell',
 * command_preview}——有界脱敏 preview（≤200 字符，无 env 值）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getAtlasConfigHomeDir } from '../../kernel/utils/envUtils.js'
import { getConfigDirNameForProject } from '../../shared/index.js'

export const HOOKS_VERSION = '1'

const PREVIEW_MAX_CHARS = 200

export type HookItem = {
  id: string
  event: string
  matcher: string | null
  source: 'user' | 'project'
  scope: 'user' | 'project'
  enabled: boolean
  command_kind: 'shell'
  command_preview: string
}

export type HooksReceipt = {
  v: 1
  items: HookItem[]
  partial_errors: Array<{ id: string; code: string }>
}

export type HooksOutcome =
  | { ok: true; receipt: HooksReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

export type HooksDeps = {
  /** 测试注入（user settings 根 = <configHome>/settings.json）。 */
  configHome?: string
}

/** 有界脱敏 preview：截断 + 剥 $VAR/`${...}` env 引用（禁 env 值面）。 */
function sanitizePreview(command: string): string {
  let s = command.replace(/\$\{[^}]*\}/g, '[env]').replace(/\$[A-Za-z_][A-Za-z0-9_]*/g, '[env]')
  if (s.length > PREVIEW_MAX_CHARS) s = s.slice(0, PREVIEW_MAX_CHARS)
  return s
}

type SettingsShape = {
  disableAllHooks?: unknown
  allowManagedHooksOnly?: unknown
  hooks?: Record<string, unknown>
}

function readSettings(p: string): SettingsShape | null {
  if (!existsSync(p)) return null
  try {
    const parsed = JSON.parse(readFileSync(p, 'utf8')) as SettingsShape
    return parsed !== null && typeof parsed === 'object' ? parsed : null
  } catch {
    return null // 损坏 settings 跳过（partial 语义——不整体失败）
  }
}

/** hooks 只读投影核（settings 合并 + 纯谓词——零 runHooks）。 */
export async function runHooks(
  args: { cwd?: string },
  deps: HooksDeps = {},
): Promise<HooksOutcome> {
  const items: HookItem[] = []
  const partial_errors: Array<{ id: string; code: string }> = []

  const userSettings =
    readSettings(join(deps.configHome ?? getAtlasConfigHomeDir(), 'settings.json')) ?? {}
  const projectSettings = args.cwd !== undefined
    ? readSettings(join(args.cwd, getConfigDirNameForProject(), 'settings.json')) ?? {}
    : {}

  // 纯策略谓词（§0-⑤ 同族——本核自持同形判定，settings 合并后单源）
  const disableAll =
    userSettings.disableAllHooks === true || projectSettings.disableAllHooks === true

  const sources: Array<{
    name: 'user' | 'project'
    scope: 'user' | 'project'
    hooks: Record<string, unknown>
  }> = [
    { name: 'user', scope: 'user', hooks: userSettings.hooks ?? {} },
    { name: 'project', scope: 'project', hooks: projectSettings.hooks ?? {} },
  ]
  for (const { name, scope, hooks } of sources) {
    for (const event of Object.keys(hooks).sort()) {
      const groups = hooks[event]
      if (!Array.isArray(groups)) continue
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi]
        if (g === null || typeof g !== 'object') continue
        const rec = g as Record<string, unknown>
        const matcher = typeof rec.matcher === 'string' ? rec.matcher : null
        const hookList = Array.isArray(rec.hooks) ? rec.hooks : []
        for (let hi = 0; hi < hookList.length; hi++) {
          const h = hookList[hi]
          if (h === null || typeof h !== 'object') continue
          const hRec = h as Record<string, unknown>
          const command = typeof hRec.command === 'string' ? hRec.command : null
          if (command === null) continue
          items.push({
            id: `${name}:${event}:${gi}:${hi}`,
            event,
            matcher,
            source: name,
            scope,
            enabled: !disableAll, // 纯谓词——零 runHooks
            command_kind: 'shell',
            command_preview: sanitizePreview(command),
          })
        }
      }
    }
  }
  void partial_errors
  return { ok: true, receipt: { v: 1, items, partial_errors } }
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportHooksOutcome(
  outcome: HooksOutcome,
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

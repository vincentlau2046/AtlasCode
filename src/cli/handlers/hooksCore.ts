/**
 * hooksCore — `atlas hooks list --json --version-contract 1 [--cwd]` 命令核
 * （W48-CX CX0e hooks 投影，工单 @02e1ede5 §1；SDD @96eb0cad §CX0e）。
 *
 * 契约（SDD 冻结面）：settings 合并 hooks 配置（user settings.json +
 * project <configDirName>/settings.json）+ 纯策略谓词（disableAllHooks/
 * allowManagedHooksOnly——enabled 面消费 engine/config/hooksConfig.ts 执法侧
 * 双谓词单源〔f4 gate 必改①：policy 设真时非 managed 项 enabled:false，
 * hooksConfig getHooksFromAllowedSources :53-76 四态同形；本核只列非 managed
 * 源 → managed-only 态即全禁〕），**永不 runHooks**。
 * 输出 {id,event,matcher|null,source,scope,enabled,command_kind:'shell',
 * command_preview}——有界脱敏 preview（≤200 字符，无 env 值；安全修形 F3
 * 加性凭证脱敏：Bearer/URL userinfo/token 旗标值 → [redacted]）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getAtlasConfigHomeDir } from '../../kernel/utils/envUtils.js'
import { getConfigDirNameForProject } from '../../shared/index.js'
import {
  shouldAllowManagedHooksOnly,
  shouldDisableAllHooksIncludingManaged,
} from '../../engine/config/hooksConfig.js'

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
  /** 测试注入（policy settings——缺省 hooksConfig.ts 执法侧双谓词单源）。 */
  policySettings?: SettingsShape
}

/** 有界脱敏 preview：剥 $VAR/`${...}` env 引用（禁 env 值面）+ 凭证脱敏 + 截断。 */
function sanitizePreview(command: string): string {
  let s = command.replace(/\$\{[^}]*\}/g, '[env]').replace(/\$[A-Za-z_][A-Za-z0-9_]*/g, '[env]')
  // 安全修形 F3（加性）：内联凭证高信号模式 → [redacted]
  s = s.replace(/\b(https?:\/\/)[^\s/@]+:[^\s/@]+@/g, '$1[redacted]@') // URL userinfo
  // fail-closed（四轮 F2+五轮 F1）：未闭合引号的凭证值 → 自旗标起截尾全吞
  // （须先于部分替换跑——否则 \S+ 吞首词留尾；循环收敛至不动点——多重
  // 未闭合引号逐重吞并，同形闭引号互扰消解）
  const failClosedRe =
    /((?:--?|\b)(?:x-)?api[-_]?key|token|password|passwd|secret|credentials?|authorization)((?:\s*[=:]\s*)|\s+)("[^"]*|'[^']*)$/gi
  // 循环至不动点（六轮 F1：每次成功匹配吞并一个未闭合引号凭证值——被替换
  // 面 [redacted] 不含引号/旗标 token，可匹配旗标集严格收缩必终止；无人工
  // 次数界——>4 重未闭合引号同样全吞）
  for (;;) {
    const before = s
    s = s.replace(failClosedRe, '$1$2[redacted]')
    if (s === before) break
  }
  // scheme+credential 形（Basic/Bearer/token/digest——scheme 与值一并吞，防吞词留值）
  s = s.replace(
    /(authorization\s*[=:]\s*)(basic|bearer|token|digest)(\s+)(\S+)/gi,
    '$1$2$3[redacted]',
  )
  s = s.replace(/\b(bearer\s+)(\S+)/gi, '$1[redacted]') // 无 Authorization: 前缀的裸 Bearer
  // 残余 opaque 值（引号形含转义整体吞）
  s = s.replace(/(authorization\s*[=:]\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\S+)/gi, '$1[redacted]')
  // 凭证旗标（含 X-Api-Key 头形；单双引号值含转义整体吞）
  s = s.replace(
    /((?:--?|\b)(?:x-)?api[-_]?key|token|password|passwd|secret|credentials?)((?:\s*[=:]\s*)|\s+)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\S+)/gi,
    '$1$2[redacted]',
  )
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

  // 纯策略谓词（f4 gate 必改①：消费 hooksConfig.ts 执法侧双谓词单源；
  // deps 注入面仅供单测——生产路径零重实现）。本核只列非 managed 源：
  // policy disableAllHooks / policy allowManagedHooksOnly / 非 managed
  // disableAllHooks 三态下扫描项一律 enabled:false（managed-only 态即全禁）。
  const policyDisableAll = deps.policySettings !== undefined
    ? deps.policySettings.disableAllHooks === true
    : shouldDisableAllHooksIncludingManaged()
  const policyManagedOnly = deps.policySettings !== undefined
    ? deps.policySettings.allowManagedHooksOnly === true
    : shouldAllowManagedHooksOnly()
  const nonManagedDisableAll =
    userSettings.disableAllHooks === true || projectSettings.disableAllHooks === true
  const disableAll = policyDisableAll || policyManagedOnly || nonManagedDisableAll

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

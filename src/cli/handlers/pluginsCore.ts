/**
 * pluginsCore — `atlas plugins list --json --version-contract 1` 命令核
 * （W48-CX CX0e plugins 投影，工单 @02e1ede5 §1；SDD @96eb0cad §CX0e）。
 *
 * 契约（SDD 冻结面 + 裁定①）：**manifest-only 自建解析**（readFile
 * marketplace 清单 + 字段投影，永不 import() bundle、不碰 git/网络）——
 * 裁定①：manifest 解析面在 tui 域（§0-⑦ DEP-3 冲突面），自建落 cli 域，
 * 禁 cli→tui import；tui 侧既有读取面零触碰。损坏 manifest →
 * partial_errors:[{id,code:'corrupt_manifest'}] 不整体失败。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { getAtlasConfigHomeDir } from '../../kernel/utils/envUtils.js'

export const PLUGINS_VERSION = '1'

export type PluginItem = {
  id: string
  display_name: string
  version: string | null
  source: string
  scope: 'user' | 'project'
  enabled: boolean
  effective: boolean
  permissions: string[]
  error: string | null
}

export type PluginsReceipt = {
  v: 1
  items: PluginItem[]
  partial_errors: Array<{ id: string; code: string }>
}

export type PluginsOutcome =
  | { ok: true; receipt: PluginsReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

export type PluginsDeps = {
  /** 测试注入（marketplace 根 = <configHome>/plugins/marketplaces）。 */
  configHome?: string
}

const MARKETPLACE_MANIFESTS = ['marketplace.json', '.claude-plugin/marketplace.json']

/** plugins 只读投影核（manifest-only——零 bundle import/零 git/零网络）。 */
export async function runPlugins(
  _args: { cwd?: string },
  deps: PluginsDeps = {},
): Promise<PluginsOutcome> {
  const root = join(
    deps.configHome ?? getAtlasConfigHomeDir(),
    'plugins',
    'marketplaces',
  )
  const items: PluginItem[] = []
  const partial_errors: Array<{ id: string; code: string }> = []
  if (existsSync(root)) {
    for (const mkt of readdirSync(root).sort()) {
      const mktDir = join(root, mkt)
      let raw: string | null = null
      for (const name of MARKETPLACE_MANIFESTS) {
        const p = join(mktDir, name)
        if (existsSync(p)) {
          try {
            raw = readFileSync(p, 'utf8')
          } catch {
            raw = null
          }
          break
        }
      }
      if (raw === null) continue // 无清单目录跳过（非损坏）
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        partial_errors.push({ id: mkt, code: 'corrupt_manifest' })
        continue
      }
      const o = parsed as { name?: unknown; plugins?: unknown }
      const entryList = Array.isArray(o.plugins) ? o.plugins : []
      for (const e of entryList) {
        if (e === null || typeof e !== 'object') continue
        const rec = e as Record<string, unknown>
        const id = typeof rec.name === 'string' ? rec.name : null
        if (id === null) continue
        items.push({
          id,
          display_name: typeof rec.displayName === 'string' ? rec.displayName : id,
          version: typeof rec.version === 'string' ? rec.version : null,
          source: 'marketplace',
          scope: 'user',
          enabled: false, // 安装/启用面 = unsupported 域（诚实 false，不显可点击）
          effective: false,
          permissions: [],
          error: null,
        })
      }
    }
  }
  return { ok: true, receipt: { v: 1, items, partial_errors } }
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportPluginsOutcome(
  outcome: PluginsOutcome,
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

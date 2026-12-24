/**
 * skillsCore — `atlas skills list --json --version-contract 1 [--cwd]` 命令核
 * （W48-CX CX0e skills 投影，工单 @02e1ede5 §1；SDD @96eb0cad §CX0e）。
 *
 * 契约（SDD 冻结面）：SKILL.md frontmatter 扫描（parseFrontmatter
 * frontmatterParser.ts:125 纯助手④），**永不执行 `!` shell 块、不改系统提示**。
 * user 根 = <configHome>/skills；project 根 = <cwd>/.atlas/skills。
 * 损坏 frontmatter → partial_errors:[{id,code:'corrupt_frontmatter'}]。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseFrontmatter } from '../../memory/index.js'
import { getAtlasConfigHomeDir } from '../../kernel/utils/envUtils.js'
import { getConfigDirNameForProject } from '../../shared/index.js'

export const SKILLS_VERSION = '1'

export type SkillItem = {
  id: string
  display_name: string
  description: string | null
  source: 'user' | 'project'
  scope: 'user' | 'project'
  enabled: boolean
  effective: boolean
}

export type SkillsReceipt = {
  v: 1
  items: SkillItem[]
  partial_errors: Array<{ id: string; code: string }>
}

export type SkillsOutcome =
  | { ok: true; receipt: SkillsReceipt }
  | { ok: false; code: 'invalid_request' | 'unavailable'; message?: string }

export type SkillsDeps = {
  /** 测试注入（user skills 根 = <configHome>/skills）。 */
  configHome?: string
}

function scanSkillDir(
  root: string,
  source: 'user' | 'project',
  items: SkillItem[],
  partial_errors: Array<{ id: string; code: string }>,
): void {
  if (!existsSync(root)) return
  for (const dir of readdirSync(root).sort()) {
    const skillMd = join(root, dir, 'SKILL.md')
    if (!existsSync(skillMd)) continue
    let content: string
    try {
      content = readFileSync(skillMd, 'utf8')
    } catch {
      partial_errors.push({ id: dir, code: 'corrupt_frontmatter' })
      continue
    }
    try {
      const { frontmatter } = parseFrontmatter(content, skillMd)
      const name = typeof frontmatter.name === 'string' && frontmatter.name.trim() !== '' ? frontmatter.name : null
      if (name === null) {
        partial_errors.push({ id: dir, code: 'corrupt_frontmatter' })
        continue
      }
      items.push({
        id: name,
        display_name: name,
        description: typeof frontmatter.description === 'string' ? frontmatter.description : null,
        source,
        scope: source,
        enabled: true, // 在盘即投影面（安装/开关 = unsupported 域）
        effective: true,
      })
    } catch {
      partial_errors.push({ id: dir, code: 'corrupt_frontmatter' })
    }
  }
}

/** skills 只读投影核（frontmatter 扫描——零执行/零提示词触碰）。 */
export async function runSkills(
  args: { cwd?: string },
  deps: SkillsDeps = {},
): Promise<SkillsOutcome> {
  const items: SkillItem[] = []
  const partial_errors: Array<{ id: string; code: string }> = []
  scanSkillDir(
    join(deps.configHome ?? getAtlasConfigHomeDir(), 'skills'),
    'user',
    items,
    partial_errors,
  )
  if (args.cwd !== undefined) {
    scanSkillDir(join(args.cwd, getConfigDirNameForProject(), 'skills'), 'project', items, partial_errors)
  }
  return { ok: true, receipt: { v: 1, items, partial_errors } }
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportSkillsOutcome(
  outcome: SkillsOutcome,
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

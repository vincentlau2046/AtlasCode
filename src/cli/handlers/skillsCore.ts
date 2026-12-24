/**
 * skillsCore — `atlas skills list --json --version-contract 1 [--cwd]` 命令核
 * （W48-CX CX0e skills 投影，工单 @02e1ede5 §1；SDD @96eb0cad §CX0e）。
 *
 * 契约（SDD 冻结面）：SKILL.md frontmatter 扫描（parseFrontmatter
 * frontmatterParser.ts:125 纯助手④），**永不执行 `!` shell 块、不改系统提示**。
 * user 根 = <configHome>/skills；project 根 = <cwd>/<configDirName>/skills
 * （getConfigDirNameForProject 单源）。安全修形 F5：skill 目录/SKILL.md
 * symlink 与非 regular 拒入册 + realpath 包含判定 + project scope 祖先链
 * 检查（读面防逃逸投影）。保证边界（四轮 F3 登记）：lstat/realpath→read
 * 链与实际 readFileSync 之间的并发置换（symlink TOCTOU race）在本核一次性
 * 进程只读投影的威胁模型外——本核非权限边界，投影消费方以执法侧（SkillTool
 * 加载）为准；node:fs 同步 API 无 openat(O_NOFOLLOW) 等价面，并发置换保证
 * 显式不作承诺（fail-closed 静态检查已覆盖静态形态）。
 * 损坏 frontmatter → partial_errors:[{id,code:'corrupt_frontmatter'}]。
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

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

/** 三轮 F3：base→root 链上任一组件 symlink → true（祖先 symlink 面堵死）。 */
function hasSymlinkAncestor(root: string, base: string): boolean {
  const baseAbs = resolve(base)
  let cur = resolve(root)
  while (cur.length > baseAbs.length && cur.startsWith(baseAbs)) {
    try {
      if (lstatSync(cur).isSymbolicLink()) return true
    } catch {
      return true
    }
    const parent = dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return false
}

function scanSkillDir(
  root: string,
  source: 'user' | 'project',
  items: SkillItem[],
  partial_errors: Array<{ id: string; code: string }>,
  trustBase?: string,
): void {
  if (!existsSync(root)) return
  // 三轮 F3：project scope = 仓内不可信面——祖先链（如 `.atlas` 本身 symlink
  // 外指）任一 symlink 即拒扫 fail-closed；user scope = 用户自持配置（与执法
  // 侧同信面，dotfiles symlink 形合法）不设祖先链检查（头注登记）。
  if (source === 'project' && trustBase !== undefined && hasSymlinkAncestor(root, trustBase)) {
    return
  }
  // 安全修形 F5'（二轮）：扫描根本身 symlink → 拒扫（rootReal 指向外部时
  // 包含判定会对着外部根自洽——fail-closed，memoryCore 根形同族）
  try {
    const rst = lstatSync(root)
    if (rst.isSymbolicLink() || !rst.isDirectory()) return
  } catch {
    return
  }
  let rootReal: string
  try {
    rootReal = realpathSync(root)
  } catch {
    return
  }
  for (const dir of readdirSync(root).sort()) {
    // 安全修形 F5：skill 目录 symlink → 跳过（读面防逃逸投影，memoryCore list 同族）
    try {
      if (lstatSync(join(root, dir)).isSymbolicLink()) continue
    } catch {
      continue
    }
    const skillMd = join(root, dir, 'SKILL.md')
    // SKILL.md 必须 = root 内常规文件（symlink/非 regular 拒 + realpath 包含判定）
    try {
      const st = lstatSync(skillMd)
      if (st.isSymbolicLink() || !st.isFile()) continue
      const realFile = realpathSync(skillMd)
      if (realFile !== rootReal && !realFile.startsWith(rootReal + sep)) continue
    } catch {
      continue
    }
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
    scanSkillDir(
      join(args.cwd, getConfigDirNameForProject(), 'skills'),
      'project',
      items,
      partial_errors,
      args.cwd,
    )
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

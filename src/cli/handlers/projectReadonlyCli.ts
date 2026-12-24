/**
 * projectReadonlyCli — W48-CX CX0 六域只读命令族进程出口（goal/context/usage/
 * memory/plugins/skills/hooks——工单 @02e1ede5 §1；SDD @96eb0cad §CX0）。
 *
 * 出口形（D6 rc 表，tasks/files/changes Cli 同形）：ok → rc0 恰一行 JSON；
 * invalid_request（argv 违规）→ rc2；业务失败 → rc0 error JSON。早拦截路径
 * （cli.ts 先于 TUI 前向与组合根）——八零硬边界由各 core 自持（零插件
 * bundle import/零 Skill 执行/零 Hook 运行/零 MCP/零推理/零网络/零配置写入/
 * 零目录创建——list/get 读面；memory 变更面仅写 scope 根内用户数据文件，
 * 非用户配置）。
 */
/* eslint-disable custom-rules/no-process-exit -- 进程出口形（filesCheckpointsCli 同族豁免先例） */
import { parseGoalArgs, reportGoalOutcome, runGoal } from './goalCore.js'
import { reportContextOutcome, runContext } from './contextCore.js'
import { parseUsageArgs, reportUsageOutcome, runUsage } from './usageCore.js'
import { parseMemoryArgs, reportMemoryOutcome, runMemory } from './memoryCore.js'
import { reportPluginsOutcome, runPlugins } from './pluginsCore.js'
import { reportSkillsOutcome, runSkills } from './skillsCore.js'
import { reportHooksOutcome, runHooks } from './hooksCore.js'

export const PROJECT_READONLY_DOMAINS = new Set([
  'goal',
  'context',
  'usage',
  'memory',
  'plugins',
  'skills',
  'hooks',
])

const io = {
  stdout: (line: string) => process.stdout.write(line + '\n'),
  stderr: (line: string) => process.stderr.write(line + '\n'),
}

/**
 * 投影域严格 argv 解析（f4 gate 必改②：位置参数缺席或闭集外 → 拒——
 * `hooks enable x` / `skills run foo` / `context foo` / `plugins install`
 * 一律 rc2 unsupported，堵 CX-07 旁路面；未知旗标拒；支持集 = --json /
 * --version-contract / --cwd）。tests 消费（CX0-T39）。
 */
export type ParsedSimpleArgs =
  | { ok: true; cwd?: string }
  | { ok: false; reason: string }

export function parseSimpleDomainArgs(rest: string[]): ParsedSimpleArgs {
  let cwd: string | undefined
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!
    if (a === '--json') continue
    if (a === '--version-contract' || a.startsWith('--version-contract=')) {
      if (a === '--version-contract') i++
      continue
    }
    if (a === '--cwd' || a.startsWith('--cwd=')) {
      const v = a === '--cwd' ? rest[++i] : a.slice('--cwd='.length)
      if (v === undefined) return { ok: false, reason: 'missing --cwd value' }
      cwd = v
      continue
    }
    if (a.startsWith('--')) return { ok: false, reason: `unknown option ${a}` }
    return { ok: false, reason: `unsupported argument ${a} (read-only projection domain takes no positional arguments)` }
  }
  return { ok: true, ...(cwd !== undefined ? { cwd } : {}) }
}

/** CX0 六域早拦截总入口（argv = 除去 bin 后全量，argv[0] = 域名词）。 */
export async function dispatchProjectReadonly(argv: string[]): Promise<void> {
  const domain = argv[0]!
  const rest = argv.slice(1)
  try {
    switch (domain) {
      case 'goal': {
        const parsed = parseGoalArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas goal: ${parsed.reason}\nusage: atlas goal --json --version-contract 1 [--cwd <dir>] --session-id <id>`)
          process.exit(2)
        }
        process.exit(reportGoalOutcome(await runGoal(parsed), io))
      }
      case 'context': {
        const parsed = parseSimpleDomainArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas context: ${parsed.reason}\nusage: atlas context --json --version-contract 1 [--cwd <dir>]`)
          process.exit(2)
        }
        process.exit(reportContextOutcome(await runContext(parsed), io))
      }
      case 'usage': {
        const parsed = parseUsageArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas usage: ${parsed.reason}\nusage: atlas usage --json --version-contract 1 [--session-id <id>]`)
          process.exit(2)
        }
        process.exit(reportUsageOutcome(await runUsage(parsed), io))
      }
      case 'memory': {
        const parsed = parseMemoryArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas memory: ${parsed.reason}\nusage: atlas memory list|get|create|update|delete --json --version-contract 1 --scope project|user [--path <p>] [--cwd <dir>]`)
          process.exit(2)
        }
        process.exit(reportMemoryOutcome(await runMemory(parsed), io))
      }
      case 'plugins': {
        const parsed = parseSimpleDomainArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas plugins: ${parsed.reason}\nusage: atlas plugins --json --version-contract 1 [--cwd <dir>]`)
          process.exit(2)
        }
        process.exit(reportPluginsOutcome(await runPlugins(parsed), io))
      }
      case 'skills': {
        const parsed = parseSimpleDomainArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas skills: ${parsed.reason}\nusage: atlas skills --json --version-contract 1 [--cwd <dir>]`)
          process.exit(2)
        }
        process.exit(reportSkillsOutcome(await runSkills(parsed), io))
      }
      case 'hooks': {
        const parsed = parseSimpleDomainArgs(rest)
        if (parsed.ok === false) {
          io.stderr(`atlas hooks: ${parsed.reason}\nusage: atlas hooks --json --version-contract 1 [--cwd <dir>]`)
          process.exit(2)
        }
        process.exit(reportHooksOutcome(await runHooks(parsed), io))
      }
    }
  } catch (e) {
    // 内部错误 → rc1（D6 内部失败面）
    io.stderr(`atlas ${domain}: internal error: ${(e as Error).message}`)
    process.exit(1)
  }
}

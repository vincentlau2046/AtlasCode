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
        let cwd: string | undefined
        for (let i = 0; i < rest.length; i++) {
          if (rest[i] === '--cwd') cwd = rest[i + 1]
        }
        process.exit(reportContextOutcome(await runContext({ cwd }), io))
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
        let cwd: string | undefined
        for (let i = 0; i < rest.length; i++) {
          if (rest[i] === '--cwd') cwd = rest[i + 1]
        }
        process.exit(reportPluginsOutcome(await runPlugins({ cwd }), io))
      }
      case 'skills': {
        let cwd: string | undefined
        for (let i = 0; i < rest.length; i++) {
          if (rest[i] === '--cwd') cwd = rest[i + 1]
        }
        process.exit(reportSkillsOutcome(await runSkills({ cwd }), io))
      }
      case 'hooks': {
        let cwd: string | undefined
        for (let i = 0; i < rest.length; i++) {
          if (rest[i] === '--cwd') cwd = rest[i + 1]
        }
        process.exit(reportHooksOutcome(await runHooks({ cwd }), io))
      }
    }
  } catch (e) {
    // 内部错误 → rc1（D6 内部失败面）
    io.stderr(`atlas ${domain}: internal error: ${(e as Error).message}`)
    process.exit(1)
  }
}

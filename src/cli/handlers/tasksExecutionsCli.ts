/* eslint-disable custom-rules/no-process-exit -- CLI tasks 查询命令合法进程出口点（D6 退出表 rc 形；tasksListCli 同款豁免先例） */
/**
 * tasksExecutionsCli — `atlas tasks executions get|list` 进程出口（D6 退出表
 * 落地面，tasksListCli 同形）。查询面零 hooks/零持久化——纯只读无 headless
 * bootstrap 注入。
 *
 * rc 形（D6 家族同文）：
 *   - 成功/业务失败 rc0 + 恰一行 JSON（{v:1,…} 回执或 {v:1,error:code,…}）；
 *   - argv 语法违规 → rc2，stdout 空，stderr 安全诊断（usage，无参数值回显）；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名）。
 */
import {
  parseTasksExecutionsArgs,
  reportTasksExecutionsOutcome,
  runTasksExecutionsGet,
  runTasksExecutionsList,
  TASKS_EXECUTIONS_USAGE,
} from './tasksExecutionsCore'

export async function dispatchTasksExecutions(argv: string[]): Promise<void> {
  const parsed = parseTasksExecutionsArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[tasks] invalid arguments (${parsed.reason});\n${TASKS_EXECUTIONS_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const outcome =
      parsed.verb === 'get'
        ? await runTasksExecutionsGet({ cwd: parsed.cwd, executionId: parsed.executionId })
        : await runTasksExecutionsList({ cwd: parsed.cwd })
    const rc = reportTasksExecutionsOutcome(outcome, {
      stdout: l => process.stdout.write(l + '\n'),
      stderr: () => {},
    })
    process.exit(rc)
  } catch (e) {
    process.stderr.write(
      `[tasks] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

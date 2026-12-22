/* eslint-disable custom-rules/no-process-exit -- CLI tasks 读命令合法进程出口点（D6 退出表 rc 形；tasksWriteCli 同款豁免先例） */
/**
 * tasksListCli — `atlas tasks list` 进程出口（D6 退出表落地面，tasksWriteCli
 * 同形）。读面零 hooks/零持久化——无 headless bootstrap 注入（写面 wire
 * 面为 hook runner 所需，list 纯只读零触）。
 *
 * rc 形（D6 家族同文）：
 *   - 成功/业务失败 rc0 + 恰一行 JSON（{v:1,…} 回执或 {v:1,error:code,…}）；
 *   - argv 语法违规（缺参/未知旗标/写旗标/缺 --json/未知版本契约/位置参数）
 *     → rc2，stdout 空，stderr 安全诊断（usage，无参数值回显）；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名）。
 */
import {
  parseTasksListArgs,
  reportTasksListOutcome,
  runTasksList,
  TASKS_LIST_USAGE,
} from './tasksListCore'

export async function dispatchTasksList(argv: string[]): Promise<void> {
  const parsed = parseTasksListArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[tasks] invalid arguments (${parsed.reason});\n${TASKS_LIST_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const outcome = await runTasksList({ cwd: parsed.cwd })
    const rc = reportTasksListOutcome(outcome, {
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

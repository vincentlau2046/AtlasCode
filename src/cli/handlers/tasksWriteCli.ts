/* eslint-disable custom-rules/no-process-exit -- CLI tasks 写命令合法进程出口点（D6 退出表 rc 形；permissionsTrust 同款豁免先例） */
/**
 * tasksWriteCli — `atlas tasks create|update` 进程出口（D6 退出表落地面，
 * permissionsTrust 同形）。
 *
 * rc 形（D6 家族同文）：
 *   - 成功/业务失败 rc0 + 恰一行 JSON（{v:1,…} 回执或 {v:1,error:code,…}）；
 *   - argv 语法违规（缺参/未知旗标/缺 --json/未知版本契约）→ rc2，stdout
 *     空，stderr 安全诊断（usage，无参数值回显）；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名）。
 */
import {
  parseTasksWriteArgs,
  runTasksCreate,
  runTasksUpdate,
  TASKS_CREATE_USAGE,
  TASKS_UPDATE_USAGE,
} from './tasksWriteCore'

/**
 * headless hooks bootstrap 注入已收敛组合根（G-1/G-3 工单 v1.1 装配归位，
 * f4 批复 2026-12-25）：本进程出口不再自带装配——bootstrap-env port setter
 * 调用归位 cli/hooksWiring（组合根 5 文件闭集成员，G-3 组合根唯一不变量）
 * 的 wireTasksCliHeadlessBootstrap 单窗口变体；atlascode/cli.ts tasks
 * create|update 早拦截点于 dispatch 前调用。本文件 = 纯进程出口（D6 rc
 * 形），装配语义零在树。
 */
export async function dispatchTasksWrite(argv: string[]): Promise<void> {
  const parsed = parseTasksWriteArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[tasks] invalid arguments (${parsed.reason});\n` +
        `${TASKS_CREATE_USAGE}\n${TASKS_UPDATE_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const outcome =
      parsed.verb === 'create'
        ? await runTasksCreate({
            cwd: parsed.cwd,
            subject: parsed.subject,
            expectedRevision: parsed.expectedRevision,
            description: parsed.description,
            owner: parsed.owner,
            blockedBy: parsed.blockedBy,
          })
        : await runTasksUpdate({
            cwd: parsed.cwd,
            taskId: parsed.taskId,
            expectedRevision: parsed.expectedRevision,
            status: parsed.status,
            owner: parsed.owner,
            subject: parsed.subject,
            description: parsed.description,
            operationId: parsed.operationId,
          })
    if (outcome.ok === true) {
      process.stdout.write(JSON.stringify(outcome.receipt) + '\n')
      process.exit(0)
    }
    process.stdout.write(
      JSON.stringify({
        v: 1,
        error: outcome.code,
        ...(outcome.currentRevision !== undefined
          ? { current_revision: outcome.currentRevision }
          : {}),
        ...(outcome.message !== undefined ? { message: outcome.message } : {}),
      }) + '\n',
    )
    process.exit(0)
  } catch (e) {
    process.stderr.write(
      `[tasks] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

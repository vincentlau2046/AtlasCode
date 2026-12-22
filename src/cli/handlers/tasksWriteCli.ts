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
import { getHooksBootstrapEnv, setHooksBootstrapEnv } from '../../hooks/bootstrap-env'

/**
 * headless hooks bootstrap 注入（一次性 CLI 进程组合根）：写核默认 runner
 * 走引擎真实钩子执行器，其信任门按 isNonInteractive 官方语义跳过钩子
 * （SDK/headless = 信任隐式，taskHooks 注①「无配置源/信任门跳过 →
 * { results: [] } 正常返回」）——引擎工具面语义零变，CLI 面无钩子运行时
 * 上下文（session/transcript）不属拒绝路径。已注入（宿主先到）不覆盖。
 */
function wireHeadlessHooksBootstrap(): void {
  try {
    getHooksBootstrapEnv()
    return
  } catch {
    // 未注入 = 一次性 CLI 进程 → 落 headless 缺省注入
  }
  setHooksBootstrapEnv({
    getSessionId: () => 'cli-headless',
    getCwd: () => process.cwd(),
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
}

export async function dispatchTasksWrite(argv: string[]): Promise<void> {
  wireHeadlessHooksBootstrap()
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

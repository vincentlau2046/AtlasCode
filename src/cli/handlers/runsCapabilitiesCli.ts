/* eslint-disable custom-rules/no-process-exit -- CLI runs capabilities 合法进程出口点（D6 退出表 rc 形；tasksExecutionsCli 同款豁免先例） */
/**
 * runsCapabilitiesCli — `atlas runs capabilities` 进程出口（W46-CR CR1，
 * tasksExecutionsCli 同形）。早拦截零副作用——纯只读常量应答，无 headless
 * bootstrap 注入、零 stdin 读取、零文件写入。
 *
 * rc 形：成功 rc0 恰一行 JSON；argv 语法违规 rc2（stdout 空，stderr usage，
 * 无参数值回显）。
 */
import {
  parseRunsCapabilitiesArgs,
  runRunsCapabilities,
  RUNS_CAPABILITIES_USAGE,
} from './runsCapabilitiesCore'

export async function dispatchRunsCapabilities(argv: string[]): Promise<void> {
  const parsed = parseRunsCapabilitiesArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[runs] invalid arguments (${parsed.reason});\n${RUNS_CAPABILITIES_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const receipt = runRunsCapabilities(parsed, {
      write: l => process.stdout.write(l + '\n'),
    })
    void receipt
    process.exit(0)
  } catch (e) {
    process.stderr.write(
      `[runs] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

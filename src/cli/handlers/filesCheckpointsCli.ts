/* eslint-disable custom-rules/no-process-exit -- CLI files checkpoints 合法进程出口点（D6 退出表 rc 形；runsCapabilitiesCli 同款豁免先例） */
/**
 * filesCheckpointsCli — `atlas files checkpoints` 进程出口（W47-CD CD1b，
 * tasksListCli/runsCapabilitiesCli 同形）。rc 形：成功/业务失败 rc0（恰一行
 * JSON——业务失败 = error JSON）；argv 语法违规 rc2（stdout 空，stderr usage）。
 */
import {
  FILES_CHECKPOINTS_USAGE,
  parseFilesCheckpointsArgs,
  reportFilesCheckpointsOutcome,
  runFilesCheckpoints,
} from './filesCheckpointsCore'

export async function dispatchFilesCheckpoints(argv: string[]): Promise<void> {
  const parsed = parseFilesCheckpointsArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[files] invalid arguments (${parsed.reason});\n${FILES_CHECKPOINTS_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const outcome = await runFilesCheckpoints(argv)
    const rc = reportFilesCheckpointsOutcome(outcome, {
      stdout: l => process.stdout.write(l + '\n'),
      stderr: l => process.stderr.write(l + '\n'),
    })
    process.exit(rc)
  } catch (e) {
    process.stderr.write(
      `[files] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

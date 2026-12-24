/* eslint-disable custom-rules/no-process-exit -- CLI changes list 合法进程出口点（D6 退出表 rc 形；runsCapabilitiesCli 同款豁免先例） */
/**
 * changesListCli — `atlas changes list` 进程出口（W47-CD CD2，
 * filesCheckpointsCli 同形）。rc 形：成功/业务失败 rc0（恰一行 JSON）；
 * argv 语法违规 rc2（stdout 空，stderr usage）。
 */
import {
  CHANGES_USAGE,
  parseChangesListArgs,
  reportChangesListOutcome,
  runChangesList,
} from './changesListCore'

export async function dispatchChangesList(argv: string[]): Promise<void> {
  const parsed = parseChangesListArgs(argv)
  if (parsed.ok === false) {
    process.stderr.write(
      `[changes] invalid arguments (${parsed.reason});\n${CHANGES_USAGE}\n`,
    )
    process.exit(2)
  }
  try {
    const outcome = await runChangesList({ cwd: parsed.cwd ?? process.cwd() })
    const rc = reportChangesListOutcome(outcome, {
      stdout: l => process.stdout.write(l + '\n'),
      stderr: l => process.stderr.write(l + '\n'),
    })
    process.exit(rc)
  } catch (e) {
    process.stderr.write(
      `[changes] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

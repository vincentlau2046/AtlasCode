/* eslint-disable custom-rules/no-process-exit -- CLI 查询命令合法进程出口点（D6 退出表 rc 形；atlascode/cli.ts 同款豁免先例） */
/**
 * taskSnapshotCli — `atlas tasks snapshot` 进程出口（D6 退出表落地面）。
 *
 * rc 形（D6，覆盖草稿非零退出约定）：
 *   - 成功 rc0 + 恰一行 JSON（snapshot 或 error 同形五枚举）；
 *   - 缺参/--session-id UUID 语法非法/未知 --schema-version/缺 --json →
 *     rc2，stdout 空，stderr 安全诊断（无参数回显）；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断。
 * 仅适用查询；执行仍沿 headless 终态协议。零持久化/零目录创建——核心
 * readTaskSnapshot 纯只读（见 taskSnapshot.ts 契约红线）。
 */
import {
  parseSnapshotArgs,
  readTaskSnapshot,
  reportSnapshotOutcome,
} from './taskSnapshot'

export async function dispatchTaskSnapshot(argv: string[]): Promise<void> {
  const parsed = parseSnapshotArgs(argv)
  // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === false 判别。
  if (parsed.ok === false) {
    process.stderr.write(
      `[tasks snapshot] invalid arguments (${parsed.reason}); ` +
        'usage: atlas tasks snapshot --session-id <uuid> --json --schema-version 1\n',
    )
    process.exit(2)
  }
  try {
    const outcome = await readTaskSnapshot(parsed.sessionId)
    const rc = reportSnapshotOutcome(outcome, {
      stdout: (line: string) => process.stdout.write(line + '\n'),
      stderr: (line: string) => process.stderr.write(line + '\n'),
    })
    process.exit(rc)
  } catch (e) {
    // 未预期内部错误 rc1：stdout 恒空（恰一行 JSON 契约不破），stderr 仅
    // 安全诊断（错误类名，无消息体回显——D7 同源数据边界纪律）。
    process.stderr.write(
      `[tasks snapshot] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

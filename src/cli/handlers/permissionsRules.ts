/* eslint-disable custom-rules/no-process-exit -- CLI 管理命令合法进程出口点（D6 退出表 rc 形；permissionsCapabilities 同款豁免先例） */
/**
 * permissionsRules — `atlascode permissions rules list|revoke|result`
 * 进程出口（D6 退出表落地面；W-APPROVALRULES-1 W5，0.1.156 候；冻结契约
 * §5「第二进程可调」）。
 *
 * rc 形（D6，permissionsCapabilities 同形）：
 *   - 成功/业务失败 rc0 + 恰一行 JSON（`{v:1,…}` 或 `{v:1,"error":code,…}`；
 *     stdout 恒单行）；
 *   - argv 形 invalid_request → rc2，stdout 空，stderr 单行安全诊断 + usage；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名——D7 同源
 *     数据边界纪律）。
 *
 * 响应核心 = ../permissionsRulesCore（list 安全预览禁原始参数；revoke 事务；
 * result 本进程最近保存结果）。
 */
import {
  RULES_USAGE,
  buildRulesListResponse,
  buildRulesRevokeResponse,
  buildRulesResultResponse,
  parseRulesArgs,
} from '../permissionsRulesCore'

export async function dispatchPermissionsRules(
  argv: string[],
): Promise<void> {
  const parsed = parseRulesArgs(argv)
  // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === false 判别。
  if (parsed.ok === false) {
    process.stderr.write(
      `[permissions rules] invalid arguments (${parsed.reason})\n${RULES_USAGE}`,
    )
    process.exit(2)
  }
  try {
    let line: string
    if (parsed.command === 'list') {
      line = await buildRulesListResponse()
    } else if (parsed.command === 'revoke') {
      line = await buildRulesRevokeResponse(parsed.ruleId)
    } else {
      line = buildRulesResultResponse(parsed.operationId)
    }
    process.stdout.write(line + '\n')
    process.exit(0)
  } catch (e) {
    process.stderr.write(
      `[permissions rules] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

/* eslint-disable custom-rules/no-process-exit -- CLI 信任管理命令合法进程出口点（D6 退出表 rc 形；permissionsCapabilities/permissionsRules 同款豁免先例） */
/**
 * permissionsTrust — `atlascode permissions trust status|grant|revoke` 进程
 * 出口（D6 退出表落地面；W-0138A W2，0.1.157 候；SDD v1.1 @8d485e33 §2.4/§2.5）。
 *
 * rc 形（D6 家族同形）：
 *   - 成功/业务失败 rc0 + 恰一行 JSON（`{v:1,…}` 或 `{v:1,"error":code,…}`；
 *     status 读失败 = 业务错误 rc0 形且**禁 effective/direct 字段**——裁决③
 *     fail-closed 全拒，否决提案 C 半状态）；
 *   - argv 形 invalid_request（语法不可解析）→ rc2，stdout 空，stderr 单行
 *     安全诊断 + usage；**语义/枚举违规（workspace_id 缺 w- 前缀、
 *     expected_revision 负值）→ rc0 invalid_request**（审计必改 1 钉界）；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名——D7 同源
 *     数据边界纪律）；fs 面（EACCES/ENOSPC 等带 code）→ rc0 storage_error
 *     （§2.4 业务错误表）。
 *
 * 响应核心 = ../permissionsTrustCore（契约红线见其头注：写键同源/状态幂等/
 * expected_revision 主担/零权限面触碰——只动 hasTrustDialogAccepted 一键 +
 * trustRevision 计数）。workspace_mismatch = 实算 computeTrustIdentity(cwd)
 * 比对 --workspace-id（§2.1 防路径替换/链接换目标旧 ID 撞写——A-T07）。
 *
 * 脱敏红线（裁决⑥）：inherited_from 及一切绝对路径禁入日志/分享/导出/
 * 诊断包，仅本机 stdout 契约面（本 handler stderr 恒无路径——rc2/rc1 仅
 * 安全诊断行）。
 */
import {
  TRUST_USAGE,
  applyTrustChange,
  computeTrustIdentity,
  parseTrustArgs,
  queryTrustStatus,
  type TrustWriteOutcome,
} from '../permissionsTrustCore'

export async function dispatchPermissionsTrust(
  argv: string[],
): Promise<void> {
  const parsed = parseTrustArgs(argv)
  // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === false 判别。
  if (parsed.ok === false) {
    if (parsed.kind === 'semantic') {
      // 审计必改 1：语法可解析但枚举/语义违规 → rc0 invalid_request（业务
      // 错误同形 stdout 恰一行 JSON）。
      process.stdout.write(JSON.stringify({ v: 1, error: 'invalid_request' }) + '\n')
      process.exit(0)
    }
    process.stderr.write(
      `[permissions trust] invalid arguments (${parsed.reason})\n${TRUST_USAGE}`,
    )
    process.exit(2)
  }
  try {
    const args = parsed.args
    const cwd = args.cwd ?? process.cwd()

    if (args.command === 'status') {
      const r = queryTrustStatus(cwd)
      // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === true/false 判别。
      const line =
        r.ok === true
          ? JSON.stringify(r.status)
          : JSON.stringify({ v: 1, error: r.errorCode })
      process.stdout.write(line + '\n')
      process.exit(0)
    }

    // grant/revoke：workspace 身份比对（A-T07）→ 写核。
    const identity = computeTrustIdentity(cwd)
    if (args.workspaceId !== identity.workspaceId) {
      process.stdout.write(
        JSON.stringify({ v: 1, error: 'workspace_mismatch' }) + '\n',
      )
      process.exit(0)
    }
    let w: TrustWriteOutcome
    try {
      w = applyTrustChange({
        action: args.command,
        cwd,
        expectedRevision: args.expectedRevision!,
        operationId: args.operationId!,
        deps: {},
      })
    } catch (e) {
      if ((e as { code?: string }).code !== undefined) {
        // fs 面错误（EACCES/ENOSPC/…）→ §2.4 storage_error 业务错误 rc0。
        process.stdout.write(
          JSON.stringify({ v: 1, error: 'storage_error' }) + '\n',
        )
        process.exit(0)
      }
      throw e
    }
    const line =
      w.ok === true
        ? JSON.stringify({
            v: 1,
            workspace_id: identity.workspaceId,
            revision: w.revision,
            result: w.result,
            // 裁决①：operation_id 回执原样携带（关联/审计标签，不进判定）。
            operation_id: args.operationId,
          })
        : w.code === 'revision_conflict'
          ? JSON.stringify({
              v: 1,
              error: 'revision_conflict',
              current_revision: w.currentRevision,
            })
          : JSON.stringify({ v: 1, error: w.code })
    process.stdout.write(line + '\n')
    process.exit(0)
  } catch (e) {
    // 未预期内部错误 rc1：stdout 恒空（恰一行 JSON 契约不破），stderr 仅
    // 安全诊断（错误类名，无消息体回显——D7 同源数据边界纪律）。
    process.stderr.write(
      `[permissions trust] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

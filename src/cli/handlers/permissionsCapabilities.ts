/* eslint-disable custom-rules/no-process-exit -- CLI 查询命令合法进程出口点（D6 退出表 rc 形；taskSnapshotCli 同款豁免先例） */
/**
 * permissionsCapabilities — `atlascode permissions capabilities` 进程出口
 * （D6 退出表落地面；W-APPROVALRULES-1 W1b-ii，0.1.156 候）。
 *
 * rc 形（D6，taskSnapshotCli / models resolve 同形）：
 *   - 成功 rc0 + 恰一行 JSON（snapshot；stdout 恒单行，零 banner/诊断行）；
 *   - argv 错（缺 --json / 缺或错 --version-contract / 未知参数）→ rc2，
 *     stdout 空，stderr 单行安全诊断 + usage；
 *   - 未预期内部异常 rc1，stdout 空，stderr 仅安全诊断（错误类名，无消息
 *     体回显——D7 同源数据边界纪律）。
 *
 * 查询核心 = ../permissionsCapabilitiesCore（契约红线见其头注：只读——
 * 零会话创建/零规则库/零 MCP/hooks/推理/网络探测；session_id 恒 null）。
 * W-P39-1 G2（0.1.159 候）：--session-id 在场 → session 块只读投影，失败
 * 闭集 rc0 业务形（invalid_request|session_not_found|read_failed——恰一行
 * JSON {v:1,error}，与 --model invalid_request 同族形）。
 * 判定本体 = permissions 域 resolvePermissions/projectCapabilityModes 单源。
 */
import {
  buildCapabilitiesSnapshot,
  CAPABILITIES_USAGE,
  parseCapabilitiesArgs,
  buildAutoDiagnostic,
  readModelFace,
  readPersistedWorkspaceTrust,
  readPolicyForcePromptMode,
  readSessionFace,
  type CapabilitiesSessionBlock,
} from '../permissionsCapabilitiesCore'
import { isHeadlessClassifierAvailable } from '../permissionsAutoClassifier'
import { computeWorkspaceId } from '../../permissions'

export async function dispatchPermissionsCapabilities(
  argv: string[],
): Promise<void> {
  const parsed = parseCapabilitiesArgs(argv)
  // 非严格 tsconfig 布尔窄化退化坑（memory 先例）：显式 === false 判别。
  if (parsed.ok === false) {
    process.stderr.write(
      `[permissions capabilities] invalid arguments (${parsed.reason})\n${CAPABILITIES_USAGE}`,
    )
    process.exit(2)
  }
  try {
    // W-0138B（0.1.157 候，SDD §2.4/§2.5）：--model 显式参 → requested 投影；
    // 不可解析 = 语义违规 → rc0 invalid_request（A 卡同文分界——语法形已在
    // parse 层 rc2，语义形此处恰一行 JSON stdout）。
    const model = readModelFace(parsed.args.model)
    if (model.invalidRequest === true) {
      process.stdout.write(
        JSON.stringify({ v: 1, error: 'invalid_request' }) + '\n',
      )
      process.exit(0)
    }
    const cwd = process.cwd()
    // W-P39-1 G2（0.1.159 候，SDD §0）：--session-id 在场 → session 块只读
    // 投影（失败闭集 rc0 业务形恰一行 JSON——invalid_request|session_not_
    // found|read_failed；A/B 卡同文分界，语法形已归 parse 层 rc2）。
    let sessionBlock: CapabilitiesSessionBlock | undefined
    if (parsed.args.sessionId !== undefined) {
      const face = await readSessionFace(parsed.args.sessionId)
      if (face.kind !== 'ok') {
        process.stdout.write(
          JSON.stringify({ v: 1, error: face.kind }) + '\n',
        )
        process.exit(0)
      }
      sessionBlock = face.projection
    }
    const snapshot = buildCapabilitiesSnapshot(
      {
        // workspace_id 单源 = workspaceIdentity（W2——与 permission_mode 回执
        // v1 同一生成器：真实工作区根 + 用户隔离，跨进程稳定）。
        workspaceId: computeWorkspaceId(cwd),
        model: model.model,
        env: {
          policyForcePromptMode: readPolicyForcePromptMode(),
          workspaceTrusted: await readPersistedWorkspaceTrust(cwd),
          modelSupported: model.modelSupported,
          classifierAvailable: isHeadlessClassifierAvailable(),
          scopeUnambiguous: true,
        },
      },
      sessionBlock,
      // W44-CS CS2a（0.1.171 候）：additive auto_diagnostic（static-config-only
      // 诊断投影——零网络探针；脱敏边界 SDD §CS2a）。
      buildAutoDiagnostic(),
    )
    process.stdout.write(snapshot + '\n')
    process.exit(0)
  } catch (e) {
    // 未预期内部错误 rc1：stdout 恒空（恰一行 JSON 契约不破），stderr 仅
    // 安全诊断（错误类名，无消息体回显——D7 同源数据边界纪律）。
    process.stderr.write(
      `[permissions capabilities] internal error: ${e instanceof Error ? e.name : 'Unknown'}`,
    )
    process.exit(1)
  }
}

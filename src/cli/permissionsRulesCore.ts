/**
 * permissionsRulesCore — `atlascode permissions rules` 管理命令核心
 * （W-APPROVALRULES-1 W5，0.1.156 候；冻结契约 §5 D6 形）。
 *
 * 命令面（--version-contract 1 --json 强制）：
 *   - `list`：本工作区规则安全预览（rule_id/display_name/tool_name/scope/
 *     created_at/revision）——**禁原始敏感参数**（params 不出域，§5）；
 *   - `revoke --rule-id <id>`：按 id 精确撤（事务 stale/not_found 族）；
 *   - `result --operation-id <id>`：本进程最近一次规则保存结果查询
 *     （W4 lastResults 单例；未知 operation → `expired`——落钉 C 同族：
 *     失效引用是预期路径）。
 *
 * 业务码响应形（rc0 + 恰一行 JSON）：成功 `{v:1,…}`；业务失败
 * `{v:1,"error":code,…}`（七业务码 + revoke 面 not_found 扩展——Ruling
 * 登记 W5：revoke 的规则不可见态在八枚举外，属管理命令面独立码）。
 * argv 形 invalid_request = rc2 stdout 空（handler 层）。
 */
import { computeWorkspaceId } from '../permissions'
import {
  getApprovalRuleStoreDeps,
  getLastRuleResult,
  listApprovalRules,
  revokeApprovalRule,
} from './approvalRulesStore'

export const RULES_USAGE =
  'usage: atlascode permissions rules <list|revoke|result> --version-contract 1 --json' +
  ' [revoke: --rule-id <id>] [result: --operation-id <id>]'

export type RulesArgsResult =
  | {
      ok: true
      command: 'list'
    }
  | { ok: true; command: 'revoke'; ruleId: string }
  | { ok: true; command: 'result'; operationId: string }
  | { ok: false; reason: string }

/** argv 解析（严格形：--version-contract 1 --json 强制 + 子命令专属参数）。 */
export function parseRulesArgs(argv: string[]): RulesArgsResult {
  let i = 0
  if (argv.length === 0) return { ok: false, reason: 'missing subcommand' }
  const command = argv[i]!
  i += 1
  if (command !== 'list' && command !== 'revoke' && command !== 'result') {
    return { ok: false, reason: `unknown subcommand (${command})` }
  }
  let versionContract: string | undefined
  let json = false
  let ruleId: string | undefined
  let operationId: string | undefined
  for (; i < argv.length; i += 1) {
    const arg = argv[i]!
    if (arg === '--version-contract') {
      versionContract = argv[i + 1]
      i += 1
    } else if (arg === '--json') {
      json = true
    } else if (arg === '--rule-id') {
      ruleId = argv[i + 1]
      i += 1
    } else if (arg === '--operation-id') {
      operationId = argv[i + 1]
      i += 1
    } else {
      return { ok: false, reason: `unknown argument (${arg})` }
    }
  }
  if (versionContract !== '1') {
    return { ok: false, reason: '--version-contract 1 required' }
  }
  if (!json) return { ok: false, reason: '--json required' }
  if (command === 'revoke') {
    if (ruleId === undefined || ruleId === '') {
      return { ok: false, reason: 'revoke requires --rule-id <id>' }
    }
    return { ok: true, command: 'revoke', ruleId }
  }
  if (command === 'result') {
    if (operationId === undefined || operationId === '') {
      return { ok: false, reason: 'result requires --operation-id <id>' }
    }
    return { ok: true, command: 'result', operationId }
  }
  if (ruleId !== undefined || operationId !== undefined) {
    return { ok: false, reason: 'list takes no rule/operation id' }
  }
  return { ok: true, command: 'list' }
}

/** list 响应体（安全预览：禁 params——§5 原始敏感参数不出域）。 */
export async function buildRulesListResponse(): Promise<string> {
  const deps = getApprovalRuleStoreDeps()
  const { store, matched } = await listApprovalRules(deps, {
    workspace_id: computeWorkspaceId(process.cwd()),
  })
  return JSON.stringify({
    v: 1,
    revision: store.revision,
    rules: matched.map(r => ({
      rule_id: r.rule_id,
      version_contract: r.version_contract,
      display_name: r.display_name,
      tool_name: r.tool_name,
      scope: r.scope,
      created_at: r.created_at,
      revision: r.revision,
    })),
  })
}

/** revoke 响应体（业务码同形；not_found = W5 扩展码，Ruling 登记）。 */
export async function buildRulesRevokeResponse(
  ruleId: string,
): Promise<string> {
  const deps = getApprovalRuleStoreDeps()
  const result = await revokeApprovalRule(deps, {
    rule_id: ruleId,
    expected_revision: (await deps.readStore())?.revision ?? 0,
  })
  if (result.status === 'committed') {
    return JSON.stringify({ v: 1, revoked: true, revision: result.revision })
  }
  if (result.status === 'not_found') {
    return JSON.stringify({ v: 1, error: 'not_found' })
  }
  if (result.status === 'stale') {
    return JSON.stringify({ v: 1, error: 'stale', revision: result.revision })
  }
  return JSON.stringify({ v: 1, error: 'storage_error' })
}

/** result 响应体（本进程最近保存结果；未知 operation → expired 落钉 C 族）。 */
export function buildRulesResultResponse(operationId: string): string {
  const last = getLastRuleResult(operationId)
  if (last === undefined) {
    return JSON.stringify({ v: 1, error: 'expired' })
  }
  if (last.status === 'committed') {
    return JSON.stringify({
      v: 1,
      status: 'committed',
      rule_id: last.rule_id,
      revision: last.revision,
    })
  }
  return JSON.stringify({ v: 1, status: 'failed', error: last.error })
}

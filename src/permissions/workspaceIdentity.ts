/**
 * workspaceIdentity — workspace_id 单一事实源（W-APPROVALRULES-1 W2，
 * 0.1.156 候；SDD §2.2 逐字折：「workspace_id 由引擎按真实工作区根和用户
 * 隔离生成，跨进程稳定」）。
 *
 * 形：`w-` + sha256(`<user>\n<normalized root>`) 前 16 hex。消费面 =
 * permission_mode 回执 v1（print.ts）+ capabilities 查询（W1b-ii）——两处
 * 同源（冻结契约 §6 对齐改定：字段名 workspace_id，与 scope 术语一致）。
 * user 取 os.userInfo().username（异常回落 env.USER / 空）；root 经
 * node normalize（同 config 键规范化语义——正斜杠统一）。
 */

import { createHash } from 'crypto'
import { normalize } from 'path'
import { userInfo } from 'os'

export function resolveWorkspaceUser(): string {
  try {
    return userInfo().username
  } catch {
    return process.env.USER ?? ''
  }
}

export function computeWorkspaceId(root: string, user?: string): string {
  const u = user ?? resolveWorkspaceUser()
  const hash = createHash('sha256')
    .update(`${u}\n${normalize(root).replace(/\\/g, '/')}`)
    .digest('hex')
  return `w-${hash.slice(0, 16)}`
}

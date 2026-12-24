/**
 * tasksWriteCore — `atlas tasks create|update` 写命令核心（W-P40-2 AC-07，
 * 工单 v1.0 @05563dae + v1.1 实勘定形；D6 族 rc 形与 trust/capabilities
 * 同文）。
 *
 * 面定形（F4 裁定冻结 §1 + W-P40-4 C5-(i) v1.2 @ccd55759 §7）：
 *   create: --json --version-contract 1 --cwd <dir> --subject <text>
 *           --expected-revision <n>
 *           [--description <text>] [--owner <id>] [--blocked-by <id>]…
 *   update: --json --version-contract 1 --cwd <dir> --task-id <id>
 *           --expected-revision <n> [--status <pending|in_progress|completed>]
 *           [--owner <id>] [--subject <text>] [--description <text>]
 *           [--operation-id <str>]
 *
 * ── W-P40-4 列命名空间契约（C3-(a) 终裁显文，SDD @52ede2d3 §2.1 判据段）──
 * `atlas tasks create/update` 写**项目列**（resolveProjectConfigKey(cwd) =
 * git-root canonical 键）；宿主 TaskListPanel snapshot 读**会话私有列**
 * （tasks/<sanitize(session_id)>/）。**两群体不相交，写后读不可见**——CLI
 * 写入对宿主会话面板零可见，宿主会话任务对 CLI 项目列零可见。CAS
 * （expected_revision）保证范围 = **项目列内** CLI↔全写者（engine 工具/
 * swarm/TUI 经同列键时）并发；跨列无保证可言。宿主需项目列可见性 = 读
 * face 扩展后续卡（G1 同形）。拒写会话列 = 禁形（CLI 无 --session-id，
 * 零改动即冻结拒绝形——T-17 腿断言 argparse 拒绝）。
 * revision 语义（D3 + 显文增补）= **写事件计数**：含语义 no-op 覆写；
 * deleteTask 主任务 unlink 不 bump（删除非 create/update 面）；create
 * hook_rejected 回滚 deleteTask 亦不回退计数（单调，红线④延续）。
 *
 * 红线（§2 冻结）：① 写键 = 发起进程 workspace 作用域（resolveProjectConfigKey
 * 单源 = trust 同门 canonical 键——跨端隔离 = 路径作用域自然成形，跨端探测
 * 禁）；② expected_revision 乐观并发 = trust 0.1.157 先例逐字（冲突 →
 * {error:'revision_conflict', current_revision} rc0；目标态已达 → 幂等呈现
 * revision 不变；operation_id 仅审计 echo 非去重键）；③ 写核走引擎 tasks 域
 * 既有持久化路径（createTaskWithRevision/updateTaskWithRevision——列锁内
 * 计数器同锁推进，零旁路直写）；④ Hook 拒绝语义零变（create = 引擎工具同形
 * 回滚 deleteTask + 显文；update = 工具同形不回滚 + 显文——均 rc0 禁静默）；
 * ⑤ 未信任工作区 → rc0 scope_denied 业务拒绝（trust status 查询同源判定，
 * 0.1.161 realpath 归一后形）。
 *
 * 失败枚举闭集（预注 1，六值冻结）：
 *   invalid_request（语义违规/空 subject/非法 status/blocked-by 悬空或跨列
 *                    ——snapshot 投影器 dangling blockedBy inconsistent 整读
 *                    红线同理，D3 悬空整单拒同形）
 *   revision_conflict（expected_revision 锁内新鲜重读不匹配）
 *   task_not_found（独立值，禁混 session_not_found）
 *   scope_denied（trust-gate 拒绝——P40 预览族自然值）
 *   hook_rejected（TaskCreated/TaskCompleted hook 阻塞——engine 语义零变）
 *   storage_error（引擎写失败/trust config 基础设施故障——trust 族
 *                  config_corrupted/read_failed 在本卡面并入 infra 族）
 *
 * rc 形（D6）：成功/业务失败 rc0 恰一行 JSON（{v:1,…} 或
 * {v:1,error:code,…}）；argv 语法违规 rc2 stdout 空；未预期内部异常 rc1。
 */
import {
  createTaskWithRevision,
  deleteTask,
  getTask,
  listTasks,
  TASK_STATUSES,
  updateTaskWithRevision,
} from '../../engine/tasks/tasks.js'
import {
  getTaskCreatedHookMessage,
  getTaskCompletedHookMessage,
  runTaskCreatedHooks,
  runTaskCompletedHooks,
} from '../../hooks/taskHooks'
import { resolveProjectConfigKey } from '../../kernel/utils/configWriteCore.js'
import {
  queryTrustStatus,
  type TrustCoreDeps,
} from '../permissionsTrustCore.js'

export const TASKS_WRITE_VERSION = '1'

export const TASKS_CREATE_USAGE =
  'usage: atlas tasks create --json --version-contract 1 --cwd <dir> --subject <text> --expected-revision <n> [--description <text>] [--owner <id>] [--blocked-by <id>]…'
export const TASKS_UPDATE_USAGE =
  'usage: atlas tasks update --json --version-contract 1 --cwd <dir> --task-id <id> --expected-revision <n> [--status <pending|in_progress|completed>] [--owner <id>] [--subject <text>] [--description <text>] [--operation-id <str>]'

export type ParsedTasksWriteArgs =
  | {
      ok: true
      verb: 'create'
      cwd: string
      subject: string
      expectedRevision: number
      description?: string
      owner?: string
      blockedBy: string[]
    }
  | {
      ok: true
      verb: 'update'
      cwd: string
      taskId: string
      expectedRevision: number
      status?: string
      owner?: string
      subject?: string
      description?: string
      operationId?: string
    }
  | { ok: false; reason: string }

function isFlag(value: string): boolean {
  return value.startsWith('--')
}

/** D6 参数面解析（rc2 形判别；缺 --json / 未知 --version-contract / 未知旗标 / 缺值缺参）。 */
export function parseTasksWriteArgs(argv: string[]): ParsedTasksWriteArgs {
  if (argv.length === 0 || (argv[0] !== 'create' && argv[0] !== 'update')) {
    return { ok: false, reason: 'verb must be create or update' }
  }
  const verb = argv[0]
  const rest = argv.slice(1)
  if (!rest.includes('--json')) {
    return { ok: false, reason: 'missing --json' }
  }
  const contractIdx = rest.findIndex(
    a => a === '--version-contract' || a.startsWith('--version-contract='),
  )
  if (contractIdx === -1) {
    return { ok: false, reason: 'missing --version-contract' }
  }
  const contractEq = rest[contractIdx]!.startsWith('--version-contract=')
  const contract = contractEq
    ? rest[contractIdx]!.slice('--version-contract='.length)
    : rest[contractIdx + 1]
  if (contract !== TASKS_WRITE_VERSION) {
    return {
      ok: false,
      reason: `unsupported --version-contract (expected ${TASKS_WRITE_VERSION})`,
    }
  }

  const getString = (name: string): string | undefined => {
    const idx = rest.findIndex(
      a => a === name || a.startsWith(`${name}=`),
    )
    if (idx === -1) return undefined
    const entry = rest[idx]!
    if (entry.startsWith(`${name}=`)) return entry.slice(name.length + 1)
    const next = rest[idx + 1]
    if (next === undefined || isFlag(next)) return undefined
    return next
  }
  const getAll = (name: string): string[] => {
    const values: string[] = []
    for (let i = 0; i < rest.length; i++) {
      const entry = rest[i]!
      if (entry === name) {
        const next = rest[i + 1]
        if (next !== undefined && !isFlag(next)) {
          values.push(next)
          i++
        }
      } else if (entry.startsWith(`${name}=`)) {
        values.push(entry.slice(name.length + 1))
      }
    }
    return values
  }

  const cwd = getString('--cwd')
  if (cwd === undefined) return { ok: false, reason: 'missing --cwd' }

  const allowedCreate = new Set([
    '--json',
    '--version-contract',
    '--cwd',
    '--subject',
    '--expected-revision',
    '--description',
    '--owner',
    '--blocked-by',
  ])
  const allowedUpdate = new Set([
    '--json',
    '--version-contract',
    '--cwd',
    '--task-id',
    '--expected-revision',
    '--status',
    '--owner',
    '--subject',
    '--description',
    '--operation-id',
  ])
  const known = verb === 'create' ? allowedCreate : allowedUpdate
  for (const entry of rest) {
    if (!isFlag(entry)) continue
    const name = entry.includes('=') ? entry.slice(0, entry.indexOf('=')) : entry
    if (!known.has(name)) {
      return { ok: false, reason: `unknown flag ${name}` }
    }
  }

  if (verb === 'create') {
    const subject = getString('--subject')
    if (subject === undefined || subject.trim() === '') {
      return { ok: false, reason: 'missing --subject' }
    }
    // C5-(i)（D4 终裁 CLI 必选）：create 绑 expected_revision——客户端
    // 契约 = 先知列版本（首列 = 0〔trustRevision 首写形 ENOENT→0〕或上一次
    // 回执 revision；冲突回执 current_revision = re-read 出口——禁自动重试，
    // 并发同名合法新建不可分辨限显文）。
    const expectedRaw = getString('--expected-revision')
    if (expectedRaw === undefined || !/^\d+$/.test(expectedRaw)) {
      return { ok: false, reason: 'missing or invalid --expected-revision (non-negative integer)' }
    }
    return {
      ok: true,
      verb: 'create',
      cwd,
      subject,
      expectedRevision: parseInt(expectedRaw, 10),
      description: getString('--description'),
      owner: getString('--owner'),
      blockedBy: getAll('--blocked-by'),
    }
  }

  const taskId = getString('--task-id')
  if (taskId === undefined || taskId.trim() === '') {
    return { ok: false, reason: 'missing --task-id' }
  }
  const expectedRaw = getString('--expected-revision')
  if (expectedRaw === undefined || !/^\d+$/.test(expectedRaw)) {
    return { ok: false, reason: 'missing or invalid --expected-revision (non-negative integer)' }
  }
  const status = getString('--status')
  if (status !== undefined && !TASK_STATUSES.includes(status as never)) {
    return {
      ok: false,
      reason: `invalid --status (expected one of ${TASK_STATUSES.join('|')})`,
    }
  }
  // update --subject 同 create 非空规约（安全 review #3：空/空白 subject
  // 落盘会毒化快照投影面——safeText('')→null→inconsistent 整读）。
  const updateSubject = getString('--subject')
  if (updateSubject !== undefined && updateSubject.trim() === '') {
    return { ok: false, reason: 'invalid --subject (must be non-empty)' }
  }
  return {
    ok: true,
    verb: 'update',
    cwd,
    taskId,
    expectedRevision: parseInt(expectedRaw, 10),
    status,
    owner: getString('--owner'),
    subject: getString('--subject'),
    description: getString('--description'),
    operationId: getString('--operation-id'),
  }
}

/** Hook 面注入缝（单测离线；缺省 = 引擎真实 runner——工具面同源）。 */
export type TasksWriteHookDeps = {
  runCreated?: typeof runTaskCreatedHooks
  runCompleted?: typeof runTaskCompletedHooks
}

export type TasksWriteCoreDeps = TrustCoreDeps & TasksWriteHookDeps

export type TasksWriteErrorCode =
  | 'invalid_request'
  | 'revision_conflict'
  | 'task_not_found'
  | 'scope_denied'
  | 'hook_rejected'
  | 'storage_error'

/**
 * D6 封闭面显文（P1 rider 修形 B，f4 采认 2026-12-25 低-卫生级）：本域
 * storage_error 为 bare catch 封闭面——内因被吞（「storage_error stderr
 * 空」曾在发布件裸解包探针上伪装成引擎败因，root-cause 定谳 = bun 打包对
 * createRequire 动态形不内联 × 裸解包布局 MODULE_NOT_FOUND，判定单 §九
 * @e0f7f5d5）。ATLAS_DEBUG_STORAGE=1 时 stderr 单行内因输出（scope+错误
 * 体）；默认恒静默——对外 JSON 契约零变。
 */
export function reportStorageDebug(scope: string, e: unknown): void {
  if (process.env.ATLAS_DEBUG_STORAGE) {
    console.error(`[storage-debug] ${scope}:`, e)
  }
}

/** 显文站点名册（判别腿 L6 引用链全形锚——新增 catch 站点须同步登记）。 */
export const _storageDebugScopes = [
  'tasks.create.list',
  'tasks.create.write',
  'tasks.update.write',
] as const

export type TasksWriteOutcome =
  | { ok: true; receipt: Record<string, unknown> }
  | {
      ok: false
      code: TasksWriteErrorCode
      currentRevision?: number
      message?: string
    }

/** trust-gate（红线 ⑤：trust status 查询同源判定；基础设施故障 → storage_error）。 */
function checkTrustGate(
  cwd: string,
  deps: TasksWriteCoreDeps,
): TasksWriteErrorCode | null {
  const trustDeps: TrustCoreDeps = {}
  if (deps.file !== undefined) trustDeps.file = deps.file
  if (deps.readFileText !== undefined) trustDeps.readFileText = deps.readFileText
  const trust = queryTrustStatus(cwd, trustDeps)
  if (trust.ok === false) {
    return 'storage_error'
  }
  if (trust.status.effective !== true) {
    return 'scope_denied'
  }
  return null
}

/** create 写核（红线 ①-④ 全链 + C5-(i) create CAS；T-01/02/03/07/08/09/16 腿本体）。 */
export async function runTasksCreate(
  args: {
    cwd: string
    subject: string
    expectedRevision: number
    description?: string
    owner?: string
    blockedBy?: string[]
  },
  deps: TasksWriteCoreDeps = {},
): Promise<TasksWriteOutcome> {
  const gate = checkTrustGate(args.cwd, deps)
  if (gate !== null) return { ok: false, code: gate }

  const blockedBy = args.blockedBy ?? []
  const taskListId = resolveProjectConfigKey(args.cwd)
  // blocked-by 引擎核验（红线 ①/工单 ④：存在性——悬空/跨列引用 = 本列
  // 不存在 → invalid_request；snapshot 投影器 dangling blockedBy inconsistent
  // 整读红线同理）。
  if (blockedBy.length > 0) {
    let existing: Awaited<ReturnType<typeof listTasks>>
    try {
      existing = await listTasks(taskListId)
    } catch (e) {
      reportStorageDebug('tasks.create.list', e)
      return { ok: false, code: 'storage_error' }
    }
    const ids = new Set(existing.map(t => t.id))
    const missing = blockedBy.filter(id => !ids.has(id))
    if (missing.length > 0) {
      return { ok: false, code: 'invalid_request' }
    }
  }

  const runCreated = deps.runCreated ?? runTaskCreatedHooks
  let created: Awaited<ReturnType<typeof createTaskWithRevision>>
  try {
    // C5-(i)：expected_revision 直传（引擎锁内 CAS——非本列当前值 →
    // conflict 形零写入；回执 current_revision = 客户端 re-read 出口）。
    created = await createTaskWithRevision(
      taskListId,
      {
        subject: args.subject,
        description: args.description ?? '',
        status: 'pending',
        blocks: [],
        blockedBy,
        ...(args.owner !== undefined ? { owner: args.owner } : {}),
      },
      args.expectedRevision,
    )
  } catch (e) {
    reportStorageDebug('tasks.create.write', e)
    return { ok: false, code: 'storage_error' }
  }
  if ('conflict' in created) {
    return {
      ok: false,
      code: 'revision_conflict',
      currentRevision: created.currentRevision,
    }
  }

  // Hook 拒绝语义零变（红线 ④）：引擎工具同形 = 回滚 deleteTask + 阻塞
  // 消息显文（TaskCreated hook feedback）——rc0 hook_rejected 禁静默。
  const hookResult = await runCreated(created.id, args.subject, args.description)
  if (hookResult.blockingError) {
    try {
      await deleteTask(taskListId, created.id)
    } catch {
      // 回滚失败不吞 hook 拒绝显文（存储态经 D5 digest 下次读可见）。
    }
    return {
      ok: false,
      code: 'hook_rejected',
      message: getTaskCreatedHookMessage(hookResult.blockingError),
    }
  }

  return {
    ok: true,
    receipt: {
      v: 1,
      task_id: created.id,
      revision: created.revision,
      status: 'pending',
      subject: args.subject,
      description: args.description ?? '',
      blocks: [],
      blockedBy,
      ...(args.owner !== undefined ? { owner: args.owner } : {}),
    },
  }
}

/** update 写核（expected_revision CAS 先例逐字 + TaskCompleted hook 零变）。 */
export async function runTasksUpdate(
  args: {
    cwd: string
    taskId: string
    expectedRevision: number
    status?: string
    owner?: string
    subject?: string
    description?: string
    operationId?: string
  },
  deps: TasksWriteCoreDeps = {},
): Promise<TasksWriteOutcome> {
  const gate = checkTrustGate(args.cwd, deps)
  if (gate !== null) return { ok: false, code: gate }

  const taskListId = resolveProjectConfigKey(args.cwd)
  const updates: {
    status?: (typeof TASK_STATUSES)[number]
    owner?: string
    subject?: string
    description?: string
  } = {}
  if (args.status !== undefined) {
    updates.status = args.status as (typeof TASK_STATUSES)[number]
  }
  if (args.owner !== undefined) updates.owner = args.owner
  if (args.subject !== undefined) {
    // 直调面双防（parse 面同规约前置；安全 review #3——空 subject 落盘 =
    // 快照投影 inconsistent 毒化，invalid_request 拒绝零写入）。
    if (args.subject.trim() === '') {
      return { ok: false, code: 'invalid_request' }
    }
    updates.subject = args.subject
  }
  if (args.description !== undefined) updates.description = args.description
  if (Object.keys(updates).length === 0) {
    return { ok: false, code: 'invalid_request' }
  }

  const statusBefore = await getTask(taskListId, args.taskId)
  let outcome: Awaited<ReturnType<typeof updateTaskWithRevision>>
  try {
    outcome = await updateTaskWithRevision(
      taskListId,
      args.taskId,
      updates,
      args.expectedRevision,
    )
  } catch (e) {
    reportStorageDebug('tasks.update.write', e)
    return { ok: false, code: 'storage_error' }
  }
  if (outcome.ok === false) {
    if (outcome.code === 'revision_conflict') {
      return {
        ok: false,
        code: 'revision_conflict',
        currentRevision: outcome.currentRevision,
      }
    }
    return { ok: false, code: 'task_not_found' }
  }

  // TaskCompleted hook（引擎工具语义零变：status 迁移入 completed 触发；
  // 阻塞 = 不回滚 + 显文——rc0 hook_rejected 禁静默）。
  if (
    args.status === 'completed' &&
    statusBefore !== null &&
    statusBefore.status !== 'completed'
  ) {
    const runCompleted = deps.runCompleted ?? runTaskCompletedHooks
    const hookResult = await runCompleted(
      args.taskId,
      outcome.task.subject,
      outcome.task.description,
    )
    if (hookResult.blockingError) {
      return {
        ok: false,
        code: 'hook_rejected',
        message: getTaskCompletedHookMessage(hookResult.blockingError),
      }
    }
  }

  return {
    ok: true,
    receipt: {
      v: 1,
      task_id: args.taskId,
      revision: outcome.revision,
      result: 'updated',
      ...(args.operationId !== undefined
        ? { operation_id: args.operationId }
        : {}),
    },
  }
}

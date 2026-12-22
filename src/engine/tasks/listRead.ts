/**
 * listRead — `atlas tasks list` 项目列读核（W-P40-6，工单 v1.2 @ecf61fdf §8
 * 终裁 + SDD @6f54436f 全案；0.1.168 候）。
 *
 * ── 读面一致性模型（钉件②落文位，预注 1 三条）──
 * 1. **逐文件原子替换前提**：写面全部落盘 = tmp+rename（0.1.166 choke 同形）
 *    ——读者所见每个文件要么旧要么新全量，无部分写窗口。写面若引入非原子
 *    写形，本模型失效（写面改动须回本头注重审）。
 * 2. **revision 陈旧窗容忍（禁内部补偿重读）**：写核序 = 先写任务后 bump
 *    计数器——list 可读见「新任务 + 旧 revision」陈旧窗；处置 = 容忍不补偿，
 *    原样返回所见。消费端 warm-up（list → create --expected-revision）撞窗
 *    = expected 偏旧 → CAS conflict 回执 current_revision = 安全向
 *    re-discover 兜底（W-P40-4 D5 发现制零变）。本读核禁补偿重读（禁
 *    「读后发现变化再读一遍」族——补偿重读把竞窗变成不一致窗口假象）。
 *    范围钉清（f4 @d609bb45 §11）：「已完成依赖可见性过滤」（blockedBy 中
 *    已完成依赖静默剔除）= snapshot 同族投影语义（非损坏面）；本核较
 *    snapshot 严的仅 blocks 悬空一项（见下投影后检查）——禁再扩 scope。
 * 3. **R-4 at-rest vs 瞬态判别序**（预注 1③）：原子替换下瞬态撕裂不存在
 *    ——读程任何畸形（.revision 缺失但有任务 / revision 损坏 / 任务 JSON
 *    损坏 / 白名单违形 / status 闭集出集〔预注 2a，与写面 TASK_STATUSES
 *    三值单源——防手改存储出集值流入宿主呈现〕/ 悬空 blockedBy）= 驻留
 *    损坏 = at-rest = 全量 fail-closed inconsistent（不重试不修复不跳过
 *    不部分返回——禁误修）。unavailable 仅留给基础设施不可达（tasks 根
 *    ENOTDIR/EACCES 族）。
 * 4. **落店判别（钉件④，R-4 显文形）**：本核只落 **engine 店单源**——键 =
 *    resolveProjectConfigKey(cwd)（与写面 tasksWriteCore 同函数同参，warm-up
 *    闭环结构前提：list revision 与 create CAS expected 同源同店）；kernel/
 *    TUI 店零触 = 结构性排除（本文件零 kernel import，跨店合并无代码路径
 *    可走）。有损键目录名裂缝（engine 单射 `-h<sha24>` vs kernel 裸
 *    sanitize）= W-P40-4 §3.3 known boundary——登记不修不告警不弥合；
 *    kernel 列投影需求回工单另开卡（禁跨店合并禁误修）。
 *
 * C3-(a) 两列互斥 + D1 双义显文：本核 revision = **写事件计数器**（number，
 * `.revision` 文件，与 create/update 写回执 revision 同义同源——warm-up
 * 出口）；snapshot（engine/tasks/snapshot.ts）revision = D5 内容哈希
 * （string）——同词不同义跨两命令，消费端禁混族。list = 项目列读
 * （f(cwd canonical)）；snapshot = 会话私有列读（f(session_id)）。
 *
 * 投影单源：白名单校验/悬空依赖判别/数字感知排序 = snapshot.ts 既有
 * projectTasks（复用零 delta）；本核仅增 description 投影支（safeText，
 * 可选整键省略——owner 同形）与 `.revision` 计数器读（本地严格语法守卫，
 * tasks.ts readTaskListRevision 同形——它把 ENOENT 收敛为 0，本核需区分
 * 「ENOENT 且有任务」畸形 vs「ENOENT 且无任务」virgin，故自带读）。
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getTasksDir } from './tasks.js'
import {
  compareTaskIds,
  parseTaskFile,
  projectTasks,
  safeText,
  TASK_SNAPSHOT_MAX_SUBJECT_BYTES,
  TASK_SNAPSHOT_MAX_TASKS,
} from './snapshot.js'

export type TaskListEntry = {
  task_id: string
  subject: string
  status: string
  owner?: string
  description?: string
  blocks: string[]
  blockedBy: string[]
}

export type TaskListReadOutcome =
  | { kind: 'result'; revision: number; tasks: TaskListEntry[] }
  | {
      kind: 'error'
      code: 'unavailable' | 'inconsistent' | 'too_large'
      message: string
    }

type RevisionState =
  | { kind: 'value'; value: number }
  | { kind: 'absent' }
  | { kind: 'corrupt' }

/** `.revision` 严格读（语法守卫与 tasks.ts:601 readTaskListRevision 同形；
 * ENOENT 不收敛——返回 absent 交判别序结合任务在场性定形）。 */
async function readRevisionState(dir: string): Promise<RevisionState> {
  let content: string
  try {
    content = await readFile(join(dir, '.revision'), 'utf-8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return { kind: 'absent' }
    }
    return { kind: 'corrupt' }
  }
  const trimmed = content.trim()
  const value = Number.parseInt(trimmed, 10)
  if (
    !/^\d+$/.test(trimmed) ||
    !Number.isSafeInteger(value) ||
    String(value) !== trimmed
  ) {
    return { kind: 'corrupt' }
  }
  return { kind: 'value', value }
}

/**
 * 项目列读（判别序 = SDD §5 伪码逐字；纯只读——零写零锁零目录创建）。
 */
export async function readProjectTaskList(
  taskListId: string,
): Promise<TaskListReadOutcome> {
  const dir = getTasksDir(taskListId)
  let files: string[]
  try {
    files = await readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      // virgin 单形（R-3/预注 3：{v,revision:0,tasks:[]}——readTaskListRevision
      // ENOENT→0 同源常数）。
      return { kind: 'result', revision: 0, tasks: [] }
    }
    return {
      kind: 'error',
      code: 'unavailable',
      message: 'tasks directory not readable',
    }
  }
  const jsonFiles = files.filter(f => f.endsWith('.json')).sort(compareTaskIds)
  if (jsonFiles.length > TASK_SNAPSHOT_MAX_TASKS) {
    return {
      kind: 'error',
      code: 'too_large',
      message: `task count ${jsonFiles.length} exceeds limit ${TASK_SNAPSHOT_MAX_TASKS}`,
    }
  }
  const raws: Array<Record<string, unknown>> = []
  for (const f of jsonFiles) {
    let raw: string
    try {
      raw = await readFile(join(dir, f), 'utf-8')
    } catch {
      // 判别序③：原子替换下读程缺/不可读 = 驻留损坏（T-08 单支直证）。
      return {
        kind: 'error',
        code: 'inconsistent',
        message: `task file unreadable: ${f}`,
      }
    }
    const record = parseTaskFile(raw)
    if (record === null) {
      return {
        kind: 'error',
        code: 'inconsistent',
        message: `corrupt task file: ${f}`,
      }
    }
    raws.push(record)
  }
  const projected = projectTasks(raws)
  if ('inconsistent' in projected) {
    return { kind: 'error', code: 'inconsistent', message: projected.inconsistent }
  }
  const rev = await readRevisionState(dir)
  if (rev.kind === 'corrupt') {
    return {
      kind: 'error',
      code: 'inconsistent',
      message: 'corrupt task list revision file',
    }
  }
  if (rev.kind === 'absent' && jsonFiles.length > 0) {
    return {
      kind: 'error',
      code: 'inconsistent',
      message: 'revision file missing with tasks present',
    }
  }
  const byId = new Map(raws.map(r => [r['id'], r]))
  // 必改 1(a) @d609bb45 §11：悬空 blocks post-projection 检查 → inconsistent
  //（对齐冻结 D5 文字「悬空依赖=inconsistent fail-closed」——list 较 snapshot
  // 严：snapshot projectTasks 不查 blocks 悬空 = 冻结 outlier，D1 双义显文
  // 同款处置登记。裁据：deleteTask 仅 create hook 回滚调用方 → 合法路径
  // 悬空不可产生 → fail-closed 零可用性代价）。
  for (const t of projected.tasks) {
    for (const depId of t.blocks) {
      if (!byId.has(depId)) {
        return {
          kind: 'error',
          code: 'inconsistent',
          message: `dangling blocks ${depId} on task ${t.id}`,
        }
      }
    }
  }
  const tasks: TaskListEntry[] = projected.tasks.map(t => {
    const source = byId.get(t.id)
    const description =
      source === undefined ? null : safeText(source['description'], TASK_SNAPSHOT_MAX_SUBJECT_BYTES)
    return {
      task_id: t.id,
      subject: t.subject,
      status: t.status,
      ...(t.owner !== undefined ? { owner: t.owner } : {}),
      ...(description !== null ? { description } : {}),
      blocks: t.blocks,
      blockedBy: t.blockedBy,
    }
  })
  return {
    kind: 'result',
    revision: rev.kind === 'value' ? rev.value : 0,
    tasks,
  }
}

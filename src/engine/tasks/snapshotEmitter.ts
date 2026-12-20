/**
 * task_snapshot 事件发射器（W-ATLASWEB036 ④ 切片2——工单 §4「接入」：
 * task_snapshot 事件 = 每次提交成功后 + 最终 result 前各一次权威快照；
 * 删最后一项发空表；终局即使 revision 同也发；查询与事件同一投影器
 * （engine/tasks/snapshot.ts 单源）。
 *
 * 发射通道 = sdkEventQueue（enqueueSdkEvent headless 门 + drainSdkEvents
 * 4 站点，task_started/终态事件同通道先例）。
 *
 * 域门（D4）：仅私有列发射——getTaskListId() !== getSessionId()（env
 * ATLAS_TASK_LIST_ID / teammate / team 优先级命中）= 不安全域，事件静默
 * 关闭（工具面启动期拒绝在 print.ts runHeadless 校验段）。
 *
 * 读取失败处置（落钉 j 显文）：终局（final=true）读取失败禁旧表/空表
 * 冒充 → 显式 error 事件（code ∈ 五枚举同形）；回合中提交后事件读取失败
 * （写者进行中窗口，落钉 h）→ 跳过本帧（终局权威快照兜底）。
 */
import { getSessionId } from 'src/bootstrap'
import { enqueueSdkEvent } from '../coordinator/tasks/sdkEventQueue.js'
import { getTaskListId, getTasksDir, onTasksUpdated } from './tasks.js'
import { readTaskSnapshotFromDir, type TaskSnapshotOutcome } from './snapshot.js'
import { isTaskSnapshotEventsEnabled } from './snapshotState.js'

/** D4 域门：非私有列 = 不安全域（opt-in 启动期拒绝面共用判定）。 */
export function hasUnsafeTaskDomain(): boolean {
  try {
    return getTaskListId() !== getSessionId()
  } catch {
    return true
  }
}

async function readCurrentSnapshot(): Promise<TaskSnapshotOutcome> {
  const sessionId = getSessionId()
  return readTaskSnapshotFromDir(getTasksDir(sessionId), sessionId)
}

/**
 * 发射一次权威快照事件。final=true（终局 result 前）读取失败发显式
 * error 事件；final=false（提交后）读取失败静默跳过（写者窗口）。
 */
export async function emitTaskSnapshotEvent(final: boolean): Promise<void> {
  if (!isTaskSnapshotEventsEnabled()) return
  if (hasUnsafeTaskDomain()) return
  const outcome = await readCurrentSnapshot()
  if (outcome.kind === 'result') {
    enqueueSdkEvent({
      type: 'system',
      subtype: 'task_snapshot',
      snapshot: outcome.result,
    })
    return
  }
  if (!final) return
  enqueueSdkEvent({
    type: 'system',
    subtype: 'task_snapshot',
    error: { code: outcome.code, message: outcome.message },
  })
}

let subscribed = false

/** 幂等挂提交后发射支（tasksUpdated 总线 = 每次写提交成功后通知）。 */
export function ensureTaskSnapshotEventSubscription(): void {
  if (subscribed) return
  subscribed = true
  onTasksUpdated(() => {
    void emitTaskSnapshotEvent(false).catch(() => {})
  })
}

/** 测试复位（subscription + 状态归属 snapshotState 各自面）。 */
export function resetTaskSnapshotEmitterForTesting(): void {
  subscribed = false
}

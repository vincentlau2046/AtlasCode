/**
 * task snapshot 事件 opt-in 状态（W-ATLASWEB036 ④ 切片2/3）。
 *
 * 独立微模块（零依赖）断 tasks.ts ↔ snapshotEmitter 循环：tasks.ts
 * isTodoV2Enabled 读态、print.ts runHeadless 启动期校验后写态。
 * 状态语义：--task-snapshot-version 1 = true（事件发射 + 四 Task 工具
 * opt-in）；flag 缺席 = false（零行为变更）。
 */
let taskSnapshotEventsEnabled = false

export function setTaskSnapshotEventsEnabled(v: boolean): void {
  taskSnapshotEventsEnabled = v
}

export function isTaskSnapshotEventsEnabled(): boolean {
  return taskSnapshotEventsEnabled
}

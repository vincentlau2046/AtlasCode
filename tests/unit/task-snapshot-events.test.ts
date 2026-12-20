/**
 * W-ATLASWEB036 ④ W-TASKSNAPSHOT-1 切片2 — task_snapshot 事件发射器判别
 * 单测：提交后事件（tasksUpdated 总线）+ 终局事件（final=true revision 同
 * 也发）+ 删最后一项发空表 + 终局读取失败发显式 error（禁旧表/空表冒充，
 * 落钉 j）+ 不安全域静默关（D4）+ isTodoV2Enabled opt-in 启四 Task 工具
 *（切片3）。
 */
import { describe, expect, it, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setIsInteractive, switchSession } from '../../src/bootstrap/index.js'
import {
  drainSdkEvents,
  resetSdkEventQueueForTesting,
} from '../../src/engine/coordinator/tasks/sdkEventQueue.js'
import {
  emitTaskSnapshotEvent,
  hasUnsafeTaskDomain,
  resetTaskSnapshotEmitterForTesting,
} from '../../src/engine/tasks/snapshotEmitter.js'
import {
  setTaskSnapshotEventsEnabled,
  isTaskSnapshotEventsEnabled,
} from '../../src/engine/tasks/snapshotState.js'
import {
  createTask,
  deleteTask,
  getTaskListId,
} from '../../src/engine/tasks/tasks.js'
import { isTodoV2Enabled } from '../../src/engine/tasks/tasks.js'

const UUID = 'b2c3d4e5-f6a7-4b2c-9d3e-234567890abc'
let TMP: string
const prevTaskListIdEnv = process.env['ATLAS_TASK_LIST_ID']

beforeEach(() => {
  TMP = mkdtempSync(join(tmpdir(), 'task-snap-ev-'))
  process.env['ATLAS_CONFIG_DIR'] = TMP
  delete process.env['ATLAS_TASK_LIST_ID']
  setTaskSnapshotEventsEnabled(true)
  setIsInteractive(false) // enqueueSdkEvent 仅 headless 排队
  resetSdkEventQueueForTesting()
  resetTaskSnapshotEmitterForTesting()
  switchSession(UUID)
})
afterEach(() => {
  rmSync(TMP, { recursive: true, force: true })
  setTaskSnapshotEventsEnabled(false)
  setIsInteractive(true)
  if (prevTaskListIdEnv !== undefined) {
    process.env['ATLAS_TASK_LIST_ID'] = prevTaskListIdEnv
  } else {
    delete process.env['ATLAS_TASK_LIST_ID']
  }
})

function drainSubtypes(): string[] {
  return drainSdkEvents().map(e =>
    (e as { subtype?: string }).subtype ?? '?',
  )
}

describe('W-TASKSNAPSHOT-1 切片2 task_snapshot 事件', () => {
  const mkTask = (subject: string) =>
    ({ subject, description: '', status: 'pending', blocks: [], blockedBy: [] }) as const

  it('提交后事件：createTask → 快照事件（同投影器 revision 形）', async () => {
    await createTask(UUID, mkTask('subj'))
    await emitTaskSnapshotEvent(false)
    const events = drainSdkEvents()
    expect(events).toHaveLength(1)
    const ev = events[0] as {
      type: string
      subtype: string
      snapshot?: { schemaVersion: number; sessionId: string; mode: string; revision: string; tasks: unknown[] }
    }
    expect(ev.type).toBe('system')
    expect(ev.subtype).toBe('task_snapshot')
    expect(ev.snapshot?.schemaVersion).toBe(1)
    expect(ev.snapshot?.sessionId).toBe(UUID)
    expect(ev.snapshot?.mode).toBe('private')
    expect(ev.snapshot?.tasks).toHaveLength(1)
    expect(ev.snapshot?.revision).toMatch(/^[0-9a-f]{64}$/)
    expect(getTaskListId()).toBe(UUID) // 私有列同形（派生 = sessionId）
  })

  it('删最后一项 → 空表快照事件（非不发）', async () => {
    const id = await createTask(UUID, mkTask('only'))
    await deleteTask(UUID, id)
    await emitTaskSnapshotEvent(false)
    const events = drainSdkEvents()
    const ev = events[0] as { snapshot?: { tasks: unknown[] } }
    expect(ev.snapshot?.tasks).toEqual([])
  })

  it('终局事件：revision 同也发；读取失败发显式 error（禁空表冒充）', async () => {
    await emitTaskSnapshotEvent(true) // 空列终局也发
    expect(drainSubtypes()).toEqual(['task_snapshot'])
    // 列目录变文件 → 读取失败 → error 事件（非空表冒充）
    const dir = join(TMP, 'tasks', UUID)
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(join(TMP, 'tasks'), { recursive: true })
    writeFileSync(dir, 'not a dir')
    await emitTaskSnapshotEvent(true)
    const events = drainSdkEvents()
    const ev = events[0] as { error?: { code: string } }
    expect(ev.error?.code).toBe('unavailable')
    // 回合中（final=false）读取失败 → 跳过本帧
    await emitTaskSnapshotEvent(false)
    expect(drainSdkEvents()).toHaveLength(0)
  })

  it('不安全域静默关：ATLAS_TASK_LIST_ID 命中 → 事件不发 + hasUnsafeTaskDomain true', async () => {
    process.env['ATLAS_TASK_LIST_ID'] = 'shared-col'
    expect(hasUnsafeTaskDomain()).toBe(true)
    await createTask(UUID, mkTask('subj'))
    await emitTaskSnapshotEvent(true)
    expect(drainSdkEvents()).toHaveLength(0)
  })

  it('开关关 = 零行为变更（flag 缺席面）', async () => {
    setTaskSnapshotEventsEnabled(false)
    expect(isTaskSnapshotEventsEnabled()).toBe(false)
    await createTask(UUID, mkTask('subj'))
    await emitTaskSnapshotEvent(true)
    expect(drainSdkEvents()).toHaveLength(0)
  })

  it('切片3：opt-in 启四 Task 工具——enabled → isTodoV2Enabled true（headless 态）', () => {
    setIsInteractive(false)
    setTaskSnapshotEventsEnabled(false)
    expect(isTodoV2Enabled()).toBe(false) // 基线：headless 关
    setTaskSnapshotEventsEnabled(true)
    expect(isTodoV2Enabled()).toBe(true) // opt-in 启用
  })
})

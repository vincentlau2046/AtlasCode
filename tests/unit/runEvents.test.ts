/**
 * runEvents — W46-CR CR0 `--run-events-version 1` run_event 判别单测
 * （工单 docs/2026-12-24-w46-cr-ticket.md v1.0 @b2114fb0 §1/§2；SDD §CR0
 * 锚 = PR head 96eb0cad。防漂移条款：新腿自正典号新编——CR0-T01 起，禁复用
 * CE2-1~19 / W44 / W45 各族正典号。）
 *
 * 腿映射：
 *   CR0-T01  未带旗标（disabled）→ drain 零 run_event（旧消费者零新行负控，
 *            CR-08 兼容面 substance）
 *   CR0-T02  带旗标 running 事件形逐字（v/turn_id/parent_run_id:null/kind/
 *            sequence/description/output{text,truncated}/started_at；
 *            session_id 经 drain 信封）
 *   CR0-T03  终态三形 completed/failed/stopped + ended_at 仅终态在场
 *   CR0-T04  sequence 单调递增进程内唯一（两任务交错）
 *   CR0-T05  output >32KiB 截断 truncated:true（字节界+UTF-8 不破）；≤界不截
 *   CR0-T06  run_event 零 output_file 断言（序列化面禁路径泄漏）
 *   CR0-T07  run_id 显式映射：公开 uuid 八段形 ≠ 内部 task_id；同 turn 同
 *            task 映射稳定（不重复结算）
 *   CR0-T08  CR-07：新 turn（reset）→ 同 task 新 run_id（独立序列）
 *   CR0-T09  封闭枚举 kind/status 运行时守卫
 *   CR0-T10  CR-02 双域不串：run_event 无 execution_id、task_execution 无
 *            run_id（两命名空间隔离）
 *   CR0-T11  无 running 观测的终态 = 禁发射（诚实边界——禁伪造 started_at/kind）
 *
 * 零网络零真网关——sdkEventQueue headless 门经 setIsInteractive(false) +
 * hooks bootstrap 注入（wpce2 同形 harness）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  emitRunEventTransition,
  isRunEventsEnabled,
  resetRunEventsForTesting,
  setRunEventOutputReaderForTesting,
  setRunEventsEnabled,
  truncateRunOutput,
  type RunEvent,
} from '../../src/engine/coordinator/tasks/runEvents.js'
import {
  drainSdkEvents,
  enqueueSdkEvent,
  resetSdkEventQueueForTesting,
} from '../../src/engine/coordinator/tasks/sdkEventQueue.js'
import {
  forceCloseBackgroundTask,
  resetBackgroundTaskRegistryForTesting,
  setBackgroundTaskSpawnerForTesting,
  spawnBackgroundTask,
} from '../../src/engine/tools/bash/backgroundTaskRegistry.js'
import type { ChildProcess } from 'child_process'
import {
  resetHooksBootstrapEnv,
  setHooksBootstrapEnv,
} from '../../src/hooks/bootstrap-env'
import { setIsInteractive } from '../../src/bootstrap/index.js'

function runEventsOf(events: Array<Record<string, unknown>>): RunEvent[] {
  return events.filter(e => e['subtype'] === 'run_event') as unknown as RunEvent[]
}
void runEventsOf

let workspace: string

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'w46cr-run-'))
  setHooksBootstrapEnv({
    getSessionId: () => 'test-headless',
    getCwd: () => workspace,
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
  setIsInteractive(false)
  setRunEventOutputReaderForTesting(() => ({ text: '', truncated: false }))
})

afterEach(() => {
  resetRunEventsForTesting()
  resetSdkEventQueueForTesting()
  resetBackgroundTaskRegistryForTesting()
  setBackgroundTaskSpawnerForTesting(null)
  setIsInteractive(true)
  resetHooksBootstrapEnv()
  rmSync(workspace, { recursive: true, force: true })
})

describe('CR0-T01 未带旗标零新行（CR-08 负控）', () => {
  test('disabled 态迁移零 run_event', () => {
    expect(isRunEventsEnabled()).toBe(false)
    expect(emitRunEventTransition({ taskId: 'task-1', status: 'running', kind: 'shell', description: 'npm test' })).toBeUndefined()
    expect(drainSdkEvents().filter(e => (e as { subtype?: string }).subtype === 'run_event')).toHaveLength(0)
  })
})

describe('CR0-T02/T03 事件形逐字 + 终态', () => {
  test('CR0-T02 running 事件形（enabled→build→enqueue→drain 全链）', () => {
    setRunEventsEnabled(true)
    const ev = emitRunEventTransition({ taskId: 'task-a', status: 'running', kind: 'shell', description: 'npm test' })
    expect(ev).toBeDefined()
    enqueueSdkEvent(ev!)
    const drained = runEventsOf(drainSdkEvents() as unknown as Array<Record<string, unknown>>)
    expect(drained).toHaveLength(1)
    const d = drained[0] as unknown as Record<string, unknown>
    // drain 信封附 uuid + session_id（CE2 同形）——事件本体形逐字：
    expect(d['type']).toBe('system')
    expect(d['subtype']).toBe('run_event')
    expect(d['v']).toBe(1)
    expect(d['parent_run_id']).toBeNull()
    expect(d['kind']).toBe('shell')
    expect(d['status']).toBe('running')
    expect(d['description']).toBe('npm test')
    expect(d['output']).toEqual({ text: '', truncated: false })
    expect(typeof d['started_at']).toBe('string')
    expect(typeof d['turn_id']).toBe('string')
    expect(typeof d['session_id']).toBe('string') // 信封层
    expect(typeof d['uuid']).toBe('string')
    expect('ended_at' in ev!).toBe(false)
    expect('session_id' in ev!).toBe(false) // 本体无——经信封附
  })

  test('CR0-T03 终态三形 + ended_at 仅终态', () => {
    setRunEventsEnabled(true)
    for (const status of ['completed', 'failed', 'stopped'] as const) {
      const id = `task-${status}`
      emitRunEventTransition({ taskId: id, status: 'running', kind: 'agent', description: 'x' })
      const ev = emitRunEventTransition({ taskId: id, status })
      expect(ev).toBeDefined()
      expect(ev!['status']).toBe(status)
      expect(typeof ev!['ended_at']).toBe('string')
    }
  })
})

describe('CR0-T04 sequence 单调', () => {
  test('两任务交错发射 sequence 严格递增且唯一', () => {
    setRunEventsEnabled(true)
    const seqs: number[] = []
    for (const [a, b] of [
      ['t1', 't2'], ['t1', 't2'], ['t2', 't1'], ['t1', 't2'],
    ] as const) {
      for (const id of [a, b]) {
        const st = seqs.length % 2 === 0 ? 'running' : 'completed'
        const ev = emitRunEventTransition({ taskId: id, status: st as 'running' | 'completed', kind: 'shell', description: 'd' })
        if (ev) seqs.push(ev['sequence'] as number)
      }
    }
    for (let i = 1; i < seqs.length; i++) {
      expect(seqs[i]).toBe(seqs[i - 1] + 1)
    }
    expect(new Set(seqs).size).toBe(seqs.length)
  })
})

describe('CR0-T05 32KiB 截断', () => {
  test('超界截断 truncated:true + UTF-8 不破；≤界不截', () => {
    const ok = 'a'.repeat(32 * 1024)
    expect(truncateRunOutput(ok)).toEqual({ text: ok, truncated: false })
    const multiByte = '核'.repeat(20 * 1024) // 60KiB UTF-8
    const cut = truncateRunOutput(multiByte)
    expect(cut.truncated).toBe(true)
    expect(Buffer.byteLength(cut.text, 'utf-8')).toBeLessThanOrEqual(32 * 1024)
    // 截断后仍为合法 UTF-8（无 replacement char 断尾）
    expect(Buffer.from(cut.text, 'utf-8').toString('utf-8')).toBe(cut.text)
  })

  test('终态 output 超 32KiB 经 reader 截断', () => {
    setRunEventsEnabled(true)
    setRunEventOutputReaderForTesting(() => ({ text: 'x'.repeat(40 * 1024), truncated: false }))
    emitRunEventTransition({ taskId: 'task-big', status: 'running', kind: 'shell', description: 'd' })
    const ev = emitRunEventTransition({ taskId: 'task-big', status: 'completed' })
    expect(ev!['output']['truncated']).toBe(true)
    expect(Buffer.byteLength(ev!['output']['text'], 'utf-8')).toBeLessThanOrEqual(32 * 1024)
  })
})

describe('CR0-T06 零 output_file 断言', () => {
  test('run_event 序列化面零 output_file 键、零路径形', () => {
    setRunEventsEnabled(true)
    setRunEventOutputReaderForTesting(() => ({ text: 'some output', truncated: false }))
    emitRunEventTransition({ taskId: 'task-p', status: 'running', kind: 'shell', description: 'd' })
    const ev = emitRunEventTransition({ taskId: 'task-p', status: 'completed' })!
    const s = JSON.stringify(ev)
    expect(s).not.toContain('output_file')
    expect(s).not.toContain('/tasks/')
    expect(s).not.toContain('.output')
  })
})

describe('CR0-T07/T08 run_id 映射形', () => {
  test('CR0-T07 公开 uuid 八段形 ≠ 内部 task_id；同 turn 映射稳定', () => {
    setRunEventsEnabled(true)
    const e1 = emitRunEventTransition({ taskId: 'internal-task-42', status: 'running', kind: 'shell', description: 'd' })!
    const e2 = emitRunEventTransition({ taskId: 'internal-task-42', status: 'completed' })!
    const uuidForm = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    expect(e1['run_id']).toMatch(uuidForm)
    expect(e1['run_id']).not.toBe('internal-task-42')
    expect(e2['run_id']).toBe(e1['run_id']) // 同 turn 同 task 稳定（无重复结算新 ID）
  })

  test('CR0-T08 新 turn 独立 run_id 序列', () => {
    setRunEventsEnabled(true)
    const e1 = emitRunEventTransition({ taskId: 'task-x', status: 'running', kind: 'agent', description: 'd' })!
    setRunEventsEnabled(true) // 新回合（新进程/新 turn = reset 语义）
    const e2 = emitRunEventTransition({ taskId: 'task-x', status: 'running', kind: 'agent', description: 'd' })!
    expect(e2['run_id']).not.toBe(e1['run_id'])
    expect(e2['sequence']).toBe(1) // 序列独立重起
  })
})

describe('CR0-T09/T10/T11 枚举与边界', () => {
  test('CR0-T09 封闭枚举 kind/status 守卫', () => {
    setRunEventsEnabled(true)
    const e1 = emitRunEventTransition({ taskId: 't', status: 'running', kind: 'workflow', description: 'd' })!
    expect(['shell', 'agent', 'workflow']).toContain(e1['kind'])
    const e2 = emitRunEventTransition({ taskId: 't', status: 'failed' })!
    expect(['running', 'completed', 'failed', 'stopped']).toContain(e2['status'])
  })

  test('CR0-T10 双域不串：run_event 零 execution_id（CE2 execution 命名空间隔离）', () => {
    setRunEventsEnabled(true)
    const ev = emitRunEventTransition({ taskId: 't', status: 'running', kind: 'shell', description: 'd' })!
    expect('execution_id' in ev).toBe(false)
    expect('task_id' in ev).toBe(false)
  })

  test('CR0-T11 无 running 观测的终态禁发射（诚实边界）', () => {
    setRunEventsEnabled(true)
    expect(emitRunEventTransition({ taskId: 'never-seen', status: 'completed' })).toBeUndefined()
    expect(drainSdkEvents().filter(e => (e as { subtype?: string }).subtype === 'run_event')).toHaveLength(0)
  })

  test('CR0-T12 Bash bg 注册表 running 沿覆盖（gate 必改 1）', () => {
    setRunEventsEnabled(true)
    // fake child（测试派生面同形——wireChild 监听 no-op，终态走 forceClose）
    setBackgroundTaskSpawnerForTesting(
      () =>
        ({
          pid: 4242,
          on: () => {},
          unref: () => {},
          kill: () => {},
        }) as unknown as ChildProcess,
    )
    const spawned = spawnBackgroundTask({ command: 'echo done', cwd: workspace })
    let events = runEventsOf(drainSdkEvents() as unknown as Array<Record<string, unknown>>)
    const running = events.find(
      e => e['status'] === 'running' && e['description'] === 'echo done',
    )
    expect(running).toBeDefined()
    expect(running!['kind']).toBe('shell')
    expect(running!['run_id']).not.toBe(spawned.id) // 公开 ID ≠ 内部名
    // 终态沿（同 run_id 回带——registry markTerminal → emitTaskTerminatedSdk 单点）
    forceCloseBackgroundTask(spawned.id, 0)
    events = runEventsOf(drainSdkEvents() as unknown as Array<Record<string, unknown>>)
    const terminal = events.find(e => e['status'] === 'completed')
    expect(terminal).toBeDefined()
    expect(terminal!['run_id']).toBe(running!['run_id'])
    expect(typeof terminal!['ended_at']).toBe('string')
    expect(JSON.stringify(terminal)).not.toContain('output_file')
  })
})

/**
 * W-ATLASWEB036 ② W-BGTASK-1（0.1.153 候，D2+D3 热修）— 后台 Bash 统一
 * 注册表 + 退出回收判别单测。
 *
 * 根因（审计定谳）：engine BashTool run_in_background 走模块级 backgroundTasks
 * Map 裸 spawn（detached+unref），TaskStopTool/TaskOutputTool 仅查
 * appState.tasks → 后台 shell 只 spawn 不可停不可读（bashTool.ts:120 工具
 * 描述双承诺落空）；task_started/终态 SDK 事件也从不发射。
 *
 * 修形（D2 registry 侧统一裁定）：bashTool 模块 Map 升格为唯一运行时注册表
 * （backgroundTaskRegistry：sessionId/句柄/输出文件/终态），TaskStop/TaskOutput
 * 加 registry 回退——每个任务恰活在一个注册表（禁双表分头更新）；框架
 * appState.tasks（LocalShellTask 前台→后台生命周期）零触碰。
 *
 * 冻结落钉：
 *   a) 输出驻留上限 OUTPUT_READ_CAP_BYTES=64KiB，tail 读 + truncated 可观测；
 *   b) detached+unref ≠ 失管——注册表持 pid/child 句柄 + registerCleanup
 *      回收显文。
 *
 * unit 层零真进程纪律：spawner seam 注入 fake child（kill→queueMicrotask
 * 发 close），不 mock.module（同进程全局泄漏坑）。
 */
import { describe, expect, it, beforeEach, afterEach } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BashTool } from '../../src/engine/tools/bash/bashTool.js'
import {
  setBackgroundTaskSpawnerForTesting,
  resetBackgroundTaskRegistryForTesting,
  getBackgroundTask,
  getBackgroundTaskOutput,
  spawnBackgroundTask,
} from '../../src/engine/tools/bash/backgroundTaskRegistry.js'
import { TaskStopTool } from '../../src/engine/tools/tasks/taskStopTool.js'
import { TaskOutputTool } from '../../src/engine/tools/tasks/taskOutputTool.js'
import { StopTaskError } from '../../src/engine/coordinator/tasks/stopTask.js'
import { drainSdkEvents, resetSdkEventQueueForTesting } from '../../src/engine/coordinator/tasks/sdkEventQueue.js'
import { setIsInteractive, switchSession, getSessionId } from '../../src/bootstrap/index.js'

const TMP = mkdtempSync(join(tmpdir(), 'bgtask-reg-'))

function fakeChild(pid: number) {
  const listeners: Record<string, Array<(...a: unknown[]) => void>> = {}
  const child = {
    pid,
    killed: false,
    exitCode: null as number | null,
    unref() {},
    on(ev: string, cb: (...a: unknown[]) => void) {
      ;(listeners[ev] ??= []).push(cb)
      return child
    },
    kill(sig: string) {
      child.killed = true
      child.exitCode = sig === 'SIGKILL' ? 137 : 143
      const code = child.exitCode
      queueMicrotask(() => {
        for (const f of listeners['close'] ?? []) f(code, null)
      })
      return true
    },
  }
  return child
}

let nextPid = 40000
function installFakeSpawner() {
  setBackgroundTaskSpawnerForTesting((command, _cwd, outputFile) => {
    const child = fakeChild(nextPid++)
    // 模拟 shell 写输出文件：命令含 echo 时落一行
    const m = /echo\s+(\S+)/.exec(command)
    if (m) writeFileSync(outputFile, m[1] + '\n')
    return child
  })
}

function toolCtx() {
  return {
    getAppState: () => ({ tasks: {} as Record<string, unknown> }),
    setAppState: (_updater: unknown) => {},
    abortController: new AbortController(),
    options: { isNonInteractiveSession: true, cwd: TMP },
  }
}

beforeEach(() => {
  installFakeSpawner()
  resetSdkEventQueueForTesting()
})
afterEach(() => {
  setBackgroundTaskSpawnerForTesting(null)
  resetBackgroundTaskRegistryForTesting()
  resetSdkEventQueueForTesting()
})

describe('W-BGTASK-1 D2 统一注册（TaskStop/TaskOutput registry 回退）', () => {
  it('RED（0.1.152 形）：后台 Bash 返回的 task id 可被 TaskStopTool 停止', async () => {
    const res = await BashTool.call(
      { command: 'sleep 30', run_in_background: true },
      toolCtx(),
    )
    const id = (res.data as { backgroundTaskId?: string }).backgroundTaskId
    expect(id).toBeTruthy()

    // 0.1.152 RED 形：validateInput 此处报 "No task found with ID"
    const stop = await TaskStopTool.call({ task_id: id }, toolCtx())
    expect((stop.data as { message: string }).message).toContain(id)
    // 终态恰一次：注册表已收口
    const t = getBackgroundTask(id!)
    expect(t?.done).toBe(true)
    // 子进程确被杀（fake child killed 位）
    expect(t?.killed).toBe(true)
  })

  it('RED：TaskOutputTool 非阻塞读运行中输出 + 终态本进程可查询', async () => {
    const { id } = spawnBackgroundTask({ command: 'echo hello', cwd: TMP })
    // 运行中：非阻塞读不挂起
    const running = await TaskOutputTool.call(
      { task_id: id, block: false },
      toolCtx(),
    )
    const rData = running.data as { retrieval_status: string; task: { status: string; output: string } }
    expect(['not_ready', 'success']).toContain(rData.retrieval_status)
    // 终态后：输出可读（tail 含 hello）
    getBackgroundTask(id)!.forceClose?.(0)
    const done = await TaskOutputTool.call(
      { task_id: id, block: false },
      toolCtx(),
    )
    const dData = done.data as { retrieval_status: string; task: { status: string; output: string } }
    expect(dData.retrieval_status).toBe('success')
    expect(dData.task.status).toBe('completed')
    expect(dData.task.output).toContain('hello')
  })

  it('仅本会话作业：跨 session 的注册条目不可停不可读（禁按外部 PID 停进程）', async () => {
    const { id } = spawnBackgroundTask({ command: 'sleep 30', cwd: TMP })
    expect(getBackgroundTask(id)).toBeTruthy()
    const prev = getSessionId()
    switchSession('other-session-xyz')
    try {
      const stop = TaskStopTool.call({ task_id: id }, toolCtx())
      expect(stop).rejects.toThrow(StopTaskError)
      const out = TaskOutputTool.call({ task_id: id, block: false }, toolCtx())
      expect(out).rejects.toThrow(/No task found with ID/)
    } finally {
      switchSession(prev)
    }
  })
})

describe('W-BGTASK-1 D3 启动/终态/回收', () => {
  it('注册可见后才返回 ID + task_started 先于终态（既有事件种）', async () => {
    setIsInteractive(false) // enqueueSdkEvent 仅 headless 排队
    try {
      const res = await BashTool.call(
        { command: 'sleep 30', run_in_background: true },
        toolCtx(),
      )
      const id = (res.data as { backgroundTaskId?: string }).backgroundTaskId!
      // 注册可见（call 返回时同步已注册）
      expect(getBackgroundTask(id)).toBeTruthy()
      // task_started 已排（既有 system/task_started 事件种，零新增）
      const events = drainSdkEvents()
      const started = events.filter(e => e.subtype === 'task_started' && e.task_id === id)
      expect(started.length).toBe(1)
    } finally {
      setIsInteractive(true)
    }
  })

  it('停止幂等：二次 stop 结构化 not_running，终态事件恰一次', async () => {
    setIsInteractive(false) // 终态事件在 stop 期间发射，需先入 headless 排队态
    try {
      const { id } = spawnBackgroundTask({ command: 'sleep 30', cwd: TMP })
      await TaskStopTool.call({ task_id: id }, toolCtx())
      const again = TaskStopTool.call({ task_id: id }, toolCtx())
      expect(again).rejects.toThrow(/not running/)
      // 终态 SDK 事件恰一次
      const events = drainSdkEvents().filter(
        e => e.subtype === 'task_notification' && e.task_id === id,
      )
      expect(events.length).toBe(1)
    } finally {
      setIsInteractive(true)
    }
  })

  it('自然退出 → completed 终态（exit code 落注册表）', async () => {
    const { id } = spawnBackgroundTask({ command: 'echo done', cwd: TMP })
    const t = getBackgroundTask(id)!
    t.forceClose?.(0)
    expect(t.done).toBe(true)
    expect(t.exitCode).toBe(0)
    expect(t.endStatus).toBe('completed')
  })

  it('spawn error → failed 终态 + 事件（立即退出/启动失败面）', async () => {
    const { id } = spawnBackgroundTask({ command: 'nope', cwd: TMP })
    // 注册表 error 派生面（生产路径 = child 'error' 事件）
    getBackgroundTask(id)!.__emitError?.(new Error('spawn ENOENT'))
    const t = getBackgroundTask(id)!
    expect(t.done).toBe(true)
    expect(t.endStatus).toBe('failed')
  })
})

describe('W-BGTASK-1 冻结落钉 a/b', () => {
  it('落钉 a：输出读上限 64KiB + truncated 可观测', async () => {
    const { id, outputFile } = spawnBackgroundTask({ command: 'seq 1 99999', cwd: TMP })
    // 写 >64KiB 输出
    const big = Array.from({ length: 20000 }, (_, i) => `line-${i}`).join('\n')
    writeFileSync(outputFile, big)
    getBackgroundTask(id)!.forceClose?.(0)
    const out = getBackgroundTaskOutput(id)
    expect(out).toBeTruthy()
    expect(out!.stdout.length).toBeLessThanOrEqual(64 * 1024)
    expect(out!.truncated).toBe(true)
    expect(statSync(outputFile).size).toBeGreaterThan(64 * 1024)
  })

  it('落钉 b：注册表持 pid + child 句柄（detached+unref ≠ 失管）', async () => {
    const { id } = spawnBackgroundTask({ command: 'sleep 30', cwd: TMP })
    const t = getBackgroundTask(id)!
    expect(t.pid).toBeGreaterThan(0)
    expect(t.child).toBeTruthy()
    expect(typeof t.child.kill).toBe('function')
  })
})

afterEach(() => {
  rmSync(join(TMP, 'bash-'), { recursive: true, force: true })
})

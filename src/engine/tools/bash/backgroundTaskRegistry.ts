/**
 * backgroundTaskRegistry — engine 后台 Bash 唯一运行时任务注册表
 * （W-ATLASWEB036 ② W-BGTASK-1，0.1.153 候，D2 统一注册 + D3 退出回收）
 *
 * 根因（审计定谳）：旧 bashTool.ts 模块级 backgroundTasks Map 裸 spawn
 * （detached+unref），TaskStopTool/TaskOutputTool 仅查 appState.tasks →
 * 后台 shell 只 spawn 不可停不可读；task_started/终态 SDK 事件从不发射。
 *
 * 统一裁定（D2）：本注册表 = engine 后台 Bash 的唯一运行时注册表，持有
 * 本会话 ID / 进程句柄 / 输出文件 / 终态。TaskStop/TaskOutput 工具在
 * appState.tasks 未命中时回退本表——每个任务恰活在一个注册表（禁双表
 * 分头更新）。框架 appState.tasks（LocalShellTask 前台→后台生命周期，
 * TUI Ctrl+B 面）零触碰，原生命周期保留。
 *
 * 会话界（D2）：条目登记时落 sessionId；resolve 仅命中本会话
 * （getSessionId() 相同）——仅本进程本会话作业，禁按外部 PID 停进程。
 *
 * 冻结落钉（工单 §6）：
 *   a) 输出驻留上限 OUTPUT_READ_CAP_BYTES = 64KiB：读取面恒 tail 截断，
 *      truncated 可观测（注册表不驻留输出内容，输出在磁盘文件，读取面
 *      恒有界）。
 *   b) detached+unref ≠ 失管：spawn 后 unref 仅解事件循环保活耦合，句柄
 *      （child/.pid）恒由本表持有；每任务 registerCleanup 回收（D3），显
 *      文于此，非"丢弃句柄"。
 *
 * D3 退出回收：每任务 registerCleanup（复用 coordinator/tasks
 * cleanupRegistry，headless 正常结束/取消/可捕获异常经 runCleanupFunctions
 * 触达）——先 SIGTERM 进程组有界等待 STOP_TERM_GRACE_MS 再 SIGKILL 强制
 * 回收；清理失败 logForDebugging 可观测。不可捕获强杀（SIGKILL 本体）不
 * 承诺进程内清理。注册表为进程内存态，零持久化 → resume 不复活（未结束
 * 作业不跨进程续跑）。
 *
 * 事件面（D3）：task_started 于注册可见后发射、终态 emitTaskTerminatedSdk
 * ——均既有 system 事件种（enqueueSdkEvent headless 门内控），零新增
 * legacy 事件种。strict consumer 容忍性见 0.1.153 CHANGELOG 破坏面行。
 *
 * 测试缝：setBackgroundTaskSpawnerForTesting（unit 层零真进程纪律；禁
 * mock.module 同进程全局泄漏坑）。
 *
 * lint 注记：sync fs（openSync/closeSync/statSync/readSync）= 注册表面
 * 有意形（输出文件开/关/tail 读为小字节有界操作，与 bashTool 旧后台支
 * 同源；W4 legacy-debt 豁免先例同式）。
 */
/* eslint-disable custom-rules/no-sync-fs -- W-BGTASK-1 注册表面有意 sync fs（见上 lint 注记） */
import { spawn, type ChildProcess } from 'child_process'
import { openSync, closeSync, statSync, readSync } from 'fs'
import * as path from 'path'
import { logForDebugging } from '../../../shared'
import { getSessionId } from '../../../bootstrap'
import { getAtlasTempDir } from '../../../permissions'
import { emitTaskTerminatedSdk, enqueueSdkEvent } from '../../coordinator/tasks/sdkEventQueue'
import { emitRunEventTransition } from '../../coordinator/tasks/runEvents'
import { registerCleanup } from '../../coordinator/tasks/cleanupRegistry'

/** 冻结落钉 a：输出读取上限（64KiB tail，truncated 可观测）。 */
export const OUTPUT_READ_CAP_BYTES = 64 * 1024
/** 冻结落钉 b/D3：SIGTERM 后有界等待窗，超时 SIGKILL 强制回收。 */
export const STOP_TERM_GRACE_MS = 2_000

/** BashTool 旧 BgTask 形的兼容超集（bash/index.ts 重导出面保持）。 */
export type BgTask = {
  id: string
  pid: number | null
  command: string
  outputFile: string
  done: boolean
  exitCode: number | null
  /** 登记会话（resolve 会话界）。 */
  sessionId: string
  /** 落钉 b：child 句柄恒持有（unref ≠ 失管）。 */
  child: ChildProcess | null
  /** 终态归类：自然退出 completed/failed；停止/回收 stopped。 */
  endStatus?: 'completed' | 'failed' | 'stopped'
  /** 终态/SDK 事件恰一次守卫。 */
  notified: boolean
  /** 测试/工具面：子进程是否确被 kill 过。 */
  killed: boolean
  /** close/error 派生面（测试 seam 用，见 forceClose）。 */
  forceClose?: (exitCode: number) => void
  __emitError?: (err: Error) => void
}

type BgTaskInternal = BgTask & {
  closed: Promise<void>
  markClosed: () => void
  unregisterCleanup: () => void
  stopRequested: boolean
}

const backgroundTasks = new Map<string, BgTaskInternal>()

// ── spawner seam（unit 零真进程）──
export type BgSpawner = (
  command: string,
  cwd: string,
  outputFile: string,
) => ChildProcess
let spawnerOverride: BgSpawner | null = null

export function setBackgroundTaskSpawnerForTesting(fn: BgSpawner | null): void {
  spawnerOverride = fn
}

function nextId(): string {
  return (
    'task-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  )
}

function markTerminal(
  t: BgTaskInternal,
  endStatus: 'completed' | 'failed' | 'stopped',
  exitCode: number | null,
): void {
  // 终态恰一次（幂等守卫）：已终态只补 exitCode 缺省，不再发事件。
  if (t.done) {
    if (t.exitCode === null && exitCode !== null) t.exitCode = exitCode
    return
  }
  t.done = true
  t.endStatus = endStatus
  t.exitCode = exitCode
  t.unregisterCleanup()
  if (!t.notified) {
    t.notified = true
    emitTaskTerminatedSdk(t.id, endStatus === 'failed' ? 'failed' : endStatus, {
      summary: `Background command "${t.command}" ${endStatus}${exitCode !== null ? ` (exit ${exitCode})` : ''}`,
      outputFile: t.outputFile,
    })
  }
  t.markClosed()
}

function wireChild(t: BgTaskInternal): void {
  const child = t.child
  if (!child) return
  child.on('close', (code: number | null, signal: string | null) => {
    const exitCode = code !== null ? code : signal ? 1 : 0
    markTerminal(
      t,
      t.stopRequested ? 'stopped' : exitCode === 0 ? 'completed' : 'failed',
      exitCode,
    )
  })
  child.on('error', (err: Error) => {
    logForDebugging(
      `[BGTASK] background task ${t.id} error: ${err.message}`,
    )
    markTerminal(t, 'failed', 127)
  })
}

/** 发射既有 system/task_started 事件种（注册可见之后调用）。 */
function emitTaskStarted(t: BgTaskInternal): void {
  enqueueSdkEvent({
    type: 'system',
    subtype: 'task_started',
    task_id: t.id,
    tool_use_id: undefined,
    description: t.command,
    task_type: 'local_bash',
  })
  // W46-CR CR0（gate 必改 1 修形）：running 迁移沿同站点挂邻位——Bash 后台
  // 支委派本注册表（W-BGTASK-1 D2 唯一注册表，不经 coordinator registerTask），
  // 主后台任务形 running 沿覆盖由此补齐。终态沿经 markTerminal →
  // emitTaskTerminatedSdk 单点已通（无须动）；门在 runEvents 模块
  //（disabled 零构造）。短完成任务进程存活窗内 running+terminal 双事件可见。
  const runEvent = emitRunEventTransition({
    taskId: t.id,
    status: 'running',
    kind: 'shell',
    description: t.command,
  })
  if (runEvent !== undefined) enqueueSdkEvent(runEvent)
}

export function spawnBackgroundTask(input: {
  command: string
  cwd: string
}): { id: string; pid: number | null; outputFile: string } {
  const id = nextId()
  const outputFile = path.join(getAtlasTempDir(), 'bash-' + id + '.log')
  const outFd = openSync(outputFile, 'w')
  let child: ChildProcess
  try {
    child = spawnerOverride
      ? spawnerOverride(input.command, input.cwd, outputFile)
      : spawn('bash', ['-c', input.command], {
          cwd: input.cwd,
          detached: true,
          stdio: ['ignore', outFd, outFd],
          env: process.env,
        })
  } catch (e) {
    try { closeSync(outFd) } catch {}
    throw e
  }
  const t = {
    id,
    pid: child.pid ?? null,
    command: input.command,
    outputFile,
    done: false,
    exitCode: null,
    sessionId: getSessionId(),
    child,
    notified: false,
    killed: false,
    closed: null as unknown as Promise<void>,
    markClosed: null as unknown as () => void,
    unregisterCleanup: null as unknown as () => void,
    stopRequested: false,
  } as BgTaskInternal
  t.closed = new Promise<void>(resolve => {
    t.markClosed = resolve
  })
  // 测试派生面（fake child close/error 模拟；生产路径走 wireChild 监听）。
  t.forceClose = (exitCode: number) => {
    markTerminal(
      t,
      t.stopRequested
        ? 'stopped'
        : exitCode === 0
          ? 'completed'
          : 'failed',
      exitCode,
    )
  }
  t.__emitError = (err: Error) => {
    logForDebugging(`[BGTASK] background task ${t.id} error: ${err.message}`)
    markTerminal(t, 'failed', 127)
  }
  // D3 登记失败回收面：注册阶段任何异常 → 回收已建子进程后重抛。
  try {
    // 落钉 b/D3：句柄持有 + 每任务回收（unref 仅解事件循环保活耦合）。
    t.unregisterCleanup = registerCleanup(async () => {
      if (!t.done) {
        t.stopRequested = true
        t.killed = true
        killChild(t, 'SIGTERM')
        try {
          await withTimeout(t.closed, STOP_TERM_GRACE_MS)
        } catch {
          killChild(t, 'SIGKILL')
        }
        markTerminal(t, 'stopped', t.exitCode ?? 137)
        logForDebugging(`[BGTASK] shutdown cleanup stopped task ${t.id}`)
      }
    })
    backgroundTasks.set(id, t)
    wireChild(t)
  } catch (e) {
    t.unregisterCleanup?.()
    try { child.kill('SIGKILL') } catch {}
    try { closeSync(outFd) } catch {}
    throw e
  }
  // unref 在注册+接线之后：unref ≠ 失管（落钉 b 显文）。
  child.unref()
  try { closeSync(outFd) } catch {}
  // D3：注册可见 → 启动事件（先于任何终态；close 为异步派生）。
  emitTaskStarted(t)
  return { id, pid: t.pid, outputFile }
}

function killChild(t: BgTaskInternal, sig: 'SIGTERM' | 'SIGKILL'): void {
  t.killed = true
  if (t.pid && t.pid > 0) {
    try {
      // detached → 子进程自成进程组，负 pid 组杀（含派生进程）。
      process.kill(-t.pid, sig)
      return
    } catch {
      // 组杀失败（ESRCH 等）→ 句柄直杀兜底。
    }
  }
  try {
    t.child?.kill(sig)
  } catch (e) {
    logForDebugging(
      `[BGTASK] kill failed for ${t.id}: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
}

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    timer.unref?.()
    p.then(
      () => { clearTimeout(timer); resolve() },
      () => { clearTimeout(timer); resolve() },
    )
  })
}

/** 原始取条目（不裁会话；兼容旧 getBackgroundTask 导出面）。 */
export function getBackgroundTask(taskId: string): BgTask | undefined {
  return backgroundTasks.get(taskId)
}

/** 会话界解析：仅本会话条目（D2 仅本进程本会话作业）。 */
export function resolveBackgroundTask(taskId: string): BgTask | undefined {
  const t = backgroundTasks.get(taskId)
  return t && t.sessionId === getSessionId() ? t : undefined
}

export function listBackgroundTasks(): BgTask[] {
  return [...backgroundTasks.values()]
}

export class BackgroundTaskStopError extends Error {
  constructor(
    message: string,
    public readonly code: 'not_found' | 'not_running',
  ) {
    super(message)
    this.name = 'BackgroundTaskStopError'
  }
}

/** D2：停后台任务（幂等，终态恰一次）。禁按外部 PID 停——仅注册表 ID。 */
export async function stopBackgroundTask(taskId: string): Promise<{
  taskId: string
  command: string
}> {
  const t = resolveBackgroundTask(taskId) as BgTaskInternal | undefined
  if (!t) {
    throw new BackgroundTaskStopError(
      `No task found with ID: ${taskId}`,
      'not_found',
    )
  }
  if (t.done) {
    throw new BackgroundTaskStopError(
      `Task ${taskId} is not running (status: ${t.endStatus ?? 'done'})`,
      'not_running',
    )
  }
  t.stopRequested = true
  killChild(t, 'SIGTERM')
  try {
    await withTimeout(t.closed, STOP_TERM_GRACE_MS)
  } catch {
    // 有界等待超时 → SIGKILL 强制回收（D3 先有界等待再强制）。
    killChild(t, 'SIGKILL')
    try {
      await withTimeout(t.closed, STOP_TERM_GRACE_MS)
    } catch {
      // 不可回收（极端）：终态仍要收口（fail-visible）。
      logForDebugging(`[BGTASK] task ${taskId} did not exit after SIGKILL`)
    }
  }
  markTerminal(t, 'stopped', t.exitCode ?? 137)
  return { taskId, command: t.command }
}

export type BackgroundTaskOutput = {
  task_id: string
  status: 'running' | 'completed' | 'failed' | 'stopped'
  stdout: string
  exitCode: number | null
  outputFile: string
  /** 落钉 a：输出超出 OUTPUT_READ_CAP_BYTES 截断时可观测。 */
  truncated: boolean
}

/** 冻结落钉 a：tail 读上限 64KiB + truncated 可观测。 */
function readCappedTail(outputFile: string): { stdout: string; truncated: boolean } {
  let size = 0
  try {
    size = statSync(outputFile).size
  } catch {
    return { stdout: '', truncated: false }
  }
  const len = Math.min(size, OUTPUT_READ_CAP_BYTES)
  const buf = Buffer.alloc(len)
  let read = 0
  try {
    const fd = openSync(outputFile, 'r')
    try {
      read = readSync(fd, buf, 0, len, size - len)
    } finally {
      closeSync(fd)
    }
  } catch {
    return { stdout: '', truncated: size > OUTPUT_READ_CAP_BYTES }
  }
  return {
    stdout: buf.toString('utf8', 0, read),
    truncated: size > OUTPUT_READ_CAP_BYTES,
  }
}

/** D2：非阻塞读运行中输出 / 终态本进程可查询（阻塞等待由工具面轮询）。 */
export function getBackgroundTaskOutput(taskId: string): BackgroundTaskOutput | null {
  const t = resolveBackgroundTask(taskId) as BgTaskInternal | undefined
  if (!t) return null
  const { stdout, truncated } = readCappedTail(t.outputFile)
  return {
    task_id: t.id,
    status: t.done ? (t.endStatus ?? 'completed') : 'running',
    stdout,
    exitCode: t.exitCode,
    outputFile: t.outputFile,
    truncated,
  }
}

/** 阻塞读（TaskOutput block=true）：轮询至终态或超时。 */
export async function waitBackgroundTaskOutput(
  taskId: string,
  timeoutMs: number,
): Promise<BackgroundTaskOutput | null> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const out = getBackgroundTaskOutput(taskId)
    if (!out) return null
    if (out.status !== 'running' || Date.now() >= deadline) return out
    await new Promise(r => setTimeout(r, 100))
  }
}

/** 测试 seam：直调终态派生（fake child close 模拟）。 */
export function forceCloseBackgroundTask(taskId: string, exitCode: number): void {
  const t = backgroundTasks.get(taskId)
  t?.forceClose?.(exitCode)
}

/** 测试面：清空模块级注册表（单进程连跑泄漏守卫）。 */
export function resetBackgroundTaskRegistryForTesting(): void {
  for (const t of backgroundTasks.values()) {
    t.unregisterCleanup()
    if (!t.done) {
      killChild(t, 'SIGKILL')
      markTerminal(t, 'stopped', 137)
    }
  }
  backgroundTasks.clear()
}

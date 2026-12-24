/* eslint-disable custom-rules/no-sync-fs -- W46-CR：终态 bookend 单点有界读（≤32KiB 尾窗，进程内低频）；async 改写违 run_event sequence 同步单调确定性（事件序以 enqueue 序为准），豁免先例 identity.ts/print.ts 同款 */
/**
 * runEvents — W46-CR CR0 `--run-events-version 1` run_event 发射门（纯态面）
 *
 * 事件形（SDD §CR0a 锚 96eb0cad 逐字）：{type:'system', subtype:'run_event',
 * v:1, run_id, session_id(经 drain 信封), turn_id, parent_run_id:null, kind,
 * status, sequence, description, output{text,truncated}, started_at[, ended_at]}。
 *
 * 设计（§5 裁定承接）：
 *  - run_id = 内部 task_id 显式映射公开 uuid（uuid 八段形——execution_id/turn_id
 *    案 A fail-closed 族同形）；映射表进程内单点，禁可逆编码内部名。
 *  - turn-scoping（CR-07）：Web 宿主每回合单进程（§0 锚①）——setRunEventsEnabled
 *    每次 enable 即新 turn（新 run_id 映射 + sequence 重起）。历史会话新回合 =
 *    新进程 = 独立序列。
 *  - 事件 = 状态迁移沿（running + 终态 completed|failed|stopped），非周期输出流
 *    （SDD 字面为状态迁移事件形；CR-01 sequence 单调无重复结算以此满足）。
 *  - 诚实边界（架构事实段）：终态事件仅对同进程内已观测 running 的 run 发射——
 *    无 running 观测即无诚实 started_at/kind，禁伪造（F4 锁定契约⑥）。
 *  - 本模块不 import sdkEventQueue（单向依赖：framework/sdkEventQueue → 本模块
 *    → crypto/fs；发射由 caller enqueueSdkEvent 承担——headless 门在队列层）。
 *  - output.text ≤32KiB 尺寸界（§5-⑦ 显文：32KiB=尺寸界非内容过滤，宿主消费
 *    侧自决展示脱敏）；永不发射 output_file 路径。
 */
import { randomUUID } from 'crypto'
import { closeSync, fstatSync, openSync, readSync } from 'fs'
import { getTaskOutputPath } from '../../../task'

export type RunEventKind = 'shell' | 'agent' | 'workflow'
export type RunEventStatus = 'running' | 'completed' | 'failed' | 'stopped'

export type RunEvent = {
  type: 'system'
  subtype: 'run_event'
  v: 1
  run_id: string
  turn_id: string
  parent_run_id: null
  kind: RunEventKind
  status: RunEventStatus
  sequence: number
  description: string
  output: { text: string; truncated: boolean }
  started_at: string
  ended_at?: string
}

export const RUN_EVENT_OUTPUT_MAX_BYTES = 32 * 1024
const DESCRIPTION_MAX_CHARS = 512

type RunEntry = {
  runId: string
  kind: RunEventKind
  description: string
  startedAt: string
}

let enabled = false
let currentTurnId = ''
let sequenceCounter = 0
const runMap = new Map<string, RunEntry>()

export type RunOutputRaw = { text: string; truncated: boolean }
type OutputReader = (taskId: string) => RunOutputRaw

/** 终态 output 读面（默认 = 任务输出文件尾 ≤32KiB；测试注入替身）。 */
let outputReader: OutputReader = readTaskOutputTailForRunEvent

export function setRunEventOutputReaderForTesting(reader: OutputReader): void {
  outputReader = reader
}

export function setRunEventsEnabled(next: boolean, runTurnId?: string): void {
  enabled = next
  if (next) {
    // 新回合语义：新 turn_id + 映射/序列复位（CR-07 独立序列直相关）
    currentTurnId = runTurnId ?? randomUUID()
    sequenceCounter = 0
    runMap.clear()
  }
}

export function isRunEventsEnabled(): boolean {
  return enabled
}

/** 测试复位（enabled/turn/序列/映射全清——单进程连跑泄漏守卫对称面）。 */
export function resetRunEventsForTesting(): void {
  enabled = false
  currentTurnId = ''
  sequenceCounter = 0
  runMap.clear()
  outputReader = readTaskOutputTailForRunEvent
}

/** 尺寸界截断（字节形——UTF-8 多字节序列不切破）。 */
export function truncateRunOutput(text: string): RunOutputRaw {
  const buf = Buffer.from(text, 'utf-8')
  if (buf.length <= RUN_EVENT_OUTPUT_MAX_BYTES) {
    return { text, truncated: false }
  }
  let cut = RUN_EVENT_OUTPUT_MAX_BYTES
  while (cut > 0 && (buf[cut]! & 0xc0) === 0x80) cut--
  return { text: buf.subarray(0, cut).toString('utf-8'), truncated: true }
}

function boundedDescription(text: string): string {
  return text.length <= DESCRIPTION_MAX_CHARS ? text : text.slice(0, DESCRIPTION_MAX_CHARS)
}

/**
 * 状态迁移沿构造（caller 负责 enqueueSdkEvent——headless 门在队列层）。
 *   - running：映射缺席则建目（run_id/started_at/kind/description 登记）。
 *   - 终态：映射缺席 = 禁发射（诚实边界——无 running 观测禁伪造 started_at/kind）。
 * 返回 undefined = disabled 或禁发射。
 */
export function emitRunEventTransition(params: {
  taskId: string
  status: RunEventStatus
  kind?: RunEventKind
  description?: string
}): RunEvent | undefined {
  if (!enabled) return undefined
  let entry = runMap.get(params.taskId)
  if (entry === undefined) {
    if (params.status !== 'running') return undefined
    entry = {
      runId: randomUUID(),
      kind: params.kind ?? 'agent',
      description: boundedDescription(params.description ?? ''),
      startedAt: new Date().toISOString(),
    }
    runMap.set(params.taskId, entry)
  }
  const terminal = params.status !== 'running'
  const raw = terminal ? outputReader(params.taskId) : { text: '', truncated: false }
  const cut = truncateRunOutput(raw.text)
  return {
    type: 'system',
    subtype: 'run_event',
    v: 1,
    run_id: entry.runId,
    turn_id: currentTurnId,
    parent_run_id: null,
    kind: entry.kind,
    status: params.status,
    sequence: ++sequenceCounter,
    description: entry.description,
    output: { text: cut.text, truncated: cut.truncated || raw.truncated },
    started_at: entry.startedAt,
    ...(terminal ? { ended_at: new Date().toISOString() } : {}),
  }
}

/** 默认终态 output 读面：任务输出文件尾 ≤32KiB（头丢弃 = truncated:true）。 */
function readTaskOutputTailForRunEvent(taskId: string): RunOutputRaw {
  try {
    const path = getTaskOutputPath(taskId)
    const fd = openSync(path, 'r')
    try {
      const size = fstatSync(fd).size
      const start = Math.max(0, size - RUN_EVENT_OUTPUT_MAX_BYTES)
      const len = size - start
      const buf = Buffer.alloc(len)
      readSync(fd, buf, 0, len, start)
      return { text: buf.toString('utf-8'), truncated: start > 0 }
    } finally {
      closeSync(fd)
    }
  } catch {
    return { text: '', truncated: false }
  }
}

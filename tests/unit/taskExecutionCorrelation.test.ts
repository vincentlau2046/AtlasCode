/**
 * taskExecutionCorrelation — W45-CB CB0 关联字段判别单测
 * （工单 docs/2026-12-24-w45-cb-ticket.md v1.0 @0f4ccf8a §1 CB0；SDD §CB0
 * 锚 = PR head 96eb0cad。防漂移条款：新腿自正典号新编——CB0-T01 起，
 * 禁复用 CE2-1～19（wpce2-task-execution）与 W44 各族正典号。）
 *
 * 腿映射：
 *   CB0-T01  task_execution 事件 drain 信封携 session_id+uuid（登记 3(c)
 *            直证腿——锚=函数体 sdkEventQueue drainSdkEvents，非二手活体锚）
 *   CB0-T02  task_execution_result 事件同上
 *   CB0-T03  bindTaskExecution 落盘时捕获 session_id（§5-② 最小 diff 形=
 *            落盘时补；投影时注入否决——查询异进程会误归属查询方 session）
 *   CB0-T04  projectExecutionRecord 投影 session_id+turn_id 双权威关联字段
 *   CB0-T05  旧形记录（无 sessionId）→ 投影零 session_id 键（additive
 *            optional，旧记录字节面不破）
 *   CB0-T06  投影键集 = v1 冻结键集 ∪ {session_id}（防漂移条款——新腿
 *            自正典号新编，锁形同 W44 gate 必改族 1 教训：锁随双签 additive 形升级）
 *   CB0-T07  同 execution 重绑幂等路径 session_id 保持（重连续跑不漂移）
 *
 * 零网络零真网关——ATLAS_CONFIG_DIR 每腿隔离 mkdtemp；trust 经 deps 注入
 *（wpce2-task-execution 同形 harness）。
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  bindTaskExecution,
  emitTaskExecutionEvent,
  finalizeTaskExecution,
  getExecutionsDir,
  projectExecutionRecord,
  readExecutionRecord,
  resetTaskExecutionForTesting,
  setTaskExecutionEventsEnabled,
} from '../../src/engine/tasks/execution.js'
import { drainSdkEvents } from '../../src/engine/coordinator/tasks/sdkEventQueue.js'
import { readTaskListRevision } from '../../src/engine/tasks/tasks.js'
import { createTaskWithRevision } from '../../src/engine/tasks/tasks.js'
import { resolveProjectConfigKey } from '../../src/kernel/utils/configWriteCore.js'
import {
  resetHooksBootstrapEnv,
  setHooksBootstrapEnv,
} from '../../src/hooks/bootstrap-env'
import { setIsInteractive } from '../../src/bootstrap/index.js'

const UUID_A = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const UUID_B = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e'
const SESSION_S = 'sess-w45cb-correlation-0'

// v1 冻结投影键集（schema v1 §4 wire 形——防漂移条款基线）
const V1_FROZEN_PROJECTION_KEYS = [
  'v',
  'execution_id',
  'task_id',
  'task_list_id',
  'cwd_realpath',
  'owner',
  'status',
  'turn_id',
  'sequence',
  'created_at',
  'updated_at',
] as const

let configDir: string
let trustFile: string
let workspace: string
let prevConfigDir: string | undefined

beforeEach(() => {
  configDir = mkdtempSync(join(tmpdir(), 'w45cb-cfg-'))
  trustFile = join(configDir, 'trust-config.json')
  workspace = mkdtempSync(join(tmpdir(), 'w45cb-ws-'))
  prevConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  setHooksBootstrapEnv({
    getSessionId: () => 'test-headless',
    getCwd: () => workspace,
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
  setTaskExecutionEventsEnabled(true)
  setIsInteractive(false)
})

afterEach(() => {
  resetTaskExecutionForTesting()
  setIsInteractive(true)
  resetHooksBootstrapEnv()
  if (prevConfigDir === undefined) {
    delete process.env.ATLAS_CONFIG_DIR
  } else {
    process.env.ATLAS_CONFIG_DIR = prevConfigDir
  }
  rmSync(configDir, { recursive: true, force: true })
  rmSync(workspace, { recursive: true, force: true })
})

function seedTrust(): void {
  const key = resolveProjectConfigKey(workspace)
  require('node:fs').writeFileSync(
    trustFile,
    JSON.stringify({ projects: { [key]: { hasTrustDialogAccepted: true } } }),
  )
}

async function seedTask(
  subject: string,
): Promise<{ id: string; revision: number }> {
  seedTrust()
  const key = resolveProjectConfigKey(workspace)
  const r = await createTaskWithRevision(
    key,
    { subject, description: '', status: 'pending', blocks: [], blockedBy: [] },
    await readTaskListRevision(key),
  )
  if ('conflict' in r) throw new Error(`seedTask conflict: ${JSON.stringify(r)}`)
  return { id: r.id, revision: r.revision }
}

describe('CB0-T01/T02 事件 drain 信封 session_id 直证腿（登记 3(c)）', () => {
  test('CB0-T01 task_execution 事件信封携 session_id + uuid', async () => {
    const t = await seedTask('corr-t01')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    drainSdkEvents() // 清 running 绑定事件
    await emitTaskExecutionEvent('running', UUID_B)
    const events = drainSdkEvents().filter(
      e => (e as { subtype?: string }).subtype === 'task_execution',
    )
    expect(events.length).toBe(1)
    expect(typeof (events[0] as { session_id?: string }).session_id).toBe('string')
    expect((events[0] as { session_id?: string }).session_id!.length).toBeGreaterThan(0)
    expect((events[0] as { uuid?: string }).uuid).toBeDefined()
  })

  test('CB0-T02 task_execution_result 事件信封同形（finalize 站点）', async () => {
    const t = await seedTask('corr-t02')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
    })
    drainSdkEvents()
    // task_execution_result 事件发射点 = finalizeTaskExecution（CE2-10 同源；
    // emitTaskExecutionEvent 恒发 task_execution 子型）
    await finalizeTaskExecution('failed')
    const events = drainSdkEvents().filter(
      e => (e as { subtype?: string }).subtype === 'task_execution_result',
    )
    expect(events.length).toBe(1)
    expect(typeof (events[0] as { session_id?: string }).session_id).toBe('string')
    expect((events[0] as { uuid?: string }).uuid).toBeDefined()
  })
})

describe('CB0-T03/T04 落盘时补 session_id + 投影双权威关联字段', () => {
  test('CB0-T03 bindTaskExecution 落盘记录含 sessionId（req 传入捕获形）', async () => {
    const t = await seedTask('corr-t03')
    const bind = await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
      sessionId: SESSION_S,
    })
    expect(bind.ok).toBe(true)
    const record = await readExecutionRecord(
      resolveProjectConfigKey(workspace),
      UUID_A,
    )
    expect(record).toBeDefined()
    expect((record as { sessionId?: string }).sessionId).toBe(SESSION_S)
    // 落盘文件面直证（禁只看内存返回值）
    const raw = JSON.parse(
      readFileSync(
        join(getExecutionsDir(resolveProjectConfigKey(workspace)), `${UUID_A}.json`),
        'utf-8',
      ),
    ) as { sessionId?: string }
    expect(raw.sessionId).toBe(SESSION_S)
  })

  test('CB0-T04 projectExecutionRecord 投影 session_id + turn_id（snake_case wire）', async () => {
    const t = await seedTask('corr-t04')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
      sessionId: SESSION_S,
    })
    const record = await readExecutionRecord(
      resolveProjectConfigKey(workspace),
      UUID_A,
    )
    const projection = projectExecutionRecord(record!)
    expect(projection['session_id']).toBe(SESSION_S)
    expect(projection['turn_id']).toBe(UUID_B)
  })
})

describe('CB0-T05/T06 additive 防漂移面', () => {
  test('CB0-T05 旧形记录（无 sessionId）→ 投影零 session_id 键', () => {
    const legacy = {
      v: 1,
      executionId: UUID_A,
      taskId: 'task-1',
      taskListId: 'list-1',
      cwdRealpath: '/tmp/x',
      owner: UUID_A,
      status: 'completed',
      turnId: UUID_B,
      sequence: 3,
      createdAt: '2026-12-24T00:00:00.000Z',
      updatedAt: '2026-12-24T00:00:01.000Z',
    }
    const projection = projectExecutionRecord(
      legacy as Parameters<typeof projectExecutionRecord>[0],
    )
    expect('session_id' in projection).toBe(false)
    expect(projection['turn_id']).toBe(UUID_B)
  })

  test('CB0-T06 投影键集 = v1 冻结键集 ∪ {session_id}（新形记录）', async () => {
    const t = await seedTask('corr-t06')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
      sessionId: SESSION_S,
    })
    const record = await readExecutionRecord(
      resolveProjectConfigKey(workspace),
      UUID_A,
    )
    const keys = Object.keys(projectExecutionRecord(record!)).sort()
    const expected = [...V1_FROZEN_PROJECTION_KEYS, 'session_id'].sort()
    expect(keys).toEqual(expected)
  })
})

describe('CB0-T07 重绑幂等 session_id 保持', () => {
  test('同 execution 重绑（重连续跑）session_id 保持不漂移', async () => {
    const t = await seedTask('corr-t07')
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      expectedRevision: t.revision,
      turnId: UUID_B,
      sessionId: SESSION_S,
    })
    // 重绑路径（req 仍携 sessionId——print.ts 每次启动捕获当次 session）
    await bindTaskExecution(resolveProjectConfigKey(workspace), {
      executionId: UUID_A,
      taskId: t.id,
      turnId: UUID_B,
      sessionId: SESSION_S,
    })
    const record = await readExecutionRecord(
      resolveProjectConfigKey(workspace),
      UUID_A,
    )
    expect((record as { sessionId?: string }).sessionId).toBe(SESSION_S)
  })
})

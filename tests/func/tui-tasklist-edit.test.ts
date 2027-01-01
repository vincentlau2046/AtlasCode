import { expect, test } from 'bun:test'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getSessionId } from '../../src/bootstrap/index.js'
import {
  claimInteractiveTask,
  createTask,
  getTask,
  getTasksDir,
  readTaskListRevision,
  settleInteractiveTask,
  TaskEditConflictError,
  updateTask,
} from '../../src/kernel/utils/tasks.js'
import { listInteractiveTaskTurns, resolveTaskTurnConclusion, startTaskTurn } from '../../src/tui/utils/taskTurns.js'

test('TUI edit keeps its original task list and rejects a changed revision or text', async () => {
  const configDir = await mkdtemp(join(tmpdir(), 'atlas-tui-task-edit-'))
  const previousConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  const listId = 'team/shared'
  try {
    const id = await createTask(listId, {
      subject: 'Original', description: 'Details', status: 'pending', blocks: [], blockedBy: [],
    })
    const taskPath = join(getTasksDir(listId), `${id}.json`)
    const base = { revision: await readTaskListRevision(listId), subject: 'Original', description: 'Details' }

    await updateTask(listId, id, { status: 'in_progress' })
    await expect(updateTask(listId, id, { subject: 'Stale edit' }, base)).rejects.toThrow(TaskEditConflictError)
    expect((await getTask(listId, id))?.subject).toBe('Original')

    const currentRevision = await readTaskListRevision(listId)
    const external = JSON.parse(await readFile(taskPath, 'utf8'))
    await writeFile(taskPath, JSON.stringify({ ...external, subject: 'External edit' }))
    await expect(updateTask(listId, id, { subject: 'Stale edit' }, {
      ...base, revision: currentRevision,
    })).rejects.toThrow(TaskEditConflictError)

    const saved = await updateTask(listId, id, { description: 'New details' }, {
      ...base, revision: currentRevision, subject: 'External edit',
    })
    expect(saved).toMatchObject({ subject: 'External edit', description: 'New details', status: 'in_progress' })
  } finally {
    if (previousConfigDir === undefined) delete process.env.ATLAS_CONFIG_DIR
    else process.env.ATLAS_CONFIG_DIR = previousConfigDir
    await rm(configDir, { recursive: true, force: true })
  }
})

test('task execution claims once and late settlement cannot release the next owner', async () => {
  const configDir = await mkdtemp(join(tmpdir(), 'atlas-tui-task-run-'))
  const previousConfigDir = process.env.ATLAS_CONFIG_DIR
  process.env.ATLAS_CONFIG_DIR = configDir
  const listId = 'run/shared'
  try {
    const id = await createTask(listId, {
      subject: 'Run checks', description: '', status: 'pending', blocks: [], blockedBy: [],
    })
    const revision = await readTaskListRevision(listId)
    await expect(claimInteractiveTask(listId, id, 'failed-start', revision, async () => {
      throw new Error('record unavailable')
    })).rejects.toThrow('record unavailable')
    expect(await getTask(listId, id)).toMatchObject({ status: 'pending' })
    expect(await readTaskListRevision(listId)).toBe(revision)

    const claims = await Promise.allSettled(['first', 'second'].map(owner =>
      claimInteractiveTask(listId, id, owner, revision, async () => {}),
    ))
    expect(claims.filter(claim => claim.status === 'fulfilled')).toHaveLength(1)
    const active = (await getTask(listId, id))?.owner
    expect(active).toBeDefined()
    await settleInteractiveTask(listId, id, active!, async () => {})

    const nextRevision = await readTaskListRevision(listId)
    await claimInteractiveTask(listId, id, 'next', nextRevision, async () => {})
    await settleInteractiveTask(listId, id, active!, async () => {})
    expect(await getTask(listId, id)).toMatchObject({ status: 'in_progress', owner: 'next' })

    await updateTask(listId, id, { status: 'completed' })
    await settleInteractiveTask(listId, id, 'next', async () => {})
    expect(await getTask(listId, id)).toMatchObject({ status: 'completed' })
    expect((await getTask(listId, id))?.owner).toBeUndefined()
  } finally {
    if (previousConfigDir === undefined) delete process.env.ATLAS_CONFIG_DIR
    else process.env.ATLAS_CONFIG_DIR = previousConfigDir
    await rm(configDir, { recursive: true, force: true })
  }
})

test('a successful retry preserves the earlier failed run and leaves task completion to the user', async () => {
  const configDir = await mkdtemp(join(tmpdir(), 'atlas-tui-run-history-'))
  const previousConfigDir = process.env.ATLAS_CONFIG_DIR
  const previousList = process.env.ATLAS_TASK_LIST_ID
  const listId = 'run-history'
  process.env.ATLAS_CONFIG_DIR = configDir
  process.env.ATLAS_TASK_LIST_ID = listId
  try {
    const subject = 'Run checks'
    const description = ''
    const taskId = await createTask(listId, { subject, description, status: 'pending', blocks: [], blockedBy: [] })
    const session = { cwd: await realpath(process.cwd()), sessionId: getSessionId(), listId }
    async function start() {
      return startTaskTurn({
        ...session, taskId, subject, description,
        revision: await readTaskListRevision(listId),
      })
    }

    const first = await start()
    const failure = resolveTaskTurnConclusion(undefined, false, true)
    await first.finish(failure.outcome, failure.failureReason)
    const [firstRecord] = await listInteractiveTaskTurns(listId)
    expect(firstRecord).toMatchObject({ taskId, status: 'failed', interactive: { outcome: 'failed', failureReason: 'turn_error' } })

    const second = await start()
    await second.finish('completed')
    const history = await listInteractiveTaskTurns(listId)
    expect(history).toHaveLength(2)
    expect(history.find(record => record.executionId === firstRecord!.executionId)).toEqual(firstRecord)
    expect(history.find(record => record.executionId !== firstRecord!.executionId)).toMatchObject({ taskId, status: 'completed', interactive: { outcome: 'completed' } })
    expect(await getTask(listId, taskId)).toMatchObject({ status: 'pending' })
    expect((await getTask(listId, taskId))?.owner).toBeUndefined()
  } finally {
    if (previousConfigDir === undefined) delete process.env.ATLAS_CONFIG_DIR
    else process.env.ATLAS_CONFIG_DIR = previousConfigDir
    if (previousList === undefined) delete process.env.ATLAS_TASK_LIST_ID
    else process.env.ATLAS_TASK_LIST_ID = previousList
    await rm(configDir, { recursive: true, force: true })
  }
})

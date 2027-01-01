import { expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

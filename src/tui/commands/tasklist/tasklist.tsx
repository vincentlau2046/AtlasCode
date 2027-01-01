import * as React from 'react'
import { getTaskListId, updateTask } from 'src/kernel/utils/tasks.js'
import type { LocalJSXCommandContext } from '../../commands.js'
import { FileTaskDialog } from '../../components/tasks/FileTaskDialog.js'
import type { TaskEditBase, TaskText } from '../../components/tasks/TaskForm.js'
import { TaskCreateTool } from '../../tools/TaskCreateTool/TaskCreateTool.js'
import { TaskUpdateTool } from '../../tools/TaskUpdateTool/TaskUpdateTool.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'

export async function call(
  onDone: LocalJSXCommandOnDone,
  context: LocalJSXCommandContext,
): Promise<React.ReactNode> {
  async function completeTask(taskListId: string, taskId: string) {
    if (taskListId !== getTaskListId()) {
      return 'Task list changed. Reopen /tasklist to continue.'
    }
    const { data } = await TaskUpdateTool.call({ taskId, status: 'completed' }, context)
    return data.success ? undefined : data.error ?? 'Task update failed'
  }

  async function saveTask(taskListId: string, values: TaskText, editBase?: TaskEditBase): Promise<string> {
    if (taskListId !== getTaskListId()) {
      throw new Error('Task list changed. Reopen /tasklist to continue.')
    }
    if (editBase) {
      const result = await updateTask(taskListId, editBase.id, values, editBase)
      if (!result) throw new Error('Task not found')
      return result.id
    }
    const { data } = await TaskCreateTool.call(values, context)
    return data.task.id
  }

  return <FileTaskDialog
    onDone={onDone}
    onCompleteTask={completeTask}
    onSaveTask={saveTask}
    onRunTask={request => onDone(undefined, { display: 'skip', shouldQuery: true, taskTurn: request })}
  />
}

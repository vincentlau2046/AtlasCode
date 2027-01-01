import React from 'react'
import type { TaskExecutionRecord } from 'src/engine'
import type { Task } from 'src/kernel/utils/tasks.js'
import { Box, Text } from '../../ink.js'
import { isLiveTaskTurn } from '../../utils/taskTurns.js'
import { validateUuid } from '../../utils/uuid.js'

type Props = {
  task: Task
  attempt?: TaskExecutionRecord
  index: number
  total: number
  unavailable: boolean
}

function formatTime(value: string): string {
  const time = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 19).replace('T', ' ') + ' UTC' : 'Unavailable'
}

function attemptStatus(record: TaskExecutionRecord, owner: Task['owner']): string {
  switch (record.status) {
    case 'completed': return 'Finished'
    case 'failed': return record.interactive?.outcome === 'interrupted' ? 'Interrupted' : 'Failed'
    case 'running':
      if (record.owner === owner && isLiveTaskTurn(record)) return 'Running'
  }
  return 'Needs verification'
}

function failureMessage(record: TaskExecutionRecord): string | undefined {
  if (record.status !== 'failed' || record.interactive?.outcome !== 'failed') return
  switch (record.interactive.failureReason) {
    case 'start_failed': return 'The run could not start.'
    case 'deferred_tool': return 'The run paused before a tool could execute.'
    case 'empty_response': return 'The model returned an empty response.'
    case 'turn_limit': return 'The run reached its turn limit.'
    case 'turn_error': return 'An error stopped the turn.'
    default: return 'No failure reason recorded.'
  }
}

export function TaskRunHistory({ task, attempt, index, total, unavailable }: Props): React.ReactNode {
  const failure = attempt && failureMessage(attempt)
  return (
    <Box flexDirection="column">
      <Text bold wrap="truncate-end">Task #{task.id} · {task.subject}</Text>
      {attempt ? (
        <>
          <Text bold>Attempt {index + 1}/{total} · {attemptStatus(attempt, task.owner)}</Text>
          <Text dimColor wrap="truncate-end">Started {formatTime(attempt.createdAt)}</Text>
          {attempt.status !== 'running' && <Text dimColor wrap="truncate-end">Ended {formatTime(attempt.updatedAt)}</Text>}
          <Text dimColor wrap="truncate-end">Run ID {validateUuid(attempt.executionId) ?? 'unavailable'}</Text>
          {failure && <Text wrap="truncate-end">{failure}</Text>}
        </>
      ) : <Text dimColor>{unavailable ? 'Execution history unavailable' : 'No runs recorded.'}</Text>}
    </Box>
  )
}

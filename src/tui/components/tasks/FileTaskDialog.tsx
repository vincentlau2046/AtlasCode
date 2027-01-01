/**
 * FileTaskDialog — shows file-based tasks (TaskCreate / TaskUpdate) in TUI.
 *
 * Loads tasks from `.atlas/tasks/<taskListId>/` via `listTasks()` and
 * displays them with status filtering. Subscribes to `onTasksUpdated` for
 * live updates when tasks change in-process.
 *
 * This dialog is launched by the `/tasklist` slash command.
 */

import React, { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { watch, type FSWatcher } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { getSessionId } from 'src/bootstrap'
import type { TaskExecutionRecord } from 'src/engine'
import { errorMessage } from 'src/shared'
import {
  getTask,
  getTaskListId,
  getTasksDir,
  listTasks,
  onTasksUpdated,
  readTaskListRevision,
  type Task,
  type TaskStatus,
} from 'src/kernel/utils/tasks.js'
import type { CommandResultDisplay } from '../../commands.js'
import { useRegisterOverlay } from '../../context/overlayContext.js'
import type { KeyboardEvent } from '../../ink/events/keyboard-event.js'
import { Box, Text } from '../../ink.js'
import { useKeybindings } from '../../keybindings/useKeybinding.js'
import { KeyboardShortcutHint } from '../design-system/KeyboardShortcutHint.js'
import { Dialog } from '../design-system/Dialog.js'
import { Byline } from '../design-system/Byline.js'
import type { ExitState } from '../../hooks/useExitOnCtrlCDWithKeybindings.js'
import { useTerminalSize } from '../../hooks/useTerminalSize.js'
import { useSearchInput } from '../../hooks/useSearchInput.js'
import { TaskForm, type TaskEditBase, type TaskText } from './TaskForm.js'
import { TaskRunHistory } from './TaskRunHistory.js'
import { getTaskAppearance } from '../../utils/taskAppearance.js'
import { isLiveTaskTurn, listInteractiveTaskTurns, releaseFinishedTaskTurn, type TaskTurnRequest } from '../../utils/taskTurns.js'

type StatusFilter = 'all' | TaskStatus

interface Props {
  onDone: (result?: string, options?: { display?: CommandResultDisplay }) => void
  onCompleteTask: (taskListId: string, taskId: string) => Promise<string | undefined>
  onSaveTask: (taskListId: string, values: TaskText, editBase?: TaskEditBase) => Promise<string>
  onRunTask: (request: TaskTurnRequest) => void
}

const FILTERS: StatusFilter[] = ['all', 'pending', 'in_progress', 'completed']

/**
 * Human-readable label for the task status.
 */
function statusLabel(status: TaskStatus): string {
  switch (status) {
    case 'pending':
      return 'pending'
    case 'in_progress':
      return 'in-progress'
    case 'completed':
      return 'done'
  }
}

export function FileTaskDialog({ onDone, onCompleteTask, onSaveTask, onRunTask }: Props): React.ReactNode {
  // React Compiler does not support useState destructuring on a custom hook,
  // so we use plain union state.
  const [tasks, setTasks] = useState<Task[] | 'loading' | 'error'>('loading')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [selectedId, setSelectedId] = useState<string | undefined>()
  const [detailTaskId, setDetailTaskId] = useState<string | undefined>()
  const [history, setHistory] = useState<{ taskId: string; executionId?: string }>()
  const [searching, setSearching] = useState(false)
  const [appliedQuery, setAppliedQuery] = useState('')
  const [editor, setEditor] = useState<{ editBase?: TaskEditBase }>()
  const [run, setRun] = useState<{ request: TaskTurnRequest; task: Task }>()
  const [executions, setExecutions] = useState<TaskExecutionRecord[]>()
  const [taskListId] = useState(getTaskListId)
  const [actionError, setActionError] = useState<string | undefined>()
  const completing = useRef(false)
  const openingEditor = useRef(false)
  const refreshTasksRef = useRef<() => void>(() => {})
  const { rows, columns } = useTerminalSize()
  const { query, setQuery } = useSearchInput({
    isActive: searching,
    columns: Math.max(10, columns - 12),
    backspaceExitsOnEmpty: false,
    onExit: () => {
      setAppliedQuery(query)
      setSearching(false)
      setSelectedId(undefined)
    },
    onCancel: () => {
      setQuery(appliedQuery)
      setSearching(false)
    },
  })

  // Register as modal overlay so parent keybindings are deactivated
  useRegisterOverlay('file-task-dialog', true)

  // Follow the list opened by this modal, including writes from outside the TUI.
  useEffect(() => {
    let loadSequence = 0
    let disposed = false
    let watcher: FSWatcher | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refreshTasks() {
      const sequence = ++loadSequence
      const [result, records] = await Promise.all([
        loadTasks(taskListId),
        listInteractiveTaskTurns(taskListId).catch(() => undefined),
      ])
      if (!disposed && sequence === loadSequence) setTasks(result)
      if (!disposed && sequence === loadSequence) setExecutions(records)
    }
    function scheduleRefresh() {
      if (disposed || timer) return
      timer = setTimeout(() => {
        timer = undefined
        void refreshTasks()
      }, 50)
    }
    function ensureWatcher() {
      if (watcher) return
      try {
        watcher = watch(getTasksDir(taskListId), scheduleRefresh)
        watcher.on('error', () => {
          watcher?.close()
          watcher = undefined
        })
        watcher.unref()
      } catch {
        // The polling fallback retries once the task directory exists.
      }
    }
    refreshTasksRef.current = scheduleRefresh
    ensureWatcher()
    const unsubscribe = onTasksUpdated(scheduleRefresh)
    const poll = setInterval(() => {
      ensureWatcher()
      scheduleRefresh()
    }, 5000)
    poll.unref()
    void refreshTasks()
    return () => {
      disposed = true
      clearTimeout(timer)
      clearInterval(poll)
      watcher?.close()
      refreshTasksRef.current = () => {}
      unsubscribe()
    }
  }, [taskListId])

  const completeTask = useCallback(async (taskId: string) => {
    if (completing.current) return
    completing.current = true
    setActionError(undefined)
    try {
      setActionError(await onCompleteTask(taskListId, taskId))
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      completing.current = false
      refreshTasksRef.current()
    }
  }, [onCompleteTask, taskListId])

  const openEditor = useCallback(async (taskId?: string) => {
    if (openingEditor.current || completing.current) return
    setActionError(undefined)
    if (!taskId) {
      setEditor({})
      return
    }
    openingEditor.current = true
    try {
      const revision = await readTaskListRevision(taskListId)
      const task = await getTask(taskListId, taskId)
      if (!task) throw new Error('Task not found')
      if (revision !== await readTaskListRevision(taskListId)) {
        throw new Error('Task list changed. Open the editor again.')
      }
      setEditor({ editBase: { id: task.id, revision, subject: task.subject, description: task.description } })
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      openingEditor.current = false
    }
  }, [taskListId])

  const prepareRun = useCallback(async (taskId: string) => {
    if (openingEditor.current || completing.current) return
    openingEditor.current = true
    setActionError(undefined)
    try {
      const sessionId = getSessionId()
      const cwd = await realpath(process.cwd())
      const revision = await readTaskListRevision(taskListId)
      const current = await listTasks(taskListId)
      const task = current.find(item => item.id === taskId)
      if (!task || task.status !== 'pending' || task.owner) {
        throw new Error('Choose an unclaimed, pending task.')
      }
      const blockers = current.filter(item => task.blockedBy.includes(item.id) && item.status !== 'completed')
      if (blockers.length) throw new Error(`Task is blocked by ${blockers.map(item => `#${item.id}`).join(', ')}.`)
      if (revision !== await readTaskListRevision(taskListId)) {
        throw new Error('Task list changed. Review the task again.')
      }
      setRun({ task, request: { listId: taskListId, taskId, sessionId, cwd, revision, subject: task.subject, description: task.description } })
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      openingEditor.current = false
    }
  }, [taskListId])

  const activeQuery = searching ? query : appliedQuery
  const filteredTasks = useMemo(() => {
    if (tasks === 'loading' || tasks === 'error') return []
    const needle = activeQuery.trim().toLowerCase()
    return tasks.filter(task =>
      (filter === 'all' || task.status === filter) &&
      (!needle || task.subject.toLowerCase().includes(needle) ||
        task.id === needle.replace(/^#/, '')),
    )
  }, [tasks, filter, activeQuery])

  const selectedIndex = Math.max(0, filteredTasks.findIndex(task => task.id === selectedId))
  const selectedTask = filteredTasks[selectedIndex]
  const pageSize = Math.max(1, rows - 12)
  const pageStart = Math.floor(selectedIndex / pageSize) * pageSize
  const visibleTasks = filteredTasks.slice(pageStart, pageStart + pageSize)
  const detailTask = Array.isArray(tasks) ? tasks.find(task => task.id === detailTaskId) : undefined
  const historyTaskId = history?.taskId
  const historyTask = history && Array.isArray(tasks) ? tasks.find(task => task.id === historyTaskId) : undefined
  const attempts = useMemo(
    () => historyTaskId === undefined ? [] : executions?.filter(record => record.taskId === historyTaskId) ?? [],
    [executions, historyTaskId],
  )
  const chosenAttempt = attempts.findIndex(record => record.executionId === history?.executionId)
  const attemptIndex = chosenAttempt >= 0 ? chosenAttempt : attempts.length - 1
  const lastExecution = executions?.findLast(record => record.taskId === detailTaskId)
  const releasable = executions?.find(record => record.taskId === detailTaskId &&
    record.owner === detailTask?.owner && record.interactive?.outcome && record.status !== 'running')
  const releaseClaim = useCallback(async () => {
    if (!releasable || completing.current) return
    completing.current = true
    setActionError(undefined)
    try {
      await releaseFinishedTaskTurn(taskListId, releasable.taskId, releasable.executionId)
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      completing.current = false
      refreshTasksRef.current()
    }
  }, [releasable, taskListId])
  const unresolvedIds = useMemo(() => new Set(
    Array.isArray(tasks) ? tasks.filter(task => task.status !== 'completed').map(task => task.id) : [],
  ), [tasks])

  // Counts for the filter tabs
  const counts = useMemo(() => {
    if (tasks === 'loading' || tasks === 'error') {
      return { all: 0, pending: 0, in_progress: 0, completed: 0 } as const
    }
    const all = tasks.length
    const pending = tasks.filter(t => t.status === 'pending').length
    const inProgress = tasks.filter(t => t.status === 'in_progress').length
    const completed = tasks.filter(t => t.status === 'completed').length
    return { all, pending, in_progress: inProgress, completed } as const
  }, [tasks])

  // Keyboard navigation
  useKeybindings(
    {
      'confirm:previous': () => setSelectedId(filteredTasks.at(selectedIndex - 1)?.id),
      'confirm:next': () => setSelectedId((filteredTasks[selectedIndex + 1] ?? filteredTasks[0])?.id),
      'confirm:yes': () => setDetailTaskId(selectedTask?.id),
    },
    { context: 'Confirmation', isActive: !searching && !editor && !run && !history && detailTaskId === undefined },
  )
  useKeybindings(
    { 'confirm:yes': () => { if (run) onRunTask(run.request) } },
    { context: 'Confirmation', isActive: !!run },
  )

  // Left arrow / Tab to toggle filter left
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (searching || editor || run || openingEditor.current) return
      if (history) {
        if (!e.ctrl && !e.meta && !e.superKey && (e.key === 'up' || e.key === 'down')) {
          e.preventDefault()
          const next = attempts[attemptIndex + (e.key === 'up' ? 1 : -1)]
          if (next) setHistory({ taskId: history.taskId, executionId: next.executionId })
        }
        return
      }
      if (!e.ctrl && !e.meta && !e.superKey) {
        const task = detailTaskId === undefined ? selectedTask : detailTask
        if (e.key === 'h' && task) {
          e.preventDefault()
          setActionError(undefined)
          setHistory({ taskId: task.id })
          return
        }
        if (e.key === 'r' && task) {
          e.preventDefault()
          void prepareRun(task.id)
          return
        }
        if (e.key === 'u' && releasable) {
          e.preventDefault()
          void releaseClaim()
          return
        }
      }
      if (detailTaskId !== undefined) {
        if (e.key === 'left') {
          e.preventDefault()
          setDetailTaskId(undefined)
        }
        return
      }
      if (e.key === '/' && !e.ctrl && !e.meta) {
        e.preventDefault()
        setSearching(true)
        return
      }
      if (!e.ctrl && !e.meta && !e.superKey && (e.key === 'a' || (e.key === 'e' && selectedTask))) {
        e.preventDefault()
        void openEditor(e.key === 'a' ? undefined : selectedTask?.id)
        return
      }
      if (e.key === 'pageup' || e.key === 'pagedown') {
        e.preventDefault()
        const next = selectedIndex + (e.key === 'pageup' ? -pageSize : pageSize)
        setSelectedId(filteredTasks[Math.max(0, Math.min(next, filteredTasks.length - 1))]?.id)
        return
      }
      if (e.key === 'left') {
        e.preventDefault()
        setFilter(prev => {
          const idx = FILTERS.indexOf(prev)
          return idx <= 0 ? FILTERS[FILTERS.length - 1]! : FILTERS[idx - 1]!
        })
        setSelectedId(undefined)
      }
      if (e.key === 'right') {
        e.preventDefault()
        setFilter(prev => {
          const idx = FILTERS.indexOf(prev)
          return idx >= FILTERS.length - 1 ? FILTERS[0]! : FILTERS[idx + 1]!
        })
        setSelectedId(undefined)
      }
      // 'x' to mark a pending/in-progress task as completed
      if (e.key === 'x' && !e.ctrl && !e.meta && !e.superKey) {
        if (selectedTask && selectedTask.status !== 'completed') {
          e.preventDefault()
          void completeTask(selectedTask.id)
        }
      }
    },
    [attemptIndex, attempts, completeTask, detailTask, detailTaskId, editor, filteredTasks, history, openEditor, pageSize, prepareRun, releasable, releaseClaim, run, searching, selectedIndex, selectedTask],
  )

  const handleCancel = useCallback(() => {
    if (history) {
      setHistory(undefined)
      return
    }
    if (run) {
      setRun(undefined)
      return
    }
    if (detailTaskId !== undefined) {
      setDetailTaskId(undefined)
      return
    }
    onDone('File task list dismissed', { display: 'system' })
  }, [detailTaskId, history, onDone, run])

  // Render filter tab bar
  const filterTabs = (
    <Box>
      {FILTERS.map(f => {
        const c = counts[f as keyof typeof counts] ?? 0
        const isActive = filter === f
        const label = f === 'all' ? 'All' : statusLabel(f as TaskStatus)
        return (
          <Text key={f} bold={isActive} inverse={isActive} dimColor={!isActive}>
            {' '}
            {label} ({c}){' '}
          </Text>
        )
      })}
    </Box>
  )

  // Actions shown in the input guide
  const actions = [
    <KeyboardShortcutHint key="upDown" shortcut="↑/↓" action="select" />,
    <KeyboardShortcutHint key="leftRight" shortcut="←/→" action="filter" />,
    <KeyboardShortcutHint key="enter" shortcut="Enter" action="view" />,
    <KeyboardShortcutHint key="search" shortcut="/" action="search" />,
    <KeyboardShortcutHint key="complete" shortcut="x" action="complete" />,
    <KeyboardShortcutHint key="add" shortcut="a" action="add" />,
    <KeyboardShortcutHint key="edit" shortcut="e" action="edit" />,
    <KeyboardShortcutHint key="run" shortcut="r" action="run" />,
    <KeyboardShortcutHint key="history" shortcut="h" action="runs" />,
    <KeyboardShortcutHint key="esc" shortcut="Esc" action="close" />,
  ]

  function renderInputGuide(exitState: ExitState): ReactNode {
    if (exitState.pending) {
      return <Text>Press {exitState.keyName} again to exit</Text>
    }
    if (searching) {
      return <Byline><KeyboardShortcutHint shortcut="Enter" action="apply" /><KeyboardShortcutHint shortcut="Esc" action="cancel" /></Byline>
    }
    if (run) {
      return <Byline><KeyboardShortcutHint shortcut="Enter" action="run" /><KeyboardShortcutHint shortcut="Esc" action="cancel" /></Byline>
    }
    if (history) {
      return <Byline>
        {attempts.length > 1 && <KeyboardShortcutHint shortcut="↓/↑" action="older/newer" />}
        <KeyboardShortcutHint shortcut="Esc" action="back" />
      </Byline>
    }
    if (detailTaskId !== undefined) {
      return <Byline>
        {detailTask && <KeyboardShortcutHint shortcut="h" action="runs" />}
        {detailTask?.status === 'pending' && !detailTask.owner && <KeyboardShortcutHint shortcut="r" action="run" />}
        {releasable && <KeyboardShortcutHint shortcut="u" action="release finished run" />}
        <KeyboardShortcutHint shortcut="Esc" action="back" />
      </Byline>
    }
    if (columns <= 80) {
      return (
        <Box flexDirection="column">
          <Text dimColor>↑/↓ select · ←/→ filter · Enter view · h runs</Text>
          <Text dimColor>/ search · a add · e edit · r run · x complete · Esc close</Text>
        </Box>
      )
    }
    return <Byline>{actions}</Byline>
  }

  return (
    <Box flexDirection="column" tabIndex={0} autoFocus onKeyDown={handleKeyDown}>
      <Dialog
        title={history ? 'Run history' : 'File tasks'}
        subtitle={editor || run || history ? undefined : filterTabs}
        onCancel={handleCancel}
        isCancelActive={!searching && !editor}
        hideInputGuide={!!editor}
        color="background"
        inputGuide={renderInputGuide}
      >
        {actionError && <Text color="error" wrap="truncate-end">Task action failed. {actionError}</Text>}
        {editor ? <TaskForm
          editBase={editor.editBase}
          columns={Math.max(10, columns - 8)}
          onClose={() => setEditor(undefined)}
          onSave={async (values, editBase) => {
            const id = await onSaveTask(taskListId, values, editBase)
            refreshTasksRef.current()
            setSelectedId(id)
            if (!editBase) {
              setFilter('all')
              setAppliedQuery('')
              setQuery('')
            }
          }}
        /> : run ? (
          <Box flexDirection="column">
            <Text bold wrap="truncate-end">Run task #{run.task.id} · {run.task.subject}</Text>
            {run.task.description && <Text dimColor>{run.task.description.split('\n').slice(0, Math.max(1, rows - 10)).join('\n')}</Text>}
            <Text>Uses this session’s tools and permission mode. Mark complete after verification.</Text>
          </Box>
        ) : history ? (
          historyTask ? <TaskRunHistory
            task={historyTask}
            attempt={attempts[attemptIndex]}
            index={attemptIndex}
            total={attempts.length}
            unavailable={!executions}
          /> : <Text dimColor>Task #{history.taskId} is no longer available.</Text>
        ) : detailTaskId !== undefined ? (
          detailTask && Array.isArray(tasks)
            ? <TaskDetail task={detailTask} allTasks={tasks} execution={lastExecution} executionUnavailable={!executions} />
            : <Text dimColor>Task #{detailTaskId} is no longer available.</Text>
        ) : tasks === 'loading' ? (
          <Text dimColor>Loading tasks...</Text>
        ) : tasks === 'error' ? (
          <Box flexDirection="column">
            <Text color="red">Failed to load tasks</Text>
            <Text dimColor>Check .atlas/tasks/ directory permissions</Text>
          </Box>
        ) : (
          <Box flexDirection="column">
            {(searching || appliedQuery) && (
              <Text wrap="truncate-end" dimColor={!searching}>Search: {activeQuery || 'Type a title or #ID'}</Text>
            )}
            {filteredTasks.length === 0 && (
              <Text dimColor>
                {activeQuery.trim() ? 'No matching tasks.' : filter === 'all'
                  ? 'No tasks yet. Use TaskCreate to add one.'
                  : `No ${statusLabel(filter)} tasks.`}
              </Text>
            )}
            {visibleTasks.map(task => (
              <TaskLine
                key={task.id}
                task={task}
                isSelected={task.id === selectedTask?.id}
                blocked={task.status === 'pending' && task.blockedBy.some(id => unresolvedIds.has(id))}
              />
            ))}
            {filteredTasks.length > pageSize && (
              <Text dimColor>{pageStart + 1}–{pageStart + visibleTasks.length} of {filteredTasks.length} · PgUp/PgDn</Text>
            )}
          </Box>
        )}
      </Dialog>
    </Box>
  )
}

// ─── Task line component ───────────────────────────────────────────────

interface TaskLineProps {
  task: Task
  isSelected: boolean
  blocked: boolean
}

function TaskLine({ task, isSelected, blocked }: TaskLineProps): React.ReactNode {
  const { icon, color } = getTaskAppearance(task.status, blocked)
  const label = blocked ? 'blocked' : statusLabel(task.status)
  return (
    <Box width="100%">
      <Text bold={isSelected} inverse={isSelected} wrap="truncate-end">
        {' '}
        <Text color={color}>
          {icon}
        </Text>{' '}
        <Text color={color}>
          {label.padEnd(12)}
        </Text>
        #{task.id.padEnd(4)}
        {task.subject}
        {task.owner ? <Text dimColor> ({task.owner})</Text> : null}{' '}
      </Text>
    </Box>
  )
}

// ─── Task detail component ─────────────────────────────────────────────

interface TaskDetailProps {
  task: Task
  allTasks: Task[]
  execution?: TaskExecutionRecord
  executionUnavailable: boolean
}

function TaskDetail({ task, allTasks, execution, executionUnavailable }: TaskDetailProps): React.ReactNode {
  // Resolve block/blockedBy task references by ID
  const blocking = allTasks.filter(t => task.blocks.includes(t.id))
  const blockedBy = allTasks.filter(t => task.blockedBy.includes(t.id))
  const blocked = task.status === 'pending' && blockedBy.some(item => item.status !== 'completed')
  const { icon, color } = getTaskAppearance(task.status, blocked)
  const outcome = execution?.interactive?.outcome
  const executionLabel = executionUnavailable ? 'Execution history unavailable'
    : outcome === 'completed' ? 'Latest run finished'
    : outcome === 'failed' || outcome === 'interrupted' ? `Latest run ${outcome}`
    : execution && task.owner === execution.owner && isLiveTaskTurn(execution) ? 'Running in this Atlas instance'
    : execution ? 'Run result needs verification'
    : undefined

  return (
    <Box flexDirection="column">
      <Box flexDirection="column" paddingX={1}>
        {/* Title line */}
        <Text bold>
          <Text color={color}>
            {icon}
          </Text>{' '}
          #{task.id} {task.subject}
        </Text>

        {/* Status badge */}
        <Text>
          Status:{' '}
          <Text color={color} bold>
            {blocked ? 'blocked' : statusLabel(task.status)}
          </Text>
          {task.owner ? (
            <Text>
              {' '}· Owner: <Text bold>{task.owner}</Text>
            </Text>
          ) : null}
        </Text>

        {executionLabel && <Text dimColor>{executionLabel}</Text>}

        {/* Description */}
        {task.description ? (
          <Box marginTop={1}>
            <Text dimColor>{task.description}</Text>
          </Box>
        ) : null}

        {/* Blocking */}
        {blocking.length > 0 ? (
          <Box flexDirection="column" marginTop={1}>
            <Text bold dimColor>
              Blocks:
            </Text>
            {blocking.map(b => (
              <Text key={b.id} dimColor>
                {'  '}#{b.id} {b.subject}{' '}
                <Text color={getTaskAppearance(b.status).color}>({statusLabel(b.status)})</Text>
              </Text>
            ))}
          </Box>
        ) : null}

        {/* Blocked by */}
        {blockedBy.length > 0 ? (
          <Box flexDirection="column" marginTop={1}>
            <Text bold dimColor>
              Blocked by:
            </Text>
            {blockedBy.map(b => (
              <Text key={b.id} dimColor>
                {'  '}#{b.id} {b.subject}{' '}
                <Text color={getTaskAppearance(b.status).color}>({statusLabel(b.status)})</Text>
              </Text>
            ))}
          </Box>
        ) : null}

        {/* Metadata */}
        {task.metadata && Object.keys(task.metadata).length > 0 ? (
          <Box flexDirection="column" marginTop={1}>
            <Text bold dimColor>
              Metadata:
            </Text>
            {Object.entries(task.metadata).map(([k, v]) => (
              <Text key={k} dimColor>
                {'  '}{k}: {String(v)}
              </Text>
            ))}
          </Box>
        ) : null}
      </Box>

    </Box>
  )
}

/**
 * Load tasks from the file system.
 */
async function loadTasks(taskListId: string): Promise<Task[] | 'error'> {
  try {
    const result = await listTasks(taskListId)
    // Sort: in_progress first, then pending, then completed (newest first)
    return result.sort((a, b) => {
      const order = { in_progress: 0, pending: 1, completed: 2 } as const
      const aOrder = order[a.status]
      const bOrder = order[b.status]
      if (aOrder !== bOrder) return aOrder - bOrder
      // Within same status, sort by numeric ID descending
      return parseInt(b.id, 10) - parseInt(a.id, 10)
    })
  } catch {
    return 'error'
  }
}

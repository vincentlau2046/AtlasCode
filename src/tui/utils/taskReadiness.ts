import type { Task } from '../../kernel/utils/tasks.js'

export function compareTaskIds(a: Task, b: Task): number {
  return a.id.localeCompare(b.id, undefined, { numeric: true })
}

export function getOpenTaskBlockers(task: Task, unresolvedIds: ReadonlySet<string>): string[] {
  return task.blockedBy.filter(id => unresolvedIds.has(id))
}

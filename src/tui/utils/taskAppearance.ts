import type { TaskStatus } from '../../kernel/utils/tasks.js'
import type { Theme } from './theme.js'

export function getTaskAppearance(status: TaskStatus, blocked = false): {
  icon: string
  color: keyof Theme
} {
  if (status === 'completed') return { icon: '✓', color: 'success' }
  if (status === 'in_progress') return { icon: '◉', color: 'brand' }
  if (blocked) return { icon: '⊘', color: 'warning' }
  return { icon: '○', color: 'inactive' }
}

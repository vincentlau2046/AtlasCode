import { isToolActivityScopeValid } from './toolActivityOptions'
import { isWebUserMessageScopeValid } from './webUserMessageOptions'

export const turnActivityHistoryOption = '--turn-activity-history-version'

export function countTurnActivityHistoryOptions(argv: readonly string[]): number {
  const end = argv.indexOf('--')
  const flags = end < 0 ? argv : argv.slice(0, end)
  return flags.filter(arg => arg === turnActivityHistoryOption ||
    arg.startsWith(`${turnActivityHistoryOption}=`)).length
}

export function isTurnActivityHistoryScopeValid(
  prompt: unknown,
  options: Parameters<typeof isToolActivityScopeValid>[1] &
    Parameters<typeof isWebUserMessageScopeValid>[1] & {
      turnActivityHistoryVersion?: unknown
      directAgentControlVersion?: unknown
    },
): boolean {
  return options.turnActivityHistoryVersion === '1' && options.directAgentControlVersion === '1' &&
    isToolActivityScopeValid(prompt, options) && isWebUserMessageScopeValid(prompt, options)
}

export function rejectTurnActivityHistory(): void {
  process.stderr.write('Error: invalid_turn_activity_history_options\n')
  process.exitCode = 2
}

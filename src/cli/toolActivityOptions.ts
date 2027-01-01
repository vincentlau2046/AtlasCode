import { isWebTurnId } from './webTurn'

const activityOption = '--tool-activity-version'

export function countToolActivityOptions(argv: readonly string[]): number {
  const end = argv.indexOf('--')
  const flags = end < 0 ? argv : argv.slice(0, end)
  return flags.filter(arg => arg === activityOption || arg.startsWith(activityOption + '=')).length
}

export function isToolActivityScopeValid(prompt: unknown, options: {
  toolActivityVersion?: unknown
  turnRecordVersion?: unknown
  webTurnId?: unknown
  webRunId?: unknown
  inputFormat?: unknown
  outputFormat?: unknown
  verbose?: unknown
  rewindFiles?: unknown
}): boolean {
  return options.toolActivityVersion === '1' && options.turnRecordVersion === '1' &&
    isWebTurnId(options.webTurnId) && isWebTurnId(options.webRunId) &&
    typeof prompt === 'string' && !!prompt.trim() &&
    options.inputFormat !== 'stream-json' && options.outputFormat === 'stream-json' &&
    options.verbose === true && options.rewindFiles === undefined
}

export function rejectToolActivity(): void {
  process.stderr.write('Error: invalid_tool_activity_options\n')
  process.exitCode = 2
}

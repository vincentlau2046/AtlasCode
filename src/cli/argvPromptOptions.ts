const option = '--argv-prompt-version'

export function countArgvPromptOptions(argv: readonly string[]): number {
  const end = argv.indexOf('--')
  const flags = end < 0 ? argv : argv.slice(0, end)
  return flags.filter(arg => arg === option || arg.startsWith(`${option}=`)).length
}

export function isArgvPromptScopeValid(prompt: unknown, options: {
  argvPromptVersion?: unknown
  outputFormat?: unknown
  inputFormat?: unknown
  verbose?: unknown
  approvalChannel?: unknown
  askChannel?: unknown
  replayUserMessages?: unknown
  rewindFiles?: unknown
}): boolean {
  return options.argvPromptVersion === '1' && typeof prompt === 'string' && !!prompt.trim() &&
    options.outputFormat === 'stream-json' && options.verbose === true &&
    (options.inputFormat === undefined || options.inputFormat === 'text') &&
    !options.replayUserMessages && options.rewindFiles === undefined &&
    (options.approvalChannel === 'stream-json' || options.askChannel === 'stream-json')
}

export function rejectArgvPrompt(): void {
  process.stderr.write('Error: invalid_argv_prompt_options\n')
  process.exitCode = 2
}

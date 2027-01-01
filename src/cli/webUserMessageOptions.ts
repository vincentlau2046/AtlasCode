import { isWebTurnId } from './webTurn'

export const webUserMessageOption = '--web-user-message-id'

export function countWebUserMessageOptions(argv: readonly string[]): number {
  const end = argv.indexOf('--')
  const flags = end < 0 ? argv : argv.slice(0, end)
  return flags.filter(arg => arg === webUserMessageOption || arg.startsWith(`${webUserMessageOption}=`)).length
}

export function isWebUserMessageScopeValid(prompt: unknown, options: {
  webUserMessageId?: unknown
  outputFormat?: unknown
  inputFormat?: unknown
  replayUserMessages?: unknown
  sessionId?: unknown
  customSessionId?: unknown
  sessionPersistence?: unknown
  disablePersistence?: unknown
  resume?: unknown
  continue?: unknown
  forkSession?: unknown
  resumeSessionAt?: unknown
  rewindFiles?: unknown
  webReviewRequest?: unknown
  taskExecutionVersion?: unknown
}): boolean {
  const sessionId = options.customSessionId ?? options.sessionId
  return isWebTurnId(options.webUserMessageId) && typeof prompt === 'string' && !!prompt.trim() &&
    options.outputFormat === 'stream-json' && (options.inputFormat === undefined || options.inputFormat === 'text') &&
    (options.resume === undefined || isWebTurnId(options.resume)) && (sessionId === undefined || isWebTurnId(sessionId)) &&
    (options.resume === undefined || sessionId === undefined || sessionId === options.resume) &&
    !options.replayUserMessages && !options.continue && !options.forkSession && options.resumeSessionAt === undefined &&
    options.rewindFiles === undefined && options.sessionPersistence !== false && !options.disablePersistence &&
    options.webReviewRequest === undefined && options.taskExecutionVersion === undefined
}

export type WebUserMessageFailure = 'invalid_web_user_message_options' | 'web_user_message_session_unavailable' |
  'duplicate_web_user_message_id' | 'web_user_message_persist_failed'

export class WebUserMessageError extends Error {
  constructor(readonly reason: WebUserMessageFailure) {
    super(reason)
  }
}

export function rejectWebUserMessage(reason: WebUserMessageFailure = 'invalid_web_user_message_options'): void {
  process.stderr.write(`Error: ${reason}\n`)
  process.exitCode = 2
}

import { constants, type Stats } from 'node:fs'
import { lstat, mkdir, open, realpath, rmdir } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'
import {
  buildConversationChain,
  flushSessionStorage,
  getProjectsDir,
  getSessionEnv,
  getTranscriptPathForSession,
  loadTranscriptFile,
  MAX_TRANSCRIPT_READ_BYTES,
  recordTranscript,
  type TranscriptMessage,
} from '../engine'
import { computeWorkspaceId } from '../permissions'
import type { Message } from '../shared'
import { isWebTurnId } from './webTurn'
import { WebUserMessageError } from './webUserMessageOptions'

type FileIdentity = Pick<Stats, 'dev' | 'ino'>
export type WebUserMessageTranscript = FileIdentity & { birthtime_ms: number }

function sameFile(a: FileIdentity, b: FileIdentity): boolean {
  return a.dev === b.dev && a.ino === b.ino
}

function isErrno(error: unknown, code: string): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === code
}

async function fileInfo(path: string): Promise<Stats | undefined> {
  try {
    return await lstat(path)
  } catch (error) {
    if (!isErrno(error, 'ENOENT')) throw error
  }
}

/** Read-only proof that the saved prompt is still on the active main chain. */
export async function hasPersistedWebUserMessage(input: {
  sessionId: string
  userMessageId: string
  workspace: string
  transcript: WebUserMessageTranscript
  text?: string
}): Promise<boolean> {
  const { sessionId, userMessageId, workspace, transcript, text } = input
  const transcriptPath = getTranscriptPathForSession(sessionId)
  const projects = await realpath(getProjectsDir())
  const directory = join(projects, basename(dirname(transcriptPath)))
  if (!(await lstat(directory)).isDirectory() || await realpath(dirname(transcriptPath)) !== directory) return false
  const path = join(directory, basename(transcriptPath))
  const before = await lstat(path)
  if (!before.isFile() || !sameFile(before, transcript) || before.birthtimeMs !== transcript.birthtime_ms) {
    return false
  }
  let occurrences = 0
  const normalizedId = userMessageId.toLowerCase()
  const loaded = await loadTranscriptFile(path, {
    maxBytes: MAX_TRANSCRIPT_READ_BYTES,
    expectIno: before.ino,
    completeRecordsOnly: true,
    onEntryUuid: uuid => {
      if (uuid.toLowerCase() === normalizedId) occurrences += 1
    },
  })
  const after = await lstat(path)
  if (!after.isFile() || !sameFile(before, after) || before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs || await realpath(path) !== path || occurrences !== 1) return false
  let leaf: TranscriptMessage | undefined
  for (const id of loaded.leafUuids) {
    const row = loaded.messages.get(id)
    if (row && !row.isSidechain && !row.teamName && !row.agentId && (!leaf || row.timestamp >= leaf.timestamp)) leaf = row
  }
  if (!leaf || leaf.sessionId !== sessionId) return false
  const prompt = buildConversationChain(loaded.messages, leaf).find(row => row.uuid === userMessageId)
  const message = prompt?.message as { role?: unknown; content?: unknown } | undefined
  return Boolean(prompt && prompt.type === 'user' && prompt.sessionId === sessionId &&
    !prompt.isSidechain && !prompt.isMeta && !prompt.isVirtual && !prompt.teamName && !prompt.agentId &&
    message?.role === 'user' && typeof message.content === 'string' && (text === undefined || message.content === text) &&
    prompt.cwd && isAbsolute(prompt.cwd) && await realpath(prompt.cwd) === workspace)
}

async function verifyAppend(
  path: string,
  initial: Stats,
  workspace: string,
  sessionId: string,
  id: string,
  text: string,
): Promise<WebUserMessageTranscript> {
  const noFollow = constants.O_NOFOLLOW ?? 0
  const handle = await open(path, constants.O_RDONLY | noFollow)
  try {
    const written = await handle.stat()
    const length = written.size - initial.size
    if (!written.isFile() || !sameFile(initial, written) || length <= 0 || length > MAX_TRANSCRIPT_READ_BYTES) {
      throw new WebUserMessageError('web_user_message_persist_failed')
    }
    const tail = Buffer.alloc(length)
    let filled = 0
    while (filled < length) {
      const { bytesRead } = await handle.read(tail, filled, length - filled, initial.size + filled)
      if (!bytesRead) throw new WebUserMessageError('web_user_message_persist_failed')
      filled += bytesRead
    }
    let matching = 0
    let complete = false
    // The last fragment may be an incomplete append. Only newline-terminated rows count.
    for (const line of tail.toString('utf8').split('\n').slice(0, -1)) {
      if (!line) continue
      const row = JSON.parse(line)
      if (typeof row?.uuid !== 'string' || row.uuid.toLowerCase() !== id.toLowerCase()) continue
      matching += 1
      complete = row.uuid === id && row.sessionId === sessionId && row.type === 'user' &&
        row.message?.role === 'user' && row.message.content === text && !row.isSidechain && !row.isMeta &&
        !row.isVirtual && !row.agentId && !row.teamName && typeof row.cwd === 'string' &&
        await realpath(row.cwd) === workspace
    }
    const final = await lstat(path)
    if (matching !== 1 || !complete || !final.isFile() || !sameFile(written, final) || final.size !== written.size ||
        final.mtimeMs !== written.mtimeMs || path !== await realpath(path)) {
      throw new WebUserMessageError('web_user_message_persist_failed')
    }
    return { dev: written.dev, ino: written.ino, birthtime_ms: written.birthtimeMs }
  } finally {
    await handle.close()
  }
}

/** Fence this submission against another opted-in process for the same session and UUID. */
export async function reserveWebUserMessage(
  id: string,
  resumeId?: string,
  expectedTranscript?: FileIdentity & { birthtimeMs: number },
) {
  const sessionId = resumeId ?? getSessionEnv().getSessionId()
  if (!isWebTurnId(sessionId)) throw new WebUserMessageError('web_user_message_session_unavailable')
  const workspace = await realpath(getSessionEnv().getOriginalCwd())
  const transcriptPath = getTranscriptPathForSession(sessionId)
  if (workspace !== await realpath(process.cwd())) throw new WebUserMessageError('web_user_message_session_unavailable')
  if (!resumeId) await mkdir(getProjectsDir(), { recursive: true, mode: 0o700 })
  const projects = await realpath(getProjectsDir())
  const directory = join(projects, basename(dirname(transcriptPath)))
  if (!resumeId) await mkdir(directory, { mode: 0o700 }).catch(error => {
    if (!isErrno(error, 'EEXIST')) throw error
  })
  const directoryIdentity = await lstat(directory)
  if (!directoryIdentity.isDirectory() || directory !== await realpath(dirname(transcriptPath))) {
    throw new WebUserMessageError('web_user_message_session_unavailable')
  }
  const path = join(directory, basename(transcriptPath))
  const original = await fileInfo(path)
  if (resumeId ? !original?.isFile() : original !== undefined) {
    throw new WebUserMessageError('web_user_message_session_unavailable')
  }
  if (expectedTranscript && (!original || !sameFile(original, expectedTranscript) ||
      original.birthtimeMs !== expectedTranscript.birthtimeMs)) {
    throw new WebUserMessageError('web_user_message_session_unavailable')
  }

  const lockRoot = join(directory, '.web-user-message-locks')
  await mkdir(lockRoot, { mode: 0o700 }).catch(error => {
    if (!isErrno(error, 'EEXIST')) throw error
  })
  if (!(await lstat(lockRoot)).isDirectory()) throw new WebUserMessageError('web_user_message_session_unavailable')
  const lock = join(lockRoot, `${computeWorkspaceId(workspace)}-${sessionId.toLowerCase()}-${id.toLowerCase()}`)
  try {
    await mkdir(lock, { mode: 0o700 })
  } catch (error) {
    if (isErrno(error, 'EEXIST')) throw new WebUserMessageError('duplicate_web_user_message_id')
    throw error
  }

  let released = false
  const release = async () => {
    if (released) return
    released = true
    await rmdir(lock).catch(() => {})
  }

  return {
    id,
    sessionId,
    release,
    async verify(transcript: WebUserMessageTranscript, text: string): Promise<boolean> {
      try {
        if (workspace !== await realpath(process.cwd()) || getSessionEnv().getSessionId() !== sessionId) return false
        await flushSessionStorage()
        return await hasPersistedWebUserMessage({ sessionId, userMessageId: id, workspace, transcript, text })
      } catch {
        return false
      }
    },
    async save(messages: Message[], text: string, signal: AbortSignal) {
      try {
        signal.throwIfAborted()
        const currentDirectory = await lstat(directory)
        if (!sameFile(directoryIdentity, currentDirectory) || !currentDirectory.isDirectory() ||
            directory !== await realpath(dirname(transcriptPath)) || workspace !== await realpath(process.cwd()) ||
            getSessionEnv().getSessionId() !== sessionId) {
          throw new WebUserMessageError('web_user_message_session_unavailable')
        }

        let initial: Stats
        if (original) {
          initial = await lstat(path)
          if (!initial.isFile() || !sameFile(original, initial) || path !== await realpath(path) ||
              (expectedTranscript && initial.birthtimeMs !== expectedTranscript.birthtimeMs)) {
            throw new WebUserMessageError('web_user_message_session_unavailable')
          }
        } else {
          // A fresh explicit session ID must never append to somebody else's transcript.
          const handle = await open(path, 'wx', 0o600)
          try {
            initial = await handle.stat()
          } finally {
            await handle.close()
          }
        }
        signal.throwIfAborted()
        await recordTranscript(messages as Parameters<typeof recordTranscript>[0])
        await flushSessionStorage()
        return await verifyAppend(path, initial, workspace, sessionId, id, text)
      } catch (error) {
        if (error instanceof WebUserMessageError || signal.aborted) throw error
        throw new WebUserMessageError('web_user_message_persist_failed')
      } finally {
        await release()
      }
    },
  }
}

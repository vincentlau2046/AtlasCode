/* eslint-disable custom-rules/no-sync-fs -- The Edit/Write commit check must stay in the synchronous write window. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'

const MAX_REVIEW_BYTES = 8 * 1024 * 1024

export function readReviewFileHash(path: string): string | null {
  let fd: number | undefined
  try {
    if (realpathSync(path) !== path) return null
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.size > MAX_REVIEW_BYTES) return null

    const hash = createHash('sha256')
    const buffer = Buffer.allocUnsafe(64 * 1024)
    let size = 0
    for (;;) {
      const read = readSync(fd, buffer, 0, Math.min(buffer.length, MAX_REVIEW_BYTES + 1 - size), null)
      if (read === 0) break
      size += read
      if (size > MAX_REVIEW_BYTES) return null
      hash.update(buffer.subarray(0, read))
    }
    const end = fstatSync(fd)
    const current = lstatSync(path)
    if (stat.mtimeMs !== end.mtimeMs || stat.ctimeMs !== end.ctimeMs || size !== stat.size ||
        current.dev !== end.dev || current.ino !== end.ino || current.ctimeMs !== end.ctimeMs ||
        realpathSync(path) !== path) return null
    return hash.digest('hex')
  } catch {
    return null
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

export type ReviewWriteEvidence = {
  path: string
  currentSha256: string
  wrote: boolean
  conflict: boolean
  settled?: boolean
}

export const reviewWriteScope = new AsyncLocalStorage<ReviewWriteEvidence>()

export function getReviewWriteEvidence(path: string, targetPath: string): ReviewWriteEvidence | undefined {
  const evidence = reviewWriteScope.getStore()
  if (!evidence || evidence.settled) return undefined
  if (resolve(path) === evidence.path || resolve(targetPath) === evidence.path) return evidence
  try {
    return realpathSync(targetPath) === evidence.path ? evidence : undefined
  } catch {
    return undefined
  }
}

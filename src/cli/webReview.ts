import { realpath } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { z } from 'zod/v4'
import { readReviewFileHash, type ReviewWriteEvidence } from '../engine'

const reviewRequestSchema = z.strictObject({
  v: z.literal(1),
  review_id: z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/),
  session_id: z.string().regex(/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/),
  path: z.string().min(1).max(4096).refine(path =>
    !/[:\\\p{Cc}]/u.test(path) && path.split('/').every(part => part && part !== '.' && part !== '..'),
  ),
  expected_sha256: z.string().regex(/^[a-fA-F0-9]{64}$/).transform(hash => hash.toLowerCase()),
  user_message_id_version: z.literal(1).optional(),
})

export type ReviewRequest = z.infer<typeof reviewRequestSchema>
type ReviewStatus = 'changed' | 'unchanged' | 'stale' | 'failed'

export function parseReviewRequest(raw: string): ReviewRequest | undefined {
  if (raw.length > 8192) return undefined
  try {
    const parsed = reviewRequestSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

export function reviewReceipt(request: ReviewRequest, status: ReviewStatus, before: string | null, after: string | null) {
  return {
    type: 'system', subtype: 'review_receipt', v: 1,
    review_id: request.review_id, session_id: request.session_id, path: request.path,
    status, before_sha256: before, after_sha256: after,
  } as const
}

export async function prepareReview(request: ReviewRequest, session: string, cwd: string): Promise<
  { evidence: ReviewWriteEvidence } | { receipt: ReturnType<typeof reviewReceipt> }
> {
  if (session !== request.session_id) return { receipt: reviewReceipt(request, 'failed', null, null) }
  let path: string
  try {
    const root = await realpath(cwd)
    path = resolve(root, request.path)
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep) || await realpath(path) !== path) {
      return { receipt: reviewReceipt(request, 'failed', null, null) }
    }
  } catch {
    return { receipt: reviewReceipt(request, 'failed', null, null) }
  }
  const before = readReviewFileHash(path)
  if (before === null) return { receipt: reviewReceipt(request, 'failed', null, null) }
  if (before !== request.expected_sha256) return { receipt: reviewReceipt(request, 'stale', before, before) }
  return { evidence: { path, currentSha256: before, wrote: false, conflict: false } }
}

export function finishReview(request: ReviewRequest, evidence: ReviewWriteEvidence, succeeded: boolean) {
  const after = readReviewFileHash(evidence.path)
  const before = request.expected_sha256
  const attributable = evidence.wrote && after === evidence.currentSha256
  const status = !succeeded || evidence.conflict || after === null
    ? 'failed'
    : after === before ? 'unchanged' : attributable ? 'changed' : 'failed'
  return reviewReceipt(request, status, before, after)
}

// W47-CD CD0 file_preview 审批臂单测（工单 docs/2026-12-24-w47-cd-ticket.md
// v1.0 @1dcffe04 §2；SDD docs/2026-12-23-web-01x-review-delivery.md §CD0a–c，
// 锚 = PR head 96eb0cad）。契约形全形以 SDD §CD0a 样本为准：
// {v:1, operation:'write'|'edit', path_display, pre_sha256(64hex|'absent'),
//  post_sha256?, content_state:'complete'|'too_large'|'sensitive'|'unavailable',
//  diff?(≤128KiB), binary?} —— 登记记 a：post_sha256/diff/binary 三字段在场。
// 正典号 CD0-T01 起（新编，禁复用前波正典号）。
import { describe, expect, test, afterAll } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

import {
  buildFilePreviewArm,
  isSensitiveRelPath,
  rehashTargetDefault,
  FILE_PREVIEW_MAX_BYTES,
  FILE_PREVIEW_DIFF_MAX_BYTES,
  type FilePreviewArm,
} from '../../src/cli/filePreviewArm'
import {
  digestFromFilePreviewArm,
  StreamJsonApprovalChannel,
} from '../../src/cli/approvalChannel'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

const workRoot = mkdtempSync(join(tmpdir(), 'w47-cd0-'))
afterAll(() => {
  try {
    rmSync(workRoot, { recursive: true, force: true })
  } catch {
    /* 测试清理尽力而为 */
  }
})

function makeWs(files: Record<string, string>): string {
  const ws = mkdtempSync(join(workRoot, 'ws-'))
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(ws, rel)
    mkdirSync(join(abs, '..'), { recursive: true })
    writeFileSync(abs, content)
  }
  return ws
}

/** 可编程 stdin 替身（cli-approval-channel.test.ts 同形）。 */
class QueueInput implements AsyncIterable<string> {
  private queue: string[] = []
  private wake: (() => void) | null = null
  private ended = false
  push(line: string): void {
    this.queue.push(line.endsWith('\n') ? line : line + '\n')
    this.wake?.()
  }
  end(): void {
    this.ended = true
    this.wake?.()
  }
  [Symbol.asyncIterator](): AsyncIterator<string> {
    return {
      next: async () => {
        for (;;) {
          if (this.queue.length > 0) {
            return { done: false, value: this.queue.shift()! }
          }
          if (this.ended) return { done: true, value: undefined }
          await new Promise<void>(resolve => (this.wake = resolve))
          this.wake = null
        }
      },
    }
  }
}

function makeChannel(rehash: (p: string) => string) {
  const written: Array<Record<string, unknown>> = []
  const input = new QueueInput()
  const channel = new StreamJsonApprovalChannel({
    write: async m => {
      written.push(m as Record<string, unknown>)
    },
    input,
    rehashTarget: rehash,
  })
  /** 决策行注入：approval_id 从 wire 回执取真实值。 */
  const decide = (
    p: Promise<'approved' | 'denied' | 'expired'>,
    decision: 'approved' | 'denied' | 'expired',
  ) => {
    void p
    const req = written.find(m => m.type === 'approval_request') as
      | { approval_id?: string }
      | undefined
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: req?.approval_id, decision }),
    )
  }
  return { channel, written, decide }
}

describe('CD0 file_preview 臂构造（buildFilePreviewArm）', () => {
  test('CD0-T01 Write 产生臂：complete 全形（三字段在场 + pre_sha256 现存哈希）', () => {
    const ws = makeWs({ 'src/app.ts': 'const a = 1\n' })
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: 'src/app.ts', content: 'const a = 2\n' },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.v).toBe(1)
    expect(arm!.operation).toBe('write')
    expect(arm!.path_display).toBe('src/app.ts')
    expect(arm!.pre_sha256).toBe(sha('const a = 1\n'))
    expect(arm!.content_state).toBe('complete')
    // 登记记 a：三字段 post_sha256/diff/binary 在场（complete 态全键形）
    expect(arm!.post_sha256).toBe(sha('const a = 2\n'))
    expect(arm!.binary).toBe(false)
    expect(arm!.diff).toBeDefined()
    expect(arm!.diff!.length).toBeLessThanOrEqual(FILE_PREVIEW_DIFF_MAX_BYTES)
  })

  test('CD0-T02 Edit 产生臂：post 内容 = applyEditToFile 同源纯替换（禁第二套编辑逻辑）', () => {
    const original = 'line1\nline2\nline3\n'
    const ws = makeWs({ 'src/b.ts': original })
    const arm = buildFilePreviewArm(
      'Edit',
      { file_path: 'src/b.ts', old_string: 'line2', new_string: 'LINE2' },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.operation).toBe('edit')
    expect(arm!.pre_sha256).toBe(sha(original))
    // post_sha256 必须与引擎 applyEditToFile 计算一致（同一实现）
    expect(arm!.post_sha256).toBe(sha('line1\nLINE2\nline3\n'))
  })

  test('CD0-T03 NotebookEdit 不产生臂（v1 fail-closed 不加臂）；Read 同样不产生', () => {
    const ws = makeWs({ 'n.ipynb': '{}' })
    expect(
      buildFilePreviewArm(
        'NotebookEdit',
        { notebook_path: 'n.ipynb', new_source: '{}' },
        { workspaceRoot: ws },
      ),
    ).toBeUndefined()
    expect(
      buildFilePreviewArm('Read', { file_path: 'n.ipynb' }, { workspaceRoot: ws }),
    ).toBeUndefined()
  })

  test('CD0-T04 敏感路径：content_state=sensitive + digest unavailable/sensitive（.env 实样）', () => {
    const ws = makeWs({ '.env.local': 'SECRET=1\n' })
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: '.env.local', content: 'SECRET=2\n' },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.content_state).toBe('sensitive')
    // 非 complete 态收敛键形：无 post_sha256/diff/binary
    expect(arm!.post_sha256).toBeUndefined()
    expect(arm!.diff).toBeUndefined()
    const digest = digestFromFilePreviewArm(arm!)
    expect(digest.state).toBe('unavailable')
    expect(digest.reason).toBe('sensitive')
    // 凭证类实样负控
    expect(isSensitiveRelPath('config/credentials.json')).toBe(true)
    expect(isSensitiveRelPath('keys/server.pem')).toBe(true)
    expect(isSensitiveRelPath('src/tokenizer.ts')).toBe(false)
  })

  test('CD0-T05 too_large：post >256KiB → content_state=too_large + digest unavailable', () => {
    const ws = makeWs({})
    const big = 'x'.repeat(FILE_PREVIEW_MAX_BYTES + 1)
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: 'big.txt', content: big },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.content_state).toBe('too_large')
    expect(arm!.post_sha256).toBeUndefined()
    const digest = digestFromFilePreviewArm(arm!)
    expect(digest.state).toBe('unavailable')
    expect(digest.reason).toBe('unavailable')
  })

  test('CD0-T06 新文件（目标不存在）：pre_sha256=absent + complete', () => {
    const ws = makeWs({})
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: 'new.ts', content: 'export {}\n' },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.pre_sha256).toBe('absent')
    expect(arm!.content_state).toBe('complete')
  })

  test('CD0-T07 path_display 逃逸负控：../ 前导与绝对路径 → 臂整弃 undefined（fail closed）', () => {
    const ws = makeWs({})
    expect(
      buildFilePreviewArm(
        'Write',
        { file_path: '../escape.ts', content: 'x' },
        { workspaceRoot: ws },
      ),
    ).toBeUndefined()
    expect(
      buildFilePreviewArm(
        'Write',
        { file_path: '/etc/hosts', content: 'x' },
        { workspaceRoot: ws },
      ),
    ).toBeUndefined()
  })

  test('CD0-T08 input 非法（file_path 缺失/content 非串）→ 臂整弃 undefined', () => {
    const ws = makeWs({})
    expect(
      buildFilePreviewArm('Write', { content: 'x' }, { workspaceRoot: ws }),
    ).toBeUndefined()
    expect(
      buildFilePreviewArm(
        'Edit',
        { file_path: 'a.ts', old_string: 'a' },
        { workspaceRoot: ws },
      ),
    ).toBeUndefined()
  })

  test('CD0-T09 二进制内容：binary=true + diff 省略 + complete', () => {
    const ws = makeWs({})
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: 'blob.bin', content: 'BIN\x00DATA' },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.binary).toBe(true)
    expect(arm!.diff).toBeUndefined()
    expect(arm!.content_state).toBe('complete')
  })

  test('CD0-T10 diff ≤128KiB 超限省略（哈希在即 complete——截断进审批禁）', () => {
    const ws = makeWs({ 'huge.txt': 'a'.repeat(FILE_PREVIEW_MAX_BYTES - 1024) })
    const arm = buildFilePreviewArm(
      'Write',
      { file_path: 'huge.txt', content: 'b'.repeat(FILE_PREVIEW_MAX_BYTES - 1024) },
      { workspaceRoot: ws },
    )
    expect(arm).toBeDefined()
    expect(arm!.content_state).toBe('complete')
    // diff 超 128KiB → 键省略（截断进审批 = 批准未见全文，禁）
    expect(arm!.diff).toBeUndefined()
  })
})

describe('CD0 决策期绑定（requestApproval 重哈希 fail closed）', () => {
  const armFor = (pre: string): FilePreviewArm => ({
    v: 1,
    operation: 'write',
    path_display: 'src/app.ts',
    pre_sha256: pre,
    post_sha256: sha('const a = 2\n'),
    content_state: 'complete',
    binary: false,
    diff: '-const a = 1\n+const a = 2\n',
  })

  test('CD0-T11 决策时目标被改 → approved→denied（fail closed，重哈希失配）', async () => {
    const { channel, decide } = makeChannel(() => sha('USER CHANGED IT'))
    const p = channel.requestApproval({
      toolName: 'Write',
      input: { file_path: 'src/app.ts', content: 'const a = 2\n' },
      sessionId: 's1',
      filePreviewArm: armFor(sha('const a = 1\n')),
    })
    decide(p, 'approved')
    expect(await p).toBe('denied')
  })

  test('CD0-T12 决策时哈希相符 → approved 照常（重哈希通过不误伤）', async () => {
    const pre = sha('const a = 1\n')
    const { channel, decide } = makeChannel(() => pre)
    const p = channel.requestApproval({
      toolName: 'Write',
      input: { file_path: 'src/app.ts', content: 'const a = 2\n' },
      sessionId: 's1',
      filePreviewArm: armFor(pre),
    })
    decide(p, 'approved')
    expect(await p).toBe('approved')
  })

  test('CD0-T13 臂缺失 → fail closed（Write digest 非 complete，approved→denied + wire 无键）', async () => {
    const { channel, written, decide } = makeChannel(() => 'x')
    const p = channel.requestApproval({
      toolName: 'Write',
      input: { file_path: 'a.ts', content: 'x' },
      sessionId: 's1',
    })
    decide(p, 'approved')
    expect(await p).toBe('denied')
    const req = written.find(m => m.type === 'approval_request')
    expect(req).toBeDefined()
    expect(req!['file_preview']).toBeUndefined()
  })

  test('CD0-T14 wire 面：complete 臂 → approval_request 携 file_preview 全形键（approval_response 键不变）', async () => {
    const pre = sha('a\n')
    const arm: FilePreviewArm = {
      v: 1,
      operation: 'edit',
      path_display: 'src/b.ts',
      pre_sha256: pre,
      post_sha256: sha('b\n'),
      content_state: 'complete',
      binary: false,
      diff: '-a\n+b\n',
    }
    const { channel, written, decide } = makeChannel(() => pre)
    const p = channel.requestApproval({
      toolName: 'Edit',
      input: { file_path: 'src/b.ts', old_string: 'a', new_string: 'b' },
      sessionId: 's1',
      filePreviewArm: arm,
    })
    decide(p, 'approved')
    expect(await p).toBe('approved')
    const req = written.find(m => m.type === 'approval_request')!
    const fp = req['file_preview'] as Record<string, unknown>
    expect(fp).toBeDefined()
    expect(fp['operation']).toBe('edit')
    expect(fp['pre_sha256']).toBe(pre)
    expect(fp['post_sha256']).toBe(sha('b\n'))
    expect(fp['binary']).toBe(false)
    expect(req['kind']).toBe('file')
  })
})

describe('CD0 rehashTargetDefault（默认重哈希实现）', () => {
  test('CD0-T15 默认重哈希：现存文件 → 字节 sha256；缺失 → absent', () => {
    const ws = makeWs({ 'r.ts': 'hello\n' })
    expect(rehashTargetDefault('r.ts', ws)).toBe(sha('hello\n'))
    expect(rehashTargetDefault('missing.ts', ws)).toBe('absent')
  })
})

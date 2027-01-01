// W47-CD CD1a 写入 CAS 单测（工单 v1.0 @1dcffe04 §2；SDD §CD1a）。
// 契约：writeFileSyncAndFlush_DEPRECATED 选项 expectedPreSha256?——temp 写/
// rename 前对 symlink-resolved 实际字节（或 absent）重哈希，不匹配抛类型化
// FileWriteConflictError（code file_changed_since_approval，零写入）；
// GateVerdict.writeBinding → toolCallContext → FilesToolUseContext.writeBinding；
// 两文件工具 catch → 结构化工具错误（不抛未捕获崩溃）。
// 正典号 CD1a-T01 起。
import { describe, expect, test, afterAll } from 'bun:test'
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

import {
  writeFileSyncAndFlush_DEPRECATED,
  FileWriteConflictError,
  writeTextContent,
} from '../../src/engine/tools/files/fileUtils'
import { executeToolUse, type PipelineDeps } from '../../src/engine/pipeline/toolExecution'
import type { Tool, ToolUseBlock } from '../../src/kernel/types/tools'
import { WriteTool as fileWriteTool } from '../../src/engine/tools/files/fileWriteTool'
import { EditTool as fileEditTool } from '../../src/engine/tools/files/fileEditTool'
import { reviewWriteScope } from '../../src/engine/tools/files/reviewWriteEvidence.js'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

const workRoot = mkdtempSync(join(tmpdir(), 'w47-cd1a-'))
afterAll(() => {
  try {
    rmSync(workRoot, { recursive: true, force: true })
  } catch {
    /* 测试清理尽力而为 */
  }
})

function makeWs(): string {
  return mkdtempSync(join(workRoot, 'ws-'))
}

describe('CD1a 写入 CAS（writeFileSyncAndFlush_DEPRECATED expectedPreSha256）', () => {
  test('CD1a-T01 批准后外部改文件 → 写入被拒 + 零字节变更 + code 正确', () => {
    const ws = makeWs()
    const f = join(ws, 'app.ts')
    writeFileSync(f, 'const a = 1\n')
    // 外部修改发生在批准之后（expected = 旧批准时哈希）
    const staleExpectation = sha('const a = 1\n')
    writeFileSync(f, 'const a = 1 /* user edit */\n')
    let thrown: unknown
    try {
      writeFileSyncAndFlush_DEPRECATED(f, 'const a = 2\n', {
        encoding: 'utf8',
        expectedPreSha256: staleExpectation,
      })
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(FileWriteConflictError)
    const conflict = thrown as FileWriteConflictError
    expect(conflict.code).toBe('file_changed_since_approval')
    expect(conflict.expectedPreSha256).toBe(staleExpectation)
    expect(conflict.actualPreSha256).toBe(sha('const a = 1 /* user edit */\n'))
    // 零字节变更：盘上内容仍是用户版本
    expect(readFileSync(f, 'utf8')).toBe('const a = 1 /* user edit */\n')
    // 无 temp 残留
    expect(existsSync(`${f}.tmp`)).toBe(false)
  })

  test('CD1a-T02 正常写入不受影响：expected 与实际相符 → 照常写入', () => {
    const ws = makeWs()
    const f = join(ws, 'ok.ts')
    writeFileSync(f, 'before\n')
    writeFileSyncAndFlush_DEPRECATED(f, 'after\n', {
      encoding: 'utf8',
      expectedPreSha256: sha('before\n'),
    })
    expect(readFileSync(f, 'utf8')).toBe('after\n')
  })

  test('CD1a-T03 absent 哨兵：新文件仍不存在 → 通过；批准后被他人创建 → conflict', () => {
    const ws = makeWs()
    const absent1 = join(ws, 'new1.ts')
    writeFileSyncAndFlush_DEPRECATED(absent1, 'x\n', {
      encoding: 'utf8',
      expectedPreSha256: 'absent',
    })
    expect(readFileSync(absent1, 'utf8')).toBe('x\n')

    const absent2 = join(ws, 'new2.ts')
    writeFileSync(absent2, 'user got here first\n')
    expect(() =>
      writeFileSyncAndFlush_DEPRECATED(absent2, 'x\n', {
        encoding: 'utf8',
        expectedPreSha256: 'absent',
      }),
    ).toThrow(FileWriteConflictError)
    expect(readFileSync(absent2, 'utf8')).toBe('user got here first\n')
  })

  test('CD1a-T04 symlink-resolved 实际字节重哈希（写经链接时校验目标字节）', () => {
    const ws = makeWs()
    const real = join(ws, 'real.ts')
    writeFileSync(real, 'real bytes\n')
    const link = join(ws, 'link.ts')
    symlinkSync(real, link)
    writeFileSyncAndFlush_DEPRECATED(link, 'via link\n', {
      encoding: 'utf8',
      expectedPreSha256: sha('real bytes\n'),
    })
    expect(readFileSync(real, 'utf8')).toBe('via link\n')
    // 目标被改后经链接写 → conflict（链接路径同样命中校验）
    writeFileSync(real, 'user edit\n')
    expect(() =>
      writeFileSyncAndFlush_DEPRECATED(link, 'again\n', {
        encoding: 'utf8',
        expectedPreSha256: sha('real bytes\n'),
      }),
    ).toThrow(FileWriteConflictError)
  })

  test('CD1a-T05 writeTextContent 透传 expectedPreSha256（两工具统一消费面）', () => {
    const ws = makeWs()
    const f = join(ws, 'via-wtc.ts')
    writeFileSync(f, 'v1\n')
    expect(() =>
      writeTextContent(f, 'v2\n', 'utf8', 'LF', false, {
        expectedPreSha256: sha('stale\n'),
      }),
    ).toThrow(FileWriteConflictError)
    expect(readFileSync(f, 'utf8')).toBe('v1\n')
  })

  test('review write requires both the review version and the ordinary approval binding', () => {
    const file = join(makeWs(), 'review.ts')
    writeFileSync(file, 'original\n')
    const evidence = { path: file, currentSha256: sha('original\n'), wrote: false, conflict: false }

    reviewWriteScope.run(evidence, () => {
      expect(() => writeTextContent(file, 'replacement\n', 'utf8', 'LF', false, {
        expectedPreSha256: sha('outdated approval'),
      }, true)).toThrow(FileWriteConflictError)
    })
    expect(evidence).toMatchObject({ wrote: false, conflict: true })
    expect(readFileSync(file, 'utf8')).toBe('original\n')
  })
})

describe('CD1a GateVerdict.writeBinding → toolCallContext 桥', () => {
  test('CD1a-T06 gate 放行附 writeBinding → tool.call context 携 writeBinding', async () => {
    const captured: Array<Record<string, unknown>> = []
    const fakeTool: Tool = {
      name: 'FakeWrite',
      description: 'test',
      inputSchema: { type: 'object' },
      isConcurrencySafe: () => true,
      async call(_args: unknown, context: unknown) {
        captured.push(context as Record<string, unknown>)
        return { data: { ok: true } }
      },
      mapToolResultToToolResultBlockParam: (data: unknown, id: string) => ({
        type: 'tool_result' as const,
        tool_use_id: id,
        content: JSON.stringify(data),
      }),
    }
    const deps = {
      tools: [fakeTool],
      signal: new AbortController().signal,
      checkPermission: async () => ({
        allowed: true,
        writeBinding: { expectedPreSha256: sha('bound\n') },
      }),
    } as unknown as PipelineDeps
    const tu = {
      type: 'tool_use',
      id: 'tu1',
      name: 'FakeWrite',
      input: {},
    } as unknown as ToolUseBlock
    const assistantMsg = { id: 'm1', role: 'assistant', content: [] } as never
    const outcome = await executeToolUse(tu, assistantMsg, deps)
    expect(outcome.isError).toBe(false)
    expect(captured).toHaveLength(1)
    expect(captured[0]!['writeBinding']).toEqual({ expectedPreSha256: sha('bound\n') })
  })

  test('CD1a-T07 无 writeBinding verdict → context 不挂键（既有形零变更）', async () => {
    const captured: Array<Record<string, unknown>> = []
    const fakeTool: Tool = {
      name: 'FakeWrite2',
      description: 'test',
      inputSchema: { type: 'object' },
      isConcurrencySafe: () => true,
      async call(_args: unknown, context: unknown) {
        captured.push(context as Record<string, unknown>)
        return { data: { ok: true } }
      },
      mapToolResultToToolResultBlockParam: (data: unknown, id: string) => ({
        type: 'tool_result' as const,
        tool_use_id: id,
        content: JSON.stringify(data),
      }),
    }
    const deps = {
      tools: [fakeTool],
      signal: new AbortController().signal,
      checkPermission: async () => ({ allowed: true }),
    } as unknown as PipelineDeps
    const tu = {
      type: 'tool_use',
      id: 'tu2',
      name: 'FakeWrite2',
      input: {},
    } as unknown as ToolUseBlock
    await executeToolUse(tu, { id: 'm2', role: 'assistant', content: [] } as never, deps)
    expect(captured[0]!['writeBinding']).toBeUndefined()
  })
})

describe('CD1a 工具面结构化错误（catch FileWriteConflictError 不崩）', () => {
  function makeReadState() {
    return {
      get: () => ({
        content: 'seed\n',
        timestamp: Date.now() + 60_000, // 未来时间戳 = 过 staleness 门
        offset: undefined,
        limit: undefined,
      }),
      set: () => {},
    }
  }

  test('CD1a-T08 fileWriteTool：conflict → 结构化错误块（含 code），不抛未捕获', async () => {
    const ws = makeWs()
    const f = join(ws, 'w.ts')
    writeFileSync(f, 'user version\n')
    const ctx = {
      readFileState: makeReadState(),
      abortController: new AbortController(),
      getAppState: () => ({ toolPermissionContext: {} }),
      writeBinding: { expectedPreSha256: sha('stale\n') },
    }
    const res = await fileWriteTool.call(
      { file_path: f, content: 'agent version\n' },
      ctx,
    )
    const data = (res as { data: { type?: string; code?: string } }).data
    expect(data.type).toBe('conflict')
    expect(data.code).toBe('file_changed_since_approval')
    // 零写入
    expect(readFileSync(f, 'utf8')).toBe('user version\n')
    // map → is_error 块（结构化内容）
    const block = fileWriteTool.mapToolResultToToolResultBlockParam(
      res.data as never,
      'tu-w',
    )
    expect(block.is_error).toBe(true)
    expect(String(block.content)).toContain('file_changed_since_approval')
  })

  test('CD1a-T09 fileEditTool：conflict → 结构化错误块（含 code），不抛未捕获', async () => {
    const ws = makeWs()
    const f = join(ws, 'e.ts')
    writeFileSync(f, 'user version\nline2\n')
    const ctx = {
      readFileState: makeReadState(),
      abortController: new AbortController(),
      getAppState: () => ({ toolPermissionContext: {} }),
      writeBinding: { expectedPreSha256: sha('stale\n') },
    }
    const res = await fileEditTool.call(
      { file_path: f, old_string: 'line2', new_string: 'LINE2' },
      ctx,
    )
    const data = (res as { data: { type?: string; code?: string } }).data
    expect(data.type).toBe('conflict')
    expect(data.code).toBe('file_changed_since_approval')
    expect(readFileSync(f, 'utf8')).toBe('user version\nline2\n')
    const block = fileEditTool.mapToolResultToToolResultBlockParam(
      res.data as never,
      'tu-e',
    )
    expect(block.is_error).toBe(true)
    expect(String(block.content)).toContain('file_changed_since_approval')
  })
})

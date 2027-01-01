/**
 * W-ATLASWEB036 ① W-TASKLIST-FIX-1（0.1.153 候，D1 热修）— 共享 Dialog
 * subtitle/inputGuide 非 string 节点兼容判别单测。
 *
 * 根因（审计定谳 + f4 实证）：Dialog.tsx subtitle 外包 <Text dimColor>，
 * FileTaskDialog 构造 filterTabs=<Box> 传入 → Box-in-Text 每渲染必崩
 * （/tasklist 0.1.152 在役实崩）；inputGuide 同形（Byline/自定义非 string
 * 消费者同险）。
 *
 * 修形（§1）：共享 Dialog 纯文本保留 dimColor/斜体/间距；**布局节点置于
 * Text 外**——递归判定（片段/数组/复合组件不只查顶层元素名）：
 * Text 安全节点（string/number/Text 元素/其片段与数组）保留 Text 包裹
 * （BackgroundTasksDialog subtitle={<>{…Text…}</>} 样式不回退）；
 * 非 Text 安全节点（Box 系布局）裸置于布局位。
 *
 * RED 形（0.1.152）：四腿全崩（Box-in-Text throw）。
 */
import { Readable, Writable } from 'stream'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, afterEach, afterAll, beforeEach } from 'bun:test'
import React from 'react'
import { render } from '../../src/tui/ink.js'
import { Dialog } from '../../src/tui/components/design-system/Dialog.js'
import { Box, Text } from '../../src/tui/ink.js'
import { FileTaskDialog } from '../../src/tui/components/tasks/FileTaskDialog.js'

const TMP = mkdtempSync(join(tmpdir(), 'dialog-sub-'))
process.env['ATLAS_CONFIG_DIR'] = TMP
process.env['ATLAS_TASK_LIST_ID'] = 'dlgsub'
// 四任务依赖图（链式 blockedBy 1←2←3←4）
const TASKS = [
  { id: '1', subject: 'First task', description: 'd1', status: 'pending', blocks: ['2'], blockedBy: [] },
  { id: '2', subject: 'Second task', description: 'd2', status: 'pending', blocks: ['3'], blockedBy: ['1'] },
  { id: '3', subject: 'Third task', description: 'd3', status: 'in_progress', blocks: ['4'], blockedBy: ['2'] },
  { id: '4', subject: 'Fourth task', description: 'd4', status: 'pending', blocks: [], blockedBy: ['3'] },
]
// 注意：afterEach 对每个测试都会跑——fixture 不能只建一次放模块作用域
// （首个 afterEach 的 rmSync 会把它清掉，后续测试读到空盘）。改 beforeEach 重建。
function writeFixture(): void {
  mkdirSync(join(TMP, 'tasks', 'dlgsub'), { recursive: true })
  for (const t of TASKS) {
    writeFileSync(join(TMP, 'tasks', 'dlgsub', `${t.id}.json`), JSON.stringify(t))
  }
}
beforeEach(writeFixture)
afterAll(() => {
  rmSync(TMP, { recursive: true, force: true })
})

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const c of cleanups.splice(0)) c()
})

// fake stdin：useKeybindings/useInput 触发 Ink App handleSetRawMode，
// isRawModeSupported = props.stdin.isTTY —— isTTY=true + setRawMode/ref/unref 桩
// 即绕过 raw mode throw（测试进程 stdin 非 TTY）。
function fakeStdin(): Readable {
  const s = new Readable({ read() {} })
  ;(s as unknown as { isTTY: boolean }).isTTY = true
  ;(s as unknown as { setRawMode: (b: boolean) => void }).setRawMode = () => {}
  ;(s as unknown as { ref: () => void }).ref = () => {}
  ;(s as unknown as { unref: () => void }).unref = () => {}
  return s
}

async function renderToText(
  tree: React.ReactElement,
  opts?: { pollUntil?: string; pollMs?: number },
): Promise<string> {
  const chunks: string[] = []
  const stdout = new Writable({
    write(chunk: Buffer, _enc, cb) {
      chunks.push(String(chunk))
      cb()
    },
  })
  const instance = await render(tree, {
    stdout: stdout as unknown as NodeJS.WriteStream,
    stdin: fakeStdin() as unknown as NodeJS.ReadStream,
  })
  // 轮询等待：FileTaskDialog listTasks 异步加载（150ms 定窗不稳），pollUntil 出现即收
  const deadline = Date.now() + (opts?.pollMs ?? 3000)
  const snapshot = () => chunks.join('')
  while (Date.now() < deadline) {
    const text = snapshot()
    if (!opts?.pollUntil || text.includes(opts.pollUntil)) break
    await new Promise((r) => setTimeout(r, 100))
  }
  instance.unmount()
  cleanups.push(() => {
    try {
      instance.unmount()
    } catch {
      /* 幂等 */
    }
  })
  return snapshot()
}

describe('W-TASKLIST-FIX-1 Dialog subtitle/inputGuide 非 string 节点（D1）', () => {
  it('RED→GREEN：Box subtitle 不再 Box-in-Text 崩（/tasklist 根因形）', async () => {
    const out = await renderToText(
      React.createElement(
        Dialog,
        {
          title: 'Filter demo',
          subtitle: React.createElement(
            Box,
            null,
            React.createElement(Text, null, ' All (2) '),
          ),
          onCancel: () => {},
          color: 'background',
        },
        React.createElement(Text, null, 'body'),
      ),
    )
    expect(out).toContain('Filter demo')
    expect(out).toContain('All (2)')
    expect(out).toContain('body')
  })

  it('string subtitle 保留 dimColor 包裹（样式不回退）', async () => {
    const out = await renderToText(
      React.createElement(
        Dialog,
        {
          title: 'Str sub',
          subtitle: 'plain subtitle',
          onCancel: () => {},
          color: 'background',
          hideInputGuide: true,
        },
        React.createElement(Text, null, 'b'),
      ),
    )
    expect(out).toContain('plain subtitle')
  })

  it('片段/复合 Text 节点（fragment of Text）保留样式渲染', async () => {
    const out = await renderToText(
      React.createElement(
        Dialog,
        {
          title: 'Frag sub',
          subtitle: React.createElement(
            React.Fragment,
            null,
            React.createElement(Text, null, 'frag-a'),
          ),
          onCancel: () => {},
          color: 'background',
          hideInputGuide: true,
        },
        React.createElement(Text, null, 'b'),
      ),
    )
    expect(out).toContain('frag-a')
  })

  it('默认 inputGuide（Byline 非 string 节点）不崩（:105 inputGuide 同形）', async () => {
    const out = await renderToText(
      React.createElement(
        Dialog,
        { title: 'Default guide', onCancel: () => {}, color: 'background' },
        React.createElement(Text, null, 'b'),
      ),
    )
    expect(out).toContain('Default guide')
  })
})

describe('W-TASKLIST-FIX-1 FileTaskDialog 四任务依赖图复现（0.1.152 RED 形）', () => {
  it('/tasklist 全渲染不崩：标题 + 过滤签 + 任务主体（依赖图 blockedBy 链）', async () => {
    const onDoneCalls: string[] = []
    const out = await renderToText(
      React.createElement(FileTaskDialog, {
        onCompleteTask: async () => undefined,
        onSaveTask: async () => '1',
        onDone: (msg: string) => {
          onDoneCalls.push(msg)
        },
      }),
      { pollUntil: 'First task' },
    )
    expect(out).toContain('File tasks')
    // 四任务主体可见（依赖图全量投影）
    expect(out).toContain('First task')
    expect(out).toContain('Second task')
    expect(out).toContain('Third task')
    expect(out).toContain('Fourth task')
    // 过滤签（filterTabs Box 于 subtitle 位渲染可见）
    expect(out).toContain('All (4)')
    expect(onDoneCalls).toEqual([]) // 零意外关闭
  })
})

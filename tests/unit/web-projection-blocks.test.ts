/**
 * carrier thinking 块投影缝位波（0.1.141 候）判别格。
 * 工单 docs/2026-12-03-carrier-thinking-block-wave.md v1.2 @274a10f0
 * （v1 @a840c414 → v1.1 @aa4aacba → v1.2 审计折入）。
 * S1：projectBlocks 增 thinking 分支——映射钉 `text` 取 `block.thinking`
 * （源字段名非 text）；signature 零外泄（输出 deep-equal 不含该键）；
 * 空值不投影（对齐 pushText 守卫惯例）。
 * S4：非 thinking 块投影行为逐字不变（text/tool_use/字符串 content/
 * tool_result/未知 type 既有路全不动）；unknown type 现状静默丢维持。
 * I/O-free → unit 层。
 */
import { describe, test, expect } from 'bun:test'

import { projectBlocks } from '../../src/atlascode/web/projection.js'
import type { ProjectionSourceMessage } from '../../src/atlascode/web/projection.js'

function srcMsg(content: unknown): ProjectionSourceMessage {
  return {
    uuid: 'u-1',
    parentUuid: null,
    type: 'assistant',
    timestamp: '2026-12-03T00:00:00.000Z',
    message: { content },
  }
}

describe('S1 · projectBlocks thinking 分支', () => {
  test('thinking 块 → {kind:"thinking", text:block.thinking}；输出不含 signature 键', () => {
    const blocks = projectBlocks(
      srcMsg([
        { type: 'text', text: '先答结论' },
        { type: 'thinking', thinking: '链路推理内容（引擎内部）', signature: 'sig-token-xyz' },
      ]),
    )
    expect(blocks).toEqual([
      { kind: 'text', text: '先答结论' },
      { kind: 'thinking', text: '链路推理内容（引擎内部）' },
    ])
    const thinking = blocks[1] as Record<string, unknown>
    expect(Object.keys(thinking)).not.toContain('signature')
    expect(JSON.stringify(blocks)).not.toContain('sig-token-xyz')
  })

  test('映射钉：text 取 block.thinking（源字段名非 text）——thinking 块带 text 字段不误取', () => {
    const blocks = projectBlocks(
      srcMsg([{ type: 'thinking', thinking: '真身', text: '诱饵' }]),
    )
    expect(blocks).toEqual([{ kind: 'thinking', text: '真身' }])
  })

  test('空串 thinking 不投影（对齐 pushText 守卫惯例）', () => {
    expect(projectBlocks(srcMsg([{ type: 'thinking', thinking: '', signature: 's' }]))).toEqual([])
  })

  test('非 string thinking 静默跳过（缺 thinking / 非字符串形态）', () => {
    expect(projectBlocks(srcMsg([{ type: 'thinking' }]))).toEqual([])
    expect(projectBlocks(srcMsg([{ type: 'thinking', thinking: 42 }]))).toEqual([])
  })
})

describe('S4 · 非 thinking 块行为逐字不变', () => {
  test('字符串 content → text 块（空串不投影）', () => {
    expect(projectBlocks(srcMsg('正文'))).toEqual([{ kind: 'text', text: '正文' }])
    expect(projectBlocks(srcMsg(''))).toEqual([])
  })

  test('tool_use → activity（label 截断 256 不复验，仅型面钉）', () => {
    expect(projectBlocks(srcMsg([{ type: 'tool_use', name: 'Read' }]))).toEqual([
      { kind: 'activity', label: 'Read' },
    ])
  })

  test('tool_result 与未知 type 维持静默丢（本波不扩 unknown 语义）', () => {
    expect(
      projectBlocks(srcMsg([{ type: 'tool_result', content: 'x' }, { type: 'mystery' }])),
    ).toEqual([])
  })
})

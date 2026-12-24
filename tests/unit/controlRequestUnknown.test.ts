/**
 * controlRequestUnknown — W46-CR CR2 control_request 未知子类型显式错误判别单测
 * （工单 §1/§2；SDD §CR2 锚 = PR head 96eb0cad。正典号 CU-T01 起新编。）
 *
 * 腿映射：
 *   CU-T01  未知 subtype → control_response error（error=unsupported_control_subtype，
 *           原 request_id 回带）——挂死风险销项
 *   CU-T02  已知 subtype（initialize）→ success 行为不变
 *   CU-T03  mcp_set_servers 分支行为不变（既有 error 形逐字）
 *   CU-T04  rewind_files/set_permission_mode 分支行为不变
 */
import { describe, expect, test } from 'bun:test'
import { StructuredIO } from '../../src/cli/structuredIO.js'
import { handleControlRequestLocal } from '../../src/cli/print.js'

type CapturedResponse = {
  type: string
  response: { subtype: string; request_id: string; error?: string }
}

async function captureResponses(
  requestSubtype: string,
  requestId = 'req-1',
): Promise<CapturedResponse[]> {
  const stdin = (async function* () {})() // 空流
  const io = new StructuredIO(stdin)
  const captured: CapturedResponse[] = []
  ;(io as unknown as { write: (m: unknown) => Promise<void> }).write = async (m: unknown) => {
    captured.push(m as CapturedResponse)
  }
  handleControlRequestLocal(
    { type: 'control_request', request_id: requestId, request: { subtype: requestSubtype } } as unknown as Parameters<typeof handleControlRequestLocal>[0],
    io,
    'sess-x',
  )
  return captured
}

describe('CU-T01 未知子类型显式错误（挂死销项）', () => {
  test('default 分支 → error control_response + request_id 回带', async () => {
    const captured = await captureResponses('totally_unknown_subtype', 'req-abc')
    expect(captured).toHaveLength(1)
    expect(captured[0]!['type']).toBe('control_response')
    expect(captured[0]!.response['subtype']).toBe('error')
    expect(captured[0]!.response['request_id']).toBe('req-abc')
    expect(captured[0]!.response['error']).toBe('unsupported_control_subtype')
  })
})

describe('CU-T02/T03/T04 已知子类型行为不变', () => {
  test('CU-T02 initialize → success（MVP 应答形不变）', async () => {
    const captured = await captureResponses('initialize', 'req-init')
    expect(captured).toHaveLength(1)
    expect(captured[0]!.response['subtype']).toBe('success')
    expect(captured[0]!.response['request_id']).toBe('req-init')
  })

  test('CU-T03 mcp_set_servers → error 形不变（S-C4 seam 既有文案族）', async () => {
    const captured = await captureResponses('mcp_set_servers', 'req-mcp')
    expect(captured).toHaveLength(1)
    expect(captured[0]!.response['subtype']).toBe('error')
    expect(captured[0]!.response['request_id']).toBe('req-mcp')
    expect(captured[0]!.response['error']).toContain('not yet supported')
    expect(captured[0]!.response['error']).not.toBe('unsupported_control_subtype')
  })

  test('CU-T04 rewind_files/set_permission_mode → error 形不变', async () => {
    for (const subtype of ['rewind_files', 'set_permission_mode']) {
      const captured = await captureResponses(subtype, `req-${subtype}`)
      expect(captured).toHaveLength(1)
      expect(captured[0]!.response['subtype']).toBe('error')
      expect(captured[0]!.response['request_id']).toBe(`req-${subtype}`)
    }
  })
})

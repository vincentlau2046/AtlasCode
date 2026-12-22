/**
 * W-P39-1 G2（0.1.159 候）——capabilities --session-id 单测腿
 *（SDD v1.0 @077188de §1：P-T01/T02b/T03/T05/T06/T06b 注入面承载 +
 * P-T04 键集冻结 + P-T08 脱敏红线；live 承载腿归 tests/func/
 * wp39g2-capabilities-sessionid-fs.test.ts，P-T07 哨兵 func 真盘）。
 *
 * 注入面纪律：readSessionFace deps 注入（readPersistedWorkspaceTrust
 * 先例同型——零真实盘；resolveRequested 缺省 = resolveModelConfigQuery
 * 单源单行委托，注入仅测试缝，行为面单源不复制）。
 */
import { describe, test, expect } from 'bun:test'
import { tmpdir } from 'node:os'
import {
  buildCapabilitiesSnapshot,
  isWellFormedSessionId,
  parseCapabilitiesArgs,
  readSessionFace,
  type CapabilitiesSessionBlock,
} from '../../src/cli/permissionsCapabilitiesCore'
import type { TranscriptMessage } from '../../src/engine/session/types'

// ── 注入助手 ─────────────────────────────────────────────────────────────

const UUID_A = '3f2b8c64-1a5e-4d7c-9b0f-2e6a8d1c4f37'

function tm(
  type: TranscriptMessage['type'],
  model?: string,
): TranscriptMessage {
  return {
    type,
    uuid: crypto.randomUUID(),
    parentUuid: null,
    isSidechain: false,
    ...(type === 'assistant' ? { message: { role: 'assistant', model } } : {}),
  } as unknown as TranscriptMessage
}

function makeDeps(
  messages: Map<string, TranscriptMessage>,
  overrides: {
    exists?: boolean
    statCode?: string
    loadThrows?: boolean
    requested?: unknown
  } = {},
) {
  return {
    isWellFormed: isWellFormedSessionId,
    sessionFileExists: async () =>
      overrides.statCode !== undefined
        ? overrides.statCode
        : overrides.exists === false
          ? 'missing'
          : 'ok',
    loadSessionMessages: async () => {
      if (overrides.loadThrows === true) throw new Error('boom')
      return messages
    },
    resolveRequested: (ref: string) =>
      overrides.requested ?? { status: 'resolved', ref, source: 'user' },
  }
}

// ── parse 层（语法 rc2 分界）────────────────────────────────────────────

describe('parseCapabilitiesArgs --session-id（W-P39-1 G2）', () => {
  test('合法形：--session-id 在场 → args.sessionId 透传', () => {
    const r = parseCapabilitiesArgs([
      '--json',
      '--version-contract',
      '1',
      '--session-id',
      UUID_A,
    ])
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.args.sessionId).toBe(UUID_A)
  })

  test('--model 与 --session-id 共存（additive 正交）', () => {
    const r = parseCapabilitiesArgs([
      '--json',
      '--version-contract',
      '1',
      '--model',
      'fake/fake-model',
      '--session-id',
      UUID_A,
    ])
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.args.model).toBe('fake/fake-model')
      expect(r.args.sessionId).toBe(UUID_A)
    }
  })

  test('--session-id 缺值 → 拒（语法形 rc2 分界）', () => {
    const r = parseCapabilitiesArgs(['--json', '--version-contract', '1', '--session-id'])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('--session-id')
  })

  test('usage 面含 --session-id（help Δ 判定单并腿锚）', () => {
    // help 文案面归 handler/bin 壳（判定单并腿 §3），此处锁 usage 单行常量。
    expect(
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- 常量面直读
      (require('../../src/cli/permissionsCapabilitiesCore') as {
        CAPABILITIES_USAGE: string
      }).CAPABILITIES_USAGE,
    ).toContain('--session-id')
  })
})

// ── uuid 语义违规（P-T05：rc0 invalid_request 的判别核）────────────────

describe('isWellFormedSessionId（P-T05 判别核）', () => {
  test('标准 uuid 小写/大写 → true', () => {
    expect(isWellFormedSessionId(UUID_A)).toBe(true)
    expect(isWellFormedSessionId(UUID_A.toUpperCase())).toBe(true)
  })
  test('非 uuid / 空 / 带路径段 → false（语义违规）', () => {
    expect(isWellFormedSessionId('not-a-uuid')).toBe(false)
    expect(isWellFormedSessionId('')).toBe(false)
    expect(isWellFormedSessionId('../../etc/passwd')).toBe(false)
    expect(isWellFormedSessionId('3f2b8c641a5e4d7c9b0f2e6a8d1c4f37')).toBe(false)
    expect(isWellFormedSessionId(`${UUID_A}.jsonl`)).toBe(false)
  })
})

// ── readSessionFace（注入腿）─────────────────────────────────────────────

describe('readSessionFace（W-P39-1 G2 注入腿）', () => {
  test('P-T05：uuid 语义违规 → invalid_request（零盘访问）', async () => {
    const r = await readSessionFace('not-a-uuid', makeDeps(new Map()))
    expect(r.kind).toBe('invalid_request')
  })

  test('P-T06：uuid 合法无记录（missing）→ session_not_found（跨域并入同形）', async () => {
    const r = await readSessionFace(UUID_A, makeDeps(new Map(), { exists: false }))
    expect(r.kind).toBe('session_not_found')
  })

  test('P-T06b①：stat 非 ENOENT 异常 → read_failed（互斥拆分支一）', async () => {
    const r = await readSessionFace(UUID_A, makeDeps(new Map(), { statCode: 'unreadable' }))
    expect(r.kind).toBe('read_failed')
  })

  test('P-T06b②：在档但 load/parse 抛 → read_failed（互斥拆分支二）', async () => {
    const r = await readSessionFace(
      UUID_A,
      makeDeps(new Map(), { loadThrows: true }),
    )
    expect(r.kind).toBe('read_failed')
  })

  test('P-T01：末位 assistant 模型记录 → resolved Resolution 逐字（{status,ref,source}）', async () => {
    const messages = new Map<string, TranscriptMessage>([
      ['u1', tm('user')],
      ['a1', tm('assistant', 'fake/fake-model')],
      ['a2', tm('assistant', 'fake/fake-model-two')],
    ])
    const r = await readSessionFace(UUID_A, makeDeps(messages))
    expect(r.kind).toBe('ok')
    if (r.kind !== 'ok') return
    expect(r.projection.sessionId).toBe(UUID_A)
    expect(r.projection.model).toEqual({
      status: 'resolved',
      ref: 'fake/fake-model-two',
      source: 'user',
    })
    expect(r.projection.permissionMode).toBeNull()
  })

  test('P-T02b：披露门拒 → unavailable/policy_denied 逐字（ref 不发——零自创改写）', async () => {
    const messages = new Map<string, TranscriptMessage>([
      ['a1', tm('assistant', 'secret/model-x')],
    ])
    const r = await readSessionFace(
      UUID_A,
      makeDeps(messages, {
        requested: { status: 'unavailable', reasonCode: 'policy_denied' },
      }),
    )
    expect(r.kind).toBe('ok')
    if (r.kind !== 'ok') return
    expect(r.projection.model).toEqual({
      status: 'unavailable',
      reasonCode: 'policy_denied',
    })
    expect('ref' in (r.projection.model as object)).toBe(false)
  })

  test('P-T02：不可解析 ref → unavailable/unknown_model 形透传', async () => {
    const messages = new Map<string, TranscriptMessage>([
      ['a1', tm('assistant', 'ghost/model-y')],
    ])
    const r = await readSessionFace(
      UUID_A,
      makeDeps(messages, {
        requested: { status: 'unavailable', reasonCode: 'unknown_model' },
      }),
    )
    expect(r.kind).toBe('ok')
    if (r.kind !== 'ok') return
    expect(r.projection.model).toEqual({
      status: 'unavailable',
      reasonCode: 'unknown_model',
    })
  })

  test('P-T03：无 assistant 模型记录（纯 user）→ model null + permission_mode null（fail-closed 不猜）', async () => {
    const messages = new Map<string, TranscriptMessage>([['u1', tm('user')]])
    const r = await readSessionFace(UUID_A, makeDeps(messages))
    expect(r.kind).toBe('ok')
    if (r.kind !== 'ok') return
    expect(r.projection.model).toBeNull()
    expect(r.projection.permissionMode).toBeNull()
  })
})

// ── snapshot session 块（P-T04 键集冻结 + P-T08 脱敏）───────────────────

describe('buildCapabilitiesSnapshot session 块（P-T04/P-T08）', () => {
  const baseInputs = {
    workspaceId: 'ws-x',
    model: 'fake/fake-model',
    env: {
      policyForcePromptMode: false,
      workspaceTrusted: true,
      modelSupported: true,
      classifierAvailable: false,
      scopeUnambiguous: true,
    },
  }

  test('P-T04：无 session 参 → 顶层键集 = v1 六键逐字段（旧消费者零变）', () => {
    const snapshot = JSON.parse(buildCapabilitiesSnapshot(baseInputs)) as Record<
      string,
      unknown
    >
    expect(Object.keys(snapshot).sort()).toEqual(
      ['modes', 'model', 'rules', 'session_id', 'v', 'workspace_id'].sort(),
    )
  })

  test('session 块在场：session_id/model/permission_mode 三键恰形（P-T08 脱敏——零路径/env/原文）', () => {
    const block: CapabilitiesSessionBlock = {
      sessionId: UUID_A,
      model: { status: 'resolved', ref: 'fake/fake-model', source: 'user' },
      permissionMode: null,
    }
    const snapshot = JSON.parse(
      buildCapabilitiesSnapshot(baseInputs, block),
    ) as Record<string, unknown>
    expect(Object.keys(snapshot).sort()).toEqual(
      ['modes', 'model', 'rules', 'session', 'session_id', 'v', 'workspace_id'].sort(),
    )
    const session = snapshot['session'] as Record<string, unknown>
    expect(Object.keys(session).sort()).toEqual(
      ['model', 'permission_mode', 'session_id'].sort(),
    )
    expect(session['session_id']).toBe(UUID_A)
    expect(session['model']).toEqual({
      status: 'resolved',
      ref: 'fake/fake-model',
      source: 'user',
    })
    expect(session['permission_mode']).toBeNull()
    // P-T08 脱敏红线：session 块序列化零绝对路径形/零 env 名/零凭据键
    //（canonical ref 的 '/' 分隔符是契约合法形——B-T08 先例——非路径泄漏）。
    const raw = JSON.stringify(session)
    expect(raw).not.toContain(tmpdir())
    expect(raw).not.toContain('.jsonl')
    expect(raw).not.toContain('ATLAS_')
    expect(raw).not.toContain('apiKey')
  })

  test('session.model null 形（Ruling 2：空转录 fail-closed）经 snapshot 块透传', () => {
    const block: CapabilitiesSessionBlock = {
      sessionId: UUID_A,
      model: null,
      permissionMode: null,
    }
    const session = (
      JSON.parse(buildCapabilitiesSnapshot(baseInputs, block)) as Record<
        string,
        unknown
      >
    )['session'] as Record<string, unknown>
    expect(session['model']).toBeNull()
  })
})

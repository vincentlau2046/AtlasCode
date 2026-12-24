/**
 * W44-CS CS2a/CS2b（0.1.171 候）——auto_diagnostic + auto_failure_kind 单测。
 *
 * 契约锚 = SDD §CS2（docs/2026-12-23-web-01x-settings-workbench.md
 * @96eb0cad）+ 工单 §1/§5-⑦（B 形裁定 @56309e06）：
 *   - CS2a capabilities additive `auto_diagnostic`（configured/model_ref/
 *     credential_status ∈ unverified|missing/note:static_config_only；
 *     零网络探针——deps 注入缝承载单测）。
 *   - CS2b AutoClassifierVerdict 增 failureKind 三分类（unparseable|timeout|
 *     service_error；正常拒绝/allow 不附）+ permission_denials 记账面
 *     additive `auto_failure_kind`（B 形：approval_denied 零发射守恒，
 *     mapDenyEvent classifier→null 设计性防线零触碰）。
 */
import { describe, test, expect } from 'bun:test'
import {
  classifyActionForAuto,
  type AutoClassifierChatFn,
} from '../../src/permissions/autoMode/classifier'
import {
  buildAutoDiagnostic,
  buildCapabilitiesSnapshot,
} from '../../src/cli/permissionsCapabilitiesCore'

function chatReturning(blockInput: unknown): AutoClassifierChatFn {
  return async () => ({
    message: {
      content: [
        {
          type: 'tool_use',
          name: 'classify_result',
          input: blockInput,
        },
      ],
    },
  })
}

const BASE_INPUT = {
  toolName: 'Bash',
  toolInput: { command: 'ls' },
  systemPrompt: 'sys',
}

describe('W44-CS CS2b failureKind 三分类（classifier 核）', () => {
  test('AF1 allow：无 failureKind', async () => {
    const v = await classifyActionForAuto({
      ...BASE_INPUT,
      chat: chatReturning({ thinking: 't', shouldBlock: false, reason: 'ok' }),
    })
    expect(v.outcome).toBe('allow')
    expect('failureKind' in v).toBe(false)
  })

  test('AF2 正常拒绝（shouldBlock=true）：无 failureKind', async () => {
    const v = await classifyActionForAuto({
      ...BASE_INPUT,
      chat: chatReturning({ thinking: 't', shouldBlock: true, reason: 'risky' }),
    })
    expect(v.outcome).toBe('deny')
    expect(v.reason).toBe('risky')
    expect('failureKind' in v).toBe(false)
  })

  test('AF3 unparseable：缺 classify_result 块 / schema 解析失败', async () => {
    const noBlock = await classifyActionForAuto({
      ...BASE_INPUT,
      chat: async () => ({ message: { content: [{ type: 'text', text: 'x' }] } }),
    })
    expect(noBlock.outcome).toBe('deny')
    expect(noBlock).toMatchObject({ failureKind: 'unparseable' })

    const badSchema = await classifyActionForAuto({
      ...BASE_INPUT,
      chat: chatReturning({ thinking: 't', shouldBlock: 'not-bool' }),
    })
    expect(badSchema.outcome).toBe('deny')
    expect(badSchema).toMatchObject({ failureKind: 'unparseable' })
  })

  test('AF4 timeout：AbortError / TimeoutError 两异常名', async () => {
    for (const name of ['AbortError', 'TimeoutError']) {
      const v = await classifyActionForAuto({
        ...BASE_INPUT,
        chat: async () => {
          const e = new Error(name)
          e.name = name
          throw e
        },
      })
      expect(v.outcome).toBe('deny')
      expect(v).toMatchObject({ failureKind: 'timeout' })
    }
  })

  test('AF5 service_error：其他异常', async () => {
    const v = await classifyActionForAuto({
      ...BASE_INPUT,
      chat: async () => {
        throw new Error('provider exploded')
      },
    })
    expect(v.outcome).toBe('deny')
    expect(v).toMatchObject({ failureKind: 'service_error' })
    // 正文不泄露（CS-04 证据面）：reason 只含异常名，零异常消息原文
    expect(v.reason).not.toContain('provider exploded')
  })
})

describe('W44-CS CS2a auto_diagnostic（capabilities additive）', () => {
  test('AD1 池空：configured=false + model_ref=null + credential_status=missing', () => {
    const d = buildAutoDiagnostic({ smallPoolRefs: [] })
    expect(d).toEqual({
      configured: false,
      model_ref: null,
      credential_status: 'missing',
      note: 'static_config_only',
    })
  })

  test('AD2 池首披露解析：model_ref + credential_status ∈ 枚举', () => {
    const d = buildAutoDiagnostic({
      smallPoolRefs: ['glm/glm-5.3-flash'],
      query: (input: { ref?: string }) => {
        if (input.ref !== undefined) {
          return {
            effectiveDefault: { status: 'unavailable' },
            choices: [],
            requested: {
              status: 'resolved',
              ref: 'glm/glm-5.3-flash',
              source: 'environment',
            },
          }
        }
        return {
          effectiveDefault: { status: 'unavailable' },
          choices: [
            {
              ref: 'glm/glm-5.3-flash',
              displayName: 'glm',
              source: 'environment',
              reasonCode: null,
              credentialStatus: 'unverified',
            },
          ],
        }
      },
    })
    expect(d).toEqual({
      configured: true,
      model_ref: 'glm/glm-5.3-flash',
      credential_status: 'unverified',
      note: 'static_config_only',
    })
  })

  test('AD3 披露门拒（policy_denied/unavailable）：model_ref=null（fail-closed）', () => {
    const d = buildAutoDiagnostic({
      smallPoolRefs: ['secret/internal'],
      query: () => ({
        effectiveDefault: { status: 'unavailable' },
        choices: [],
        requested: { status: 'unavailable', reasonCode: 'policy_denied' },
      }),
    })
    expect(d).toEqual({
      configured: true,
      model_ref: null,
      credential_status: 'missing',
      note: 'static_config_only',
    })
  })

  test('CAP1 snapshot additive：注入时出 auto_diagnostic 四键；缺席时顶层键集 v1 六键守恒', () => {
    const inputs = {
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
    const withDiag = JSON.parse(
      buildCapabilitiesSnapshot(inputs, undefined, {
        configured: true,
        model_ref: 'glm/glm-5.3-flash',
        credential_status: 'unverified',
        note: 'static_config_only',
      }),
    ) as Record<string, unknown>
    expect(withDiag['auto_diagnostic']).toEqual({
      configured: true,
      model_ref: 'glm/glm-5.3-flash',
      credential_status: 'unverified',
      note: 'static_config_only',
    })
    // 顶层键集：v1 六键 + additive 一键
    expect(Object.keys(withDiag).sort()).toEqual(
      [
        'auto_diagnostic',
        'modes',
        'model',
        'rules',
        'session_id',
        'v',
        'workspace_id',
      ].sort(),
    )
    // 缺席（旧调用面）→ 六键守恒（P-T04 形零变）
    const without = JSON.parse(buildCapabilitiesSnapshot(inputs)) as Record<
      string,
      unknown
    >
    expect(Object.keys(without).sort()).toEqual(
      ['modes', 'model', 'rules', 'session_id', 'v', 'workspace_id'].sort(),
    )
  })
})

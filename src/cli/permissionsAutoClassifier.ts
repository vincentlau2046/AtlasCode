/**
 * permissionsAutoClassifier — headless Auto 分类器 wiring 面（W-APPROVALRULES-1
 * W3，0.1.156 候；cli 域内——permissions 纯核 classifyActionForAuto 的
 * modelprovider/engine 注入适配）。
 *
 * SDD §2.3「不得把 auto-mode config/critique 可运行当作分类器已接通」：
 * 本面接线 = 真实 provider chat 调用（role 'small' 池头 + classify_result
 * 工具 schema），非 config 可运行性投影。classifierAvailable 的诚实投影 =
 * isHeadlessClassifierAvailable()：'small' 角色池非空（provider 配置面可
 * 解析——零网络探针；运行中故障由 per-call fail-closed deny 覆盖）。
 *
 * 规则面 = autoModeConfigHandler 同语义（engine getAutoModeConfig + 缺省
 * per-section REPLACE）+ buildDefaultExternalSystemPrompt 外部模板（TUI
 * buildYoloSystemPrompt 的 headless v1 投影——delta：无 per-session Bash
 * rules 上下文注入，登记 W6 复核）。
 */

import { asSystemPrompt } from '../shared'
import { getModelProvider, getRoleModels } from '../modelprovider'
import { getAutoModeConfig } from '../engine'
import {
  buildDefaultExternalSystemPrompt,
  getDefaultExternalAutoModeRules,
  classifyActionForAuto,
  AUTO_CLASSIFIER_TOOL_SCHEMA,
  type AutoModeRules,
  type AutoClassifierVerdict,
} from '../permissions'

/** 有效规则面（autoModeConfigHandler per-section REPLACE 同语义，单源化）。 */
export function resolveHeadlessAutoModeRules(): AutoModeRules {
  const config = getAutoModeConfig()
  const defaults = getDefaultExternalAutoModeRules()
  return {
    allow: config?.allow?.length ? config.allow : defaults.allow,
    hard_deny: config?.hard_deny?.length ? config.hard_deny : defaults.hard_deny,
    soft_deny: config?.soft_deny?.length ? config.soft_deny : defaults.soft_deny,
    environment: config?.environment?.length
      ? config.environment
      : defaults.environment,
  }
}

/** 分类器系统提示词（外部模板 + 有效规则段拼装）。 */
export function buildHeadlessClassifierSystemPrompt(): string {
  const rules = resolveHeadlessAutoModeRules()
  const sections: string[] = []
  if (rules.allow.length > 0) {
    sections.push(`## Allow rules\n${rules.allow.map((r) => `- ${r}`).join('\n')}`)
  }
  if (rules.hard_deny.length > 0) {
    sections.push(
      `## Hard deny rules (user intent does not clear these)\n${rules.hard_deny.map((r) => `- ${r}`).join('\n')}`,
    )
  }
  if (rules.soft_deny.length > 0) {
    sections.push(`## Soft deny rules\n${rules.soft_deny.map((r) => `- ${r}`).join('\n')}`)
  }
  if (rules.environment.length > 0) {
    sections.push(`## Environment\n${rules.environment.map((r) => `- ${r}`).join('\n')}`)
  }
  return `${buildDefaultExternalSystemPrompt()}\n\n${sections.join('\n\n')}`
}

/** 'small' 角色池非空 = 分类器可用性诚实投影（零网络探针）。 */
export function isHeadlessClassifierAvailable(): boolean {
  try {
    return getRoleModels('small', undefined, undefined).length > 0
  } catch {
    return false
  }
}

/** A03「记录实际分类次数」：run 级计数器（print.ts 复位/读取）。 */
let classifierCallCount = 0

export function resetHeadlessClassifierCallCount(): void {
  classifierCallCount = 0
}

export function getHeadlessClassifierCallCount(): number {
  return classifierCallCount
}

/**
 * headless Auto 分类入口（print.ts checkPermission ask 层消费）。每次调用
 * 即一次真实分类（计数 +1）。非 allow 恒 deny（fail-closed 由纯核保证）。
 */
export async function classifyForHeadlessAuto(input: {
  toolName: string
  toolInput: Record<string, unknown>
  signal?: AbortSignal
}): Promise<AutoClassifierVerdict> {
  classifierCallCount += 1
  const provider = getModelProvider()
  return classifyActionForAuto({
    toolName: input.toolName,
    toolInput: input.toolInput,
    systemPrompt: buildHeadlessClassifierSystemPrompt(),
    signal: input.signal,
    chat: async (request) => {
      const response = await provider.chat({
        messages: [{ role: 'user', content: request.userPrompt }],
        // SystemPrompt = branded 型（shared asSystemPrompt 单段包装——
        // autoMode critique handler 同款消费先例）
        systemPrompt: asSystemPrompt([request.systemPrompt]),
        role: 'small',
        // shared Tool 形（name/description/input_schema）——窄 cast（schema
        // 单源 = permissions AUTO_CLASSIFIER_TOOL_SCHEMA）。
        tools: [AUTO_CLASSIFIER_TOOL_SCHEMA] as unknown as NonNullable<
          Parameters<typeof provider.chat>[0]['tools']
        >,
        options: { maxOutputTokensOverride: 4096 },
        signal: request.signal,
      })
      return response as unknown as {
        message: { content: ReadonlyArray<{ type?: string; name?: string; input?: unknown }> }
      }
    },
  })
}

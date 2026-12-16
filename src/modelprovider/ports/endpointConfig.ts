/**
 * EndpointConfigSource 端口 — 从旧仓 modelprovider/config/port.ts 迁入
 *
 * modelprovider 域只通过此端口读取端点/模型配置（六边形：细节依赖抽象）。
 * 适配器实现（settings-adapter）在域外，保证域零外向运行时依赖。
 * 组合根（atlascode/compose.ts）经 setEndpointConfigSource() 注入。
 */

import type { ModelRole } from '../roles'

export interface EndpointConfigSource {
  /**
   * Per-role settings node: `settings.modelRoles[role]`
   * shape: `{ provider?, model?, baseURL?, apiKey?, models? }`（P4 池）。
   */
  getRoleSetting(role: ModelRole): any
  /**
   * settings.providers map: `{ [name]: { baseURL, apiKey, api, models[],
   * defaultContextWindow, defaultMaxTokens }`。
   */
  getProviders(): Record<string, any>
  /**
   * 全局 API key 回退（不区分角色）。实现面（0.1.70 H-1 de-ant 裁定后）：
   *   - tui settings-adapter = 恒 undefined（anthropic keychain/OAuth 读取已断——
   *     旧 getApiKeyFromConfigOrMacOSKeychain 回落链 = 403 根因，0.1.71 收尾清零）
   *   - atlascode 组合根 adapter = env 静态键车道（OPENAI_AUTH_TOKEN ?? OPENAI_API_KEY）
   * 必须吞掉 early-bootstrap 的 "Config accessed before allowed" 抛错，
   * 返回 undefined。
   */
  getGlobalApiKey(): string | undefined

  // ── W-MODELCFG-1（0.1.148 候）additive 可选扩展 ──────────────────────
  // 查询面（atlas models resolve --json --schema-version 1）provenance/披露
  // 过滤数据源。可选方法：既有适配器（empty stub / 旧 settings-adapter）不
  // 实现 = 面缺席，查询核心回落安全缺省（provenance 'builtin' / 无披露门）。
  // 契约红线：「Do not infer provenance from file existence」——实现必须读
  // loader 层 per-source 数据（settings 解析结果），禁 stat 文件推断。

  /**
   * Per-layer per-role settings node：`<layer>.modelRoles[role]` 原样读。
   * layer ∈ 'user' | 'policy'（modelprovider 级联两活源；project/local 不入
   * 级联，settings.ts 头注裁定 → 查询面不读）。policy 优先级高于 user
   * （级联合并序），查询核心自行按「供应选定值」匹配层，本方法只供数。
   */
  getRoleSettingForLayer?(layer: 'user' | 'policy', role: ModelRole): any
  /**
   * settings.availableModels 披露 allowlist 原样（未设 = undefined = 全放行；
   * 空数组 = 全禁，modelAllowlist 同语义）。查询核心按角色池/别名展开语义
   * 复算门判定（与 tui isModelAllowed 同数据源同语义，canonical ref 入参形）。
   */
  getAvailableModels?(): string[] | undefined
  /**
   * settings.defaultRole 原样（未类型化；resolveDefaultRole 校验归一）。
   */
  getDefaultRole?(): unknown
}

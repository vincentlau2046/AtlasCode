/**
 * W-MODELCFG-1（0.1.148 候）— contract v1 枚举冻结表单测
 *
 * 契约红线：「An additional enum value or a change to an existing value's
 * meaning requires a new negotiated version」——本文件锁死三枚举值集 + 序
 * （与 docs/contracts/atlasweb-model-config-contract-v1-snapshot.md wire
 * types 逐字对拍）。新增枚举值 = 本测试红 = 必须走版本协商。
 * 无网络/无磁盘/无 PTY。
 */
import { describe, test, expect } from 'bun:test'
import {
  MODEL_CONFIG_SOURCES,
  MODEL_CONFIG_REASON_CODES,
  MODEL_CONFIG_CREDENTIAL_STATUSES,
  MODEL_METADATA_FALLBACK_VALUES,
  MODEL_CONFIG_SCHEMA_VERSION,
  MODEL_METADATA_SCHEMA_VERSION,
} from '../../src/modelprovider'

describe('contract v1 枚举冻结表', () => {
  test('Source 六值逐字（契约序）', () => {
    expect([...MODEL_CONFIG_SOURCES]).toEqual([
      'builtin',
      'user',
      'project',
      'local',
      'environment',
      'policy',
    ])
  })

  test('ReasonCode 五值逐字（契约序）', () => {
    expect([...MODEL_CONFIG_REASON_CODES]).toEqual([
      'model_not_configured',
      'unknown_model',
      'policy_denied',
      'workspace_untrusted',
      'configuration_invalid',
    ])
  })

  test('CredentialStatus 四值逐字（契约序）', () => {
    expect([...MODEL_CONFIG_CREDENTIAL_STATUSES]).toEqual([
      'unverified',
      'missing',
      'invalid',
      'verified',
    ])
  })

  test('ModelMetadata.fallback 三值逐字（契约序）', () => {
    expect([...MODEL_METADATA_FALLBACK_VALUES]).toEqual([
      'used',
      'not_used',
      'unknown',
    ])
  })

  test('schemaVersion 恒 1（查询面 + 元数据面）', () => {
    expect(MODEL_CONFIG_SCHEMA_VERSION).toBe(1)
    expect(MODEL_METADATA_SCHEMA_VERSION).toBe(1)
  })
})

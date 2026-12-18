/* eslint-disable custom-rules/no-process-exit -- W-PROVIDERSETTINGS-1（0.1.152 候）：exit 0/1/2 = 契约退出语义本体（查询 CLI 进程出口点；modelsResolve/mcpPanel 同形先例） */
/**
 * `atlas models settings-read|settings-update|settings-test` handler
 * （W-PROVIDERSETTINGS-1 工单 v1.1 @c6d4a69a；契约锚 = PR #44 @00bda71a +
 * SDD v1.1 @070f560c + 冻结 schema docs/2026-12-18-provider-settings-schema-v1.md）。
 *
 * Exit 语义（契约逐字）：
 *   0 = 产出 v1 协议响应（ok / conflict / invalid / denied / connected /
 *       auth_required / model_unavailable / timeout / failed 均属正常响应面）
 *   2 = CLI 参数 / 版本错
 *   1 = 内部失败（fd 3 异常、锁超时、文件读写失败、声明不可无损披露）
 * 非零 exit stdout 恒零字节；stderr 单行固定安全诊断（宿主不透传）。
 *
 * 密钥通道：fd 3（readFd3Key 中性读取器——mcpPanelKey 同形抽取；W1）。
 * 密钥 Buffer 调用方独占，dispatch finally fill(0)。
 *
 * W1 段交付 read 全支；update/test 支 argv/密钥/输入管线已立（同 §3 时序），
 * 本体随 W3/W4 段落位（落位前 exit 1 固定诊断——非发布面，gate 前全支齐）。
 */

import {
  ProviderSettingsCorruptionError,
  buildProviderSettingsReadResponse,
} from '../providerSettingsCore'
import { Fd3KeyError, readFd3Key } from '../fd3Key'
import { getSettingsWithErrors } from '../../engine'

export type ProviderSettingsCommand =
  | 'settings-read'
  | 'settings-update'
  | 'settings-test'

export const PROVIDER_SETTINGS_USAGE =
  'Usage: atlas models settings-read|settings-update|settings-test --json --schema-version 1\n'

function providerSettingsUsageError(message: string): never {
  process.stderr.write(`error: ${message}\n${PROVIDER_SETTINGS_USAGE}`)
  process.exit(2)
}

/** binMain 早拦截 argv 手解析（三命令同参面；exit 2 形就地结算）。 */
export function parseProviderSettingsArgv(argv: string[]): {
  command: ProviderSettingsCommand
  json: boolean
  schemaVersion?: string
} {
  if (argv.length === 0) providerSettingsUsageError('missing command')
  const command = argv[0] as ProviderSettingsCommand
  if (
    command !== 'settings-read' &&
    command !== 'settings-update' &&
    command !== 'settings-test'
  ) {
    providerSettingsUsageError(`unknown command '${command}'`)
  }
  let json = false
  let schemaVersion: string | undefined
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case '--json':
        json = true
        break
      case '--schema-version':
        schemaVersion = argv[++i]
        if (schemaVersion === undefined) {
          providerSettingsUsageError('--schema-version requires a value')
        }
        break
      case '-h':
      case '--help':
        process.stdout.write(PROVIDER_SETTINGS_USAGE)
        process.exit(0)
        break
      default:
        providerSettingsUsageError(`unknown argument '${a}'`)
    }
  }
  return { command, json, schemaVersion }
}

function providerSettingsInternalError(diagnostic: string): never {
  // stderr 单行固定安全诊断（不透传错误细节/密钥/路径内容）
  process.stderr.write(`error: provider settings ${diagnostic}\n`)
  process.exit(1)
}

/**
 * dispatch 本体（binMain 早拦截路径；argvTail = ['settings-read', ...]）。
 * 密钥 Buffer 生命周期：readFd3Key → 各命令支消费 → finally fill(0)。
 */
export async function dispatchProviderSettings(argvTail: string[]): Promise<void> {
  const parsed = parseProviderSettingsArgv(argvTail)
  if (parsed.json !== true) {
    providerSettingsUsageError("missing required flag '--json'")
  }
  if (parsed.schemaVersion !== '1') {
    providerSettingsUsageError(
      `unsupported schema version '${parsed.schemaVersion ?? ''}' (supported: 1)`,
    )
  }
  let key: Buffer
  try {
    key = await readFd3Key()
  } catch (error) {
    providerSettingsInternalError(
      `key channel (${
        error instanceof Fd3KeyError ? error.code : 'unknown'
      })`,
    )
  }
  try {
    if (parsed.command === 'settings-read') {
      runProviderSettingsRead(key)
      return
    }
    // W3/W4 段落位前占位（gate 前全支齐；本形非发布面）。
    providerSettingsInternalError('command not available in this build segment')
  } finally {
    key.fill(0)
  }
}

/** settings-read 支（W1）：零副作用读 + revision；损坏 → exit 1 stdout 空。 */
function runProviderSettingsRead(key: Buffer): void {
  let userSettings: Record<string, unknown> | undefined
  try {
    // 缓存读（进程单发一次性）；validation 失败 = 损坏面 → 上抛 CorruptionError。
    const settings = getSettingsWithErrors().settings
    userSettings =
      settings && typeof settings === 'object'
        ? (settings as unknown as Record<string, unknown>)
        : undefined
  } catch (error) {
    void error
    providerSettingsInternalError('read failed')
  }
  let response: unknown
  try {
    response = buildProviderSettingsReadResponse(key, userSettings)
  } catch (error) {
    if (error instanceof ProviderSettingsCorruptionError) {
      // D4：不可无损表达 → exit 1 stdout 空（禁伪造空表）
      providerSettingsInternalError('configuration cannot be represented losslessly')
    }
    providerSettingsInternalError('read failed')
  }
  process.stdout.write(JSON.stringify(response) + '\n')
  process.exit(0)
}

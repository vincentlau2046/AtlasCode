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
  ProviderSettingsDeniedError,
  ProviderSettingsInvalidError,
  applyUpdateRequest,
  assertPolicyLocksAllow,
  assertTestPolicyAllows,
  buildProviderSettingsReadResponse,
  classifyProviderTestOutcome,
  computeProviderSettingsRevision,
  parseTestRequest,
  parseUpdateRequest,
  resolveTestTarget,
  sameRevision,
} from '../providerSettingsCore'
import { Fd3KeyError, readFd3Key } from '../fd3Key'
// W44-CS CS1（0.1.171 候）：view.default_model_* 解析单源（capabilities
// readModelFace 同源先例——cli 域 → modelprovider index 门面）。
import { resolveModelConfigQuery } from '../../modelprovider'
import {
  atomicWriteFileSync,
  getSettingsFilePathForSource,
  getSettingsForSource,
  getSettingsWithErrors,
  isSettingsSourceIgnoredInRestricted,
  withSettingsWriteLockSync,
} from '../../engine'
import { getFsImplementation } from '../../shared'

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
    if (parsed.command === 'settings-update') {
      await runProviderSettingsUpdate(key)
      return
    }
    if (parsed.command === 'settings-test') {
      await runProviderSettingsTest(key)
      return
    }
  } finally {
    key.fill(0)
  }
}

// ── stdin 有界读取（D5/C05：≤256 KiB + 总时限 5s + 单 JSON 对象 + EOF）──

const PS_STDIN_MAX_BYTES = 256 * 1024
const PS_STDIN_TIMEOUT_MS = 5_000

/**
 * 严格 stdin 读取：字节上限 / 总时限 / EOF 必达。超限/超时 → null（handler
 * 映射 invalid，零写零请求）；EOF 后严格 UTF-8 + 单 JSON 对象 → 解析失败
 * 抛 ProviderSettingsInvalidError（invalid）。
 */
async function readBoundedStdinJson(): Promise<unknown | null> {
  const chunks: Buffer[] = []
  let total = 0
  let over = false
  let done = false
  const deadline = new Promise<never>((_, reject) => {
    const timer = setTimeout(() => {
      done = true
      reject(new Error('stdin deadline'))
    }, PS_STDIN_TIMEOUT_MS)
    timer.unref?.()
  })
  const collect = new Promise<void>((resolve) => {
    // bun 坑：setEncoding(null) 不回落 Buffer——'data' 事件仍以字符串投递。
    // 用 latin1（字节 1:1 映射）读入，再按 latin1 还原 Buffer，保 UTF-8 字节精确。
    process.stdin.setEncoding('latin1')
    process.stdin.on('data', (c: Buffer | string) => {
      if (done) return
      const buf = typeof c === 'string' ? Buffer.from(c, 'latin1') : c
      total += buf.length
      if (total > PS_STDIN_MAX_BYTES) {
        over = true
        done = true
        process.stdin.destroy()
        resolve()
        return
      }
      chunks.push(buf)
    })
    process.stdin.on('end', () => {
      if (!done) {
        done = true
        resolve()
      }
    })
    process.stdin.on('error', () => {
      if (!done) {
        done = true
        resolve()
      }
    })
    // 无 EOF 防挂：不 resume 挂起流，靠 deadline 兜底
    process.stdin.resume()
  })
  try {
    await Promise.race([collect, deadline])
  } catch {
    return null // 超时（无 EOF）→ invalid
  }
  if (over) return null
  if (!done) return null
  const buf = Buffer.concat(chunks)
  let text: string
  try {
    const dec = new TextDecoder('utf-8', { fatal: true })
    text = dec.decode(buf)
  } catch {
    throw new ProviderSettingsInvalidError('stdin is not valid UTF-8')
  }
  if (text.trim().length === 0) {
    throw new ProviderSettingsInvalidError('stdin is empty')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ProviderSettingsInvalidError('stdin is not a single JSON object')
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ProviderSettingsInvalidError('stdin must be a JSON object')
  }
  return parsed
}

// ── settings-update 支（W3）────────────────────────────────────────────

function writeUpdateStatus(
  status:
    | 'ok'
    | 'conflict'
    | 'invalid'
    | 'denied'
    | 'connected'
    | 'auth_required'
    | 'model_unavailable'
    | 'timeout'
    | 'failed',
): never {
  process.stdout.write(JSON.stringify({ schemaVersion: 1, status }) + '\n')
  process.exit(0)
}

/** 用户层 settings 文件路径（engine 解析；写锁与原子替换同规范目标）。 */
function userSettingsFilePath(): string | undefined {
  try {
    return getSettingsFilePathForSource('userSettings')
  } catch {
    return undefined
  }
}

/**
 * settings-update 本体（SDD §3 时序 + §5 事务；冻结 schema §3）：
 * stdin 严格解析（invalid）→ 锁内绕缓存重读 + revision 比较（conflict，
 * content+mtime 双不变）→ 策略锁结构（denied）→ 组合变更 + 最终态校验
 * （invalid/denied）→ 原子替换写 → ok（宿主重读）。
 */
async function runProviderSettingsUpdate(key: Buffer): Promise<void> {
  let raw: unknown
  try {
    raw = await readBoundedStdinJson()
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    providerSettingsInternalError('stdin read failed')
  }
  if (raw === null) {
    writeUpdateStatus('invalid') // 超限 / 无 EOF 超时（零写零请求）
  }
  let request: ReturnType<typeof parseUpdateRequest>
  try {
    request = parseUpdateRequest(raw)
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    providerSettingsInternalError('stdin read failed')
  }

  const filePath = userSettingsFilePath()
  if (!filePath) {
    providerSettingsInternalError('user settings path unavailable')
  }
  const fs = getFsImplementation()

  // restricted 模式拒写（安全审查 ⑦：与 engine updateSettingsForSource 同
  // C9-2 守卫对——读面已忽略 userSettings，写面须同拒，防受限面绕过）
  if (isSettingsSourceIgnoredInRestricted('userSettings')) {
    writeUpdateStatus('denied')
  }

  try {
    const outcome = withSettingsWriteLockSync(
      filePath,
      (resolved): 'ok' | 'conflict' | 'denied' => {
        // 锁内绕缓存重读原文件（SDD §5.2；禁以空对象覆盖——解析失败 = 冲突面；
        // 读/写目标 = 锁内单次解析回执 resolved.target——审查 ③ 单一身份）
        let text: string | undefined
        try {
          // eslint-disable-next-line custom-rules/no-sync-fs -- 锁内同步重读为事务语义本体（withSettingsWriteLockSync 同步签名；async 读会破锁内比较-写原子窗），fd/文件为已持锁目标非无锁磁盘 I/O
          text = fs.readFileSync(resolved.target, { encoding: 'utf-8' })
        } catch (error) {
          // 仅确认缺失 = 首次建档（审查 ⑥）；其他读失败 fail-closed 上抛
          if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') {
            throw error
          }
          text = undefined
        }
        let latest: Record<string, unknown> = {}
        if (text !== undefined) {
          try {
            const parsed = JSON.parse(text) as unknown
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              latest = parsed as Record<string, unknown>
            } else {
              return 'conflict' // 文件损坏/被改 → 宿主重读判定
            }
          } catch {
            return 'conflict' // JSON 语法坏 → 冲突（禁伪造）
          }
        }
        // revision 比较（恒定时间；不符 = conflict，content+mtime 双不变）
        const latestRevision = computeProviderSettingsRevision(key, latest)
        if (!sameRevision(request.revision, latestRevision)) {
          return 'conflict'
        }
        // 策略锁结构（决策表；policy 层只读面；审查 ⑤ fail-closed——
        // policy 读取/解析异常上抛 → 内部失败零写，禁以 undefined 静默放行）
        const policySettings = getSettingsForSource('policySettings') as
          | Record<string, unknown>
          | undefined
        assertPolicyLocksAllow(request, policySettings)
        // 组合变更 + 最终态校验（invalid/denied 判据在 applyUpdateRequest）
        const finalSettings = applyUpdateRequest(latest, request)
        // 原子替换写（同锁内同 resolved 目标；替换前失败保原件）
        atomicWriteFileSync(
          resolved.target,
          JSON.stringify(finalSettings, null, 2) + '\n',
          resolved,
        )
        return 'ok'
      },
    )
    writeUpdateStatus(outcome)
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    if (error instanceof ProviderSettingsDeniedError) {
      writeUpdateStatus('denied')
    }
    // SettingsWriteLockError / 文件 IO 失败 = 内部失败（exit 1 stdout 空）
    providerSettingsInternalError('update failed')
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
    // W44-CS CS1（0.1.171 候）：view.default_model_* 经模型解析单源
    //（resolveModelConfigQuery effectiveDefault——`models resolve` 同源；
    // 纯同步查询零网络）。builtin 理论位 → view 内映射 null。
    const defaultModel = resolveModelConfigQuery({}).effectiveDefault
    response = buildProviderSettingsReadResponse(key, userSettings, {
      defaultModel,
    })
  } catch (error) {
    if (error instanceof ProviderSettingsCorruptionError) {
      // D4：不可无损表达 → exit 1 stdout 空（禁伪造空表）。
      // W-PSREAD-1 A 形（工单 v1.0 @96f42931）：定位消息已存在于各
      // corruption class（core :214/:219/:224/:230/:237）——原通用串覆盖
      // 致用户零诊断路径（爆炸半径失比缺陷显文面）；传播既有 error.message
      // 定位（exit 1 空 stdout 契约形不动，D4 语义保真）。
      providerSettingsInternalError(
        `configuration cannot be represented losslessly: ${error.message}`,
      )
    }
    providerSettingsInternalError('read failed')
  }
  process.stdout.write(JSON.stringify(response) + '\n')
  process.exit(0)
}

// ── settings-test 支（W4）────────────────────────────────────────────────

/** 10s 总时限（覆盖连接 + 读响应；实际中止）。 */
const PS_TEST_TIMEOUT_MS = 10_000
/** 响应大小受限（读超即中止请求 → failed）。 */
const PS_TEST_MAX_RESPONSE_BYTES = 64 * 1024

/**
 * settings-test 支（冻结 schema §4 + SDD §6）：严格解析 → revision 比较
 * （stale=conflict）→ provider/model/协议/端点校验（=invalid）→ 策略锁
 * （=denied）→ 单目标一次传输（固定 ping 非流式、零重试零回退零池轮询、
 * redirect:'error' 禁跟随含同源）→ D5 状态归类。全程零设置写零凭据状态
 * 更新；不回显上游正文/头/请求体/令牌。仅用 Provider 自绑 apiKey（无则
 * 无认证照发——本地服务保留；禁继承 env/其他角色/其他 Provider 密钥）。
 */
async function runProviderSettingsTest(key: Buffer): Promise<void> {
  let raw: unknown
  try {
    raw = await readBoundedStdinJson()
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    providerSettingsInternalError('stdin read failed')
  }
  if (raw === null) {
    writeUpdateStatus('invalid') // 超限 / 无 EOF 超时
  }
  let request: ReturnType<typeof parseTestRequest>
  try {
    request = parseTestRequest(raw)
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    providerSettingsInternalError('stdin read failed')
  }

  const filePath = userSettingsFilePath()
  if (!filePath) {
    providerSettingsInternalError('user settings path unavailable')
  }
  const fs = getFsImplementation()

  // restricted 模式拒测（审查 ②轮 #1：与 update 同 C9-2 守卫——受限面零请求）
  if (isSettingsSourceIgnoredInRestricted('userSettings')) {
    writeUpdateStatus('denied')
  }

  // 快照（只读零锁零临时件；SDD §6 前置序）——仅确认缺失 = 空用户层，
  // 其他读失败 = 内部失败（fail-closed，禁当作空层放行）
  let latest: Record<string, unknown> = {}
  try {
    // eslint-disable-next-line custom-rules/no-sync-fs -- 单发只读快照与 W3 update 锁内重读同形（进程单发 CLI，同步读为事务一致性语义本体）
    const text = fs.readFileSync(filePath, { encoding: 'utf-8' })
    const parsed = JSON.parse(text) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      latest = parsed as Record<string, unknown>
    } else {
      writeUpdateStatus('conflict') // 文件损坏 → 宿主重读判定
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') {
      // 首次建档前：空用户层（provider 必不存在 → invalid 零请求）
    } else if (error instanceof SyntaxError) {
      writeUpdateStatus('conflict') // JSON 语法坏 → 冲突
    } else {
      providerSettingsInternalError('read failed')
    }
  }
  // revision 比较（与 read/update 同一 canonical 单源）
  const latestRevision = computeProviderSettingsRevision(key, latest)
  if (!sameRevision(request.revision, latestRevision)) {
    writeUpdateStatus('conflict')
  }
  // provider 存在 + 协议 + 端点 + 模型成员（invalid 零请求）
  let target: ReturnType<typeof resolveTestTarget>
  try {
    target = resolveTestTarget(latest, request)
  } catch (error) {
    if (error instanceof ProviderSettingsInvalidError) {
      writeUpdateStatus('invalid')
    }
    providerSettingsInternalError('target resolution failed')
  }
  // 策略锁（denied 零请求；审查 ②轮 #2 fail-closed——policy 读取/解析异常
  // 上抛即内部失败零请求，禁以 undefined 静默放行）
  let policySettings: Record<string, unknown> | undefined
  try {
    policySettings = getSettingsForSource('policySettings') as
      | Record<string, unknown>
      | undefined
  } catch {
    providerSettingsInternalError('policy evaluation failed')
  }
  assertTestPolicyAllows(policySettings, request.providerId)

  // ── 单目标一次传输（10s 总时限；redirect:'error' 禁跟随）──────────────
  const url = target.baseUrl.replace(/\/+$/, '') + '/chat/completions'
  const controller = new AbortController()
  let timedOut = false
  let sizeCapped = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, PS_TEST_TIMEOUT_MS)
  timer.unref?.()
  let status: Parameters<typeof writeUpdateStatus>[0]
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (target.apiKey !== undefined) {
      headers['Authorization'] = `Bearer ${target.apiKey}`
    }
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'error', // D5：所有 3xx 停止禁跟随（含同源 307/308）→ failed
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model: target.modelId,
        messages: [{ role: 'user', content: 'ping' }], // 固定最小非用户 prompt
        max_tokens: 1, // 最小合法输出预算
        stream: false,
      }),
    })
    // 大小受限读（超限即中止；禁整读无界响应体）
    let bodyText: string | null = null
    try {
      const reader = res.body?.getReader()
      if (reader) {
        const chunks: Buffer[] = []
        let total = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          total += value.byteLength
          if (total > PS_TEST_MAX_RESPONSE_BYTES) {
            sizeCapped = true
            controller.abort()
            break
          }
          chunks.push(Buffer.from(value))
        }
        if (!sizeCapped) {
          bodyText = Buffer.concat(chunks).toString('utf8')
        }
      } else {
        bodyText = ''
      }
    } catch {
      bodyText = null // 读流被中止/出错 → 交分类（timedOut 优先）
    }
    status = timedOut
      ? 'timeout'
      : sizeCapped
        ? 'failed'
        : classifyProviderTestOutcome({
            kind: 'response',
            httpStatus: res.status,
            bodyText,
          })
  } catch {
    // fetch 拒绝 = 跳转被禁 / 网络错误 / 中止
    status = timedOut ? 'timeout' : 'failed'
  } finally {
    clearTimeout(timer)
  }
  writeUpdateStatus(status)
}

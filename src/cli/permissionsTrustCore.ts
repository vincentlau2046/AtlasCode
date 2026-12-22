/**
 * permissionsTrustCore — `atlascode permissions trust status|grant|revoke`
 * 查询/写入核心（W-0138A W1，0.1.157 候；实施依据 = SDD v1.1
 * @8d485e33 docs/2026-12-20-w0138a-trust-mgmt-sdd.md §2 契约 v1 全折）。
 *
 * 契约锚（§2 逐字折）：
 *  - 写键 = `--cwd`（缺省进程 cwd）经 TUI 完全同源解析（resolveProjectConfigKey
 *    参数化直调——落钉 2：禁 memoized getProjectPathForConfig 实例）。
 *  - revision = config 顶层 `trustRevision` 单调计数（裁决②附条件；仅 trust
 *    域递增——裁决④；状态幂等轮不加——骑缝⑦）。
 *  - direct = 写键处 hasTrustDialogAccepted===true；inherited = 严格祖先命中
 *    （inherited_from = 最近真祖先键，仅 inherited=true 出现——脱敏红线裁决⑥：
 *    禁入日志/分享/导出/诊断包，仅本机 stdout 契约面）。
 *  - 跨进程幂等 = expected_revision 主担（裁决①）：锁内对新鲜重读校验——
 *    不符 throw TrustRevisionConflict（含 current_revision）；operation_id =
 *    关联/审计标签不进判定；operation_expired 不进 v1（R6）。
 *  - 状态幂等（骑缝⑦）：direct 已 false 再 revoke / 已 true 再 grant =
 *    幂等成功、revision 不变、expected_revision 仍须匹配（mergeFn 先校验
 *    revision 后判状态，同引用返回 → 写核 skip）。
 *  - 只动写键直接记录：grant = hasTrustDialogAccepted=true（保留条目其余
 *    字段 A-T13）；revoke = 置 false 不删条目（A-T14）。
 *  - 写面 = W0 kernel seam writeConfigWithLockCore 同核（§3-㊥；CLI 车道
 *    严格读：ENOENT → {}；解析失败 throw ConfigParseError → config_corrupted
 *    fail-closed 禁重建覆盖；authLossGuard 不注入——盘面忠实读无 auth 缓存面）。
 *  - status 只读零副作用（A-T15 六计数哨兵）；读失败 = 业务错误 rc0 形
 *    {v, error}，禁 effective/direct 字段（裁决③，否决提案 C 半状态）。
 *
 * 硬红线：硬拒绝不得执行；禁借信任修改权限模式或 Always 规则（零权限面
 * 触碰——只动 hasTrustDialogAccepted 一键 + trustRevision 计数）。
 */

/* eslint-disable custom-rules/no-sync-fs -- W-0138A W1：CLI 信任写车道 sync fs（首写 {} 种子面；与 kernel 写核同 legacy-debt 豁免先例——sync→async 改写违原子写纪律） */

import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { getGlobalClaudeFile } from '../kernel/utils/env.js'
import { ConfigParseError } from '../kernel/utils/errors.js'
import { normalizePathForConfigKey } from '../kernel/utils/pathKey.js'
import { resolveProjectConfigKey } from '../kernel/utils/configWriteCore.js'
import { writeConfigWithLockCore } from '../kernel/utils/configWriteCore.js'
// W-0138 第二卡（0.1.160 候）：读侧同键判定 helper 单源（kernel seam——
// SDD-lite @a684618c §1.2；status/grant/revoke 三处共用，禁各写一份）。
// F1 修形（f4 裁定）：revoke 清扫面 = findEquivalentConfigKeys 等价全组。
import {
  findEquivalentConfigKeys,
  findMatchingConfigKey,
} from '../kernel/utils/configKeyMatch.js'
import { computeWorkspaceId } from '../permissions'

/** 契约版本字面（--version-contract 唯一合法值）。 */
export const PERMISSIONS_TRUST_VERSION = '1'

export const TRUST_USAGE =
  'Usage: atlascode permissions trust <status|grant|revoke> --json --version-contract 1 [--cwd <dir>]\n' +
  '  grant/revoke: --workspace-id <w-…> --expected-revision <n> --operation-id <uuid>\n'

export type TrustCommand = 'status' | 'grant' | 'revoke'

export type TrustArgs = {
  command: TrustCommand
  json: true
  versionContract: '1'
  cwd?: string
  workspaceId?: string
  expectedRevision?: number
  operationId?: string
}

export type ParseTrustResult =
  | { ok: true; args: TrustArgs }
  | {
      ok: false
      /** argv = 语法不可解析形（rc2）；semantic = 枚举/语义违规（rc0 invalid_request，审计必改 1 钉界）。 */
      kind: 'argv' | 'semantic'
      reason: string
    }

/**
 * argv 解析（§2.1 + 审计必改 1 分界）：
 *  - rc2（kind:'argv'）：未知子命令 / 缺 --json / 缺或错 --version-contract /
 *    grant|revoke 缺 --workspace-id·--expected-revision·--operation-id /
 *    --expected-revision 非法数字 / 未知 flag / 缺 flag 值；
 *  - rc0 invalid_request（kind:'semantic'）：--workspace-id 缺 w- 前缀 /
 *    --expected-revision 负值（语法可解析但枚举/语义违规）。
 */
export function parseTrustArgs(argv: string[]): ParseTrustResult {
  const argvKind = (reason: string): ParseTrustResult => ({
    ok: false,
    kind: 'argv',
    reason,
  })
  const semanticKind = (reason: string): ParseTrustResult => ({
    ok: false,
    kind: 'semantic',
    reason,
  })

  const [command, ...rest] = argv
  if (
    command !== 'status' &&
    command !== 'grant' &&
    command !== 'revoke'
  ) {
    return argvKind(
      command === undefined
        ? 'missing subcommand (status|grant|revoke)'
        : `unknown subcommand '${command}'`,
    )
  }

  const flags: Record<string, string | undefined> = {}
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    const known = ['--json', '--version-contract', '--cwd', '--workspace-id', '--expected-revision', '--operation-id']
    if (!known.includes(arg)) {
      return argvKind(`unknown argument '${arg}'`)
    }
    if (arg === '--json') {
      flags['json'] = 'true'
      continue
    }
    const value = rest[i + 1]
    if (value === undefined || value.startsWith('--')) {
      return argvKind(`missing value for ${arg}`)
    }
    flags[arg.slice(2)] = value
    i++
  }

  if (flags['json'] !== 'true') {
    return argvKind('missing --json')
  }
  if (flags['version-contract'] !== PERMISSIONS_TRUST_VERSION) {
    return argvKind(
      `unsupported version contract '${flags['version-contract'] ?? ''}' (supported: ${PERMISSIONS_TRUST_VERSION})`,
    )
  }

  const args: TrustArgs = {
    command,
    json: true,
    versionContract: '1',
    cwd: flags['cwd'],
  }

  if (command !== 'status') {
    if (flags['workspace-id'] === undefined) {
      return argvKind('missing --workspace-id')
    }
    if (flags['expected-revision'] === undefined) {
      return argvKind('missing --expected-revision')
    }
    if (flags['operation-id'] === undefined) {
      return argvKind('missing --operation-id')
    }
    const revision = Number(flags['expected-revision'])
    if (!Number.isInteger(revision)) {
      return argvKind(
        `invalid --expected-revision '${flags['expected-revision']}' (integer required)`,
      )
    }
    // 审计必改 1 钉界：语法可解析但语义违规 → rc0 invalid_request。
    if (revision < 0) {
      return semanticKind(`--expected-revision must be >= 0 (got ${revision})`)
    }
    if (!flags['workspace-id'].startsWith('w-')) {
      return semanticKind(
        `--workspace-id must start with 'w-' (got '${flags['workspace-id']}')`,
      )
    }
    args.workspaceId = flags['workspace-id']
    args.expectedRevision = revision
    args.operationId = flags['operation-id']
  }

  return { ok: true, args }
}

export type TrustIdentity = {
  /** 写键（TUI 同源：gitRoot canonical 归并 / git 缺回落 normalize(resolve(cwd))）。 */
  key: string
  /** workspace_id（workspaceIdentity 单源；§2.1 workspace_mismatch 比对面）。 */
  workspaceId: string
}

/** 写键 + workspace_id 同源实算（handler 比对 --workspace-id 用）。 */
export function computeTrustIdentity(cwd: string): TrustIdentity {
  const key = resolveProjectConfigKey(cwd)
  return { key, workspaceId: computeWorkspaceId(key) }
}

export type TrustCoreDeps = {
  /** 全局 config 文件路径（缺省 kernel getGlobalClaudeFile 单源；测试注入 temp 文件）。 */
  file?: string
  /** 严格读：ENOENT → null；其他读错 throw（调用侧分类 read_failed）。 */
  readFileText?: (path: string) => string | null
}

/** 严格读默认实现（ENOENT → null；其余错误原样上抛）。 */
function defaultReadFileText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8')
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'ENOENT') return null
    throw e
  }
}

type TrustConfigShape = {
  trustRevision?: unknown
  projects?: Record<string, Record<string, unknown>>
}

/**
 * 严格解析：ENOENT → {}（空配置，不落盘——A-T01 零文件创建）；
 * 解析失败/非对象 → ConfigParseError（config_corrupted fail-closed 禁重建）。
 */
function readTrustConfigStrict(file: string, deps: TrustCoreDeps): TrustConfigShape {
  const readFileText = deps.readFileText ?? defaultReadFileText
  const raw = readFileText(file)
  if (raw === null || raw === '') return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    throw new ConfigParseError(
      e instanceof Error ? e.message : 'config parse failed',
      file,
      {},
    )
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ConfigParseError('config root is not an object', file, {})
  }
  return parsed as TrustConfigShape
}

function readRevision(config: TrustConfigShape): number {
  return typeof config.trustRevision === 'number' ? config.trustRevision : 0
}

function readProjects(config: TrustConfigShape): Record<string, Record<string, unknown>> {
  return typeof config.projects === 'object' && config.projects !== null
    ? (config.projects as Record<string, Record<string, unknown>>)
    : {}
}

/**
 * 祖先遍历语义同 TUI isPathTrusted/computeTrustDialogAccepted（严格祖先——
 * 写键自身不计）。W-0138 第二卡：层内命中判定经 findMatchingConfigKey
 * 单源（别名形父记录 realpath 等价命中——T-01 inherited 腿）；返回命中
 * 记录的持久化键原形（inherited_from 回显既有形——wire 逐字）。
 */
function nearestTrustedAncestor(
  key: string,
  projects: Record<string, Record<string, unknown>>,
): string | null {
  let current = key
  while (true) {
    const parent = normalizePathForConfigKey(resolve(current, '..'))
    if (parent === current) return null
    current = parent
    const hit = findMatchingConfigKey(projects, current)
    if (hit !== null && projects[hit]?.hasTrustDialogAccepted === true) {
      return hit
    }
  }
}

export type TrustStatusSuccess = {
  v: 1
  workspace_id: string
  revision: number
  direct: boolean
  inherited: boolean
  effective: boolean
  inherited_from?: string
  allowed_actions: ['grant', 'revoke']
}

export type TrustStatusResult =
  | { ok: true; status: TrustStatusSuccess }
  | { ok: false; errorCode: 'config_corrupted' | 'read_failed' }

/**
 * status 查询（只读零副作用——零写文件/零目录创建/零会话；A-T15 六计数
 * 哨兵实证面）。读失败 = 业务错误 rc0 形分类（裁决③：禁 effective/direct
 * 字段——由 handler 只输出 {v, error}）。
 */
export function queryTrustStatus(
  cwd: string,
  deps: TrustCoreDeps = {},
): TrustStatusResult {
  const { key, workspaceId } = computeTrustIdentity(cwd)
  const file = deps.file ?? getGlobalClaudeFile()
  let config: TrustConfigShape
  try {
    config = readTrustConfigStrict(file, deps)
  } catch (e) {
    if (e instanceof ConfigParseError) {
      return { ok: false, errorCode: 'config_corrupted' }
    }
    return { ok: false, errorCode: 'read_failed' }
  }
  const projects = readProjects(config)
  // W-0138 第二卡：direct 命中判定经 findMatchingConfigKey 单源（精确串
  // 匹配优先 → realpath 等价次之——别名形既有记录命中，T-01）。
  const directKey = findMatchingConfigKey(projects, key)
  const direct =
    directKey !== null && projects[directKey]?.hasTrustDialogAccepted === true
  const inheritedFrom = nearestTrustedAncestor(key, projects)
  const inherited = inheritedFrom !== null
  const status: TrustStatusSuccess = {
    v: 1,
    workspace_id: workspaceId,
    revision: readRevision(config),
    direct,
    inherited,
    effective: direct || inherited,
    allowed_actions: ['grant', 'revoke'],
  }
  if (inherited && inheritedFrom !== null) {
    status.inherited_from = inheritedFrom
  }
  return { ok: true, status }
}

/** 锁内 expected_revision 校验失败（裁决①跨进程幂等主担）。 */
export class TrustRevisionConflict extends Error {
  currentRevision: number
  constructor(currentRevision: number) {
    super(`revision conflict: expected mismatch (current ${currentRevision})`)
    this.name = 'TrustRevisionConflict'
    this.currentRevision = currentRevision
  }
}

export type TrustWriteOutcome =
  | { ok: true; revision: number; result: 'granted' | 'revoked' }
  | { ok: false; code: 'revision_conflict'; currentRevision: number }
  | { ok: false; code: 'config_corrupted' }

/**
 * grant/revoke 写核（§2.3）：经 W0 kernel seam writeConfigWithLockCore 同核
 * （锁内严格重读 → mergeFn → pickBy → 备份轮换 → 0600 原子写）。
 *
 * mergeFn 语义：
 *  1. 锁内新鲜重读 revision ≠ expected → TrustRevisionConflict（A-T09/A-T11
 *     ——并发/陈旧 expected 至多一笔生效，败者携带 current_revision）；
 *  2. 写键状态已达目标（骑缝⑦状态幂等）→ 同引用返回 → 写核 skip——
 *     result 回放、revision 不变；
 *  3. 状态实际变更 → 只动 hasTrustDialogAccepted 一键（保留条目其余字段
 *     A-T13；revoke 置 false 不删条目 A-T14）+ trustRevision +1（裁决④仅
 *     trust 域）。
 */
export function applyTrustChange(args: {
  action: 'grant' | 'revoke'
  cwd: string
  expectedRevision: number
  operationId: string
  deps: TrustCoreDeps
}): TrustWriteOutcome {
  const { action, cwd, expectedRevision, operationId, deps } = args
  const { key } = computeTrustIdentity(cwd)
  const file = deps.file ?? getGlobalClaudeFile()
  const target = action === 'grant'

  // proper-lockfile resolveCanonicalPath 要求被锁目标文件存在（TUI 车道由
  // 全局 config 历史现状兜底）；CLI 车道首写前保证空 {} 种子——仅 ENOENT
  // 时（幂等 0600 写，两进程并发同内容无竞害）。grant/revoke 本是写命令；
  // status 只读路径不经此处（A-T01 零文件创建不破）。
  const readFileText = deps.readFileText ?? defaultReadFileText
  if (readFileText(file) === null) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, '{}\n', { encoding: 'utf-8', mode: 0o600 })
  }

  let changed = false
  try {
    changed = writeConfigWithLockCore<TrustConfigShape>({
      file,
      // CLI 车道空 default（W0 Ruling）：pickBy 相对 {} 保留盘面全字段
      //（含 trustRevision 透传——A-T16 实证腿）；零丢失零键漂移。
      createDefault: () => ({}),
      mergeFn: current => {
        const rev = readRevision(current)
        if (rev !== expectedRevision) {
          throw new TrustRevisionConflict(rev)
        }
        const projects = { ...readProjects(current) }
        // W-0138 第二卡：命中判定（骑缝⑦的「哪条 record 算命中」）经
        // findMatchingConfigKey 单源——别名形既有记录 realpath 等价命中
        //（T-02 幂等回放零第二键）。
        const hitKey = findMatchingConfigKey(projects, key)
        const hitGranted =
          hitKey !== null &&
          projects[hitKey]?.hasTrustDialogAccepted === true
        if (target) {
          // F1 非对称原则「授权从俭」：grant = canonical 键单写（命中已
          // granted → 幂等 skip 零第二键；他别名记录零触碰——false 留存
          // = fail-closed 方向，特权操作不加面）。
          if (hitGranted) {
            return current
          }
          const entry = { ...(projects[key] ?? {}) }
          entry.hasTrustDialogAccepted = true
          projects[key] = entry
        } else {
          // F1 非对称原则「收权从严」（f4 裁定 2026-12-22，安全审查 F1
          // 修形）：revoke = 清扫等价面全组（canonical 写键 + 全部
          // realpath 等价持久化键）→ hasTrustDialogAccepted=false——撤销
          // 的一致性配读对称；写放大有界（单目录别名形实际 1–2 条）、
          // 锁内单原子写、零键迁移（§1.3 释义订正 v1.2：安全语义清扫
          // 非卫生性键搬迁）。realpath 失败键不入组（fail-closed 同构）。
          // F3 修形（安全审查第二轮）：需清扫判定 = 「非恰 false 的在场
          // 条目」——truthy 非布尔残值（外部/host 写入面）在 TUI 松散真值
          // 消费面（tui/utils/config.ts if(entry.hasTrustDialogAccepted)）
          // 等效信任，CLI status ===true 面不可见——残值不清则 revoke 后
          // differential 存活。status 读侧保持 ===true fail-closed 不变。
          const equivKeys = findEquivalentConfigKeys(projects, key)
          const needsClear = (k: string): boolean => {
            const entry = projects[k]
            if (entry === undefined) return false
            const v = (entry as { hasTrustDialogAccepted?: unknown })
              .hasTrustDialogAccepted
            return v !== undefined && v !== false
          }
          const anyNeedsClear = equivKeys.some(needsClear)
          if (!anyNeedsClear) {
            // 等价面无 granted/残值记录 → 目标态已满足 → 幂等 skip（骑缝⑦）。
            return current
          }
          for (const k of equivKeys) {
            const entry = { ...(projects[k] ?? {}) }
            entry.hasTrustDialogAccepted = false
            projects[k] = entry
          }
        }
        changed = true
        return { ...current, projects, trustRevision: rev + 1 }
      },
      readConfig: f => readTrustConfigStrict(f, deps),
    })
  } catch (e) {
    if (e instanceof TrustRevisionConflict) {
      return { ok: false, code: 'revision_conflict', currentRevision: e.currentRevision }
    }
    if (e instanceof ConfigParseError) {
      return { ok: false, code: 'config_corrupted' }
    }
    throw e
  }
  void operationId // 审计标签不进判定（裁决①）；handler 层回执面携带。
  return {
    ok: true,
    revision: changed ? expectedRevision + 1 : expectedRevision,
    result: action === 'grant' ? 'granted' : 'revoked',
  }
}

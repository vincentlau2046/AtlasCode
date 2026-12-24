/* eslint-disable custom-rules/no-sync-fs -- W47-CD CD1b：检查点子系统与 Write/Edit 同步写路径同序（CAS 后变更前捕获，async 化会破「变更前」不变量——豁免理据同 fileUtils legacy-debt 面） */
/**
 * engine/files/checkpoints — W47-CD CD1b 检查点子系统（工单
 * docs/2026-12-24-w47-cd-ticket.md v1.0 @1dcffe04 §1；SDD
 * docs/2026-12-23-web-01x-review-delivery.md §CD1b，锚 = PR head 96eb0cad）。
 *
 * 定界（裁定④）：engine 自有（非 git 域、非 transcript 域）；
 * attribution:'tool_only'——仅 Write/Edit 工具写入记录在案，shell/bash 变更
 * **明确排除**（诚实显文：检查点不宣称可恢复 shell 造成的变更）。
 *
 * 布局：$CONFIG/checkpoints/<sha256(cwd_realpath)前32>/<checkpoint_id>.json
 *（manifest，逐 turn）+ <checkpoint_id>/<idx>.pre（preimage 字节）。目录
 * 0700、文件 0600，tmp+rename 原子落盘。
 *
 * 上限（SDD 冻结值）：1 MiB/文件、200 文件/turn。超限 item 记
 * skipped + reason 'checkpoint_cap_exceeded'，写入继续，
 * manifest.complete = false（证据面诚实——**不宣称可恢复**）。
 *
 * 红线（停止条件 3/4）：**永不** 使用 git 破坏性命令三禁（工单 §3 闭集字面禁入本源——grep 守卫腿族锁定）；
 * 永不触碰工作区 realpath 之外文件（恢复面逐条 path_escape 拒绝）。
 * 恢复 = 引擎自有字节写回（tmp+rename），零 git 命令（grep 守卫腿族
 * CD1b-T12 锁定）。
 */
import { createHash, randomUUID } from 'node:crypto'
import {
  chmodSync,
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  readSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

import { getAtlasConfigHomeDir } from '../../../kernel/utils/envUtils'

/** 单文件 preimage 上限（SDD 冻结值：1 MiB）。 */
export const CHECKPOINT_FILE_MAX_BYTES = 1024 * 1024

/** 每 turn 记录文件数上限（SDD 冻结值：200）。 */
export const CHECKPOINT_FILES_PER_TURN = 200

/** checkpoint 根目录（$CONFIG/checkpoints）。 */
export function getCheckpointRootDir(rootDir?: string): string {
  return join(
    rootDir ?? getAtlasConfigHomeDir(),
    'checkpoints',
  )
}

/** 每工作区 checkpoint 目录：<sha256(cwd_realpath)前32>。 */
export function getCheckpointDirForCwd(cwd: string, rootDir?: string): string {
  const real = realpathSync(cwd)
  const hash = createHash('sha256').update(real).digest('hex').slice(0, 32)
  return join(getCheckpointRootDir(rootDir), hash)
}

export type CheckpointItem = {
  path_rel: string
  /** 64hex 小写 | 'absent'（哨兵——工具新建文件面）| 'oversize'（哨兵——超 1MiB 有界读拒读面）。 */
  pre_sha256: string
  /** 64hex 小写 | 'oversize'（哨兵——仅超限 skipped 项；有界读不保留超限字节）。 */
  post_sha256: string
  size: number
  /** preimage 字节文件名（<checkpoint_id>/ 目录内）；skipped/absent 项缺席。 */
  preimage_file?: string
  skipped?: boolean
  reason?: CheckpointSkipReason
}

/** skipped reason 闭集。 */
export type CheckpointSkipReason =
  | 'checkpoint_cap_exceeded'
  | 'not_confirmed'
  | 'remove_created_not_confirmed'
  | 'created_file_modified'
  | 'current_sha_mismatch'
  | 'path_escape'
  | 'preimage_missing'
  | 'io_error'

export type CheckpointManifest = {
  v: 1
  checkpoint_id: string
  session_id?: string
  turn_id?: string
  created_at: string
  /** false = 有 skipped 项（证据面诚实——不宣称可恢复）。 */
  complete: boolean
  attribution: 'tool_only'
  items: CheckpointItem[]
}

/** 捕获句柄（写入工具消费——capture 后传给 record 收口）。 */
export type CheckpointPreimage = {
  path_rel: string
  preSha256: string
  bytes: Buffer | null // null = 文件当时不存在（'absent' 面）或超限拒读（'oversize' 面）
}

// ── open turn 状态（进程内单开 + 句柄制收口）─────────────────────────────
//
// 句柄纪律（fail-closed，交叠批次隔离）：begin 已有开 turn 时**拒绝**返回
// null（嵌套/交叠批次零捕获——capture/record 无开 turn 即 no-op），外层
// turn 不被串扰、条目不串 manifest；end 仅收口与句柄匹配的当前 turn，
// 陌生/过期句柄 no-op。runToolBatch 批次层串行 await 下正常路径恒取到
// 句柄；null 支 = 并发/嵌套防御面（诚实：无捕获不宣称可恢复）。

export type CheckpointTurnHandle = {
  readonly checkpointId: string
}

let openTurn: {
  manifest: CheckpointManifest
  dir: string
  rootDir?: string
  /** 工作区 realpath（path_rel 投影基准——与目录哈希同源）。 */
  workspaceReal: string
  recordedCount: number
} | null = null

/**
 * 开启新检查点 turn（runToolBatch 批次层调用——每回合一个 manifest）。
 * 已有开 turn 未收口 → 返回 null（fail-closed 拒绝嵌套，**不**静默收口外层）。
 */
export function beginCheckpointTurn(opts: {
  turnId?: string
  sessionId?: string
  /** 测试注入根（缺省 = getAtlasConfigHomeDir()/checkpoints）。 */
  rootDir?: string
  /** 工作区根（缺省 process.cwd()——目录哈希基准 cwd_realpath）。 */
  cwd?: string
} = {}): CheckpointTurnHandle | null {
  if (openTurn !== null) return null
  const cwd = opts.cwd ?? process.cwd()
  let dir: string
  try {
    dir = getCheckpointDirForCwd(cwd, opts.rootDir)
  } catch {
    // cwd 不可 realpath（已被删等）——检查点静默禁用（写入主链不受影响）
    return null
  }
  openTurn = {
    manifest: {
      v: 1,
      checkpoint_id: randomUUID(),
      ...(opts.sessionId !== undefined ? { session_id: opts.sessionId } : {}),
      ...(opts.turnId !== undefined ? { turn_id: opts.turnId } : {}),
      created_at: new Date().toISOString(),
      complete: true,
      attribution: 'tool_only',
      items: [],
    },
    dir,
    rootDir: opts.rootDir,
    workspaceReal: realpathSync(cwd),
    recordedCount: 0,
  }
  return { checkpointId: openTurn.manifest.checkpoint_id }
}

/**
 * 收口当前 turn（manifest 终态落盘；仅句柄匹配的当前 turn 生效——陌生/
 * 过期/null 句柄 no-op，防嵌套批次 finally 误收口外层）。
 */
export function endCheckpointTurn(handle: CheckpointTurnHandle | null): void {
  if (openTurn === null || handle === null) return
  if (handle.checkpointId !== openTurn.manifest.checkpoint_id) return
  const t = openTurn
  openTurn = null
  if (t.manifest.items.length === 0) return // 空 turn 不落盘
  persistManifest(t.dir, t.manifest)
}

/**
 * 当前 turn 检查点证据面（工具 conflict 结构化输出消费——诚实边界：
 * undefined = 无开 turn / 检查点未启用；false = 本回合有 skipped 项，
 * **不宣称可恢复**）。
 */
export function currentCheckpointTurnComplete(): boolean | undefined {
  if (openTurn === null) return undefined
  return openTurn.manifest.complete
}

/**
 * 写前捕获 preimage（CAS 校验后、变更前——两文件工具调用）。无开 turn =
 * no-op 句柄（record 同 no-op）。stat 门 + 有界读双保险：>1MiB 文件**不读**
 *（'oversize' 哨兵——无界读拒收；stat 通过后文件涨大由有界读兜底），record
 * 侧记 skipped/checkpoint_cap_exceeded。
 */
export function captureCheckpointPreimage(absPath: string): CheckpointPreimage {
  if (openTurn === null) {
    return { path_rel: '', preSha256: 'absent', bytes: null }
  }
  // 工作区外写入（绝对路径越界或 symlink 穿出工作区 realpath）：检查点静默
  // 禁用（诚实——不记录越界面；写入主链不受影响）
  let pathRel: string
  try {
    pathRel = toRelPath(absPath)
  } catch {
    return { path_rel: '', preSha256: 'absent', bytes: null }
  }
  // stat 前置门：超限文件零读（有界读兜底 size-changing 竞态）
  try {
    if (statSync(absPath).size > CHECKPOINT_FILE_MAX_BYTES) {
      return { path_rel: pathRel, preSha256: 'oversize', bytes: null }
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return { path_rel: pathRel, preSha256: 'absent', bytes: null }
    }
    throw e
  }
  const bytes = readBounded(absPath, CHECKPOINT_FILE_MAX_BYTES)
  if (bytes === null) {
    // stat 通过后文件涨大（size-changing）——有界读兜底判超限
    return { path_rel: pathRel, preSha256: 'oversize', bytes: null }
  }
  return {
    path_rel: pathRel,
    preSha256: createHash('sha256').update(bytes).digest('hex'),
    bytes,
  }
}

/**
 * 写后记录（writeTextContent 成功后调用——preimage 句柄 + 当前字节算
 * post_sha256）。item 立即持久化（tmp+rename 原子）。post 侧同有界读：
 * 超限/涨大 → 'oversize' 哨兵 item（skipped，不保留超限字节）。
 */
export function recordCheckpointWrite(
  absPath: string,
  pre: CheckpointPreimage,
): void {
  if (openTurn === null) return
  const t = openTurn
  let pathRel: string
  try {
    pathRel = toRelPath(absPath)
  } catch {
    return // 越界路径：不记录（capture 同语义——检查点静默禁用）
  }
  let postBytes: Buffer | null
  let postSha: string
  let postSize: number
  try {
    postBytes = readBounded(absPath, CHECKPOINT_FILE_MAX_BYTES)
  } catch {
    return // 写后读失败——不记录（诚实：无 post 证据不入册）
  }
  if (postBytes === null) {
    // 有界读判超限（stat 门后被涨大同样兜底）——'oversize' 哨兵
    postSha = 'oversize'
    try {
      postSize = statSync(absPath).size
    } catch {
      postSize = -1
    }
  } else {
    postSha = createHash('sha256').update(postBytes).digest('hex')
    postSize = postBytes.length
  }

  // 上限族（SDD 冻结值）——超限 skipped + 写入继续 + complete:false
  if (postSha === 'oversize' || (pre.bytes?.length ?? 0) > CHECKPOINT_FILE_MAX_BYTES) {
    t.manifest.items.push({
      path_rel: pathRel,
      pre_sha256: pre.preSha256,
      post_sha256: postSha,
      size: postSize,
      skipped: true,
      reason: 'checkpoint_cap_exceeded',
    })
    t.manifest.complete = false
    persistManifest(t.dir, t.manifest)
    return
  }
  if (t.recordedCount >= CHECKPOINT_FILES_PER_TURN) {
    t.manifest.items.push({
      path_rel: pathRel,
      pre_sha256: pre.preSha256,
      post_sha256: postSha,
      size: postSize,
      skipped: true,
      reason: 'checkpoint_cap_exceeded',
    })
    t.manifest.complete = false
    persistManifest(t.dir, t.manifest)
    return
  }

  // preimage 字节落盘（pre 面）
  let preimageFile: string | undefined
  if (pre.bytes !== null) {
    try {
      const itemDir = join(t.dir, t.manifest.checkpoint_id)
      mkdirSync(itemDir, { recursive: true, mode: 0o700 })
      preimageFile = `${t.manifest.items.length}.pre`
      writeFileAtomic0600(join(itemDir, preimageFile), pre.bytes)
    } catch {
      preimageFile = undefined // preimage 落盘失败 → item 不可恢复（诚实）
    }
  }
  t.recordedCount++
  t.manifest.items.push({
    path_rel: pathRel,
    pre_sha256: pre.preSha256,
    post_sha256: postSha,
    size: postSize,
    ...(preimageFile !== undefined ? { preimage_file: preimageFile } : {}),
  })
  persistManifest(t.dir, t.manifest)
}

// ── 读面（list / preview / restore——CLI 消费）──────────────────────────

/** 列出该工作区全部 checkpoint manifest（checkpoint_id 升序 = 创建序）。 */
export function listCheckpointManifests(
  cwd: string,
  rootDir?: string,
): CheckpointManifest[] {
  let dir: string
  try {
    dir = getCheckpointDirForCwd(cwd, rootDir)
  } catch {
    return []
  }
  if (!existsSync(dir)) return []
  const out: CheckpointManifest[] = []
  for (const entry of readdirSync(dir).sort()) {
    if (!entry.endsWith('.json')) continue
    try {
      const raw = JSON.parse(readFileSync(join(dir, entry), 'utf8')) as CheckpointManifest
      if (raw?.v === 1 && typeof raw.checkpoint_id === 'string') out.push(raw)
    } catch {
      // 损坏 manifest 跳过（诚实读面）
    }
  }
  return out
}

export type CheckpointPreviewItem = {
  path_rel: string
  action: 'overwrite' | 'restore_missing'
  current_sha256: string
  expected_current_sha256: string
  state: 'clean' | 'conflict' | 'absent'
}

/**
 * preview：逐文件当前态投影（expected = manifest.post_sha256——「自工具写入
 * 后未被改动」的期望基准）。pre-absent 项（工具新建文件）action 同为
 * restore_missing（恢复目标态 = 缺席；restore 侧由 remove_created 语义处置）。
 */
export function previewCheckpointRestore(
  checkpointId: string,
  cwd: string,
  rootDir?: string,
): { checkpoint_id: string; items: CheckpointPreviewItem[] } {
  const manifest = loadManifest(checkpointId, cwd, rootDir)
  const items: CheckpointPreviewItem[] = []
  for (const item of manifest.items) {
    if (item.skipped === true) continue
    const abs = resolve(cwd, item.path_rel)
    let currentSha: string
    try {
      currentSha = createHash('sha256').update(readFileSync(abs)).digest('hex')
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') throw e
      currentSha = 'absent'
    }
    const exists = currentSha !== 'absent'
    items.push({
      path_rel: item.path_rel,
      action: exists ? 'overwrite' : 'restore_missing',
      current_sha256: currentSha,
      expected_current_sha256: item.post_sha256,
      state: !exists ? 'absent' : currentSha === item.post_sha256 ? 'clean' : 'conflict',
    })
  }
  return { checkpoint_id: manifest.checkpoint_id, items }
}

export type CheckpointRestoreResultItem = {
  path_rel: string
  state: 'restored' | 'conflict' | 'failed' | 'skipped'
  reason?: CheckpointSkipReason
}

/**
 * restore：逐文件回执（封闭枚举 restored|conflict|failed|skipped）。
 *
 * 规则（SDD §CD1b 冻结面）：
 * - confirmed !== true → 全部 skipped/not_confirmed，零写（取消零写）。
 * - 逐文件校验 expectedCurrentSha256（Web 从 preview 取）——不符 →
 *   conflict/current_sha_mismatch。
 * - pre-absent 项：仅当 removeCreated === true 且当前 sha === 记录
 *   post_sha256 才删除（restored）；确认缺席 → skipped；
 *   hash 不符 → conflict/created_file_modified。
 * - preimage 项：回写 preimage 字节（tmp+rename 0600）→ restored。
 * - path_rel 越界（逃逸工作区 realpath）→ failed/path_escape，零触碰。
 * - **永不使用 git 破坏性命令**（grep 守卫腿族锁定——三禁字面禁入本源）；引擎自有字节写回。
 */
export function restoreCheckpoint(
  checkpointId: string,
  cwd: string,
  opts: {
    expectedCurrentSha256: Record<string, string>
    confirmed: boolean
    removeCreated: boolean
  },
  rootDir?: string,
): { checkpoint_id: string; items: CheckpointRestoreResultItem[] } {
  const manifest = loadManifest(checkpointId, cwd, rootDir)
  const workspaceReal = realpathSync(cwd)
  const items: CheckpointRestoreResultItem[] = []

  for (const item of manifest.items) {
    // manifest 内 skipped 项原样透传（不可恢复证据面）
    if (item.skipped === true) {
      items.push({
        path_rel: item.path_rel,
        state: 'skipped',
        reason: item.reason ?? 'checkpoint_cap_exceeded',
      })
      continue
    }
    // 路径逃逸拒绝（双查——restore 永不触碰工作区 realpath 之外）：
    // ① 词法（../ 越界）② 规范 realpath（工作区内 symlink 穿出工作区——
    // 逐文件 canonical containment，symlink 化祖先/末组件一并拒绝）
    const abs = resolve(cwd, item.path_rel)
    const rel = relative(workspaceReal, abs)
    if (
      rel.length === 0 ||
      rel.startsWith('..') ||
      isAbsolute(rel) ||
      rel.split(sep).includes('..') ||
      !canonicalInsideWorkspace(abs, workspaceReal)
    ) {
      items.push({ path_rel: item.path_rel, state: 'failed', reason: 'path_escape' })
      continue
    }
    // 取消零写：未确认 → skipped
    if (opts.confirmed !== true) {
      items.push({ path_rel: item.path_rel, state: 'skipped', reason: 'not_confirmed' })
      continue
    }
    // 操作路径 = 规范路径（containment 已验——rm/write 走 canon 关闭
    // verify/use 缝；abs 为工作区内 symlink 时 canon = 真实目标）
    let canon: string
    try {
      canon = realpathSync(abs)
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') {
        items.push({ path_rel: item.path_rel, state: 'failed', reason: 'io_error' })
        continue
      }
      canon = abs // 缺席目标（父目录 realpath 已验在工作区内）
    }
    // 当前态哈希
    let currentSha: string
    try {
      currentSha = createHash('sha256').update(readFileSync(canon)).digest('hex')
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') {
        items.push({ path_rel: item.path_rel, state: 'failed', reason: 'io_error' })
        continue
      }
      currentSha = 'absent'
    }
    // 逐文件期望校验（Web 承诺面）
    const expected = opts.expectedCurrentSha256[item.path_rel]
    if (typeof expected !== 'string' || expected !== currentSha) {
      items.push({ path_rel: item.path_rel, state: 'conflict', reason: 'current_sha_mismatch' })
      continue
    }

    if (item.pre_sha256 === 'absent') {
      // 工具新建文件：仅 remove_created + hash 相符才删除
      if (opts.removeCreated !== true) {
        items.push({ path_rel: item.path_rel, state: 'skipped', reason: 'remove_created_not_confirmed' })
        continue
      }
      if (currentSha !== item.post_sha256) {
        items.push({ path_rel: item.path_rel, state: 'conflict', reason: 'created_file_modified' })
        continue
      }
      try {
        // abs 若为工作区内 symlink：删 link 本身（lstat 判别）；否则删 canon
        if (lstatSync(abs).isSymbolicLink()) rmSync(abs)
        else rmSync(canon)
        items.push({ path_rel: item.path_rel, state: 'restored' })
      } catch {
        items.push({ path_rel: item.path_rel, state: 'failed', reason: 'io_error' })
      }
      continue
    }

    // preimage 项：回写字节
    if (item.preimage_file === undefined) {
      items.push({ path_rel: item.path_rel, state: 'failed', reason: 'preimage_missing' })
      continue
    }
    const prePath = join(getCheckpointDirForCwd(cwd, rootDir), checkpointId, item.preimage_file)
    let preBytes: Buffer
    try {
      preBytes = readFileSync(prePath)
    } catch {
      items.push({ path_rel: item.path_rel, state: 'failed', reason: 'preimage_missing' })
      continue
    }
    try {
      writeFileAtomic0600(canon, preBytes, statSync(canon).mode)
      items.push({ path_rel: item.path_rel, state: 'restored' })
    } catch {
      items.push({ path_rel: item.path_rel, state: 'failed', reason: 'io_error' })
    }
  }
  return { checkpoint_id: manifest.checkpoint_id, items }
}

// ── 内部位 ───────────────────────────────────────────────────────────────

/** 工作区相对 POSIX 路径（open turn 的 workspaceReal 为基准；逃逸抛错）。 */
function toRelPath(absPath: string): string {
  if (openTurn === null) throw new Error('no open checkpoint turn')
  const rel = relative(openTurn.workspaceReal, absPath)
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error(`checkpoint path escapes workspace: ${absPath}`)
  }
  // 规范包含查：工作区内 symlink 穿出工作区 realpath → 拒（不读/不存越界
  // 内容——检查点存储面永不携带工作区外字节）
  if (!canonicalInsideWorkspace(absPath, openTurn.workspaceReal)) {
    throw new Error(`checkpoint path escapes workspace (canonical): ${absPath}`)
  }
  return rel.split(sep).join('/')
}

/** 规范包含查：目标（存在 = realpath；缺席 = 最近存在祖先 realpath）须在工作区内。 */
function canonicalInsideWorkspace(absPath: string, workspaceReal: string): boolean {
  const canon = nearestExistingReal(absPath)
  if (canon === null) return false
  const rel = relative(workspaceReal, canon)
  return rel.length > 0 && !rel.startsWith('..') && !isAbsolute(rel)
}

/** 最近存在祖先的 realpath（目标缺席时向上找——新建深层路径不误拒）。 */
function nearestExistingReal(p: string): string | null {
  let cur = p
  for (let i = 0; i < 64; i++) {
    try {
      return realpathSync(cur)
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') return null
      const parent = dirname(cur)
      if (parent === cur) return null
      cur = parent
    }
  }
  return null
}

/** 有界读（≤cap 字节；超出返回 null——size-changing 文件无法绕过 stat 门）。 */
function readBounded(p: string, cap: number): Buffer | null {
  const fd = openSync(p, 'r')
  try {
    const chunks: Buffer[] = []
    let total = 0
    const buf = Buffer.alloc(256 * 1024)
    for (;;) {
      const n = readSync(fd, buf, 0, buf.length, null)
      if (n === 0) break
      total += n
      if (total > cap) return null
      chunks.push(Buffer.from(buf.subarray(0, n)))
    }
    return Buffer.concat(chunks)
  } finally {
    closeSync(fd)
  }
}

function loadManifest(
  checkpointId: string,
  cwd: string,
  rootDir?: string,
): CheckpointManifest {
  // checkpoint_id 白名单校验（UUID 形——禁路径注入）
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(checkpointId)) {
    throw new Error(`invalid checkpoint_id: ${checkpointId}`)
  }
  const p = join(getCheckpointDirForCwd(cwd, rootDir), `${checkpointId}.json`)
  const raw = JSON.parse(readFileSync(p, 'utf8')) as CheckpointManifest
  if (raw?.v !== 1 || raw.checkpoint_id !== checkpointId) {
    throw new Error(`invalid checkpoint manifest: ${checkpointId}`)
  }
  return raw
}

/** manifest 原子落盘（tmp+rename，0600；目录 0700）。 */
function persistManifest(dir: string, manifest: CheckpointManifest): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  chmodSync(dir, 0o700)
  const text = JSON.stringify(manifest, null, 2)
  writeFileAtomic0600(join(dir, `${manifest.checkpoint_id}.json`), Buffer.from(text, 'utf8'))
}

/** tmp+rename 原子写（0600；preserveMode 在场时保留既有文件权限位）。 */
function writeFileAtomic0600(target: string, bytes: Buffer, preserveMode?: number): void {
  const tmp = `${target}.tmp.${process.pid}.${Date.now()}`
  writeFileSync(tmp, bytes, { mode: 0o600 })
  if (preserveMode !== undefined) {
    try {
      chmodSync(tmp, preserveMode & 0o777)
    } catch {
      /* 权限保留尽力而为 */
    }
  }
  renameSync(tmp, target)
}

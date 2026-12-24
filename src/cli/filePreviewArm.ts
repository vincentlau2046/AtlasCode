/**
 * filePreviewArm — W47-CD CD0 file_preview 审批臂构造器（工单
 * docs/2026-12-24-w47-cd-ticket.md v1.0 @1dcffe04 §1；SDD
 * docs/2026-12-23-web-01x-review-delivery.md §CD0a–c，锚 = PR head 96eb0cad）。
 *
 * 契约形全形以 SDD §CD0a 样本为准（工单 §1 摘录外三字段在场——登记记 a）：
 *   {v:1, operation:'write'|'edit', path_display, pre_sha256(64hex|'absent'),
 *    post_sha256?, content_state:'complete'|'too_large'|'sensitive'|'unavailable',
 *    diff?(≤128KiB), binary?}
 *
 * 纪律（SDD/工单冻结面）：
 * - 装配单源 = print.ts settleApprovalViaChannel（W-P40-7 先例）——本构造器
 *   是该单源的唯一臂实现（禁第二套）。
 * - Edit post 内容复用引擎纯替换函数 applyEditToFile（arm 与 fileEditTool 同一
 *   实现，禁止第二套编辑逻辑——停止条件 2）。
 * - NotebookEdit v1 fail-closed 不加臂（§4 不做范围）。
 * - 敏感路径检查 = 自建闭集（无独立既有函数——approvalChannel kind 级 sensitive
 *   判定 approvalChannel.ts:194-195 为唯一先例，工单 §7 实勘登记）。
 * - post_sha256 为 UTF-8 投影哈希（CRLF/BOM 文件实际写盘字节经 writeTextContent
 *   归一，可能与本哈希有差）——仅作 Web 预览身份面；CAS 绑定真值 = pre_sha256
 *   （决策期重哈希 + 写入期 CAS 均钉 pre_sha256，SDD §CD0b/§CD1a）。
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { basename, isAbsolute, relative, resolve, sep } from 'node:path'

import { computeEditReplacement } from '../engine/tools/files/fileEditUtils'

/** 文件 ≤256 KiB 才可为 complete（SDD §CD0a 冻结值）。 */
export const FILE_PREVIEW_MAX_BYTES = 256 * 1024

/** diff 量级上限（SDD §CD0a 冻结值；UTF-8 字节。超限 → 键省略——截断进审批
 * = 批准未见全文，禁；哈希在即 complete，可见性降级不影响绑定面）。 */
export const FILE_PREVIEW_DIFF_MAX_BYTES = 128 * 1024

/** 安全审查 finding-3 修形：pre-image 读上限（stat 前置门——超限不整读，
 * content_state='unavailable' fail-closed；CAS 绑定对超大现存文件亦无意义
 * ——决策期重哈希同样会读它）。 */
export const FILE_PREVIEW_PREIMAGE_MAX_BYTES = 8 * 1024 * 1024

export type FilePreviewArm = {
  v: 1
  operation: 'write' | 'edit'
  /** 工作区相对 POSIX 路径（无前导 /、无 ..；逃逸 = 臂整弃）。 */
  path_display: string
  /** 目标现存文件 sha256（64hex 小写）；不存在 = 'absent'（哨兵，非哈希值域）；
   * pre-image 超读限 = 'unavailable'（仅 unavailable 态——该态不产生绑定）。 */
  pre_sha256: string
  content_state: 'complete' | 'too_large' | 'sensitive' | 'unavailable'
  /** 仅 complete 态在：post 内容 UTF-8 投影哈希。 */
  post_sha256?: string
  /** 仅 complete 态可选：≤128KiB 文本 diff（超限省略）。 */
  diff?: string
  /** 仅 complete 态在：post 内容含 NUL 字节 = true（diff 面省略）。 */
  binary?: boolean
}

export type FilePreviewArmDeps = {
  /** 工作区根（path_display 解析基准；headless = process.cwd()）。 */
  workspaceRoot: string
}

/**
 * 敏感路径闭集检查（工单 §7 实勘登记：自建单源）。命中面 = 密钥/凭证类
 * basename 形（.env* / *.pem / *.key / *.p12 / *.pfx / id_rsa / id_ed25519 /
 * credentials.json / .netrc / .git-credentials / basename 含 credential|secret）。
 * 误伤面收敛于 basename（tokenizer.ts 类路径文件名负控——CD0-T04 腿）。
 */
export function isSensitiveRelPath(pathDisplay: string): boolean {
  const base = basename(pathDisplay).toLowerCase()
  if (base.startsWith('.env')) return true
  if (/\.(pem|key|p12|pfx)$/.test(base)) return true
  if (base === 'id_rsa' || base.startsWith('id_rsa.') || base === 'id_ed25519' || base.startsWith('id_ed25519.')) {
    return true
  }
  if (base === 'credentials.json' || base === '.netrc' || base === '.git-credentials') return true
  if (base.includes('credential') || base.includes('secret')) return true
  return false
}

/** symlink 无关字节哈希：现存文件 → 64hex 小写；ENOENT → 'absent'。 */
function sha256FileOrAbsent(absPath: string): string {
  try {
    return createHash('sha256').update(readFileSync(absPath)).digest('hex')
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') return 'absent'
    throw e
  }
}

function readTextOrThrow(absPath: string): string {
  return readFileSync(absPath, 'utf8')
}

/** hunks → 紧凑 unified 风格文本（预览显示面，非机器 diff 契约）。 */
function formatDiff(hunks: Array<{ oldStart: number; oldLines: number; newStart: number; newLines: number; lines: string[] }>): string {
  const parts: string[] = []
  for (const h of hunks) {
    parts.push(`@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@`)
    for (const line of h.lines) parts.push(line)
  }
  return parts.join('\n')
}

/**
 * file_preview 臂组装（kind==='file' 且 toolName ∈ {Write, Edit}；由
 * settleApprovalViaChannel 单源调用）。任何无法可靠投影的输入 → undefined
 *（臂整弃 = 键缺席，digest 面 buildApprovalDigest fail-closed 兜底，P-8
 * 禁半形臂——plan 臂同纪律）。
 */
export function buildFilePreviewArm(
  toolName: string,
  input: Record<string, unknown> | undefined,
  deps: FilePreviewArmDeps,
): FilePreviewArm | undefined {
  if (toolName !== 'Write' && toolName !== 'Edit') return undefined
  const filePath = input?.['file_path'] ?? input?.['notebook_path']
  if (typeof filePath !== 'string' || filePath.length === 0) return undefined
  // 工作区相对化 + 逃逸拒绝（无前导 /、无 ..——逃逸 = 臂整弃，CD0-T07 负控）
  const abs = resolve(deps.workspaceRoot, filePath)
  const rel = relative(deps.workspaceRoot, abs)
  if (
    rel.length === 0 ||
    rel.startsWith('..') ||
    isAbsolute(rel) ||
    rel.split(sep).includes('..')
  ) {
    return undefined
  }
  const pathDisplay = rel.split(sep).join('/')

  if (isSensitiveRelPath(pathDisplay)) {
    // sensitive 态收敛键形：无 post_sha256/diff/binary（内容不进审批面）
    return {
      v: 1,
      operation: toolName === 'Write' ? 'write' : 'edit',
      path_display: pathDisplay,
      pre_sha256: sha256FileOrAbsent(abs),
      content_state: 'sensitive',
    }
  }

  // 安全审查 finding-3 修形：pre-image stat 前置门（超限不整读——unavailable
  // fail-closed，禁无界分配）
  try {
    const preStat = statSync(abs)
    if (preStat.size > FILE_PREVIEW_PREIMAGE_MAX_BYTES) {
      return {
        v: 1,
        operation: toolName === 'Write' ? 'write' : 'edit',
        path_display: pathDisplay,
        pre_sha256: 'unavailable',
        content_state: 'unavailable',
      }
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') return undefined
  }

  let postContent: string
  if (toolName === 'Write') {
    const content = input?.['content']
    if (typeof content !== 'string') return undefined
    postContent = content
  } else {
    // Edit：post 内容 = 引擎替换计算单源 computeEditReplacement（与
    // fileEditTool.call 同一 findActualString → preserveQuoteStyle →
    // getPatchForEdit 序——预览与执行 byte-for-byte 同一内容，停止条件 2
    // 「第二套编辑逻辑」红线 + 安全审查 finding-2 修形）。替换不可达
    //（findActualString 落空）= 臂整弃。
    const oldString = input?.['old_string']
    const newString = input?.['new_string']
    if (typeof oldString !== 'string' || typeof newString !== 'string') return undefined
    let original: string
    try {
      original = readTextOrThrow(abs)
    } catch {
      return undefined
    }
    const replaceAll = input?.['replace_all'] === true
    try {
      postContent = computeEditReplacement({
        filePath: pathDisplay,
        fileContents: original,
        oldString,
        newString,
        replaceAll,
      }).updatedFile
    } catch {
      // 无实际替换（'String not found' 等）→ 臂整弃（禁 no-op complete 臂）
      return undefined
    }
  }

  const postBytes = Buffer.from(postContent, 'utf8')
  const binary = postBytes.includes(0)
  const tooLarge = postBytes.length > FILE_PREVIEW_MAX_BYTES
  const base = {
    v: 1 as const,
    operation: toolName === 'Write' ? ('write' as const) : ('edit' as const),
    path_display: pathDisplay,
    pre_sha256: sha256FileOrAbsent(abs),
  }
  if (tooLarge) {
    // too_large 态收敛键形（fail-closed 不可批——approved 经通用门映射 deny）
    return { ...base, content_state: 'too_large' }
  }

  // diff（可选 ≤128KiB）：二进制省略；超限省略；**生成异常 → unavailable
  //（安全审查 finding-1 修形——fail-open 缝禁：预览构造失败不得降级为无
  // diff 的 complete 臂）**
  let diff: string | undefined
  if (!binary) {
    try {
      const oldText =
        base.pre_sha256 === 'absent' ? '' : readTextOrThrow(abs)
      const patch = computeEditReplacement({
        filePath: pathDisplay,
        fileContents: oldText,
        oldString: oldText,
        newString: postContent,
        replaceAll: false,
      })
      const text = formatDiff(patch.patch)
      if (Buffer.byteLength(text, 'utf8') <= FILE_PREVIEW_DIFF_MAX_BYTES) {
        diff = text
      }
    } catch {
      // 预览构造失败 = 可见性不可保证 → fail-closed（approved 经通用门映射 deny）
      return {
        ...base,
        content_state: 'unavailable',
      }
    }
  }

  return {
    ...base,
    content_state: 'complete',
    post_sha256: createHash('sha256').update(postBytes).digest('hex'),
    ...(diff !== undefined ? { diff } : {}),
    binary,
  }
}

/**
 * 默认决策期重哈希实现（SDD §CD0b——决策时目标文件重哈希，与装配时同源）。
 * pathDisplay 为工作区相对路径（臂内封闭投影）；workspaceRoot 注入。
 */
export function rehashTargetDefault(pathDisplay: string, workspaceRoot: string): string {
  const abs = resolve(workspaceRoot, pathDisplay)
  try {
    // statSync 守卫：逃逸路径不读（防御性——臂面已封闭）
    statSync(abs)
    return createHash('sha256').update(readFileSync(abs)).digest('hex')
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') return 'absent'
    throw e
  }
}

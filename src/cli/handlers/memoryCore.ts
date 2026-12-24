/**
 * memoryCore — `atlas memory <verb> --json --version-contract 1 ...` 命令核
 * （W48-CX CX0d，工单 @02e1ede5 §1；SDD @96eb0cad §CX0d）。
 *
 * 契约（SDD 冻结面 + 裁定②④）：
 * - scope project|user。user 根 = getMemoryBaseDir()（paths.ts:99）——组合形
 *   RootedMemoryStore(delegate, rootDir)（裁定②：FileSystemMemoryStore=fs
 *   适配层非目录根，锚勘误登记）；project 根 = getAutoMemPath(--cwd)（:205）。
 * - list/get：相对 markdown path 严格校验（.md 后缀/无 ../无前导 //无 NUL/
 *   realpath 包含于 scope 根/拒 symlink 逃逸——validateMemoryPath 同族⑧）。
 * - 变更 create|update|delete：stdin 严格 JSON ≤256KiB（5s EOF）+
 *   expected_revision（'sha256:'+文件字节哈希，CE2/CD1a 同族字节域）+
 *   confirmed:true；create 仅 null 双向判定（裁定④）；冲突不覆盖零写入；
 *   响应 {v:1,path,revision,scope}。
 * - 安全修形（W48-CX 安全审查 F1/F2）：project 变更族 trust-gate（tasksWriteCore
 *   checkTrustGate 同形——未信任 scope_denied/基础设施故障 storage_error）；
 *   create = linkSync 原子 create-if-absent（竞态败者 EEXIST→conflict，无
 *   check-then-act 窗）；update/delete = scope 根写锁（mkdir 独占 + 锁内 CAS
 *   复核 + 崩溃残留锁 mtime 孤儿收割）——TUI 跨进程写方无共享锁，残余竞态
 *   收敛到单进程窗口（诚实登记非全消）。
 */
import {
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

import { getMemoryBaseDir, getAutoMemPath, validateMemoryFrontmatter } from '../../memory/index.js'
import { queryTrustStatus, type TrustCoreDeps } from '../permissionsTrustCore.js'

export const MEMORY_VERSION = '1'
export const MEMORY_STDIN_MAX_BYTES = 256 * 1024

export type MemoryScope = 'project' | 'user'

export type MemoryErrorCode =
  | 'invalid_request'
  | 'invalid_path'
  | 'path_escape'
  | 'not_found'
  | 'revision_conflict'
  | 'invalid_body'
  | 'unavailable'
  | 'scope_denied'
  | 'storage_error'

export type MemoryItem = { path: string; revision: string }

export type MemoryReceipt =
  | { v: 1; items: MemoryItem[] }
  | { v: 1; path: string; revision: string; scope: MemoryScope }

export type MemoryOutcome =
  | { ok: true; receipt: MemoryReceipt }
  | { ok: false; code: MemoryErrorCode; message?: string }

export type ParsedMemoryArgs =
  | {
      ok: true
      verb: 'list' | 'get' | 'create' | 'update' | 'delete'
      scope: MemoryScope
      path?: string
      cwd?: string
    }
  | { ok: false; reason: string }

const VERBS = new Set(['list', 'get', 'create', 'update', 'delete'])

export function parseMemoryArgs(argv: string[]): ParsedMemoryArgs {
  if (argv.length === 0 || !VERBS.has(argv[0]!)) {
    return { ok: false, reason: 'verb must be list|get|create|update|delete' }
  }
  const verb = argv[0] as 'list' | 'get' | 'create' | 'update' | 'delete'
  let scope: MemoryScope | undefined
  let path: string | undefined
  let cwd: string | undefined
  let sawJson = false
  let contract: string | undefined
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--json') {
      sawJson = true
      continue
    }
    if (a === '--version-contract' || a.startsWith('--version-contract=')) {
      contract = a === '--version-contract' ? argv[++i] : a.slice('--version-contract='.length)
      continue
    }
    if (a === '--scope' || a.startsWith('--scope=')) {
      const v = a === '--scope' ? argv[++i] : a.slice('--scope='.length)
      if (v !== 'project' && v !== 'user') return { ok: false, reason: 'invalid --scope' }
      scope = v
      continue
    }
    if (a === '--path' || a.startsWith('--path=')) {
      const v = a === '--path' ? argv[++i] : a.slice('--path='.length)
      if (v === undefined) return { ok: false, reason: 'missing --path value' }
      path = v
      continue
    }
    if (a === '--cwd' || a.startsWith('--cwd=')) {
      const v = a === '--cwd' ? argv[++i] : a.slice('--cwd='.length)
      if (v === undefined) return { ok: false, reason: 'missing --cwd value' }
      cwd = v
      continue
    }
    return { ok: false, reason: `unexpected argument ${a}` }
  }
  if (!sawJson) return { ok: false, reason: 'missing --json' }
  if (contract !== MEMORY_VERSION) return { ok: false, reason: 'missing or unsupported --version-contract' }
  if (scope === undefined) return { ok: false, reason: 'missing --scope' }
  if (verb !== 'list' && path === undefined) return { ok: false, reason: 'missing --path' }
  return { ok: true, verb, scope, ...(path !== undefined ? { path } : {}), ...(cwd !== undefined ? { cwd } : {}) }
}

export type MemoryDeps = {
  /** 测试注入（user 根 = configHome 直下——生产根形 getMemoryBaseDir() 同形，f4 必改 shim 保真订正）。 */
  configHome?: string
  /** 测试注入（project 根覆盖——缺省 getAutoMemPath(cwd)）。 */
  memoryRootOverride?: string
  /** 测试注入 stdin（缺省进程 stdin 5s EOF——CLI 出口接线）。 */
  readStdin?: () => Promise<string>
  /** 测试注入（trust fixture——缺省 kernel getGlobalClaudeFile 单源；tasksWriteCore 同形）。 */
  file?: string
  /** 测试注入（严格读：ENOENT → null；其他读错 throw——queryTrustStatus 同形）。 */
  readFileText?: (path: string) => string | null
}

/** trust-gate（tasksWriteCore checkTrustGate 同形：未信任 scope_denied / 基础设施故障 storage_error）。 */
function checkTrustGate(cwd: string, deps: MemoryDeps): 'scope_denied' | 'storage_error' | null {
  const trustDeps: TrustCoreDeps = {}
  if (deps.file !== undefined) trustDeps.file = deps.file
  if (deps.readFileText !== undefined) trustDeps.readFileText = deps.readFileText
  const trust = queryTrustStatus(cwd, trustDeps)
  if (trust.ok === false) return 'storage_error'
  return trust.status.effective === true ? null : 'scope_denied'
}

const WRITE_LOCK_DIR = '.memory-write.lock'
const WRITE_LOCK_STALE_MS = 10_000

/** 同步微睡（Atomics.wait；受限环境退化为立即重试）。 */
function sleepSync(ms: number): void {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch {
    /* 主线程受限——跳过等待 */
  }
}

/** scope 根写锁（mkdir 独占；崩溃残留锁 mtime >10s 视孤儿收割重试）。 */
function acquireScopeLock(root: string): boolean {
  const lockDir = join(root, WRITE_LOCK_DIR)
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      mkdirSync(lockDir, { mode: 0o700 })
      return true
    } catch {
      try {
        if (Date.now() - statSync(lockDir).mtimeMs > WRITE_LOCK_STALE_MS) {
          rmSync(lockDir, { recursive: true, force: true })
          continue
        }
      } catch {
        /* 锁已消失 → 重试 */
      }
      sleepSync(25)
    }
  }
  return false
}

function releaseScopeLock(root: string): void {
  try {
    rmdirSync(join(root, WRITE_LOCK_DIR))
  } catch {
    /* 竞争释放——孤儿收割兜底 */
  }
}

/** scope 根（裁定②组合形：user=getMemoryBaseDir；project=getAutoMemPath）。 */
function resolveScopeRoot(scope: MemoryScope, cwd: string | undefined, deps: MemoryDeps): string {
  if (scope === 'project') {
    if (deps.memoryRootOverride !== undefined) return deps.memoryRootOverride
    return getAutoMemPath(cwd ?? process.cwd())
  }
  if (deps.configHome !== undefined) return deps.configHome
  return getMemoryBaseDir()
}

/**
 * 相对 markdown path 严格校验（SDD §CX0d 闭集）——非法 invalid_path，
 * symlink/realpath 逃逸 path_escape。
 */
function validateMemoryRelPath(rel: string, root: string): 'invalid_path' | 'path_escape' | null {
  if (rel.length === 0) return 'invalid_path'
  if (rel.includes('\0')) return 'invalid_path'
  if (isAbsolute(rel) || rel.startsWith('/') || rel.startsWith('~')) return 'path_escape'
  if (!rel.endsWith('.md')) return 'invalid_path'
  const segs = rel.split('/')
  if (segs.some(s => s.length === 0 || s === '.' || s === '..')) return 'path_escape'
  if (segIncludesDotDot(rel)) return 'path_escape'
  // symlink 逃逸：目标存在 → realpath 必须在 scope 根内；缺席 → 最近存在祖先
  const abs = resolve(root, rel)
  let canon: string
  try {
    canon = realpathSync(abs)
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') return 'invalid_path'
    let cur = dirname(abs)
    for (let i = 0; i < 64; i++) {
      try {
        canon = realpathSync(cur)
        break
      } catch (e2) {
        if ((e2 as NodeJS.ErrnoException)?.code !== 'ENOENT') return 'invalid_path'
        const parent = dirname(cur)
        if (parent === cur) return 'path_escape'
        cur = parent
      }
    }
  }
  let rootReal = root
  let rootResolved = false
  try {
    rootReal = realpathSync(root)
    rootResolved = true
  } catch {
    // scope 根尚不存在（create 面合法态）——词法根为基准
  }
  const relToRoot = relative(rootReal, canon)
  // canon === root（缺席目标父=根）合法；仅在穿出根时拒
  const insideRoot = !relToRoot.startsWith('..') && !isAbsolute(relToRoot)
  if (!insideRoot) {
    // root 未建时最近存在祖先可为 root 的祖先（父链真实祖先——合法态）；
    // root 已存在则 canon 必在 root 内或恰为 root
    if (rootResolved) return 'path_escape'
    const relCanonToRoot = relative(canon, root)
    const rootInsideCanon =
      relCanonToRoot.length > 0 && !relCanonToRoot.startsWith('..') && !isAbsolute(relCanonToRoot)
    if (!rootInsideCanon) return 'path_escape'
  }
  // 末组件为 symlink → 拒（写面防替换）
  if (existsSync(abs) && lstatSync(abs).isSymbolicLink()) return 'path_escape'
  return null
}

function segIncludesDotDot(rel: string): boolean {
  return rel.split(sep).includes('..') || rel.split('/').includes('..')
}

const fileSha = (abs: string): string => 'sha256:' + createHash('sha256').update(readFileSync(abs)).digest('hex')

/** memory 核（list/get 只读 + create/update/delete CAS 变更）。 */
export async function runMemory(
  args: { verb: 'list' | 'get' | 'create' | 'update' | 'delete'; scope: MemoryScope; path?: string; cwd?: string },
  deps: MemoryDeps = {},
): Promise<MemoryOutcome> {
  let root: string
  try {
    root = resolveScopeRoot(args.scope, args.cwd, deps)
  } catch (e) {
    return { ok: false, code: 'unavailable', message: (e as Error).message }
  }

  if (args.verb === 'list') {
    const items: MemoryItem[] = []
    const walk = (dir: string, rel: string) => {
      if (!existsSync(dir)) return
      for (const e of readdirSync(dir).sort()) {
        if (e.startsWith('.')) continue // 写锁目录/系统点文件不入册
        const fp = join(dir, e)
        const r = rel === '' ? e : rel + '/' + e
        let st: import('node:fs').Stats
        try {
          st = lstatSync(fp)
        } catch {
          continue
        }
        if (st.isSymbolicLink()) continue // symlink 项不入册（读面防逃逸投影）
        if (st.isDirectory()) walk(fp, r)
        else if (e.endsWith('.md')) {
          try {
            items.push({ path: r, revision: fileSha(fp) })
          } catch {
            // 不可读项跳过（诚实——不入册）
          }
        }
      }
    }
    walk(root, '')
    return { ok: true, receipt: { v: 1, items } }
  }

  // trust-gate（四轮 F1：授权先于一切目标态探测——validateMemoryRelPath 的
  // realpath/lstat 对未信任调用方=路径形状 oracle；与 pre-fast-path/锁内
  // 复核三重 belt&suspenders，读面廉价。变更族限定——list/get 读面不设门
  // 同 tasksWriteCore 先例）
  if (args.scope === 'project' && args.verb !== 'get') {
    const gate = checkTrustGate(args.cwd ?? process.cwd(), deps)
    if (gate !== null) return { ok: false, code: gate }
  }

  const rel = args.path ?? ''
  const invalid = validateMemoryRelPath(rel, root)
  if (invalid !== null) return { ok: false, code: invalid }
  const abs = resolve(root, rel)

  if (args.verb === 'get') {
    if (!existsSync(abs)) return { ok: false, code: 'not_found' }
    try {
      return { ok: true, receipt: { v: 1, path: rel, revision: fileSha(abs), scope: args.scope } }
    } catch (e) {
      return { ok: false, code: 'unavailable', message: (e as Error).message }
    }
  }

  // 变更族：stdin 严格 JSON
  let bodyText: string
  try {
    bodyText = deps.readStdin !== undefined ? await deps.readStdin() : await readStdinBounded()
  } catch (e) {
    return { ok: false, code: 'invalid_body', message: (e as Error).message }
  }
  if (Buffer.byteLength(bodyText, 'utf8') > MEMORY_STDIN_MAX_BYTES) {
    return { ok: false, code: 'invalid_body', message: 'stdin exceeds 256KiB' }
  }
  let body: { content?: unknown; expected_revision?: unknown; confirmed?: unknown }
  try {
    body = JSON.parse(bodyText)
  } catch {
    return { ok: false, code: 'invalid_body', message: 'stdin is not valid JSON' }
  }
  if (body.confirmed !== true) {
    return { ok: false, code: 'invalid_request', message: 'confirmed must be true' }
  }
  if (typeof body.expected_revision !== 'string' && body.expected_revision !== null) {
    return { ok: false, code: 'invalid_request', message: 'expected_revision must be string or null' }
  }

  // trust-gate（安全修形 F2'''+三轮 F2：先于一切目标态探测——create
  // fast-path 的 existsSync 对未信任调用方=文件存在性 oracle，须后置）；
  // user scope = 用户自身主目录数据不设门
  if (args.scope === 'project') {
    const gate = checkTrustGate(args.cwd ?? process.cwd(), deps)
    if (gate !== null) return { ok: false, code: gate }
  }

  if (args.verb === 'create') {
    // 裁定④双向判定（fast path）；竞态终判由 linkSync 原子执行（安全修形 F1）
    if (body.expected_revision !== null || existsSync(abs)) {
      return { ok: false, code: 'revision_conflict' }
    }
  }

  // create/update：content 必为 string + frontmatter 校验（validateMemoryFrontmatter⑨，锁外纯函数）
  if (args.verb !== 'delete') {
    if (typeof body.content !== 'string') {
      return { ok: false, code: 'invalid_body', message: 'content must be string' }
    }
    const fmErr = validateMemoryFrontmatter(body.content, abs)
    if (fmErr !== null) {
      return { ok: false, code: 'invalid_body', message: fmErr }
    }
  }

  if (args.verb === 'create') {
    // linkSync 原子 create-if-absent——no-overwrite，竞态败者 EEXIST→conflict
    try {
      mkdirSync(dirname(abs), { recursive: true, mode: 0o700 })
      const tmp = `${abs}.tmp.${process.pid}.${Date.now()}`
      try {
        writeFileSync(tmp, body.content as string, { mode: 0o600 })
        try {
          linkSync(tmp, abs)
        } catch (e) {
          if ((e as { code?: string }).code === 'EEXIST') {
            return { ok: false, code: 'revision_conflict' }
          }
          throw e
        }
        return { ok: true, receipt: { v: 1, path: rel, revision: fileSha(abs), scope: args.scope } }
      } finally {
        try {
          rmSync(tmp, { force: true })
        } catch {
          /* tmp 清理尽力而为 */
        }
      }
    } catch (e) {
      return { ok: false, code: 'unavailable', message: (e as Error).message }
    }
  }

  // update/delete：scope 根写锁内 CAS 复核（安全修形 F1——关小 check-then-act 窗）
  if (!acquireScopeLock(root)) {
    return { ok: false, code: 'unavailable', message: 'concurrent memory write in progress' }
  }
  try {
    // 临界区内复核（二轮 F3：update/delete 写锁内授权判定 fail-closed）
    if (args.scope === 'project') {
      const gate = checkTrustGate(args.cwd ?? process.cwd(), deps)
      if (gate !== null) return { ok: false, code: gate }
    }
    if (!existsSync(abs)) return { ok: false, code: 'not_found' }
    const current = fileSha(abs)
    if (body.expected_revision !== current) {
      return { ok: false, code: 'revision_conflict' }
    }
    if (args.verb === 'delete') {
      rmSync(abs)
      return { ok: true, receipt: { v: 1, path: rel, revision: 'sha256:' + '0'.repeat(64), scope: args.scope } }
    }
    mkdirSync(dirname(abs), { recursive: true, mode: 0o700 })
    const tmp = `${abs}.tmp.${process.pid}.${Date.now()}`
    try {
      writeFileSync(tmp, body.content as string, { mode: 0o600 })
      renameSync(tmp, abs) // 原子覆盖（CAS 已锁内复核）
    } finally {
      try {
        rmSync(tmp, { force: true })
      } catch {
        /* tmp 清理尽力而为 */
      }
    }
    return { ok: true, receipt: { v: 1, path: rel, revision: fileSha(abs), scope: args.scope } }
  } catch (e) {
    return { ok: false, code: 'unavailable', message: (e as Error).message }
  } finally {
    releaseScopeLock(root)
  }
}

/** stdin 有界读（≤256KiB / 5s EOF——CLI 出口接线，tests 注入替代）。 */
async function readStdinBounded(): Promise<string> {
  const chunks: Buffer[] = []
  let total = 0
  process.stdin.setEncoding('utf8')
  return await new Promise((resolveP, rejectP) => {
    const timer = setTimeout(() => {
      process.stdin.destroy()
      resolveP(Buffer.concat(chunks).toString('utf8')) // 5s EOF = 望短读（0.1.143 unref 先例同族）
    }, 5000)
    timer.unref?.()
    process.stdin.on('data', (c: string) => {
      total += Buffer.byteLength(c)
      if (total > MEMORY_STDIN_MAX_BYTES + 1) {
        clearTimeout(timer)
        process.stdin.destroy()
        rejectP(new Error('stdin exceeds 256KiB'))
        return
      }
      chunks.push(Buffer.from(c))
    })
    process.stdin.on('end', () => {
      clearTimeout(timer)
      resolveP(Buffer.concat(chunks).toString('utf8'))
    })
    process.stdin.on('error', err => {
      clearTimeout(timer)
      rejectP(err)
    })
  })
}

/** D6 出口（0=恰一行 JSON；2=argv 违规）。 */
export function reportMemoryOutcome(
  outcome: MemoryOutcome,
  io: { stdout(line: string): void; stderr(line: string): void },
): number {
  if (outcome.ok === true) {
    io.stdout(JSON.stringify(outcome.receipt))
    return 0
  }
  if (outcome.code === 'invalid_request') return 2
  io.stdout(JSON.stringify({ v: 1, error: outcome.code, ...(outcome.message !== undefined ? { message: outcome.message } : {}) }))
  return 0
}

/**
 * /webui 命令本体 — W-WEB-1 AC-T1（工单 AtlasWeb/docs/2026-12-06-wwb1-webui-ticket.md
 * v1.2 @efeb238，契约 §2 逐字对齐）。
 *
 * 行为：解析 storageDir（<configHome>/projects/<sanitizePath(cwd)>，≡ CLI 转录目录，
 * Web 列表 ≡ CLI 该项目会话）→ engineCli 冻结（realpathSync(resolve(cwd, argv[1]))
 * ∧ 常规文件 ∧ X_OK；不可解析 fail-closed，禁透传相对形——相对 cliPath 按 spawn
 * cwd=workspace 解析 = 工作区植入同名文件任意代码执行）→ atlasweb bin PATH/env
 * **单次解析双用**（--version 闸 ∥ spawn）→ 复用算法（顺序即规范）：
 *   bin → --version 数值元组 ≥0.1.12（禁字典序：0.1.9 vs 0.1.12 反转坑）→
 *   control.json（<storageDir>/.atlasweb/control.json；缺失/坏形/pid 死 → spawn；
 *   **v∉{0} → 不 spawn、零文件触碰、升级 hint**——spawn 写 control.json = 覆写，
 *   v1.2 勘正脱离 spawn 路径）→ 探活 GET /api/version ≤1.5s
 *   （判定 = 可达 ∧ status 401 ∧ body.error==='unauthorized'，防第三方裸 401 假活
 *   白送 controlToken）→ POST /auth/launch-token（头 x-atlasweb-control）→ openBrowser。
 *
 * spawn 面逐字契约：[bin, --port, 0|<n>, --scope, main=<storageDir>, --execution,
 * --workspace, main=<cwd>, --actor-id, <actorId>, --cli-path, <engineCli>,
 * --session-ttl-ms, 2592000000]；--readonly 在场 → 剥
 * --execution/--workspace/--actor-id/--cli-path。ready 线（一行 JSON
 * {ready, port, token, host}）≤15s，超时杀子。**ready 线 token 读即弃**（不落盘
 * 不回显）；launch token 一律经 control.json controlToken → POST mint 铸造。
 * host 以 detached+unref spawn —— TUI 退出不杀 web host（「Web UI 常驻」语义）。
 *
 * 裁定（本波 ledger 记录）：
 *   - env 覆盖名 = ATLAS_WEBUI_BIN（工单未钉名；对齐 ATLAS_ 单前缀命名规范）
 *   - control.json 缺 v 字段 = 坏形 → spawn 可覆写（v∉{0} 守卫针对「新版本格式」，
 *     无 v 的旧/异形文件不构成版本倒灌面）
 *   - 默认 actorId = 'user'（工单 §1 spawn argv 字面 <user>）
 */
import { spawn as nodeSpawn } from 'node:child_process'
import { access, readFile, realpath, stat } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { join, resolve } from 'node:path'
import type { LocalCommandCall } from '../../types/command.js'
import { openBrowser } from '../../utils/browser.js'
import { sanitizePath } from '../../utils/path.js'

// ── 契约常量 ─────────────────────────────────────────────────────────────────

/** 版本闸下限（数值元组比较；工单 §2 建议 3） */
const MIN_VERSION_TUPLE: readonly number[] = [0, 1, 12]
/** 探活/铸 token HTTP 超时（工单 §2：探活 ≤1.5s） */
const PROBE_TIMEOUT_MS = 1_500
/** ready 线等待上限（工单 §1：ready 线 ≤15s） */
const READY_TIMEOUT_MS = 15_000
/** --version 读取超时 */
const VERSION_TIMEOUT_MS = 5_000
/** spawn 后 control.json 轮询（host 启动写出面） */
const CONTROL_POLL_ATTEMPTS = 20
const CONTROL_POLL_MS = 100
/** 会话 TTL 逐字契约（30 天，毫秒） */
const SESSION_TTL_MS = '2592000000'
/** PATH 探测名（§0-8：已发布件 bin = atlasweb） */
const ATLASWEB_BIN_NAME = 'atlasweb'
/** env 覆盖名（裁定：工单未钉名，对齐 ATLAS_ 单前缀规范） */
export const ATLAS_WEBUI_BIN_ENV = 'ATLAS_WEBUI_BIN'

const USAGE = 'Usage: /webui [--readonly] [--port <n>] [--actor-id <id>]'

// ── seam 类型 ────────────────────────────────────────────────────────────────

export type WebuiSpawnHandle = {
  pid: number
  ready: Promise<{ port: number; host?: string }>
  kill: () => void
}

export type HttpJsonResult = { status: number; body: unknown }

export type WebuiDeps = {
  /** 会话项目 cwd（= 转录目录推导源，getOriginalCwd()） */
  cwd: string
  sessionId: string
  /** 引擎入口（process.argv[1]）；engineCli 冻结形解析源 */
  argv1: string | undefined
  projectsDir: string
  env: Record<string, string | undefined>
  readyTimeoutMs: number
  readTextFile(path: string): Promise<string | null>
  isPidAlive(pid: number): boolean
  httpJson(
    url: string,
    opts: { method: 'GET' | 'POST'; headers?: Record<string, string>; timeoutMs: number },
  ): Promise<HttpJsonResult>
  runVersion(bin: string): Promise<string>
  spawnHost(argv: string[]): WebuiSpawnHandle
  openBrowser(url: string): Promise<boolean>
  sleep(ms: number): Promise<void>
}

// ── 纯函数（单测八面直测） ───────────────────────────────────────────────────

/** semver 数值元组比较（禁字典序）。不可解析 = false（fail-closed）。 */
export function isVersionAtLeast(version: string, min: readonly number[]): boolean {
  const parts = version.trim().split('.')
  if (parts.length < min.length) return false
  const nums: number[] = []
  for (const p of parts) {
    const n = Number.parseInt(p, 10)
    if (!Number.isFinite(n)) return false
    nums.push(n)
  }
  for (let i = 0; i < min.length; i++) {
    const a = nums[i] ?? 0
    if (a > min[i]) return true
    if (a < min[i]) return false
  }
  return true
}

/**
 * engineCli 冻结形（工单 v1.1 必改 1）：realpath(resolve(cwd, argv[1]))
 * ∧ 常规文件 ∧ X_OK → 绝对路径。不可解析 fail-closed 抛错（禁透传相对形）。
 */
export async function resolveEngineCli(argv1: string | undefined, cwd: string): Promise<string> {
  const fail = (why: string): Error =>
    new Error(
      `/webui: engine CLI path could not be resolved (fail-closed): ${why}. ` +
        `Relative paths are never passed through to --cli-path (they would be ` +
        `resolved against the web-host workspace). argv[1]=${argv1 ?? '<undefined>'}`,
    )
  if (!argv1 || argv1.trim() === '') throw fail('argv[1] is empty')
  const absolute = resolve(cwd, argv1)
  let real: string
  try {
    real = await realpath(absolute)
  } catch {
    throw fail(`${absolute} does not exist (realpath failed)`)
  }
  let st: { isFile(): boolean }
  try {
    st = await stat(real)
  } catch {
    throw fail(`${real} is not statable`)
  }
  if (!st.isFile()) throw fail(`${real} is not a regular file`)
  try {
    await access(real, fsConstants.X_OK)
  } catch {
    throw fail(`${real} is not executable (X_OK failed)`)
  }
  return real
}

/** PATH 顺序扫描（首中即用）；isExecutable 注入便于单测。 */
export async function findBinInPath(
  name: string,
  pathEnv: string | undefined,
  isExecutable: (candidate: string) => Promise<boolean>,
): Promise<string | null> {
  if (!pathEnv) return null
  for (const dir of pathEnv.split(':')) {
    if (dir === '') continue
    const candidate = join(dir, name)
    if (await isExecutable(candidate)) return candidate
  }
  return null
}

async function isExecutablePath(candidate: string): Promise<boolean> {
  try {
    if (!(await stat(candidate)).isFile()) return false
    await access(candidate, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * atlasweb bin 解析（单次，双用）：env 覆盖优先，否则 PATH 扫描。
 * 返回 null = 缺席（调用方给安装 hint）。
 */
export async function resolveAtlaswebBin(
  env: Record<string, string | undefined>,
): Promise<string | null> {
  const override = env[ATLAS_WEBUI_BIN_ENV]
  if (override && override.trim() !== '') return override
  return findBinInPath(ATLASWEB_BIN_NAME, env.PATH, isExecutablePath)
}

export type ControlRead =
  | { kind: 'missing' }
  | { kind: 'malformed' }
  | { kind: 'unsupported'; v: unknown }
  | { kind: 'dead' }
  | {
      kind: 'ok'
      control: { v: number; port: number; controlToken: string; pid: number }
    }

/**
 * control.json 分类（复用算法分支判别）：
 *   缺文件 / 坏形（含 JSON 坏、缺字段、缺 v）/ pid 死 → 各自分支；
 *   v 在场且 ≠0 → unsupported（v1.2：脱离 spawn 路径，不覆写）。
 */
export function classifyControl(
  raw: string | null,
  isPidAlive: (pid: number) => boolean,
): ControlRead {
  if (raw == null) return { kind: 'missing' }
  let obj: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { kind: 'malformed' }
    }
    obj = parsed as Record<string, unknown>
  } catch {
    return { kind: 'malformed' }
  }
  if (!('v' in obj)) return { kind: 'malformed' }
  if (obj.v !== 0) return { kind: 'unsupported', v: obj.v }
  if (
    !Number.isInteger(obj.port) ||
    typeof obj.controlToken !== 'string' ||
    obj.controlToken === '' ||
    !Number.isInteger(obj.pid)
  ) {
    return { kind: 'malformed' }
  }
  const pid = obj.pid as number
  if (!isPidAlive(pid)) return { kind: 'dead' }
  return {
    kind: 'ok',
    control: {
      v: 0,
      port: obj.port as number,
      controlToken: obj.controlToken as string,
      pid,
    },
  }
}

/** spawn argv 逐字契约（§2）：--readonly 在场 → 剥执行面四旗。 */
export function buildSpawnArgv(opts: {
  bin: string
  cwd: string
  storageDir: string
  actorId: string
  engineCli: string
  readonly: boolean
  port: string
}): string[] {
  const argv = [opts.bin, '--port', opts.port, '--scope', `main=${opts.storageDir}`]
  if (!opts.readonly) {
    argv.push(
      '--execution',
      '--workspace',
      `main=${opts.cwd}`,
      '--actor-id',
      opts.actorId,
      '--cli-path',
      opts.engineCli,
    )
  }
  argv.push('--session-ttl-ms', SESSION_TTL_MS)
  return argv
}

/** 浏览器 URL 契约形（§2 逐字）。 */
export function buildWebuiUrl(port: number, token: string, sessionId: string): string {
  return `http://127.0.0.1:${port}/?token=${encodeURIComponent(token)}&session=${encodeURIComponent(sessionId)}`
}

// ── 复用 / spawn 流程 ────────────────────────────────────────────────────────

class ReadyTimeoutError extends Error {}

function text(value: string): { type: 'text'; value: string } {
  return { type: 'text', value }
}

function successMessage(port: number, sessionId: string, reused: boolean): string {
  const source = reused ? 'Reused running atlasweb host' : 'Started atlasweb host'
  return `${source}.\nAtlasWeb UI: http://127.0.0.1:${port} (session ${sessionId.slice(0, 8)})`
}

function installHint(): string {
  return 'npm i -g @atlaswork/atlasweb --registry https://registry.npmjs.org'
}

/**
 * 复用支：探活（401 ∧ body.error==='unauthorized' 才算 live）→ mint →
 * openBrowser。任一步不成 → null（调用方落 spawn）。
 */
async function tryReuse(
  deps: WebuiDeps,
  control: { port: number; controlToken: string },
): Promise<{ type: 'text'; value: string } | null> {
  let live = false
  try {
    const probe = await deps.httpJson(`http://127.0.0.1:${control.port}/api/version`, {
      method: 'GET',
      timeoutMs: PROBE_TIMEOUT_MS,
    })
    const body = probe.body
    live =
      probe.status === 401 &&
      typeof body === 'object' &&
      body !== null &&
      (body as Record<string, unknown>).error === 'unauthorized'
  } catch {
    return null
  }
  if (!live) return null
  try {
    const mint = await deps.httpJson(
      `http://127.0.0.1:${control.port}/auth/launch-token`,
      {
        method: 'POST',
        headers: { 'x-atlasweb-control': control.controlToken },
        timeoutMs: PROBE_TIMEOUT_MS,
      },
    )
    const token =
      typeof mint.body === 'object' && mint.body !== null
        ? (mint.body as Record<string, unknown>).token
        : undefined
    if (mint.status !== 200 || typeof token !== 'string' || token === '') return null
    const url = buildWebuiUrl(control.port, token, deps.sessionId)
    await deps.openBrowser(url)
    return text(successMessage(control.port, deps.sessionId, true))
  } catch {
    return null
  }
}

async function mintFromControl(
  deps: WebuiDeps,
  control: { port: number; controlToken: string },
): Promise<string | null> {
  try {
    const mint = await deps.httpJson(
      `http://127.0.0.1:${control.port}/auth/launch-token`,
      {
        method: 'POST',
        headers: { 'x-atlasweb-control': control.controlToken },
        timeoutMs: PROBE_TIMEOUT_MS,
      },
    )
    const token =
      typeof mint.body === 'object' && mint.body !== null
        ? (mint.body as Record<string, unknown>).token
        : undefined
    if (mint.status === 200 && typeof token === 'string' && token !== '') return token
    return null
  } catch {
    return null
  }
}

async function spawnFlow(
  deps: WebuiDeps,
  opts: { bin: string; readonly: boolean; port: string; actorId?: string },
  storageDir: string,
  controlPath: string,
): Promise<{ type: 'text'; value: string }> {
  // engineCli 冻结（fail-closed 明示；--readonly 剥旗面不需要）
  let engineCli = ''
  if (!opts.readonly) {
    try {
      engineCli = await resolveEngineCli(deps.argv1, deps.cwd)
    } catch (e) {
      return text(e instanceof Error ? e.message : String(e))
    }
  }
  const argv = buildSpawnArgv({
    bin: opts.bin,
    cwd: deps.cwd,
    storageDir,
    actorId: opts.actorId ?? 'user',
    engineCli,
    readonly: opts.readonly,
    port: opts.port,
  })
  let handle: WebuiSpawnHandle
  try {
    handle = deps.spawnHost(argv)
  } catch (e) {
    return text(`/webui: failed to spawn atlasweb host: ${e instanceof Error ? e.message : String(e)}`)
  }
  // ready 线 ≤ readyTimeoutMs，超时杀子
  try {
    const readyInfo = await Promise.race([
      handle.ready,
      deps.sleep(deps.readyTimeoutMs).then(() => {
        throw new ReadyTimeoutError()
      }),
    ])
    // mint：新 host 写出的 control.json（轮询有界）；ready 线 token 已弃
    for (let i = 0; i < CONTROL_POLL_ATTEMPTS; i++) {
      const c = classifyControl(await deps.readTextFile(controlPath), deps.isPidAlive)
      if (c.kind === 'ok') {
        const token = await mintFromControl(deps, c.control)
        if (token) {
          const url = buildWebuiUrl(readyInfo.port, token, deps.sessionId)
          await deps.openBrowser(url)
          return text(successMessage(readyInfo.port, deps.sessionId, false))
        }
      }
      await deps.sleep(CONTROL_POLL_MS)
    }
    return text(
      `/webui: atlasweb host is running on port ${readyInfo.port} but no launch token ` +
        `could be minted (control.json absent or mint refused). The web UI was not opened.`,
    )
  } catch (e) {
    handle.kill()
    if (e instanceof ReadyTimeoutError) {
      return text(
        `/webui: atlasweb host did not become ready within ${deps.readyTimeoutMs}ms (timed out); child process killed.`,
      )
    }
    return text(`/webui: atlasweb host failed to start: ${e instanceof Error ? e.message : String(e)}`)
  }
}

/**
 * /webui 主流程（契约顺序即规范）。返回 local 命令文本结果；错误面 fail-closed
 * 明示（缺席 → 安装 hint；版本低 → 升级 hint；v∉{0} → 不复用不覆写 + 升级 hint）。
 */
export async function runWebui(
  args: string,
  deps: WebuiDeps,
): Promise<{ type: 'text'; value: string }> {
  // ① 参数面
  const tokens = (args ?? '').trim().split(/\s+/).filter(Boolean)
  let readonly = false
  let port = '0'
  let actorId: string | undefined
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === '--readonly') {
      readonly = true
    } else if (t === '--port') {
      const v = tokens[++i]
      if (!v || !/^\d+$/.test(v)) return text(`${USAGE}\n--port expects a number`)
      port = v
    } else if (t === '--actor-id') {
      const v = tokens[++i]
      if (!v) return text(`${USAGE}\n--actor-id expects a value`)
      actorId = v
    } else {
      return text(`${USAGE}\nUnknown argument: ${t}`)
    }
  }

  const storageDir = join(deps.projectsDir, sanitizePath(deps.cwd))
  const controlPath = join(storageDir, '.atlasweb', 'control.json')

  // ② atlasweb bin 单次解析双用
  const bin = await resolveAtlaswebBin(deps.env)
  if (!bin) {
    return text(
      `/webui: the atlasweb CLI was not found on PATH.\nInstall it with:\n  ${installHint()}\n${USAGE}`,
    )
  }

  // ③ 版本闸（数值元组 ≥0.1.12；spawn 前与复用前同核）
  let version = ''
  try {
    version = (await deps.runVersion(bin)).trim()
  } catch (e) {
    return text(`/webui: failed to read atlasweb version: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!isVersionAtLeast(version, MIN_VERSION_TUPLE)) {
    return text(
      `/webui: atlasweb >= 0.1.12 is required (found ${version || '<unreadable>'}).\nUpgrade with:\n  ${installHint()}`,
    )
  }

  // ④ control 复用（v∉{0}：不 spawn、零文件触碰、升级 hint——v1.2 勘正）
  const control = classifyControl(await deps.readTextFile(controlPath), deps.isPidAlive)
  if (control.kind === 'unsupported') {
    return text(
      `/webui: existing control file at ${controlPath} has unsupported format version ` +
        `${String(control.v)} (expected 0). Not reusing it and not overwriting it.\n` +
        `Upgrade AtlasWeb with:\n  ${installHint()}`,
    )
  }
  if (control.kind === 'ok') {
    const reused = await tryReuse(deps, control.control)
    if (reused) return reused
  }

  // ⑤ spawn（missing/malformed/dead/探活假活/mint 失败 全部落此）
  return spawnFlow(deps, { bin, readonly, port, actorId }, storageDir, controlPath)
}

// ── 默认 deps（真实实现） ────────────────────────────────────────────────────

function isPidAliveReal(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

async function httpJsonReal(
  url: string,
  opts: { method: 'GET' | 'POST'; headers?: Record<string, string>; timeoutMs: number },
): Promise<HttpJsonResult> {
  const res = await fetch(url, {
    method: opts.method,
    headers: opts.headers,
    signal: AbortSignal.timeout(opts.timeoutMs),
  })
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  return { status: res.status, body }
}

async function runVersionReal(bin: string): Promise<string> {
  const { promisify } = await import('node:util')
  const execFileP = promisify(
    (await import('node:child_process')).execFile,
  )
  const { stdout } = await execFileP(bin, ['--version'], { timeout: VERSION_TIMEOUT_MS })
  return stdout
}

/**
 * 真 spawn：detached（「Web UI 常驻」——TUI 退出不杀 host）+ stdout ready 线解析。
 * ready 线一行 JSON {ready, port, token, host}；**token 字段读即弃**（不落盘不回显，
 * launch token 一律走 control.json → mint 面）。
 */
function spawnHostReal(argv: string[]): WebuiSpawnHandle {
  const child = nodeSpawn(argv[0]!, argv.slice(1), {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stderrTail = ''
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-400)
  })
  const ready = new Promise<{ port: number; host?: string }>((resolveReady, rejectReady) => {
    let buffer = ''
    let settled = false
    child.stdout?.on('data', (chunk: Buffer) => {
      if (settled) return
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed === '') continue
        try {
          const obj = JSON.parse(trimmed) as Record<string, unknown>
          if (obj.ready === true && Number.isInteger(obj.port)) {
            settled = true
            // 释放管道：host 常驻不依赖本进程
            child.stdout?.destroy()
            child.unref()
            resolveReady({ port: obj.port as number, host: obj.host as string | undefined })
            return
          }
        } catch {
          // 非 JSON 行（日志等）忽略
        }
      }
    })
    child.on('error', err => {
      if (!settled) {
        settled = true
        rejectReady(err)
      }
    })
    child.on('exit', (code, signal) => {
      if (!settled) {
        settled = true
        rejectReady(
          new Error(
            `atlasweb exited (code=${code ?? 'null'}${signal ? ` signal=${signal}` : ''})${stderrTail ? `: ${stderrTail}` : ''}`,
          ),
        )
      }
    })
  })
  return {
    pid: child.pid ?? -1,
    ready,
    kill: () => {
      try {
        child.kill('SIGTERM')
      } catch {
        // 已退出
      }
    },
  }
}

/**
 * 真实 deps 组装（命令 call 用；测试全量注入 overrides，不经过此面）。
 * bootstrap/sessionStorage 图大，惰性动态 import，避免纯函数单测路径强拉。
 */
export async function defaultWebuiDeps(): Promise<WebuiDeps> {
  const [{ getOriginalCwd, getSessionId }, { getProjectsDir }] = await Promise.all([
    import('src/bootstrap'),
    import('../../utils/sessionStorage.js'),
  ])
  return {
    cwd: getOriginalCwd(),
    sessionId: getSessionId(),
    argv1: process.argv[1],
    projectsDir: getProjectsDir(),
    env: process.env,
    readyTimeoutMs: READY_TIMEOUT_MS,
    readTextFile: async path => {
      try {
        return await readFile(path, 'utf8')
      } catch {
        return null
      }
    },
    isPidAlive: isPidAliveReal,
    httpJson: httpJsonReal,
    runVersion: runVersionReal,
    spawnHost: spawnHostReal,
    openBrowser,
    sleep: ms => new Promise<void>(r => setTimeout(r, ms)),
  }
}

// ── 命令 call（index.ts load() 懒加载入口） ──────────────────────────────────

export const call: LocalCommandCall = async (args, _context) => {
  try {
    return await runWebui(args ?? '', await defaultWebuiDeps())
  } catch (e) {
    return text(`/webui failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

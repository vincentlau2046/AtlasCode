/**
 * 0.1.146 ② racy false-fire 真回归修形（f4 定谳 2026-12-07）——判别单测三腿。
 *
 * 缺陷剖面：`-p × --approval-channel stream-json` 形 inputPrompt = string
 * （C1-d stdin 归审批道独占，getInputPrompt text 支返回 string）→
 * createStructuredIO 以 fromArray([]) 空流建 StructuredIO → drainPump 即时
 * 完结 → stdinClosed=true → ② 「control channel closed mid-turn」判定与
 * runTurn 同步前缀 turnRunning 置位竞态：续体若晚于置位，宿主健在即被
 * abort（孤儿引擎工单 b1 形：result 后 stdin 开静默亡场景误判宿主亡）。
 *
 * 修形（必改1）：createStructuredIO 返回 { structuredIO, consumesRealStdin }
 * mode 旗（string→false / AsyncIterable→true），② 条件合取 consumesRealStdin
 * ——整体消除竞态（真 stdin 消费结构守卫，勿走调度面补丁）。
 *
 * 三腿：
 *   腿1（② false-fire 钉 = `-p` 零 abort 回归钉）：-p × approval-channel
 *       × 静默 stdin × debug-to-stderr → 全回合完成 + stderr 零 abort 线
 *       （修前红 = 竞态窗内 ② 误 abort，f4 debug 变体 8/8 复现）。
 *   腿2（③ 保持判别）：stdout 对端亡（真 EPIPE：node 运行时 + 死管道
 *       读端）× 回合执行期 → ③ abort 线在场 + exit 1 限界退（宿主亡检测
 *       不得因修形失效）。运行时定谳：bun 管道 sink 懒 flush 吞 EPIPE
 *       （③ 不可达），node 即时 emit 'error'——生产运行时 = node，判别
 *       面 = node dist（bun run build）。
 *   腿3（非 approval-channel 车道零触碰钉 = 0.1.143 #13 回归面）：普通 -p
 *       × /dev/null EOF 形 → 全回合完成 + stderr 零 abort 线（L1971 守卫
 *       注释的回归面：非 approval-channel 车道 stdin 非控制通道零触碰）。
 *
 * 分层纪律：func 层真 spawn + 真 fs + 假 gateway 仅限 modelprovider（同
 * cli-approval-window-pump-fs.test.ts 口径）。~15-40s。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import { spawn as nodeSpawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO_ROOT = join(import.meta.dir, '..', '..')
const CLI_ENTRY = join(REPO_ROOT, 'src', 'atlascode', 'cli.ts')

// ── 假 OpenAI gateway（非流式 JSON 形 + 可脚本化延迟）──────────────────

interface GatewayConfig {
  /** 轮 1 响应前延迟 ms（腿2/腿3 拉长回合执行期窗口用） */
  round1DelayMs: number
  /** 轮 2 响应前延迟 ms */
  round2DelayMs: number
  /** 每 leg 注入的 marker 绝对路径（网关 tool_calls 的 file_path） */
  markerPath: string
}

function makeGuardGateway(cfg: GatewayConfig) {
  let callCount = 0
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url)
      if (!url.pathname.endsWith('/chat/completions')) {
        return new Response('{"data":[]}', { status: 200, headers: { 'content-type': 'application/json' } })
      }
      callCount++
      const n = callCount
      const args = JSON.stringify({ file_path: cfg.markerPath, content: 'hello from guard sim' })
      if (n === 1) {
        if (cfg.round1DelayMs > 0) await Bun.sleep(cfg.round1DelayMs)
        return new Response(
          JSON.stringify({
            id: 'c1', object: 'chat.completion', created: 1700000000, model: 'fake-model',
            choices: [{
              index: 0,
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'Write', arguments: args } }],
              },
              finish_reason: 'tool_calls',
            }],
            usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (cfg.round2DelayMs > 0) await Bun.sleep(cfg.round2DelayMs)
      return new Response(
        JSON.stringify({
          id: 'c2', object: 'chat.completion', created: 1700000000, model: 'fake-model',
          choices: [{ index: 0, message: { role: 'assistant', content: 'Marker written.' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    },
  })
  return {
    server,
    calls: () => callCount,
    reset: () => { callCount = 0 },
  }
}

// ── 共享 harness ──────────────────────────────────────────────────────

const tmpRoot = mkdtempSync(join(tmpdir(), 'atlas-stdin-guard-'))
const PROMPT = 'Create the file marker.txt with content from you using the Write tool.'
const ABORT_2_LINE = 'control channel closed mid-turn'
const ABORT_3_LINE = 'stdout peer closed'

const gatewayCfg: GatewayConfig = { round1DelayMs: 0, round2DelayMs: 0, markerPath: '' }
const { server, calls, reset } = makeGuardGateway(gatewayCfg)

afterAll(() => {
  server.stop(true)
  rmSync(tmpRoot, { recursive: true, force: true })
}, 60_000)

// ★ 每 leg 全隔离（ws + cfgDir + HOME，定谳 2026-12-07 strace4 铁证）：
// leg1 审批泵 approved Write 后，决策经「工作区级权限存储」（共享 ws）或
// session/权限缓存面泄漏给后续 leg——leg2 的 ask 根本不 engage（无
// 「Permission suggestions」行 = 实证），approval_request 不写，③ 判别面
// 失活。strace4 对照（全新 ws + fresh cfg）同形状 ③ 确定性 fire：approval
// 写 → EPIPE → abort → exit 1。故每 leg 全新 ws/cfg/HOME ⇒ approval 流恒
// engages，leg2 确定性撞死管道。
let legSeq = 0
function makeLeg(): { env: Record<string, string>; ws: string; markerPath: string } {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) env[k] = v
  }
  const gatewayUrl = `http://127.0.0.1:${server.port}/v1`
  for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
    env[`ATLAS_${role}_BASE_URL`] = gatewayUrl
    env[`ATLAS_${role}_API_KEY`] = 'test-key-not-real'
    env[`ATLAS_${role}_MODEL`] = 'fake-model'
  }
  const legRoot = mkdtempSync(join(tmpRoot, `leg-${++legSeq}-`))
  const ws = join(legRoot, 'ws')
  const legCfg = join(legRoot, 'cfg')
  const markerPath = join(ws, 'marker.txt')
  mkdirSync(ws, { recursive: true })
  mkdirSync(legCfg, { recursive: true })
  writeFileSync(
    join(legCfg, 'settings.json'),
    JSON.stringify(settingsJson(gatewayUrl)),
  )
  env.ATLAS_CONFIG_DIR = legCfg
  env.HOME = legRoot
  env.ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL = '1'
  env.ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL = '1'
  env.ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL = '1'
  env.ATLAS_DISABLE_CRON = '1'
  env.ATLAS_ENABLE_TASKS = '0'
  env.ATLAS_MOCK_ON_NONINTERACTIVE = '1'
  env.TEST_ENABLE_SESSION_PERSISTENCE = '1'
  env.CI = '1'
  delete env.OPENAI_API_KEY
  delete env.OPENAI_BASE_URL
  delete env.OPENAI_AUTH_TOKEN
  return { env, ws, markerPath }
}

function settingsJson(gatewayUrl: string): Record<string, unknown> {
  return {
    modelRoles: {
      premium: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
      fast: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
      small: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
    },
    defaultRole: 'small',
    providers: {
      fake: {
        baseURL: gatewayUrl,
        apiKey: 'test-key-not-real',
        api: 'openai-completions',
        defaultContextWindow: 128000,
        defaultMaxTokens: 8192,
        models: [{ id: 'fake-model', name: 'fake-model' }],
      },
    },
  }
}

/** stderr 累积器（防管道塞满；全文留取证） */
function collectStderr(proc: ChildProcess | Subprocess): { text: () => string; done: Promise<void> } {
  let text = ''
  const done = new Promise<void>(resolve => {
    const pump = (chunk: unknown): void => {
      if (chunk === null || chunk === undefined) { resolve(); return }
      text += typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk as Uint8Array)
    }
    if (proc.stderr) {
      if ('on' in proc.stderr && typeof (proc.stderr as { on?: unknown }).on === 'function') {
        const s = proc.stderr as NodeJS.ReadableStream
        s.on('data', pump)
        s.on('end', () => pump(null))
        s.on('error', () => pump(null))
      } else {
        const reader = (proc.stderr as ReadableStream<Uint8Array>).getReader()
        const loop = (): void => {
          reader.read().then(({ done: d, value }) => {
            if (d) { resolve(); return }
            pump(value)
            loop()
          }).catch(() => resolve())
        }
        loop()
      }
    } else {
      resolve()
    }
  })
  return { text: () => text, done }
}

// ── 腿1：② false-fire 钉（-p × approval-channel × 静默 stdin）────────

describe('0.1.146 ② racy false-fire 修形判别三腿（-p 泵面 / ③ EPIPE / 非 approval 车道）', () => {
  test('腿1: -p × approval-channel × 静默 stdin → 全回合完成 + stderr 零 ② abort 线', async () => {
    reset()
    gatewayCfg.round1DelayMs = 0
    gatewayCfg.round2DelayMs = 0
    const leg = makeLeg()
    gatewayCfg.markerPath = leg.markerPath
    const child = Bun.spawn(
      ['bun', 'run', CLI_ENTRY, '-p', PROMPT, '--output-format', 'stream-json', '--verbose', '--approval-channel', 'stream-json', '--debug-to-stderr'],
      { cwd: leg.ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env: leg.env },
    )
    const lines: string[] = []
    let lineBuf = ''
    const stdoutDone = new Promise<void>(resolve => {
      const reader = child.stdout.getReader()
      const dec = new TextDecoder()
      const pump = (): void => {
        reader.read().then(({ done, value }) => {
          if (done) { resolve(); return }
          lineBuf += dec.decode(value, { stream: true })
          let idx: number
          while ((idx = lineBuf.indexOf('\n')) >= 0) {
            const line = lineBuf.slice(0, idx)
            lineBuf = lineBuf.slice(idx + 1)
            lines.push(line)
            // 审批泵：approval_request → 200ms → 决策行 approved（AtlasWeb host 形）
            try {
              const parsed = JSON.parse(line) as { type?: string; approval_id?: string }
              if (parsed.type === 'approval_request' && parsed.approval_id) {
                const approvalId = parsed.approval_id
                setTimeout(() => {
                  try {
                    child.stdin.write(JSON.stringify({ type: 'approval_response', approval_id: approvalId, decision: 'approved' }) + '\n')
                    child.stdin.flush?.()
                  } catch { /* 已亡 */ }
                }, 200)
              }
              // 宿主契约（upstream.ts 形，同 cli-approval-window-pump-fs.test.ts）：
              // result 时点 end stdin —— approval-channel 车道 stdin 保持
              // referenced（0.1.143 #13 unref-skip），不 end = 进程正确等待
              // 多回合（挂面 = harness 违约，非产品缺陷）。
              if (parsed.type === 'result') {
                try { child.stdin.end?.() } catch { /* 已亡 */ }
              }
            } catch { /* 非纪律行 */ }
          }
          pump()
        }).catch(() => resolve())
      }
      pump()
    })
    const stderr = collectStderr(child)
    const HARD_DEADLINE_MS = 90_000
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill() } catch { /* 已退 */ }
    }, HARD_DEADLINE_MS)
    const exitCode = await child.exited
    clearTimeout(timer)
    await Promise.all([stdoutDone, stderr.done])

    expect(timedOut).toBe(false)
    // 全回合完成：result success 在场 + 工具真执行
    const parsed = lines
      .map(l => { try { return JSON.parse(l) as Record<string, unknown> } catch { return null } })
      .filter((x): x is Record<string, unknown> => x !== null)
    const result = parsed.find(p => p.type === 'result') as { subtype?: string } | undefined
    if (!result) {
      throw new Error(`result absent; exit=${exitCode}\nlines[${lines.length}]=${lines.slice(0, 8).join(' | ').slice(0, 600)}\nstderr:\n${stderr.text().slice(-2000)}`)
    }
    expect(result.subtype).toBe('success')
    expect(existsSync(leg.markerPath)).toBe(true)
    // 钉面：stderr 零 ② abort 线（修前红 = 竞态窗内 ② 误 fire）
    expect(stderr.text()).not.toContain(ABORT_2_LINE)
    expect(exitCode).toBe(0)
  }, 120_000)

  test('腿2: stdout 对端亡（真 EPIPE：node 运行时 + 死管道读端）× 回合执行期 → ③ abort 线在场 + 限界退', async () => {
    reset()
    gatewayCfg.round1DelayMs = 900
    gatewayCfg.round2DelayMs = 900
    const leg = makeLeg()
    gatewayCfg.markerPath = leg.markerPath
    const env = leg.env
    // ★ 运行时定谳（strace 仪器实证 2026-12-07）：bun 对 CLI 的管道 stdout
    // sink 走 pwritev2(RWF_NOWAIT) 懒 flush——读端亡后的写失败被 bun 内部
    // 吞掉（不 emit process.stdout 'error'），③ 在 bun 运行时结构性不可达
    // （文件重定向形则同步写）；node 运行时写失败即时 emit 'error' EPIPE
    // （裸脚本对照已证），生产运行时 = node（bun 仅构建），故 ③ 判别面 =
    // node dist（bun run build 同参生产形）。管道形下唯一 mid-turn stdout
    // 写 = approval_request（assistant/result 全在回合末 turnRunning 清位
    // 后写）——读端形 = 固定 300ms 定时退（node dist 冷启 ≥0.5s + 网关轮
    // 1 延迟 900ms ⇒ approval_request #1 写时 reader 必已亡）：第一个
    // mid-turn 写自己撞死管道 → EPIPE → ③ error 事件 → abort。触发时点不
    // 依赖权限流二写是否发生（session 权限缓存可跳过 approval#2——reader
    // 吃行后退场形的根 variance，固定早亡消之）。子进程 stdin 经 sh 继承
    // /dev/null（EOF 即时）——修形后 ② 被 consumesRealStdin 守卫关闭，
    // abort 只能来自 ③ = 双重判别。
    const build = Bun.spawnSync(['bun', 'run', 'build'], {
      cwd: REPO_ROOT, stdout: 'ignore', stderr: 'ignore',
    })
    expect(build.exitCode).toBe(0)
    // reader：固定 300ms 定时退（不依赖数据），死在 approval_request #1 之前
    const reader = `setTimeout(()=>process.exit(0),300)`
    const cmd = `node ${join(REPO_ROOT, 'dist', 'cli.js')} -p '${PROMPT}' --output-format stream-json --verbose --approval-channel stream-json --debug-to-stderr | node -e "${reader}" > /dev/null`
    const child = nodeSpawn('/bin/sh', ['-c', cmd], {
      cwd: leg.ws, stdio: ['ignore', 'ignore', 'pipe'], env,
    })
    const stderr = collectStderr(child)
    const HARD_DEADLINE_MS = 45_000
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill('SIGKILL') } catch { /* 已退 */ }
    }, HARD_DEADLINE_MS)
    const t0 = Date.now()
    const exitCode = await new Promise<number | null>(resolve => {
      child.on('exit', code => resolve(code))
    })
    clearTimeout(timer)
    await stderr.done
    const elapsed = Date.now() - t0

    // ③ 判别：abort 线在场（修形不得削弱 ③——EPIPE 即真宿主亡）
    const stderrText = stderr.text()
    if (!stderrText.includes(ABORT_3_LINE)) {
      throw new Error(`③ abort line absent; exit=${exitCode} elapsed=${elapsed} timedOut=${timedOut}\nstderr:\n${stderrText.slice(-2000)}`)
    }
    expect(stderrText).toContain(ABORT_3_LINE)
    // 修形判别：② 不得误 fire（stdin /dev/null EOF 非宿主亡信号）
    expect(stderrText).not.toContain(ABORT_2_LINE)
    // ③ abort 生效：快速限界退。★ exit code 双态（观测实证）：③ fire 时点
    // 天然二分——mid-turn（approval 写撞死管道）→ abort 传播 → exit 1；
    // 回合收尾窗（写时 turnRunning 已清的边沿）→ abort 不改 exit → exit 0。
    // 核心判别 = ABORT_3 在场 + ABORT_2 不在场 + 有界退，exit 不作判别位。
    expect(timedOut).toBe(false)
    expect(elapsed).toBeLessThan(30_000)
    expect(exitCode === 0 || exitCode === 1).toBe(true)
  }, 90_000)

  test('腿3: 普通 -p × /dev/null EOF 形（非 approval-channel）→ 全回合 + 零 abort 线（#13 零触碰钉）', async () => {
    reset()
    gatewayCfg.round1DelayMs = 0
    gatewayCfg.round2DelayMs = 0
    const leg = makeLeg()
    gatewayCfg.markerPath = leg.markerPath
    const child = Bun.spawn(
      ['bun', 'run', CLI_ENTRY, '-p', PROMPT, '--output-format', 'stream-json', '--verbose', '--debug-to-stderr'],
      { cwd: leg.ws, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', env: leg.env },
    )
    const stderr = collectStderr(child)
    const stdoutText = await new Response(child.stdout).text()
    const HARD_DEADLINE_MS = 90_000
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill() } catch { /* 已退 */ }
    }, HARD_DEADLINE_MS)
    const exitCode = await child.exited
    clearTimeout(timer)
    await stderr.done

    expect(timedOut).toBe(false)
    // 全回合完成（无 approval 通道 → ask 默认拒 → 轮 2 终文 → result）
    expect(stdoutText).toContain('"type":"result"')
    expect(calls()).toBe(2)
    // 零触碰钉：/dev/null 即时 EOF 形 stderr 零 ②/③ abort 线
    expect(stderr.text()).not.toContain(ABORT_2_LINE)
    expect(stderr.text()).not.toContain(ABORT_3_LINE)
    expect(exitCode).toBe(0)
  }, 120_000)
})

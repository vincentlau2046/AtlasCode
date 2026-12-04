/**
 * 0.1.143 审批待决窗 unref 空窗热修（跨仓工单 docs/2026-12-04-carrier-approval-window-hotfix-wave.md
 * @4bf21ded §1-2 RED 锚）——泵仿真腿（真 CLI spawn 全栈）。
 *
 * 缺陷剖面（AtlasWeb host 实证五重证据链 + F4 独立点核）：host 依 C1-d
 * pending-gated 契约静默 stdin spawn（`atlas -p … --approval-channel
 * stream-json`，决策行仅待决窗写入）→ open-but-silent ≠ 已闭 → dispatch.ts
 * getInputPrompt 3s 探针每 turn 必超时 → #13 pause+unref 必落 → 审批待决窗
 * （LLM socket 已闭、工具待批）事件循环零引用瞬间 → 进程静默 exit 0 →
 * 决策行永不生效、工具不执行、assistant 回合不落盘、host 见 close=0 误判
 * completed。
 *
 * 本测 = 仓内泵仿真：真 spawn `src/atlascode/cli.ts`（bin 同源），假 OpenAI
 * gateway（Bun.serve SSE，脚本化 2 步：轮 1 Write tool_calls → 轮 2 终文），
 * stdin 三 pipe 静默（AtlasWeb upstream.ts 形），approval_request 后 200ms
 * 写决策行 approved。断言五链：① approval_request 在场 ② 进程存活跨待决窗
 * （result success 在场——修前红 = pending 窗 exit 0 无 result）③ 决策生效
 * （marker 文件真落盘 = 工具执行）④ assistant 终回合落盘（transcript jsonl）
 * ⑤ exit code 0 于 result 之后。
 *
 * 已知行为账（工单 §1-3 预登记，非回归）：修后直跑 CLI 诊断形
 * `stream-json × stdin EOF` 恢复 0.1.135 前悬挂——本测不覆盖该形（静默
 * open-pipe ≠ EOF）。
 *
 * 分层纪律：func 层真 spawn + 真 fs（mkdtemp workspace + ATLAS_CONFIG_DIR
 * tmp 隔离）+ 假 gateway 仅限 modelprovider（H6 同 gelu probe 口径——
 * loop/pipeline/权限门/审批通道全真）。~25-40s（两次 LLM 往返 + 3s 探针）。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import { mkdtempSync, rmSync, existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO_ROOT = join(import.meta.dir, '..', '..')
const CLI_ENTRY = join(REPO_ROOT, 'src', 'atlascode', 'cli.ts')

// ── 假 OpenAI gateway（SSE streaming，脚本化 2 步）─────────────────────

function sse(events: unknown[]): Response {
  const body =
    events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n'
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  })
}

function chunk(delta: Record<string, unknown>, finish: string | null, id: string): unknown {
  return {
    id,
    object: 'chat.completion.chunk',
    created: 1700000000,
    model: 'fake-model',
    choices: [{ index: 0, delta, finish_reason: finish }],
  }
}

function usageChunk(id: string): unknown {
  return {
    id,
    object: 'chat.completion.chunk',
    created: 1700000000,
    model: 'fake-model',
    choices: [],
    usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
  }
}

/**
 * 轮 1：Write tool_calls（marker.txt）；轮 2：终文。
 *
 * 响应形按请求体 `stream` flag 协商（0.1.143 根因定谳：headless 车道
 * print.ts loopDeps 无 emit → loop.ts onStreamDelta undefined → 非流式臂
 * stream:false；openai-node 7.21 非流式对 text/event-stream 响应
 * response.text() 原样返回 → SSE-only 网关必产空响应 placeholder）。
 * stream:false（headless 实际车道）→ JSON chat.completion 对象；
 * stream:true → SSE 腿保留（兼容形，防车道翻转后 RED 锚失真）。
 */
function makeFakeGateway(markerPath: string): { server: ReturnType<typeof Bun.serve>; calls: () => number } {
  let callCount = 0
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url)
      if (!url.pathname.endsWith('/chat/completions')) {
        return new Response('{"data":[]}', { status: 200, headers: { 'content-type': 'application/json' } })
      }
      let body: { stream?: boolean } = {}
      try { body = (await req.json()) as { stream?: boolean } } catch { /* 容错空体 */ }
      callCount++
      const args = JSON.stringify({ file_path: markerPath, content: 'hello from pump sim' })
      if (body.stream === true) {
        if (callCount === 1) {
          return sse([
            chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call-1', type: 'function', function: { name: 'Write', arguments: '' } }] }, null, 'c1'),
            chunk({ tool_calls: [{ index: 0, function: { arguments: args } }] }, null, 'c1'),
            chunk({}, 'tool_calls', 'c1'),
            usageChunk('c1'),
          ])
        }
        return sse([
          chunk({ role: 'assistant', content: 'Marker written.' }, null, 'c2'),
          chunk({}, 'stop', 'c2'),
          usageChunk('c2'),
        ])
      }
      // 非流式 JSON 形（headless 恒走此支）
      if (callCount === 1) {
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
  return { server, calls: () => callCount }
}

// ── 泵仿真 runner ──────────────────────────────────────────────────────

interface PumpOutcome {
  lines: string[]
  exitCode: number | null
  timedOut: boolean
  decisionWriteFailed: boolean
  /** result 行时点 → 进程退出的滞后 ms（null = result 未达）；工单 §1-2(ii) 出口断言原料 */
  exitLagMs: number | null
  stderrTail: string[]
}

async function runPumpSimulation(ws: string, cfgDir: string, gatewayUrl: string): Promise<PumpOutcome> {
  // settings.json = 池臂唯一解析源（resolveModel 只认 settings providers 表；
  // env ATLAS_{ROLE}_MODEL 仅 normalizeRef 后仍须命中 providers 表才能 resolve
  // —— 0.1.123 池臂根修链。cfgDir 经 ATLAS_CONFIG_DIR 隔离，settings 写此）
  writeFileSync(
    join(cfgDir, 'settings.json'),
    JSON.stringify({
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
    }),
  )

  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) env[k] = v
  }
  // 模型车道：三角色全指假 gateway（roles.ts env 链 = ATLAS_{ROLE}_*）
  for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
    env[`ATLAS_${role}_BASE_URL`] = gatewayUrl
    env[`ATLAS_${role}_API_KEY`] = 'test-key-not-real'
    env[`ATLAS_${role}_MODEL`] = 'fake-model'
  }
  // 隔离 + 防外联/防弹窗
  env.ATLAS_CONFIG_DIR = cfgDir
  env.HOME = tmpdir()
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

  const child = Bun.spawn(
    ['bun', 'run', CLI_ENTRY, '-p', 'Create the file marker.txt with content from you using the Write tool.', '--output-format', 'stream-json', '--verbose', '--approval-channel', 'stream-json'],
    { cwd: ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env },
  )
  // 静默 stdin（AtlasWeb host 形：open-but-silent，决策行仅待决窗写入）。
  // Bun FileSink 面：写经 .write()/.flush()，死管道 EPIPE 由 try/catch 吃
  //（修前 RED 面证据 = 写失败即子进程已亡）。
  const writeDecisionLine = (line: string): boolean => {
    try {
      child.stdin.write(line)
      child.stdin.flush?.()
      return true
    } catch {
      return false
    }
  }

  const lines: string[] = []
  let lineBuf = ''
  let decisionWriteFailed = false
  let resultAt: number | null = null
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
          // 审批泵：approval_request → 200ms → 决策行 approved（工单 §1-2 形）
          try {
            const parsed = JSON.parse(line) as { type?: string; approval_id?: string }
            if (parsed.type === 'approval_request' && parsed.approval_id) {
              const approvalId = parsed.approval_id
              setTimeout(() => {
                const ok = writeDecisionLine(JSON.stringify({ type: 'approval_response', approval_id: approvalId, decision: 'approved' }) + '\n')
                if (!ok) decisionWriteFailed = true
              }, 200)
            }
            // 宿主契约（AtlasWeb upstream.ts:183 预注册形）：result 时点
            // 主动 end stdin —— §1-2(ii) post-result 出口断言的触发面
            if (parsed.type === 'result' && resultAt === null) {
              resultAt = Date.now()
              try { child.stdin.end?.() } catch { /* 已亡 */ }
            }
          } catch { /* stderr 混流行 */ }
        }
        pump()
      }).catch(() => resolve())
    }
    pump()
  })
  // 消费 stderr 防管道塞满（host 同款纪律）；留尾段供失败取证
  const stderrTail: string[] = []
  const stderrDone = new Promise<void>(resolve => {
    const reader = child.stderr.getReader()
    const dec = new TextDecoder()
    let buf = ''
    const pump = (): void => {
      reader.read().then(({ done, value }) => {
        if (done) { resolve(); return }
        buf += dec.decode(value, { stream: true })
        const ls = buf.split('\n')
        buf = ls.pop() ?? ''
        stderrTail.push(...ls)
        if (stderrTail.length > 40) stderrTail.splice(0, stderrTail.length - 40)
        pump()
      }).catch(() => resolve())
    }
    pump()
  })

  const HARD_DEADLINE_MS = 120_000
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    try { child.kill() } catch { /* 已退 */ }
  }, HARD_DEADLINE_MS)
  const exitCode = await child.exited
  clearTimeout(timer)
  await Promise.all([stdoutDone, stderrDone])
  const exitLagMs = resultAt === null ? null : Date.now() - resultAt
  return { lines, exitCode, timedOut, decisionWriteFailed, exitLagMs, stderrTail }
}

// ── transcript 捞取（assistant 落盘断言）────────────────────────────────

function findTranscriptLines(cfgDir: string): string[] {
  const projectsDir = join(cfgDir, 'projects')
  if (!existsSync(projectsDir)) return []
  const out: string[] = []
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e)
      try {
        if (p.endsWith('.jsonl')) out.push(...readFileSync(p, 'utf8').split('\n').filter(Boolean))
        else walk(p)
      } catch { /* 并发写读竞争容忍 */ }
    }
  }
  walk(projectsDir)
  return out
}

// ── 测试本体 ───────────────────────────────────────────────────────────

describe('0.1.143 审批待决窗泵仿真（真 CLI spawn × 静默 stdin × stream-json 审批通道）', () => {
  const tmpRoot = mkdtempSync(join(tmpdir(), 'atlas-approval-pump-'))
  const ws = join(tmpRoot, 'ws')
  const cfgDir = join(tmpRoot, 'cfg')
  const markerPath = join(ws, 'marker.txt')
  const { server, calls } = makeFakeGateway(markerPath)
  mkdirSync(ws, { recursive: true })
  mkdirSync(cfgDir, { recursive: true })

  afterAll(() => {
    server.stop(true)
    rmSync(tmpRoot, { recursive: true, force: true })
  }, 60_000)

  test('approval_request → 决策行 200ms → 进程存活 / 决策生效 / 工具执行 / result success / assistant 落盘', async () => {
    const { lines, exitCode, timedOut, decisionWriteFailed, exitLagMs, stderrTail: outcome } = await runPumpSimulation(
      ws, cfgDir, `http://127.0.0.1:${server.port}/v1`,
    )

    // ⑤ 无硬超时击杀
    expect(timedOut).toBe(false)
    // 决策行写入成功（子进程待决窗内存活至写入时点；EPIPE = 提前死亡证据）
    expect(decisionWriteFailed).toBe(false)

    const parsed = lines
      .map(l => { try { return JSON.parse(l) as Record<string, unknown> } catch { return null } })
      .filter((x): x is Record<string, unknown> => x !== null)

    // ① approval_request 在场（Write tool → ask verdict → 通道 wire 面）
    const approvalReq = parsed.find(p => p.type === 'approval_request')
    if (!approvalReq) {
      // 失败取证：行型摘要 + stderr 尾（空响应重试偶发面 / 早期退出判别）
      const shape = lines.slice(0, 12).map(l => { try { return String(JSON.parse(l).type) } catch { return `RAW:${l.slice(0, 80)}` } })
      throw new Error(`approval_request absent; exit=${exitCode} timedOut=${timedOut}\nlines[${lines.length}]=${JSON.stringify(shape)}\nstderr:\n${outcome.join('\n')}`)
    }
    expect((approvalReq as { tool_name?: string }).tool_name).toBe('Write')

    // ② 进程存活跨待决窗：result 行在场且 success（修前红 = pending 窗
    //    exit 0 无 result——host 见 close=0 误判 completed 的根面）
    const result = parsed.find(p => p.type === 'result') as
      | { subtype?: string; is_error?: boolean } | undefined
    expect(result).toBeDefined()
    expect(result?.subtype).toBe('success')

    // ③ 决策生效：Write 真执行（marker 文件落盘）
    expect(existsSync(markerPath)).toBe(true)
    expect(readFileSync(markerPath, 'utf8')).toContain('hello from pump sim')

    // ④ assistant 终回合落盘（transcript jsonl 含轮 2 终文 assistant 行）
    const transcript = findTranscriptLines(cfgDir)
    const assistantFinal = transcript
      .map(l => { try { return JSON.parse(l) as { type?: string; message?: { content?: unknown } } } catch { return null } })
      .filter(x => x !== null && x.type === 'assistant')
    expect(assistantFinal.length).toBeGreaterThan(0)
    expect(transcript.some(l => l.includes('Marker written.'))).toBe(true)

    // LLM 恰 2 调用（轮 1 tool_use + 轮 2 终文；无重试风暴）
    expect(calls()).toBe(2)

    // ⑤ 自然退出 code=0（result 之后）
    expect(exitCode).toBe(0)

    // (ii) post-result 出口断言（工单 §1-2(ii)：堵「以 post-result 滞留换
    // mid-turn 存活」坏修形）——宿主 result 时点 end stdin 后限界内自退
    expect(exitLagMs).not.toBeNull()
    expect(exitLagMs!).toBeLessThan(15_000)
  }, 150_000)
})

// ── face①（工单 §2）：#13 本面 held-pipe 真 spawn 腿 ─────────────────────
// flag 缺席 × held-open 管道（`sleep 60 |` 形，远端长于全跑）× 限界自退。
// unref 修形在位 → 进程 result 后即退，不等 sleep 60；若有人把本波门控
// 误扩成「全面撤 unref」，此腿红（挂满 sleep 60 → 硬超时击杀）。

describe('0.1.143 face① held-pipe 真 spawn（flag 缺席 × sleep N | × 限界自退）', () => {
  const tmpRoot = mkdtempSync(join(tmpdir(), 'atlas-heldpipe-'))
  const ws = join(tmpRoot, 'ws')
  const cfgDir = join(tmpRoot, 'cfg')
  const markerPath = join(ws, 'marker.txt')
  const { server, calls } = makeFakeGateway(markerPath)
  mkdirSync(ws, { recursive: true })
  mkdirSync(cfgDir, { recursive: true })

  afterAll(() => {
    server.stop(true)
    rmSync(tmpRoot, { recursive: true, force: true })
  }, 60_000)

  test('无 --approval-channel × stdin 持开 60s → 进程仍限界自退（#13 unref 不复发）', async () => {
    writeFileSync(
      join(cfgDir, 'settings.json'),
      JSON.stringify({
        modelRoles: {
          premium: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
          fast: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
          small: { models: [{ model: 'fake/fake-model' }], provider: 'fake' },
        },
        defaultRole: 'small',
        providers: {
          fake: {
            baseURL: `http://127.0.0.1:${server.port}/v1`,
            apiKey: 'test-key-not-real',
            api: 'openai-completions',
            defaultContextWindow: 128000,
            defaultMaxTokens: 8192,
            models: [{ id: 'fake-model', name: 'fake-model' }],
          },
        },
      }),
    )
    const env: Record<string, string> = {}
    for (const [k, v] of Object.entries(process.env)) {
      if (v !== undefined) env[k] = v
    }
    env.ATLAS_CONFIG_DIR = cfgDir
    env.HOME = tmpdir()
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

    // held-open 形：stdin pipe 由测试侧持开（不写不 end，远长于全跑）；
    // flag 缺席（无 approval-channel）。不用 bash 管道（bash 会等 sleep
    // 退出才退，假悬挂）。
    const t0 = Date.now()
    const child = Bun.spawn(
      ['bun', 'run', CLI_ENTRY, '-p', 'Create the file marker.txt with content from you using the Write tool.', '--output-format', 'stream-json', '--verbose'],
      { cwd: ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env },
    )
    const stdoutText = await new Response(child.stdout).text()
    const stderrText = await new Response(child.stderr).text()
    const HARD_DEADLINE_MS = 90_000
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try { child.kill() } catch { /* 已退 */ }
    }, HARD_DEADLINE_MS)
    const exitCode = await child.exited
    clearTimeout(timer)
    try { child.stdin.end?.() } catch { /* 已退 */ }
    const elapsed = Date.now() - t0

    // 限界自退（sleep 60 未到即退；挂满 = unref 复发红）
    expect(timedOut).toBe(false)
    expect(elapsed).toBeLessThan(30_000)
    // 全链走完（无 approval 通道 → ask 默认拒 → 轮 2 终文 → result）
    if (!stdoutText.includes('"type":"result"') && !stdoutText.includes('"type": "result"')) {
      throw new Error(`result absent; exit=${exitCode} elapsed=${elapsed}\nstdout=${stdoutText.slice(0, 600)}\nstderr=${stderrText.slice(-1200)}`)
    }
    expect(stdoutText).toContain('"type":"result"')
    expect(calls()).toBe(2)
    // exit code 0（自然退出）
    expect(exitCode).toBe(0)
  }, 120_000)
})

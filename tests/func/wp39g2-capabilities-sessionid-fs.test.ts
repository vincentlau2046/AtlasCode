/**
 * W-P39-1 G2（0.1.159 候）——capabilities --session-id live 承载腿
 *（SDD v1.0 @077188de §1：P-T01/T02b/T04/T05/T06/T06b/T07 live 形 +
 * P-T03/P-T08 同腿断言；注入面承载腿归 tests/unit/
 * wp39g2-capabilities-sessionid.test.ts）。
 *
 * harness = tests/func/w0138b-approval-reason-fs.test.ts 同族（真 spawn
 * src/atlascode/cli.ts × 假 OpenAI gateway Bun.serve × mkdtemp 隔离
 * cfg/ws + ATLAS_CONFIG_DIR；零真实凭据/零真实 HOME/零真实外联）。
 * seed 形 = bypassPermissions 无害 Write 一轮（零审批面）→ 真实转录
 *（session id 取 result.session_id；transcript 路径 projects dir 扫描
 * ——W-D1-RIDER 先例同形）。P-T07 哨兵 = transcript/settings mtime +
 * projects dir 文件清单前后零变（读路径零副作用实证）。
 *
 * 分层纪律：func 层真 spawn + 真 fs；假 gateway 仅限 modelprovider。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO_ROOT = join(import.meta.dir, '..', '..')
const CLI_ENTRY = join(REPO_ROOT, 'src', 'atlascode', 'cli.ts')

// ── 假 OpenAI gateway（非流式 JSON 形——headless 恒走此支）────────────

interface GatewayOptions {
  toolCall: { name: string; args: Record<string, unknown> }
  finalText: string
}

function makeFakeGateway(
  opts: GatewayOptions,
): { server: ReturnType<typeof Bun.serve>; calls: () => number; url: string } {
  let callCount = 0
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url)
      if (!url.pathname.endsWith('/chat/completions')) {
        return new Response('{"data":[]}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      callCount++
      const args = JSON.stringify(opts.toolCall.args)
      const body =
        callCount === 1
          ? {
              id: 'c1',
              object: 'chat.completion',
              created: 1700000000,
              model: 'fake-model',
              choices: [
                {
                  index: 0,
                  message: {
                    role: 'assistant',
                    content: null,
                    tool_calls: [
                      {
                        id: 'call-1',
                        type: 'function',
                        function: { name: opts.toolCall.name, arguments: args },
                      },
                    ],
                  },
                  finish_reason: 'tool_calls',
                },
              ],
              usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
            }
          : {
              id: 'c2',
              object: 'chat.completion',
              created: 1700000000,
              model: 'fake-model',
              choices: [
                {
                  index: 0,
                  message: { role: 'assistant', content: opts.finalText },
                  finish_reason: 'stop',
                },
              ],
              usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
            }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })
  return { server, calls: () => callCount, url: `http://127.0.0.1:${server.port}` }
}

// ── seed runner（bypass 无害 Write 一轮 → 真实转录）───────────────────

function writeBaseSettings(cfgDir: string, gatewayUrl: string): void {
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
}

async function seedSession(
  ws: string,
  cfgDir: string,
  gatewayUrl: string,
): Promise<{ sessionId: string | null; transcriptPath: string | null }> {
  writeBaseSettings(cfgDir, gatewayUrl)
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) env[k] = v
  }
  for (const role of ['PREMIUM', 'FAST', 'SMALL']) {
    env[`ATLAS_${role}_BASE_URL`] = gatewayUrl
    env[`ATLAS_${role}_API_KEY`] = 'test-key-not-real'
    env[`ATLAS_${role}_MODEL`] = 'fake-model'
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

  const child = Bun.spawn(
    [
      'bun',
      'run',
      CLI_ENTRY,
      '-p',
      'Create marker.txt with the Write tool.',
      '--output-format',
      'stream-json',
      '--verbose',
      '--permission-mode',
      'bypassPermissions',
    ],
    { cwd: ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env },
  )
  try {
    child.stdin.end()
  } catch {
    /* 已亡 */
  }
  let stdout = ''
  const stdoutDone = new Promise<void>(resolve => {
    const reader = child.stdout.getReader()
    const dec = new TextDecoder()
    const pump = (): void => {
      reader
        .read()
        .then(({ done, value }) => {
          if (done) {
            resolve()
            return
          }
          stdout += dec.decode(value, { stream: true })
          pump()
        })
        .catch(() => resolve())
    }
    pump()
  })
  const stderrDone = child.stderr.getReader().read().then(() => undefined).catch(() => undefined)
  const timer = setTimeout(() => {
    try {
      child.kill()
    } catch {
      /* 已退 */
    }
  }, 120_000)
  const exitCode = await child.exited
  clearTimeout(timer)
  await stdoutDone
  await stderrDone
  void exitCode
  let sessionId: string | null = null
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue
    try {
      const parsed = JSON.parse(line) as Record<string, unknown>
      if (parsed.type === 'result' && typeof parsed.session_id === 'string') {
        sessionId = parsed.session_id
      }
    } catch {
      /* 非 JSON 行 */
    }
  }
  // transcript 路径 = projects dir 扫描（W-D1-RIDER 先例同形；不依赖
  // sanitizePath 内部实现）。
  let transcriptPath: string | null = null
  const projectsDir = join(cfgDir, 'projects')
  if (sessionId !== null && existsSync(projectsDir)) {
    for (const dir of readdirSync(projectsDir)) {
      const candidate = join(projectsDir, dir, `${sessionId}.jsonl`)
      if (existsSync(candidate)) {
        transcriptPath = candidate
        break
      }
    }
  }
  return { sessionId, transcriptPath }
}

// ── capabilities spawn（无 LLM 面）────────────────────────────────────

async function runCapabilities(
  cfgDir: string,
  args: string[],
  gatewayUrl?: string,
  settingsExtra?: Record<string, unknown>,
  cwd?: string,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  // P-T07 哨兵纪律：settings 写入是 harness 自身动作，非被测 CLI——
  // 仅在需注入 gateway/settingsExtra（或文件缺席）时写；哨兵腿预写后
  // 以无参 gateway 调用，settings mtime 基线才成立。
  if (
    gatewayUrl !== undefined ||
    settingsExtra !== undefined ||
    !existsSync(join(cfgDir, 'settings.json'))
  ) {
    writeBaseSettings(cfgDir, gatewayUrl ?? 'http://127.0.0.1:1')
  }
  if (settingsExtra !== undefined) {
    const base = JSON.parse(
      readFileSync(join(cfgDir, 'settings.json'), 'utf8'),
    ) as Record<string, unknown>
    writeFileSync(
      join(cfgDir, 'settings.json'),
      JSON.stringify({ ...base, ...settingsExtra }),
    )
  }
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) env[k] = v
  }
  env.ATLAS_CONFIG_DIR = cfgDir
  env.HOME = tmpdir()
  env.CI = '1'
  const proc = Bun.spawnSync(
    ['bun', 'run', CLI_ENTRY, 'permissions', 'capabilities', ...args],
    {
      // cwd = 查询进程自身 workspace（读路径键 = originalCwd——W0-① 作用域
      // 自然成形；session 腿须与 seed ws 同目录，缺省 = 隔离 mkdtemp）。
      cwd: cwd ?? mkdtempSync(join(tmpdir(), 'wp39-cap-ws-')),
      env,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  )
  return {
    code: proc.exitCode,
    stdout: new TextDecoder().decode(proc.stdout),
    stderr: new TextDecoder().decode(proc.stderr),
  }
}

const tmpDirs: string[] = []
afterAll(() => {
  for (const d of tmpDirs) {
    try {
      rmSync(d, { recursive: true, force: true })
    } catch {
      /* 清理容错 */
    }
  }
})

function freshDirs(): { ws: string; cfg: string } {
  const ws = mkdtempSync(join(tmpdir(), 'wp39-ws-'))
  const cfg = mkdtempSync(join(tmpdir(), 'wp39-cfg-'))
  tmpDirs.push(ws, cfg)
  return { ws, cfg }
}

// ── 场景腿 ─────────────────────────────────────────────────────────────

describe('W-P39-1 G2 capabilities --session-id live', () => {
  test(
    'P-T01(+T03/T04/T08)：真实转录投影 resolved 形 + permission_mode null + 顶层 v1 键集不变 + 零推理',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: { file_path: join(ws, 'marker.txt'), content: 'hello' } },
        finalText: 'Marker written.',
      })
      try {
        const { sessionId } = await seedSession(ws, cfg, gw.url)
        expect(sessionId).not.toBeNull()
        gw.server.stop(true)
        // capabilities 进程用独立 gateway 实证零推理。
        const gw2 = makeFakeGateway({
          toolCall: { name: 'Write', args: {} },
          finalText: '',
        })
        try {
          const r = await runCapabilities(
            cfg,
            ['--json', '--version-contract', '1', '--session-id', sessionId as string],
            gw2.url,
            undefined,
            ws,
          )
          expect(r.code).toBe(0)
          const snapshot = JSON.parse(r.stdout.trim()) as Record<string, unknown>
          // v1 顶层键集保持 + session 加性键（additive optional 消费面）。
          // W44-CS gate 必改族 1：auto_diagnostic = 已双签 v1 additive **恒
          // 在场键**（settings-view-schema §3 显文登记）——P-T01 锁升级七键
          // canonical（handler 恒产出；锁更新 = 已签 additive 形的树面履行）。
          expect(Object.keys(snapshot).sort()).toEqual(
            ['auto_diagnostic', 'modes', 'model', 'rules', 'session', 'session_id', 'v', 'workspace_id'].sort(),
          )
          const session = snapshot['session'] as Record<string, unknown>
          expect(Object.keys(session).sort()).toEqual(
            ['model', 'permission_mode', 'session_id'].sort(),
          )
          expect(session['session_id']).toBe(sessionId)
          // P-T01：契约 v1 Resolution resolved 形（裸 id 命中 providers 表归一）
          const model = session['model'] as Record<string, unknown>
          expect(model['status']).toBe('resolved')
          expect(model['ref']).toBe('fake/fake-model')
          expect(typeof model['source']).toBe('string')
          // P-T08：零 credentialStatus/路径混入（Ruling 1 契约形锁）
          expect('credentialStatus' in model).toBe(false)
          // P-T03：无模式记录 → null（fail-closed 不猜）
          expect(session['permission_mode']).toBeNull()
          // 零推理实证：capabilities 进程 gateway 调用 = 0
          expect(gw2.calls()).toBe(0)
        } finally {
          gw2.server.stop(true)
        }
      } finally {
        try {
          gw.server.stop(true)
        } catch {
          /* 已停 */
        }
      }
    },
    180_000,
  )

  test(
    'P-T02b：披露门拒（availableModels 不含）→ unavailable/policy_denied 逐字（ref 不发）',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: { file_path: join(ws, 'marker.txt'), content: 'hello' } },
        finalText: 'done',
      })
      try {
        const { sessionId } = await seedSession(ws, cfg, gw.url)
        expect(sessionId).not.toBeNull()
        gw.server.stop(true)
        const r = await runCapabilities(
          cfg,
          ['--json', '--version-contract', '1', '--session-id', sessionId as string],
          undefined,
          { availableModels: ['other/model'] },
          ws,
        )
        expect(r.code).toBe(0)
        const snapshot = JSON.parse(r.stdout.trim()) as Record<string, unknown>
        const session = snapshot['session'] as Record<string, unknown>
        const model = session['model'] as Record<string, unknown>
        expect(model['status']).toBe('unavailable')
        expect(model['reasonCode']).toBe('policy_denied')
        expect('ref' in model).toBe(false)
      } finally {
        try {
          gw.server.stop(true)
        } catch {
          /* 已停 */
        }
      }
    },
    180_000,
  )

  test(
    'P-T05：uuid 语义违规 → rc0 invalid_request',
    async () => {
      const { cfg } = freshDirs()
      const r = await runCapabilities(cfg, [
        '--json',
        '--version-contract',
        '1',
        '--session-id',
        'not-a-uuid',
      ])
      expect(r.code).toBe(0)
      const body = JSON.parse(r.stdout.trim()) as Record<string, unknown>
      expect(body['v']).toBe(1)
      expect(body['error']).toBe('invalid_request')
    },
    60_000,
  )

  test(
    'P-T06：uuid 合法无记录 → rc0 session_not_found（防存在性探针形——跨域并入同值）',
    async () => {
      const { cfg } = freshDirs()
      const r = await runCapabilities(cfg, [
        '--json',
        '--version-contract',
        '1',
        '--session-id',
        '3f2b8c64-1a5e-4d7c-9b0f-2e6a8d1c4f37',
      ])
      expect(r.code).toBe(0)
      const body = JSON.parse(r.stdout.trim()) as Record<string, unknown>
      expect(body['v']).toBe(1)
      expect(body['error']).toBe('session_not_found')
    },
    60_000,
  )

  test(
    'P-T06b：在档但不可读 → rc0 read_failed（与 session_not_found 互斥拆分）',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: { file_path: join(ws, 'marker.txt'), content: 'hello' } },
        finalText: 'done',
      })
      let sessionId: string | null = null
      let transcriptPath: string | null = null
      try {
        const seeded = await seedSession(ws, cfg, gw.url)
        sessionId = seeded.sessionId
        transcriptPath = seeded.transcriptPath
        expect(sessionId).not.toBeNull()
        expect(transcriptPath).not.toBeNull()
      } finally {
        gw.server.stop(true)
      }
      // chmod 000 → stat ok（session_not_found 不触）→ readFile EACCES →
      // read_failed（互斥拆分的可达实证形；测试进程非 root）。
      chmodSync(transcriptPath as string, 0o000)
      try {
        const r = await runCapabilities(
          cfg,
          [
            '--json',
            '--version-contract',
            '1',
            '--session-id',
            sessionId as string,
          ],
          undefined,
          undefined,
          ws,
        )
        expect(r.code).toBe(0)
        const body = JSON.parse(r.stdout.trim()) as Record<string, unknown>
        expect(body['v']).toBe(1)
        expect(body['error']).toBe('read_failed')
      } finally {
        chmodSync(transcriptPath as string, 0o644)
      }
    },
    180_000,
  )

  test(
    'P-T04：无 --session-id 调用 → 顶层键集 = v1 六键 + auto_diagnostic 恒在场（七键 canonical live）',
    async () => {
      const { cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: {} },
        finalText: '',
      })
      try {
        const r = await runCapabilities(
          cfg,
          ['--json', '--version-contract', '1'],
          gw.url,
        )
        expect(r.code).toBe(0)
        const snapshot = JSON.parse(r.stdout.trim()) as Record<string, unknown>
        // W44-CS gate 必改族 1：auto_diagnostic = 已双签 v1 additive 恒在场键
        //（settings-view-schema §3 显文）——P-T04 锁升级七键 canonical live。
        expect(Object.keys(snapshot).sort()).toEqual(
          ['auto_diagnostic', 'modes', 'model', 'rules', 'session_id', 'v', 'workspace_id'].sort(),
        )
        expect(snapshot['session_id']).toBeNull()
        expect(gw.calls()).toBe(0)
      } finally {
        gw.server.stop(true)
      }
    },
    60_000,
  )

  test(
    'P-T07：读取副作用哨兵——transcript/settings mtime 零变 + projects dir 文件清单零增',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: { file_path: join(ws, 'marker.txt'), content: 'hello' } },
        finalText: 'done',
      })
      let sessionId: string | null = null
      let transcriptPath: string | null = null
      try {
        const seeded = await seedSession(ws, cfg, gw.url)
        sessionId = seeded.sessionId
        transcriptPath = seeded.transcriptPath
        expect(sessionId).not.toBeNull()
        expect(transcriptPath).not.toBeNull()
      } finally {
        gw.server.stop(true)
      }
      const projectsDir = join(cfgDirOf(transcriptPath as string))
      const beforeFiles = readdirSync(projectsDir).sort()
      const beforeTranscriptMtime = statSync(transcriptPath as string).mtimeMs
      const beforeSettingsMtime = statSync(join(cfg, 'settings.json')).mtimeMs

      const r = await runCapabilities(
        cfg,
        [
          '--json',
          '--version-contract',
          '1',
          '--session-id',
          sessionId as string,
        ],
        undefined,
        undefined,
        ws,
      )
      expect(r.code).toBe(0)

      expect(statSync(transcriptPath as string).mtimeMs).toBe(beforeTranscriptMtime)
      expect(statSync(join(cfg, 'settings.json')).mtimeMs).toBe(beforeSettingsMtime)
      expect(readdirSync(projectsDir).sort()).toEqual(beforeFiles)
      // 锁文件零创建（项目目录文件清单含 projects 根与 workspace 子目录）
      expect(existsSync(join(projectsDir, `${sessionId}.jsonl.lock`))).toBe(false)
    },
    180_000,
  )
})

/** transcript 路径反推 projects 根（……/<projectsDir>/<ws>/<sid>.jsonl）。 */
function cfgDirOf(transcriptPath: string): string {
  // transcriptPath = <cfg>/projects/<ws>/<sid>.jsonl → 取上两级父目录。
  const wsDir = transcriptPath.slice(0, transcriptPath.lastIndexOf('/'))
  return wsDir.slice(0, wsDir.lastIndexOf('/'))
}

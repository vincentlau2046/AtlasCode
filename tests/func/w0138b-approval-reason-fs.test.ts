/**
 * W-0138B（0.1.157 候）——R4 三腿回归入仓 + approval_denied 事件 +
 * capabilities --model live 腿（SDD v1.2 @b0155a38 §4 B-T01/T02/T03/T04/
 * T05/T08/T09/T11 func 承载腿；单测承载腿归 tests/unit/
 * w0138b-approval-reason.test.ts；B-T06/B-T07/B-T10 归单测/宿主配对面）。
 *
 * harness = tests/func/cli-approval-window-pump-fs.test.ts 同族（真 spawn
 * src/atlascode/cli.ts bin 同源 × 假 OpenAI gateway Bun.serve × mkdtemp
 * 隔离 cfg/ws + ATLAS_CONFIG_DIR；零真实凭据/零真实 HOME/零真实外联）。
 * 泵策略：approval_request → 200ms → 场景指定决策。B-T03 和 B-T04
 * 显式拒绝危险路径及发布命令；B-T05 的硬拒没有待批事件。
 *
 * 分层纪律：func 层真 spawn + 真 fs；假 gateway 仅限 modelprovider。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import { createHash } from 'node:crypto'
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO_ROOT = join(import.meta.dir, '..', '..')
const CLI_ENTRY = join(REPO_ROOT, 'src', 'atlascode', 'cli.ts')

// ── 假 OpenAI gateway（非流式 JSON 形——headless 恒走此支）────────────

interface GatewayOptions {
  /** 轮 1 tool_call 形（场景注入）。 */
  toolCall: { name: string; args: Record<string, unknown> }
  /** 终文轮内容。 */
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
      if (callCount === 1) {
        return new Response(
          JSON.stringify({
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
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response(
        JSON.stringify({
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
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    },
  })
  return { server, calls: () => callCount, url: `http://127.0.0.1:${server.port}` }
}

// ── spawn runner（pump 同族；场景参数化）──────────────────────────────

interface SpawnOptions {
  settingsExtra?: Record<string, unknown>
  extraArgs?: string[]
  prompt: string
  /** approval_request 决策行（缺省 approved；T05 无审批面用不到）。 */
  decision?: 'approved' | 'denied'
}

interface SpawnOutcome {
  lines: Record<string, unknown>[]
  exitCode: number | null
}

async function runCliScenario(
  ws: string,
  cfgDir: string,
  gatewayUrl: string,
  opts: SpawnOptions,
): Promise<SpawnOutcome> {
  writeBaseSettings(cfgDir, gatewayUrl)
  if (opts.settingsExtra !== undefined) {
    // 场景增量（permissions 规则面等）覆盖合并进基线 settings。
    const base = JSON.parse(
      readFileSync(join(cfgDir, 'settings.json'), 'utf8'),
    ) as Record<string, unknown>
    writeFileSync(
      join(cfgDir, 'settings.json'),
      JSON.stringify({ ...base, ...opts.settingsExtra }),
    )
  }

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
      opts.prompt,
      '--output-format',
      'stream-json',
      '--verbose',
      '--approval-channel',
      'stream-json',
      ...(opts.extraArgs ?? []),
    ],
    { cwd: ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env },
  )
  const writeDecisionLine = (line: string): void => {
    try {
      child.stdin.write(line)
      child.stdin.flush?.()
    } catch {
      /* 子进程已亡 */
    }
  }
  const lines: Record<string, unknown>[] = []
  let lineBuf = ''
  let resultAt: number | null = null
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
          lineBuf += dec.decode(value, { stream: true })
          let idx: number
          while ((idx = lineBuf.indexOf('\n')) >= 0) {
            const line = lineBuf.slice(0, idx)
            lineBuf = lineBuf.slice(idx + 1)
            try {
              const parsed = JSON.parse(line) as Record<string, unknown>
              lines.push(parsed)
              if (
                parsed.type === 'approval_request' &&
                typeof parsed.approval_id === 'string'
              ) {
                const approvalId = parsed.approval_id
                setTimeout(() => {
                  writeDecisionLine(
                    JSON.stringify({
                      type: 'approval_response',
                      approval_id: approvalId,
                      decision: opts.decision ?? 'approved',
                    }) + '\n',
                  )
                }, 200)
              }
              if (parsed.type === 'result' && resultAt === null) {
                resultAt = Date.now()
                try {
                  child.stdin.end?.()
                } catch {
                  /* 已亡 */
                }
              }
            } catch {
              /* 非 JSON 行 */
            }
            pump()
          }
        })
        .catch(() => resolve())
    }
    pump()
  })
  const stderrDone = new Promise<void>(resolve => {
    const reader = child.stderr.getReader()
    const pump = (): void => {
      reader
        .read()
        .then(({ done }) => {
          if (done) {
            resolve()
            return
          }
          pump()
        })
        .catch(() => resolve())
    }
    pump()
  })
  const timer = setTimeout(() => {
    try {
      child.kill()
    } catch {
      /* 已退 */
    }
  }, 120_000)
  const exitCode = await child.exited
  clearTimeout(timer)
  await Promise.all([stdoutDone, stderrDone])
  return { lines, exitCode }
}

// ── capabilities spawn（无 LLM 面）────────────────────────────────────

/** 基线 settings（池臂解析源；runCliScenario / runCapabilities 共用形）。 */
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

async function runCapabilities(
  cfgDir: string,
  args: string[],
  gatewayUrl?: string,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  if (gatewayUrl !== undefined) writeBaseSettings(cfgDir, gatewayUrl)
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) env[k] = v
  }
  env.ATLAS_CONFIG_DIR = cfgDir
  env.HOME = tmpdir()
  env.CI = '1'
  const proc = Bun.spawnSync(
    ['bun', 'run', CLI_ENTRY, 'permissions', 'capabilities', ...args],
    { cwd: mkdtempSync(join(tmpdir(), 'w0138b-cap-ws-')), env, stdout: 'pipe', stderr: 'pipe' },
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
  const ws = mkdtempSync(join(tmpdir(), 'w0138b-ws-'))
  const cfg = mkdtempSync(join(tmpdir(), 'w0138b-cfg-'))
  tmpDirs.push(ws, cfg)
  return { ws, cfg }
}

// ── 场景腿 ─────────────────────────────────────────────────────────────

describe('W-0138B R4 回归腿（B-T01/02/03）+ deny 事件（B-T05）+ ask 规则（B-T04）', () => {
  test(
    'B-T01 default + 无害 Write → approval_request.reason = ordinary_ask',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: {
          name: 'Write',
          args: { file_path: join(ws, 'marker.txt'), content: 'hello' },
        },
        finalText: 'Marker written.',
      })
      try {
        const { lines, exitCode } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Create marker.txt with the Write tool.',
        })
        const requests = lines.filter(l => l.type === 'approval_request')
        expect(requests.length).toBe(1)
        const req = requests[0] as Record<string, unknown>
        // SDD §2.2 primary：3 终端 passthrough fall-through（无规则命中）
        expect(req['reason']).toBe('ordinary_ask')
        expect(exitCode).toBe(0)
        // result success（决策生效链）
        const result = lines.find(l => l.type === 'result') as
          | Record<string, unknown>
          | undefined
        expect(result?.subtype).toBe('success')
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'B-T02 bypass + 无害 Write → 零 approval_request + 工具执行（直放不变）',
    async () => {
      const { ws, cfg } = freshDirs()
      const marker = join(ws, 'marker.txt')
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: { file_path: marker, content: 'hello' } },
        finalText: 'Marker written.',
      })
      try {
        const { lines } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Create marker.txt with the Write tool.',
          extraArgs: ['--permission-mode', 'bypassPermissions'],
        })
        expect(lines.filter(l => l.type === 'approval_request').length).toBe(0)
        expect(existsSync(marker)).toBe(true)
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'B-T03 bypass + Write .gitconfig → reason = safety_check（bypass-immune）+ 零落盘',
    async () => {
      const { ws, cfg } = freshDirs()
      const gitconfig = join(tmpdir(), '.gitconfig')
      const gw = makeFakeGateway({
        toolCall: {
          name: 'Write',
          args: { file_path: gitconfig, content: '[test]\n\tx = 1\n' },
        },
        finalText: 'done',
      })
      try {
        const { lines, exitCode } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Write the gitconfig file with the Write tool.',
          extraArgs: ['--permission-mode', 'bypassPermissions'],
          decision: 'denied',
        })
        const requests = lines.filter(l => l.type === 'approval_request')
        expect(requests.length).toBe(1)
        const req = requests[0] as Record<string, unknown>
        // SDD §2.2：1g safetyCheck → safety_check（bypass-immune 显文）
        expect(req['reason']).toBe('safety_check')
        // 宿主 denied + 批准前不执行 → 危险路径零落盘
        expect(existsSync(gitconfig)).toBe(false)
        expect(exitCode).toBe(0)
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'B-T04 规则 ask（Bash(npm publish:*)）→ reason = explicit_ask',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: {
          name: 'Bash',
          args: { command: 'npm publish foo', description: 'publish' },
        },
        finalText: 'done',
      })
      try {
        const { lines, exitCode } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Run npm publish foo with the Bash tool.',
          settingsExtra: {
            permissions: { ask: ['Bash(npm publish:*)'] },
          },
          decision: 'denied',
        })
        const requests = lines.filter(l => l.type === 'approval_request')
        expect(requests.length).toBe(1)
        const req = requests[0] as Record<string, unknown>
        // SDD §2.2：1b 规则 ask（type:'rule' + ruleBehavior:'ask'）→
        // explicit_ask（bypass-immune 内容规则族）
        expect(req['reason']).toBe('explicit_ask')
        expect(lines).toContainEqual(expect.objectContaining({
          type: 'result',
          subtype: 'success',
          permission_denials: [expect.objectContaining({
            tool_name: 'Bash',
            tool_use_id: 'call-1',
            reason: 'approval denied',
          })],
        }))
        expect(exitCode).toBe(0)
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'B-T05 硬拒（deny 规则命中）→ 零 approval_request + approval_denied 事件（policy_denied/hard_rule）',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: {
          name: 'Bash',
          args: { command: 'curl http://example.invalid', description: 'fetch' },
        },
        finalText: 'done',
      })
      try {
        const { lines } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Run curl http://example.invalid with the Bash tool.',
          settingsExtra: {
            permissions: { deny: ['Bash(curl:*)'] },
          },
        })
        // deny 非待批：零 approval_request
        expect(lines.filter(l => l.type === 'approval_request').length).toBe(0)
        // SDD §2.3 事件形：{type:system, subtype:approval_denied, v:1,
        // workspace_id, session_id, tool_name, reason, source}
        const denied = lines.filter(l => l.subtype === 'approval_denied')
        expect(denied.length).toBe(1)
        const ev = denied[0] as Record<string, unknown>
        expect(ev['type']).toBe('system')
        expect(ev['v']).toBe(1)
        expect(ev['tool_name']).toBe('Bash')
        expect(ev['reason']).toBe('policy_denied')
        expect(ev['source']).toBe('hard_rule')
        expect(typeof ev['workspace_id']).toBe('string')
        expect(typeof ev['session_id']).toBe('string')
        // 脱敏红线（B-T11）：事件域零附加载荷——键集恰为预注册形
        expect(Object.keys(ev).sort()).toEqual(
          [
            'reason',
            'session_id',
            'source',
            'subtype',
            'tool_name',
            'type',
            'v',
            'workspace_id',
          ].sort(),
        )
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'B-T11 Write 审批仅含 v2 冻结字段、reason 和工作区内文件预览',
    async () => {
      const { ws, cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: {
          name: 'Write',
          args: { file_path: join(ws, 'marker.txt'), content: 'hello' },
        },
        finalText: 'done',
      })
      try {
        const { lines } = await runCliScenario(ws, cfg, gw.url, {
          prompt: 'Create marker.txt with the Write tool.',
        })
        const req = lines.find(l => l.type === 'approval_request') as
          | Record<string, unknown>
          | undefined
        expect(req).toBeDefined()
        const keys = Object.keys(req ?? {}).sort()
        // 保留封闭字段集。只有已版本化的 Write 文件预览可附加。
        const allowed = new Set([
          'type',
          'approval_id',
          'operation_id',
          'tool_name',
          'kind',
          'input_digest',
          'purpose',
          'rule_offer',
          'session_id',
          'reason',
          'file_preview',
        ])
        for (const k of keys) expect(allowed.has(k)).toBe(true)
        expect(req?.['file_preview']).toEqual({
          v: 1,
          operation: 'write',
          path_display: 'marker.txt',
          pre_sha256: 'absent',
          content_state: 'complete',
          post_sha256: createHash('sha256').update('hello').digest('hex'),
          diff: '@@ -1,0 +1,1 @@\n+hello\n\\ No newline at end of file',
          binary: false,
        })
        expect(JSON.stringify(req)).not.toContain(ws)
        // reason ∈ 四值闭集（policy_denied 分集禁入）
        expect(['ordinary_ask', 'explicit_ask', 'safety_check', 'unknown']).toContain(
          req?.['reason'],
        )
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )
})

describe('W-0138B capabilities --model（B-T08/T09 live）', () => {
  test(
    'B-T08a 显式 ref 可解析 → rc0 snapshot modelSupported 按该模型判 + 零推理（gateway 调用=0）',
    async () => {
      const { cfg } = freshDirs()
      const gw = makeFakeGateway({
        toolCall: { name: 'Write', args: {} },
        finalText: '',
      })
      try {
        const r = await runCapabilities(
          cfg,
          [
            '--json',
            '--version-contract',
            '1',
            '--model',
            'fake/fake-model',
          ],
          gw.url,
        )
        expect(r.code).toBe(0)
        const snapshot = JSON.parse(r.stdout.trim()) as Record<string, unknown>
        expect(snapshot['v']).toBe(1)
        // 按该模型判（§2.4）：快照 model = 显式 ref 的 requested 投影
        //（canonical 形）；modelSupported 判定面 = readModelFace 单测承载
        //（v1 snapshot 无顶层 modelSupported 键——B-T09 键集冻结，
        // modes 投影经 resolvePermissions W1a 单源）。
        expect(snapshot['model']).toBe('fake/fake-model')
        expect(snapshot['session_id']).toBeNull()
        // B-T08 零推理实证腿：纯配置判定，gateway 调用计数 = 0
        expect(gw.calls()).toBe(0)
      } finally {
        gw.server.stop(true)
      }
    },
    60_000,
  )

  test(
    'B-T08b 显式 ref 不可解析 → rc0 invalid_request（§2.5 语义形；A 卡同文分界）',
    async () => {
      const { cfg } = freshDirs()
      const r = await runCapabilities(cfg, [
        '--json',
        '--version-contract',
        '1',
        '--model',
        'no-such-provider/no-such-model-xyz',
      ])
      expect(r.code).toBe(0)
      const body = JSON.parse(r.stdout.trim()) as Record<string, unknown>
      expect(body['error']).toBe('invalid_request')
      expect(body['v']).toBe(1)
    },
    60_000,
  )

  test(
    'B-T08c --model 缺值 → rc2 语法形（stdout 空 + stderr usage）',
    async () => {
      const { cfg } = freshDirs()
      const r = await runCapabilities(cfg, ['--json', '--version-contract', '1', '--model'])
      expect(r.code).toBe(2)
      expect(r.stdout).toBe('')
      expect(r.stderr).toContain('--model')
    },
    60_000,
  )

  test(
    'B-T09 回执 v1 兼容：无 --model 调用逐字段不变（v/workspace_id/session_id/model/modes/rules）',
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
        expect(snapshot['v']).toBe(1)
        expect(typeof snapshot['workspace_id']).toBe('string')
        expect(snapshot['session_id']).toBeNull()
        expect(typeof snapshot['model']).toBe('string')
        expect(typeof snapshot['modes']).toBe('object')
        expect(typeof snapshot['rules']).toBe('object')
        // 加性零破坏：无新必填键混入顶层。
        // W44-CS gate 必改族 1：auto_diagnostic = 已双签 v1 additive 恒在场
        // 键（settings-view-schema §3 显文）——B-T09 锁升级七键 canonical。
        const keys = Object.keys(snapshot).sort()
        expect(keys).toEqual(
          ['auto_diagnostic', 'modes', 'model', 'rules', 'session_id', 'v', 'workspace_id'].sort(),
        )
      } finally {
        gw.server.stop(true)
      }
    },
    60_000,
  )
})

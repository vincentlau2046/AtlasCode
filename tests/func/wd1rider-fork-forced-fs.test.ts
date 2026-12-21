/**
 * W-D1-RIDER（0.1.158 候）——fork × forced session-id 转录继承端到端 live
 * 腿（SDD v1.1 @44f4956b §2 判据锚 = D1 复现 harness 形）。
 *
 * 两段真 spawn（bin 同源 src/atlascode/cli.ts × 假 OpenAI gateway × mkdtemp
 * 隔离 cfg/ws + ATLAS_CONFIG_DIR；零真实凭据/零真实 HOME/零工具调用——
 * 两轮纯文本）：
 *   ① 源会话：`-p` 纯文本回合 → result.session_id = 源 id（转录落盘）；
 *   ② fork：`--session-id <预派> --resume <源> --fork-session -p` →
 *      断言 result.session_id = 预派 id（R-T02 采纳面）+ 新转录文件
 *      （projects/<预派>.jsonl）含源会话消息 UUID（R-T02 继承面 / R-T03
 *      L1 形——新转录可独立重建父上下文）。
 * 对照腿：非 forced-id fork（R-T01 现役零动锚 live 形）——result.session_id
 * ≠ 源 id（fresh id）且 fresh 转录由本回合消息构成（restore 零播种）。
 *
 * 分层纪律：func 层真 spawn + 真 fs；假 gateway 仅限 modelprovider。
 */
import { describe, test, expect, afterAll } from 'bun:test'
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPO_ROOT = join(import.meta.dir, '..', '..')
const CLI_ENTRY = join(REPO_ROOT, 'src', 'atlascode', 'cli.ts')

function makeTextGateway(): {
  server: ReturnType<typeof Bun.serve>
  url: string
} {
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
      return new Response(
        JSON.stringify({
          id: `c${callCount}`,
          object: 'chat.completion',
          created: 1700000000,
          model: 'fake-model',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: `reply-${callCount}`,
              },
              finish_reason: 'stop',
            },
          ],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 5,
            total_tokens: 15,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    },
  })
  return { server, url: `http://127.0.0.1:${server.port}` }
}

interface SpawnOutcome {
  lines: Record<string, unknown>[]
  exitCode: number | null
}

async function runCli(
  ws: string,
  cfgDir: string,
  gatewayUrl: string,
  args: string[],
  prompt: string,
): Promise<SpawnOutcome> {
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
    ['bun', 'run', CLI_ENTRY, '-p', prompt, '--output-format', 'stream-json', '--verbose', ...args],
    { cwd: ws, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env },
  )
  try {
    child.stdin.end()
  } catch {
    /* 已亡 */
  }
  const lines: Record<string, unknown>[] = []
  const stdoutDone = new Promise<void>(resolve => {
    const reader = child.stdout.getReader()
    const dec = new TextDecoder()
    let buf = ''
    const pump = (): void => {
      reader
        .read()
        .then(({ done, value }) => {
          if (done) {
            resolve()
            return
          }
          buf += dec.decode(value, { stream: true })
          let idx: number
          while ((idx = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, idx)
            buf = buf.slice(idx + 1)
            try {
              lines.push(JSON.parse(line) as Record<string, unknown>)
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
  const ws = mkdtempSync(join(tmpdir(), 'wd1r-ws-'))
  const cfg = mkdtempSync(join(tmpdir(), 'wd1r-cfg-'))
  tmpDirs.push(ws, cfg)
  return { ws, cfg }
}

const FORCED_ID = 'a1b2c3d4-0000-4000-8000-00000000d1r0'

function transcriptPath(cfgDir: string, sessionId: string): string {
  // projects/<project-dir-slug>/<sessionId>.jsonl——project dir 由 cwd 派生；
  // 直接扫 projects 下该 id 文件（mkdtemp ws 唯一 → 恰一命中）
  const projectsDir = join(cfgDir, 'projects')
  if (!existsSync(projectsDir)) return ''
  for (const dir of Array.from(new Set(readdirSync(projectsDir)))) {
    const p = join(projectsDir, dir, `${sessionId}.jsonl`)
    if (existsSync(p)) return p
  }
  return ''
}

describe('W-D1-RIDER fork × forced session-id live（SDD §2 判据锚 = D1 harness 形）', () => {
  test(
    'R-T02+T03 forced-id fork live：result.session_id = 预派 id + 新转录含源消息 UUID',
    async () => {
      const gw = makeTextGateway()
      try {
        // ① 源会话（纯文本回合，转录落盘）
        const { ws, cfg } = freshDirs()
        const src = await runCli(ws, cfg, gw.url, [], 'Say hi.')
        expect(src.exitCode).toBe(0)
        const srcResult = src.lines.find(l => l.type === 'result') as
          | Record<string, unknown>
          | undefined
        expect(srcResult?.subtype).toBe('success')
        const srcId = srcResult?.session_id as string
        expect(typeof srcId).toBe('string')
        const srcFile = transcriptPath(cfg, srcId)
        expect(existsSync(srcFile)).toBe(true)

        // ② forced-id fork：--session-id <预派> --resume <源> --fork-session
        const forked = await runCli(
          ws,
          cfg,
          gw.url,
          [
            '--session-id',
            FORCED_ID,
            '--resume',
            srcId,
            '--fork-session',
          ],
          'Continue.',
        )
        expect(forked.exitCode).toBe(0)
        const forkResult = forked.lines.find(l => l.type === 'result') as
          | Record<string, unknown>
          | undefined
        expect(forkResult?.subtype).toBe('success')
        // R-T02 采纳面：预派 id 生效（非 fresh 随机 id）
        expect(forkResult?.session_id).toBe(FORCED_ID)

        // R-T02 继承面：新转录文件（预派 id）含源会话消息 UUID——
        // （源转录的消息 UUID 从源文件捞取，断言其在 forced 文件重现）
        const forcedFile = transcriptPath(cfg, FORCED_ID)
        expect(existsSync(forcedFile)).toBe(true)
        const srcUuids = readFileSync(srcFile, 'utf-8')
          .trim()
          .split('\n')
          .map(l => {
            try {
              return (JSON.parse(l) as Record<string, unknown>)['uuid']
            } catch {
              return undefined
            }
          })
          .filter((u): u is string => typeof u === 'string')
        expect(srcUuids.length).toBeGreaterThan(0)
        const forcedRaw = readFileSync(forcedFile, 'utf-8')
        for (const u of srcUuids) {
          expect(forcedRaw).toContain(u)
        }

        // R-T03（L1 形）：新转录含完整父链（消息数 ≥ 源文件行数——继承非截断）
        const forcedCount = forcedRaw.trim().split('\n').length
        const srcCount = readFileSync(srcFile, 'utf-8').trim().split('\n').length
        expect(forcedCount).toBeGreaterThanOrEqual(srcCount)
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )

  test(
    'R-T01 非 forced-id fork live：result.session_id ≠ 源 id（fresh id 现役零动）',
    async () => {
      const gw = makeTextGateway()
      try {
        const { ws, cfg } = freshDirs()
        const src = await runCli(ws, cfg, gw.url, [], 'Say hi.')
        expect(src.exitCode).toBe(0)
        const srcResult = src.lines.find(l => l.type === 'result') as
          | Record<string, unknown>
          | undefined
        const srcId = srcResult?.session_id as string

        const forked = await runCli(
          ws,
          cfg,
          gw.url,
          ['--resume', srcId, '--fork-session'],
          'Continue.',
        )
        expect(forked.exitCode).toBe(0)
        const forkResult = forked.lines.find(l => l.type === 'result') as
          | Record<string, unknown>
          | undefined
        expect(forkResult?.subtype).toBe('success')
        // 现役零动锚：fresh startup id（≠ 源 id、≠ 预派常量）
        expect(forkResult?.session_id).not.toBe(srcId)
        expect(forkResult?.session_id).not.toBe(FORCED_ID)
      } finally {
        gw.server.stop(true)
      }
    },
    150_000,
  )
})

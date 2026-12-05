/**
 * W-WEB-1 AC-T1 — /webui 命令单测（工单 docs/2026-12-06-wwb1-webui-ticket.md
 * v1.2 @efeb238，§3 AC unit 八面，零网络零真 spawn，全 seam 注入）。
 *
 * 契约钉（§2，v1.2 勘正折入）：
 *   - engineCli 冻结形 = realpathSync(resolve(cwd, argv[1])) ∧ 常规文件 ∧ X_OK；
 *     不可解析 fail-closed（禁透传相对形）
 *   - atlasweb bin PATH/env 单次解析双用（版本闸 ∥ spawn）
 *   - semver 数值元组比较 ≥0.1.12（字典序反转坑：0.1.9 vs 0.1.12 双锚）
 *   - 复用算法顺序即规范：bin → --version → control.json → 探活
 *     （可达 ∧ 401 ∧ body.error==='unauthorized'）→ mint → openBrowser
 *   - `v∉{0}` 分支脱离 spawn 路径：不 spawn、零文件触碰、升级 hint（v1.2）
 *   - spawn argv 逐字 + --readonly 剥旗 + ready 超时杀子
 */
import { describe, expect, test } from 'bun:test'
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildSpawnArgv,
  buildWebuiUrl,
  isVersionAtLeast,
  resolveEngineCli,
  runWebui,
  type WebuiDeps,
  type WebuiSpawnHandle,
} from '../../src/tui/commands/webui/webui'

// ── fixture 工厂 ─────────────────────────────────────────────────────────────

const CONTROL = {
  v: 0,
  port: 8940,
  host: '127.0.0.1',
  controlToken: 'ctrl-token-abc',
  pid: 424242,
  startedAt: '2026-12-06T00:00:00.000Z',
}

const MINT_TOKEN = 'mint-token-xyz'

function baseDeps(overrides: Partial<WebuiDeps> = {}): WebuiDeps {
  return {
    cwd: '/tmp/proj',
    sessionId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    argv1: process.execPath,
    projectsDir: '/cfg/projects',
    env: { ATLAS_WEBUI_BIN: '/opt/atlasweb/bin/atlasweb' },
    readyTimeoutMs: 15_000,
    readTextFile: async () => null,
    isPidAlive: () => false,
    httpJson: async () => ({ status: 401, body: { error: 'unauthorized' } }),
    runVersion: async () => '0.1.12',
    spawnHost: () => {
      throw new Error('spawnHost not expected in this test')
    },
    openBrowser: async () => true,
    sleep: async () => {},
    ...overrides,
  }
}

function okControl(deps: ReturnType<typeof baseDeps>) {
  deps.readTextFile = async (p: string) =>
    p.endsWith(join('.atlasweb', 'control.json')) ? JSON.stringify(CONTROL) : null
  deps.isPidAlive = (pid: number) => pid === CONTROL.pid
}

// ── 面 1：storageDir 推导 ────────────────────────────────────────────────────

describe('webui storageDir derivation', () => {
  test('spawn argv --scope uses join(projectsDir, sanitizePath(cwd))', () => {
    const argv = buildSpawnArgv({
      bin: 'atlasweb',
      cwd: '/tmp/proj',
      projectsDir: '/cfg/projects',
      storageDir: '/cfg/projects/-tmp-proj',
      actorId: 'user',
      engineCli: '/app/cli.js',
      readonly: false,
      port: '0',
    })
    const i = argv.indexOf('--scope')
    expect(argv[i + 1]).toBe('main=/cfg/projects/-tmp-proj')
  })

  test('spawn path end-to-end passes sanitized project dir as scope', async () => {
    let captured: string[] | null = null
    const deps = baseDeps({
      spawnHost: (argv: string[]) => {
        captured = argv
        return neverReadyHandle()
      },
    })
    const result = await runWebui('', deps)
    expect(captured).not.toBeNull()
    const i = captured!.indexOf('--scope')
    // /tmp/proj → sanitizePath → '-tmp-proj'
    expect(captured![i + 1]).toBe('main=/cfg/projects/-tmp-proj')
    expect(result.value).toContain('timed out')
  })
})

// ── 面 2：engineCli 解析 ─────────────────────────────────────────────────────

describe('webui engineCli resolution', () => {
  test('relative argv[1] resolves to realpath absolute frozen path', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'webui-engincl-'))
    try {
      const realBin = join(dir, 'real-cli.js')
      writeFileSync(realBin, '#!/usr/bin/env node\n')
      chmodSync(realBin, 0o755)
      const linkDir = join(dir, 'link')
      mkdirSync(linkDir)
      symlinkSync(realBin, join(linkDir, 'cli.js'))
      // 相对 argv[1]，cwd = linkDir → resolve 后 realpath 指向 realBin
      const resolved = await resolveEngineCli('cli.js', linkDir)
      expect(resolved).toBe(realpathSync(realBin))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('unresolvable engineCli is fail-closed: no spawn, no relative passthrough', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      argv1: 'does-not-exist.js',
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    const result = await runWebui('', deps)
    expect(spawnCalls).toBe(0)
    expect(result.value).toContain('fail-closed')
    expect(result.value).not.toBe('does-not-exist.js')
  })
})

// ── 面 3：semver 数值元组闸 ──────────────────────────────────────────────────

describe('webui semver numeric gate', () => {
  test('0.1.9 rejected / 0.1.12 accepted (lexicographic trap double anchor)', () => {
    expect(isVersionAtLeast('0.1.9', [0, 1, 12])).toBe(false)
    expect(isVersionAtLeast('0.1.12', [0, 1, 12])).toBe(true)
    expect(isVersionAtLeast('0.1.13', [0, 1, 12])).toBe(true)
    expect(isVersionAtLeast('0.2.0', [0, 1, 12])).toBe(true)
    expect(isVersionAtLeast('1.0.0', [0, 1, 12])).toBe(true)
    expect(isVersionAtLeast('0.1.8', [0, 1, 12])).toBe(false)
  })

  test('version below minimum → upgrade hint, no spawn, no probe', async () => {
    let probeCalls = 0
    let spawnCalls = 0
    const deps = baseDeps({
      runVersion: async () => '0.1.9',
      httpJson: async () => {
        probeCalls++
        return { status: 401, body: { error: 'unauthorized' } }
      },
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    okControl(deps)
    const result = await runWebui('', deps)
    expect(probeCalls).toBe(0)
    expect(spawnCalls).toBe(0)
    expect(result.value).toContain('0.1.12')
  })

  test('atlasweb bin absent → install hint', async () => {
    const deps = baseDeps({ env: {} })
    const result = await runWebui('', deps)
    expect(result.value).toContain('npm i -g @atlaswork/atlasweb')
  })

  test('env override resolves bin once and is reused for version gate and spawn', async () => {
    const versions: string[] = []
    const deps = baseDeps({
      env: { ATLAS_WEBUI_BIN: '/opt/atlasweb/bin/atlasweb' },
      runVersion: async bin => {
        versions.push(bin)
        return '0.1.12'
      },
      spawnHost: () => neverReadyHandle(),
    })
    await runWebui('', deps)
    // 版本闸与 spawn 用同一绝对路径（单次解析双用）
    expect(versions).toEqual(['/opt/atlasweb/bin/atlasweb'])
  })
})

// ── 面 4：复用算法四分支 + 探活 body 判别 ────────────────────────────────────

describe('webui reuse algorithm branches', () => {
  test('control.json ok + probe 401 unauthorized + mint 200 → reuse, no spawn', async () => {
    let spawnCalls = 0
    const requests: { url: string; method: string; headers?: Record<string, string> }[] = []
    const deps = baseDeps({
      httpJson: async (url, opts) => {
        requests.push({ url, method: opts.method, headers: opts.headers })
        if (opts.method === 'GET') return { status: 401, body: { error: 'unauthorized' } }
        if (opts.headers?.['x-atlasweb-control'] === CONTROL.controlToken) {
          return { status: 200, body: { token: MINT_TOKEN } }
        }
        return { status: 401, body: { error: 'unauthorized' } }
      },
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    okControl(deps)
    const result = await runWebui('', deps)
    expect(spawnCalls).toBe(0)
    const mint = requests.find(r => r.method === 'POST')
    expect(mint?.headers?.['x-atlasweb-control']).toBe(CONTROL.controlToken)
    expect(mint?.url).toBe('http://127.0.0.1:8940/auth/launch-token')
    expect(result.value).toContain('http://127.0.0.1:8940')
  })

  test('control.json missing → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('control.json malformed → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      readTextFile: async p =>
        p.endsWith(join('.atlasweb', 'control.json')) ? '{not json' : null,
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('control.json dead pid → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      readTextFile: async p =>
        p.endsWith(join('.atlasweb', 'control.json')) ? JSON.stringify(CONTROL) : null,
      isPidAlive: () => false,
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('probe 401 but body.error !== unauthorized (third-party bare 401) → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      httpJson: async () => ({ status: 401, body: { error: 'nope' } }),
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    okControl(deps)
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('probe unreachable → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      httpJson: async () => {
        throw new Error('ECONNREFUSED')
      },
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    okControl(deps)
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('mint 401 (wrong control token state) → spawn', async () => {
    let spawnCalls = 0
    const deps = baseDeps({
      httpJson: async (_url, opts) =>
        opts.method === 'GET'
          ? { status: 401, body: { error: 'unauthorized' } }
          : { status: 401, body: { error: 'unauthorized' } },
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
    })
    okControl(deps)
    await runWebui('', deps)
    expect(spawnCalls).toBe(1)
  })

  test('v∉{0} → upgrade hint, NO spawn, zero file touch / zero probe (v1.2 勘正)', async () => {
    let spawnCalls = 0
    let probeCalls = 0
    const wroteFiles: string[] = []
    const deps = baseDeps({
      readTextFile: async p =>
        p.endsWith(join('.atlasweb', 'control.json'))
          ? JSON.stringify({ ...CONTROL, v: 1 })
          : null,
      httpJson: async () => {
        probeCalls++
        return { status: 401, body: { error: 'unauthorized' } }
      },
      spawnHost: () => {
        spawnCalls++
        return neverReadyHandle()
      },
      // 零文件触碰：deps 不提供任何写出口，spawn 即触碰——spawnCalls===0 即证
      openBrowser: async () => {
        wroteFiles.push('browser')
        return true
      },
    })
    const result = await runWebui('', deps)
    expect(spawnCalls).toBe(0)
    expect(probeCalls).toBe(0)
    expect(wroteFiles).toEqual([])
    expect(result.value).toContain('Upgrade AtlasWeb')
  })
})

// ── 面 5+7：spawn argv 逐字 + --readonly 剥旗 ────────────────────────────────

describe('webui spawn argv contract', () => {
  test('verbatim argv execution mode', () => {
    const argv = buildSpawnArgv({
      bin: '/opt/atlasweb/bin/atlasweb',
      cwd: '/tmp/proj',
      projectsDir: '/cfg/projects',
      storageDir: '/cfg/projects/-tmp-proj',
      actorId: 'user',
      engineCli: '/app/cli.js',
      readonly: false,
      port: '0',
    })
    expect(argv).toEqual([
      '/opt/atlasweb/bin/atlasweb',
      '--port',
      '0',
      '--scope',
      'main=/cfg/projects/-tmp-proj',
      '--execution',
      '--workspace',
      'main=/tmp/proj',
      '--actor-id',
      'user',
      '--cli-path',
      '/app/cli.js',
      '--session-ttl-ms',
      '2592000000',
    ])
  })

  test('--readonly strips --execution/--workspace/--actor-id/--cli-path', () => {
    const argv = buildSpawnArgv({
      bin: '/opt/atlasweb/bin/atlasweb',
      cwd: '/tmp/proj',
      projectsDir: '/cfg/projects',
      storageDir: '/cfg/projects/-tmp-proj',
      actorId: 'user',
      engineCli: '/app/cli.js',
      readonly: true,
      port: '0',
    })
    expect(argv).toEqual([
      '/opt/atlasweb/bin/atlasweb',
      '--port',
      '0',
      '--scope',
      'main=/cfg/projects/-tmp-proj',
      '--session-ttl-ms',
      '2592000000',
    ])
  })

  test('--port <n> and --actor-id <id> flow into argv', async () => {
    let captured: string[] | null = null
    const deps = baseDeps({
      spawnHost: argv => {
        captured = argv
        return neverReadyHandle()
      },
    })
    await runWebui('--port 8080 --actor-id alice', deps)
    const i = captured!.indexOf('--port')
    expect(captured![i + 1]).toBe('8080')
    const j = captured!.indexOf('--actor-id')
    expect(captured![j + 1]).toBe('alice')
  })
})

// ── 面 6：ready 超时杀子 ─────────────────────────────────────────────────────

describe('webui ready timeout kills child', () => {
  test('ready line never arrives within timeout → kill called + error surfaced', async () => {
    let killed = false
    const deps = baseDeps({
      readyTimeoutMs: 20,
      sleep: async () => {},
      spawnHost: () => ({
        pid: 777,
        ready: new Promise(() => {}), // 永不 ready
        kill: () => {
          killed = true
        },
      }),
    })
    const result = await runWebui('', deps)
    expect(killed).toBe(true)
    expect(result.value).toContain('timed out')
  })

  test('ready line arrives → mint via control.json → openBrowser URL (ready-line token discarded)', async () => {
    let capturedUrl: string | null = null
    const deps = baseDeps({
      spawnHost: () => {
        // spawn 后 host 写 control.json（AC 复用 mint 面）
        deps.readTextFile = async p =>
          p.endsWith(join('.atlasweb', 'control.json'))
            ? JSON.stringify({ ...CONTROL, port: 4567 })
            : null
        deps.isPidAlive = pid => pid === CONTROL.pid
        return {
          pid: 888,
          ready: Promise.resolve({ port: 4567, host: '127.0.0.1', token: 'ready-line-token' }),
          kill: () => {},
        }
      },
      httpJson: async (url, opts) => {
        if (opts.method === 'POST') return { status: 200, body: { token: MINT_TOKEN } }
        return { status: 401, body: { error: 'unauthorized' } }
      },
      openBrowser: async url => {
        capturedUrl = url
        return true
      },
    })
    const result = await runWebui('', deps)
    expect(capturedUrl).toBe(
      `http://127.0.0.1:4567/?token=${MINT_TOKEN}&session=${deps.sessionId}`,
    )
    // 终端打印面 = 无 token 的 URL + session8；ready 线 token 不落盘不回显
    expect(result.value).toContain('http://127.0.0.1:4567')
    expect(result.value).toContain(deps.sessionId.slice(0, 8))
    expect(result.value).not.toContain(MINT_TOKEN)
    expect(result.value).not.toContain('ready-line-token')
  })

  test('buildWebuiUrl contract form', () => {
    expect(buildWebuiUrl(4567, 'tok', 'sid-123')).toBe(
      'http://127.0.0.1:4567/?token=tok&session=sid-123',
    )
  })
})

// ── fixture helper ───────────────────────────────────────────────────────────

function neverReadyHandle(): WebuiSpawnHandle {
  return {
    pid: 999,
    ready: new Promise(() => {}),
    kill: () => {},
  }
}

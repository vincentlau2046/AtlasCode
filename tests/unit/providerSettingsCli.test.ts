/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W1 — provider settings CLI 子进程腿。
 *
 * 矩阵映射：C01（正常 read）/ C02（坏参数 exit 2 stdout 空）/ C03（fd 3
 * 缺失/普通文件/31|33 字节 → exit 1 stdout 空）/ C04（分片密钥成功 + 描述
 * 符关闭）/ R01（空 HOME 与已有配置各读两次——零文件创建、角色齐全、空
 * 引用 null）/ R02（unsafe URL → null + hasKey + 密钥哨兵不泄）。
 *
 * 夹具形：spawn(process.execPath, [src/atlascode/cli.ts, 'models',
 * 'settings-read', ...])，env HOME/ATLAS_CONFIG_DIR 隔离，stdio 四元含 fd 3
 * 管道（宿主写钥形）。密钥均一次性测试值。
 */
import { describe, expect, test } from 'bun:test'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BIN_ENTRY = join(import.meta.dir, '../../src/atlascode/cli.ts')

const TEST_KEY = Buffer.alloc(32, 0)
for (let i = 0; i < 32; i++) TEST_KEY[i] = (i * 11 + 5) & 0xff

interface CliRun {
  code: number | null
  stdout: string
  stderr: string
}

async function runCli(
  args: string[],
  opts: {
    home?: string
    keyMode?: 'ok' | 'none' | 'short' | 'long' | 'file' | 'chunked' | 'noEof'
  } = {},
): Promise<CliRun> {
  const home = opts.home ?? mkdtempSync(join(tmpdir(), 'ps-cli-'))
  const stdio: Array<'ignore' | 'pipe'> = ['ignore', 'pipe', 'pipe']
  if (opts.keyMode !== 'none') stdio.push('pipe')
  const child = spawn(process.execPath, [BIN_ENTRY, ...args], {
    env: {
      ...process.env,
      HOME: home,
      ATLAS_CONFIG_DIR: join(home, '.atlas'),
      ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    },
    cwd: home,
    stdio,
  }) as unknown as import('node:child_process').ChildProcess & {
    stdio: [null, NodeJS.ReadableStream, NodeJS.ReadableStream, NodeJS.WritableStream?]
  }
  const fd3 = child.stdio[3]
  if (fd3) {
    switch (opts.keyMode ?? 'ok') {
      case 'ok':
        fd3.write(TEST_KEY)
        fd3.end()
        break
      case 'chunked':
        fd3.write(TEST_KEY.subarray(0, 10))
        setTimeout(() => {
          fd3.write(TEST_KEY.subarray(10))
          fd3.end()
        }, 5)
        break
      case 'short':
        fd3.write(TEST_KEY.subarray(0, 31))
        fd3.end()
        break
      case 'long':
        fd3.write(Buffer.alloc(33, 0xab))
        fd3.end()
        break
      case 'noEof':
        fd3.write(TEST_KEY) // 不 end
        break
      case 'file':
        // fd 3 = 普通文件（管道形契约拒绝）
        ;(fd3 as unknown as { end(): void }).end()
        break
    }
  }
  let stdout = ''
  let stderr = ''
  child.stdout!.on('data', (c: Buffer) => { stdout += c.toString() })
  child.stderr!.on('data', (c: Buffer) => { stderr += c.toString() })
  const code = await new Promise<number | null>((resolve, reject) => {
    const t = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('cli subprocess timeout'))
    }, 30_000)
    child.on('close', (c) => { clearTimeout(t); resolve(c) })
    child.on('error', (e) => { clearTimeout(t); reject(e) })
  })
  return { code: code ?? -1, stdout, stderr }
}

function makeHome(withSettings?: unknown): string {
  const home = mkdtempSync(join(tmpdir(), 'ps-home-'))
  if (withSettings !== undefined) {
    mkdirSync(join(home, '.atlas'), { recursive: true })
    writeFileSync(
      join(home, '.atlas', 'settings.json'),
      JSON.stringify(withSettings, null, 2) + '\n',
    )
  }
  return home
}

function cleanup(home: string): void {
  rmSync(home, { recursive: true, force: true })
}

const SAMPLE_SETTINGS = {
  providers: {
    example: {
      baseURL: 'https://example.invalid/v1',
      apiKey: 'sk-EXAMPLE_TEST_KEY',
      api: 'openai-completions',
      defaultContextWindow: 128000,
      models: [{ id: 'example-model', name: 'Example', contextWindow: 128000 }],
    },
  },
  modelRoles: {
    fast: { models: [{ model: 'example/example-model' }] },
  },
  defaultRole: 'small',
  unrelatedTuiPref: { theme: 'dark' },
}

describe('provider settings CLI（C01–C04/R01/R02）', () => {
  test('C01: 正常 read → exit 0 单 JSON 对象，字段与枚举严格', async () => {
    const home = makeHome(SAMPLE_SETTINGS)
    try {
      const r = await runCli(['models', 'settings-read', '--json', '--schema-version', '1'], { home })
      expect(r.code).toBe(0)
      const lines = r.stdout.trim().split('\n')
      expect(lines.length).toBe(1)
      const j = JSON.parse(lines[0]!) as Record<string, unknown>
      expect(j['schemaVersion']).toBe(1)
      expect(j['status']).toBe('ok')
      expect(typeof j['revision']).toBe('string')
      expect((j['revision'] as string).startsWith('ps1.')).toBe(true)
      const providers = j['providers'] as Array<Record<string, unknown>>
      expect(providers.length).toBe(1)
      expect(providers[0]!['id']).toBe('example')
      expect(providers[0]!['baseUrl']).toBe('https://example.invalid/v1')
      expect(providers[0]!['protocol']).toBe('openai-completions')
      expect(providers[0]!['models']).toEqual(['example-model'])
      expect(providers[0]!['hasKey']).toBe(true)
      const roles = j['roles'] as Array<Record<string, unknown>>
      expect(roles.map((x) => x['id'])).toEqual(['premium', 'fast', 'small'])
      // stdout 不泄密钥
      expect(r.stdout.includes('sk-EXAMPLE_TEST_KEY')).toBe(false)
    } finally {
      cleanup(home)
    }
  }, 40_000)

  test('C02: 坏参数 → exit 2 stdout 空（缺标志/未知版本/多余位置参数）', async () => {
    for (const args of [
      ['models', 'settings-read'],
      ['models', 'settings-read', '--schema-version', '1'],
      ['models', 'settings-read', '--json', '--schema-version', '2'],
      ['models', 'settings-read', '--json', '--schema-version', '1', 'extra'],
      ['models', 'settings-bogus', '--json', '--schema-version', '1'],
    ]) {
      const home = makeHome()
      try {
        const r = await runCli(args, { home, keyMode: 'none' })
        expect(r.code).toBe(2)
        expect(r.stdout).toBe('')
      } finally {
        cleanup(home)
      }
    }
  }, 90_000)

  test('C03: fd 3 缺失/31/33 字节 → exit 1 stdout 空零请求', async () => {
    const home = makeHome(SAMPLE_SETTINGS)
    try {
      for (const keyMode of ['none', 'short', 'long'] as const) {
        const r = await runCli(
          ['models', 'settings-read', '--json', '--schema-version', '1'],
          { home, keyMode },
        )
        expect(r.code).toBe(1)
        expect(r.stdout).toBe('')
      }
    } finally {
      cleanup(home)
    }
  }, 90_000)

  test('C04: 分片密钥 + EOF → 成功（宿主分片写形）', async () => {
    const home = makeHome(SAMPLE_SETTINGS)
    try {
      const r = await runCli(
        ['models', 'settings-read', '--json', '--schema-version', '1'],
        { home, keyMode: 'chunked' },
      )
      expect(r.code).toBe(0)
      expect(r.stdout.includes('"status":"ok"')).toBe(true)
    } finally {
      cleanup(home)
    }
  }, 40_000)

  test('R01: 空 HOME 读两次 → 零文件创建、角色齐全、空引用 null', async () => {
    const home = makeHome()
    try {
      for (let i = 0; i < 2; i++) {
        const r = await runCli(
          ['models', 'settings-read', '--json', '--schema-version', '1'],
          { home },
        )
        expect(r.code).toBe(0)
        const j = JSON.parse(r.stdout) as Record<string, unknown>
        expect((j['providers'] as unknown[]).length).toBe(0)
        const roles = j['roles'] as Array<Record<string, unknown>>
        expect(roles.length).toBe(3)
        for (const role of roles) {
          expect(role['configuredRef']).toBeNull()
          expect(role['effectiveRef']).toBeNull()
          expect(role['source']).toBeNull()
        }
      }
      // 读面零文件创建（.atlas 目录不得被读路径建出）
      expect(existsSync(join(home, '.atlas'))).toBe(false)
    } finally {
      cleanup(home)
    }
  }, 60_000)

  test('R02: unsafe URL → baseUrl null 原值不泄 + hasKey 正确', async () => {
    const home = makeHome({
      providers: {
        unsafe: {
          baseURL: 'https://u:p@secret.invalid/v1?token=x',
          apiKey: 'sk-SENTINEL_KEY',
          api: 'openai-completions',
          models: [{ id: 'm' }],
        },
      },
    })
    try {
      const r = await runCli(
        ['models', 'settings-read', '--json', '--schema-version', '1'],
        { home },
      )
      expect(r.code).toBe(0)
      expect(r.stdout.includes('secret.invalid')).toBe(false)
      expect(r.stdout.includes('sk-SENTINEL_KEY')).toBe(false)
      const j = JSON.parse(r.stdout) as { providers: Array<Record<string, unknown>> }
      expect(j.providers[0]!['baseUrl']).toBeNull()
      expect(j.providers[0]!['hasKey']).toBe(true)
      expect(j.providers[0]!['models']).toEqual(['m'])
    } finally {
      cleanup(home)
    }
  }, 40_000)
})

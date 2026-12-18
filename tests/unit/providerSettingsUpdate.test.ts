/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W3 — settings-update 子进程腿。
 *
 * 矩阵映射：U01–U05/U07（更新语义与拒绝路径）+ C05（stdin 管线边界）+
 * §2a-4 conflict content+mtime 双不变。核心级 U06（决策表锁结构）在
 * providerSettingsCore.test.ts 纯函数腿。
 * 流程形：settings-read 得 revision₀ → settings-update(revision₀) → 重读。
 */
import { describe, expect, test } from 'bun:test'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BIN_ENTRY = join(import.meta.dir, '../../src/atlascode/cli.ts')

const TEST_KEY = Buffer.alloc(32, 0)
for (let i = 0; i < 32; i++) TEST_KEY[i] = (i * 13 + 1) & 0xff

interface CliRun {
  code: number | null
  stdout: string
  stderr: string
}

async function runCli(
  args: string[],
  opts: {
    home: string
    stdin?: string
    stdinNoEnd?: boolean
  },
): Promise<CliRun> {
  const child = spawn(process.execPath, [BIN_ENTRY, ...args], {
    env: {
      ...process.env,
      HOME: opts.home,
      ATLAS_CONFIG_DIR: join(opts.home, '.atlas'),
      ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
      ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    },
    cwd: opts.home,
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
  }) as unknown as import('node:child_process').ChildProcess & {
    stdio: [NodeJS.WritableStream, NodeJS.ReadableStream, NodeJS.ReadableStream, NodeJS.WritableStream]
  }
  child.stdio[3]!.write(TEST_KEY)
  child.stdio[3]!.end()
  if (opts.stdin !== undefined) child.stdin!.write(opts.stdin)
  if (!opts.stdinNoEnd) child.stdin!.end()
  let stdout = ''
  let stderr = ''
  child.stdout!.on('data', (c: Buffer) => { stdout += c.toString() })
  child.stderr!.on('data', (c: Buffer) => { stderr += c.toString() })
  const code = await new Promise<number | null>((resolve, reject) => {
    const t = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`timeout: ${stderr}`)) }, 40_000)
    child.on('close', (c) => { clearTimeout(t); resolve(c) })
    child.on('error', (e) => { clearTimeout(t); reject(e) })
  })
  return { code: code ?? -1, stdout, stderr }
}

function makeHome(settings: unknown): string {
  const home = mkdtempSync(join(tmpdir(), 'ps-upd-'))
  mkdirSync(join(home, '.atlas'), { recursive: true })
  writeFileSync(join(home, '.atlas', 'settings.json'), JSON.stringify(settings, null, 2) + '\n')
  return home
}

async function readRevision(home: string): Promise<{ rev: string; full: Record<string, unknown> }> {
  const r = await runCli(['models', 'settings-read', '--json', '--schema-version', '1'], { home })
  expect(r.code).toBe(0)
  const j = JSON.parse(r.stdout) as Record<string, unknown>
  return { rev: j['revision'] as string, full: j }
}

const BASE_SETTINGS = {
  providers: {
    example: {
      baseURL: 'https://example.invalid/v1',
      apiKey: 'sk-EXAMPLE_OLD',
      api: 'openai-completions',
      defaultContextWindow: 128000,
      models: [{ id: 'm1', name: 'M One', contextWindow: 128000 }, { id: 'm2' }],
    },
    other: {
      baseURL: 'https://other.invalid/v1',
      apiKey: 'sk-OTHER',
      api: 'openai-completions',
      models: [{ id: 'o1' }],
    },
  },
  modelRoles: {
    fast: { models: [{ model: 'example/m1' }] },
  },
  defaultRole: 'small',
  unrelatedTopLevel: { keep: true },
}

async function update(
  home: string,
  body: Record<string, unknown>,
): Promise<CliRun> {
  return runCli(['models', 'settings-update', '--json', '--schema-version', '1'], {
    home,
    stdin: JSON.stringify(body),
  })
}

function settingsOf(home: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(home, '.atlas', 'settings.json'), 'utf8'))
}

describe('settings-update（U 簇）', () => {
  test('U01: 新增 Provider 并同次绑定角色 → ok，重读正确', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const { rev } = await readRevision(home)
      const r = await update(home, {
        revision: rev,
        provider: {
          id: 'newp',
          baseUrl: 'https://newp.invalid/v1',
          protocol: 'openai-completions',
          models: ['n1'],
          credential: { operation: 'replace', value: 'sk-NEWP' },
        },
        roles: [{ id: 'small', ref: 'newp/n1' }],
      })
      expect(r.code).toBe(0)
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      const s = settingsOf(home) as {
        providers: Record<string, Record<string, unknown>>
        modelRoles: Record<string, Record<string, unknown>>
      }
      expect(s.providers['newp']!['apiKey']).toBe('sk-NEWP')
      expect((s.providers['newp']!['models'] as unknown[])[0]).toEqual({ id: 'n1', name: 'n1' })
      expect(s.modelRoles['small']!['model']).toBe('newp/n1')
      // stdout 不回显凭据
      expect(r.stdout.includes('sk-NEWP')).toBe(false)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 60_000)

  test('U02: 仅角色/provider 局部变更 → 其余字段/未知属性/元数据/密钥保留', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const { rev } = await readRevision(home)
      // 仅角色（改 fast 首选为 m2）
      let r = await update(home, { revision: rev, roles: [{ id: 'fast', ref: 'example/m2' }] })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      let s = settingsOf(home) as Record<string, unknown>
      expect((s['modelRoles'] as Record<string, Record<string, unknown>>)['fast']!['model']).toBe('example/m2')
      expect(s['unrelatedTopLevel']).toEqual({ keep: true })
      expect(s['defaultRole']).toBe('small')
      // 池首对齐 + 原池成员保序保元数据
      const fastPool = ((s['modelRoles'] as Record<string, Record<string, unknown>>)['fast']!['models']) as unknown[]
      expect((fastPool[0] as Record<string, unknown>)['model']).toBe('example/m2')
      // 仅 provider protocol 变更：baseURL/apiKey/模型元数据保留
      const { rev: rev2 } = await readRevision(home)
      r = await update(home, {
        revision: rev2,
        provider: { id: 'example', protocol: 'openai-completions' },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      s = settingsOf(home)
      const ex = (s['providers'] as Record<string, Record<string, unknown>>)['example']!
      expect(ex['baseURL']).toBe('https://example.invalid/v1')
      expect(ex['apiKey']).toBe('sk-EXAMPLE_OLD')
      expect((ex['models'] as unknown[])[0]).toEqual({ id: 'm1', name: 'M One', contextWindow: 128000 })
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 90_000)

  test('U03: credential replace ok 不回显；陈旧 revision → conflict content+mtime 双不变', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const file = join(home, '.atlas', 'settings.json')
      const { rev } = await readRevision(home)
      // replace（地址不变 → keep 语义合法，replace 也合法）
      const r = await update(home, {
        revision: rev,
        provider: { id: 'example', credential: { operation: 'replace', value: 'sk-ROTATED' } },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      expect(r.stdout.includes('sk-ROTATED')).toBe(false)
      expect((settingsOf(home) as Record<string, Record<string, unknown>>)['providers'] && ((settingsOf(home) as { providers: Record<string, Record<string, unknown>> })['providers']['example']!['apiKey'])).toBe('sk-ROTATED')
      // 陈旧 revision → conflict；content+mtime 双不变
      const beforeContent = readFileSync(file, 'utf8')
      // mtimeMs 含亚毫秒浮点（bun stat 二次读取分数位抖动）→ 取整比较
      const beforeMtime = Math.floor(statSync(file).mtimeMs)
      utimesSync(file, new Date(beforeMtime), new Date(beforeMtime))
      const r2 = await update(home, {
        revision: rev, // 已陈旧（上一步成功后 revision 轮换）
        roles: [{ id: 'fast', ref: 'example/m1' }],
      })
      expect(JSON.parse(r2.stdout)['status']).toBe('conflict')
      expect(readFileSync(file, 'utf8')).toBe(beforeContent)
      expect(Math.floor(statSync(file).mtimeMs)).toBe(beforeMtime)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 90_000)

  test('U04/D1: 已有密钥跨源换址 omit/keep → denied 整单不写；replace → ok', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const file = join(home, '.atlas', 'settings.json')
      const { rev } = await readRevision(home)
      // 省略凭据换址 → denied，整单不写
      const before = readFileSync(file, 'utf8')
      const beforeMtime = Math.floor(statSync(file).mtimeMs)
      let r = await update(home, {
        revision: rev,
        provider: { id: 'example', baseUrl: 'https://moved.invalid/v2' },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('denied')
      expect(readFileSync(file, 'utf8')).toBe(before)
      expect(Math.floor(statSync(file).mtimeMs)).toBe(beforeMtime)
      // keep 显式 → denied
      r = await update(home, {
        revision: rev,
        provider: {
          id: 'example',
          baseUrl: 'https://moved.invalid/v2',
          credential: { operation: 'keep' },
        },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('denied')
      expect(readFileSync(file, 'utf8')).toBe(before)
      // 合法 replace → ok（密钥不落 stdout）
      r = await update(home, {
        revision: rev,
        provider: {
          id: 'example',
          baseUrl: 'https://moved.invalid/v2',
          credential: { operation: 'replace', value: 'sk-MOVED' },
        },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      expect(r.stdout.includes('sk-MOVED')).toBe(false)
      expect(((settingsOf(home) as { providers: Record<string, Record<string, unknown>> })['providers']['example']!['baseURL'])).toBe('https://moved.invalid/v2')
      // 同源换路径 keep → denied（§2a-3 path 在比较内）
      const { rev: rev2 } = await readRevision(home)
      r = await update(home, {
        revision: rev2,
        provider: { id: 'example', baseUrl: 'https://moved.invalid/v3', credential: { operation: 'keep' } },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('denied')
      // 地址不变 keep → ok
      const { rev: rev3 } = await readRevision(home)
      r = await update(home, {
        revision: rev3,
        provider: { id: 'example', baseUrl: 'https://moved.invalid/v2', credential: { operation: 'keep' } },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 120_000)

  test('U05/D2: 单成员池清空连带删池；多成员池清空 denied', async () => {
    const home = makeHome({
      ...BASE_SETTINGS,
      modelRoles: {
        fast: { models: [{ model: 'example/m1' }] }, // 单成员池
        premium: { models: [{ model: 'example/m1' }, { model: 'example/m2' }] }, // 多成员
      },
    })
    try {
      const { rev } = await readRevision(home)
      // 单成员池清空 → ok（直配无、池连带删）
      let r = await update(home, { revision: rev, roles: [{ id: 'fast', ref: null }] })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      let s = settingsOf(home) as { modelRoles: Record<string, Record<string, unknown>> }
      expect(s.modelRoles['fast']).toBeUndefined()
      // 多成员池清空 → denied
      const { rev: rev2 } = await readRevision(home)
      r = await update(home, { revision: rev2, roles: [{ id: 'premium', ref: null }] })
      expect(JSON.parse(r.stdout)['status']).toBe('denied')
      s = settingsOf(home) as { modelRoles: Record<string, Record<string, unknown>> }
      expect(Array.isArray(s.modelRoles['premium']!['models'])).toBe(true)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 90_000)

  test('U05/D3: 未引用成员可移除；悬空引用整单拒绝', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const { rev } = await readRevision(home)
      // m2 未被引用 → 移除 ok
      let r = await update(home, { revision: rev, provider: { id: 'example', models: ['m1'] } })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
      expect(((settingsOf(home) as { providers: Record<string, Record<string, unknown>> })['providers']['example']!['models'] as unknown[]).length).toBe(1)
      // 悬空：把 fast 首选指到被移除的 m2 → invalid
      const { rev: rev2 } = await readRevision(home)
      r = await update(home, { revision: rev2, roles: [{ id: 'fast', ref: 'example/m2' }] })
      expect(JSON.parse(r.stdout)['status']).toBe('invalid')
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 90_000)

  test('U07: 不完整新增/危险字段/重复模型/空补丁 → invalid', async () => {
    const home = makeHome(BASE_SETTINGS)
    try {
      const { rev } = await readRevision(home)
      const cases: Array<Record<string, unknown>> = [
        // 不完整新增（缺 models）
        { revision: rev, provider: { id: 'half', baseUrl: 'https://h.invalid', protocol: 'openai-completions' } },
        // 危险字段（未知顶层键）
        { revision: rev, roles: [{ id: 'fast', ref: 'example/m1' }], evil: { policy: true } },
        // 未知 provider 字段
        { revision: rev, provider: { id: 'example', defaultRole: 'x' } },
        // 同单重复模型 id
        { revision: rev, provider: { id: 'example', models: ['m1', 'm1'] } },
        // 空 patch
        { revision: rev },
        // 未知角色
        { revision: rev, roles: [{ id: 'boss', ref: 'example/m1' }] },
        // baseUrl 显式 null（§2a-1 钉 invalid）
        { revision: rev, provider: { id: 'example', baseUrl: null } },
      ]
      for (const body of cases) {
        const r = await update(home, body)
        expect(r.code).toBe(0)
        expect(JSON.parse(r.stdout)['status']).toBe('invalid')
      }
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 150_000)

  test('C05: stdin 管线——合法大对象可用；超限/截断 UTF-8/多 JSON/无 EOF → invalid', async () => {
    // 合法大对象（~200KiB：bulk provider 整表替换同表）
    const bulkIds = Array.from({ length: 4000 }, (_, i) => `m${i}`)
    const home = makeHome({
      providers: {
        bulk: {
          baseURL: 'https://bulk.invalid/v1',
          api: 'openai-completions',
          models: bulkIds.map((id) => ({ id })),
        },
      },
    })
    try {
      const { rev } = await readRevision(home)
      const r = await update(home, {
        revision: rev,
        provider: { id: 'bulk', models: bulkIds },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('ok')
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
    // 超限（>256KiB pad 串）→ invalid
    const home2 = makeHome(BASE_SETTINGS)
    try {
      const { rev } = await readRevision(home2)
      const big = 'x'.repeat(300 * 1024)
      const r = await update(home2, {
        revision: rev,
        provider: { id: 'example', protocol: big },
      })
      expect(JSON.parse(r.stdout)['status']).toBe('invalid')
      // 截断 UTF-8 → invalid
      const truncated = Buffer.from(JSON.stringify({ revision: rev, roles: [{ id: 'fast', ref: 'example/m1' }] }), 'utf8').subarray(0, 30)
      const r2 = await runCli(['models', 'settings-update', '--json', '--schema-version', '1'], {
        home: home2,
        stdin: truncated.toString('latin1'),
      })
      expect(JSON.parse(r2.stdout)['status']).toBe('invalid')
      // 多个 JSON 对象 → invalid
      const r3 = await update(home2, { revision: rev, roles: [{ id: 'fast', ref: 'example/m1' }] }) // 先消费
      void r3
      const { rev: rev3 } = await readRevision(home2)
      const r4 = await runCli(['models', 'settings-update', '--json', '--schema-version', '1'], {
        home: home2,
        stdin: JSON.stringify({ revision: rev3, roles: [] }) + JSON.stringify({ revision: rev3, roles: [] }),
      })
      expect(JSON.parse(r4.stdout)['status']).toBe('invalid')
      // 无 EOF → 5s 时限 → invalid（慢腿）
      const { rev: rev4 } = await readRevision(home2)
      const r5 = await runCli(['models', 'settings-update', '--json', '--schema-version', '1'], {
        home: home2,
        stdin: JSON.stringify({ revision: rev4, roles: [{ id: 'fast', ref: 'example/m1' }] }),
        stdinNoEnd: true,
      })
      expect(JSON.parse(r5.stdout)['status']).toBe('invalid')
    } finally {
      rmSync(home2, { recursive: true, force: true })
    }
  }, 180_000)
})

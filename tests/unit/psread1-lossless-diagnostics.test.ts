/**
 * W-PSREAD-1（2026-12-26，F4 双签 @96f42931）——settings-read 无损门定位
 * 显文 + 投影韧性判别腿。
 *
 * 三修形：
 *   A = handler（handlers/providerSettings.ts）以通用串覆盖 ProviderSettings
 *       CorruptionError 定位显文 → 传播既有 error.message（exit 1 空 stdout
 *       D4 契约形不动）。
 *   B = providerSettingsCore 去重复 id corruption class（投影形状零变
 *       models 恒 string[]，重复 id 两次诚实呈现；D4 仅真不可表达域触发）。
 *   C = 写面防再入门已在树（parseUpdateRequest duplicate 拒绝，§0 §0 复核
 *       增量发现）→ existing-behavior 锁腿（防退化）。
 *
 * 夹具：tests/fixtures/provider-settings-live-dup.json = live cfg 副本脱敏
 * 形（iff.models 含 glm-5.3 ×2 完全重复条目=触发格；apiKey 全数哨兵化零真
 * 密钥）。fd3 密钥管道 = FIFO 形（mkfifo + 'w+' 打开 + 关闭 EOF——工单 §2
 * 夹具形要求）。
 */
import { describe, expect, test } from 'bun:test'
import { execFileSync, spawn } from 'node:child_process'
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  extractProviderViews,
  parseUpdateRequest,
  ProviderSettingsCorruptionError,
  ProviderSettingsInvalidError,
} from '../../src/cli/providerSettingsCore'

const BIN_ENTRY = join(import.meta.dir, '../../src/atlascode/cli.ts')
const LIVE_DUP_FIXTURE = join(
  import.meta.dir,
  '../fixtures/provider-settings-live-dup.json',
)

const TEST_KEY = Buffer.alloc(32, 0)
for (let i = 0; i < 32; i++) TEST_KEY[i] = (i * 11 + 5) & 0xff

interface CliRun {
  code: number | null
  stdout: string
  stderr: string
}

/** fd3 = FIFO 形（mkfifo + 父 'w+' 立写端 → 'r' 开读端予子 → writeSync+关 = 32B+EOF）。 */
async function runCliFifo(
  settings: string | null,
): Promise<CliRun> {
  const home = mkdtempSync(join(tmpdir(), 'psread1-'))
  if (settings !== null) {
    const cfgDir = join(home, '.atlas')
    mkdirSync(cfgDir, { recursive: true })
    writeFileSync(join(cfgDir, 'settings.json'), settings)
  }
  const fifo = join(home, 'key.fifo')
  execFileSync('mkfifo', [fifo])
  // 'w+' 先开（零阻塞，确立写端）→ 'r' 读端随即可开（有写端在场）
  const fdW = openSync(fifo, 'w+')
  const fdR = openSync(fifo, 'r')
  const child = spawn(
    process.execPath,
    [BIN_ENTRY, 'models', 'settings-read', '--json', '--schema-version', '1'],
    {
      env: {
        ...process.env,
        HOME: home,
        ATLAS_CONFIG_DIR: join(home, '.atlas'),
        ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL: '1',
        ATLAS_DISABLE_ATLAS_MARKETPLACE_AUTOINSTALL: '1',
        ATLAS_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
      },
      cwd: home,
      // fd3 = FIFO 读端（O_RDONLY——子进程自身非写端，父写毕关闭即真 EOF）
      stdio: ['ignore', 'pipe', 'pipe', fdR],
    },
  ) as unknown as import('node:child_process').ChildProcess
  writeFileSync(fdW, TEST_KEY)
  closeSync(fdW)
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (c: Buffer) => (stdout += c.toString()))
  child.stderr.on('data', (c: Buffer) => (stderr += c.toString()))
  const code: number | null = await new Promise((resolve) =>
    child.on('close', (c) => resolve(c)),
  )
  try {
    closeSync(fdR)
  } catch {
    // 已随子进程关闭
  }
  rmSync(home, { recursive: true, force: true })
  return { code, stdout, stderr }
}

/** 合成 cfg（R2/R3 定位显文 + D4 负控腿用）。 */
function synthSettings(providers: unknown): string {
  return JSON.stringify({ providers })
}

describe('W-PSREAD-1 B 形：重复条目格（live 副本脱敏 fixture，fd3 FIFO 形）', () => {
  test('R1: 修后 rc=0 + 重复 id 两次诚实呈现 + 投影形状零变（全字段）', async () => {
    const settings = readFileSync(LIVE_DUP_FIXTURE, 'utf8')
    const r = await runCliFifo(settings)
    expect(r.code).toBe(0)
    expect(r.stderr).toBe('')
    const resp = JSON.parse(r.stdout) as {
      providers: Array<{
        id: string
        models: string[]
        hasKey: boolean
        baseUrl: string | null
        protocol: string | null
      }>
    }
    const iff = resp.providers.find((p) => p.id === 'iff')
    expect(iff).toBeDefined()
    // B 形核心：重复 id 两次诚实呈现（修前 = corruption rc1 砖化整面）
    expect(iff!.models.filter((m) => m === 'glm-5.3').length).toBe(2)
    // 投影形状零变：models 恒 string[]，其余字段在位
    expect(Array.isArray(iff!.models)).toBe(true)
    expect(iff!.hasKey).toBe(true)
    expect(typeof iff!.baseUrl === 'string' || iff!.baseUrl === null).toBe(true)
    // 双 provider 全字段：qianfan 不被单条重复 id 砖化
    const qf = resp.providers.find((p) => p.id === 'qianfan')
    expect(qf).toBeDefined()
    expect(qf!.models).toEqual([
      'glm-5.3-flash',
      'glm-5.3',
      'deepseek-v4.1-flash',
      'deepseek-v4-pro-0813',
    ])
    // 密钥哨兵不泄（fixture 脱敏哨兵 → hasKey 真、原值零在树）
    expect(r.stdout).not.toContain('sk-iff')
    expect(r.stdout).not.toContain('bce-v3')
  })
})

describe('W-PSREAD-1 A 形：定位显文传播（D4 契约形不动）', () => {
  test('R2: models not array → rc1 空 stdout + stderr 携 error.message 定位', async () => {
    const r = await runCliFifo(
      synthSettings({ p1: { models: 'oops' } }),
    )
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain(
      'configuration cannot be represented losslessly: ' +
        "provider 'p1' models is not an array",
    )
  })

  test('R3a: providers not object → 门仍触发 + 定位显文（核级直腿——CLI 车道该形被 SettingsSchema z.record 前置拦截弃面，class 为核级防御带）', () => {
    expect(() => extractProviderViews({ providers: 'oops' })).toThrow(
      ProviderSettingsCorruptionError,
    )
    try {
      extractProviderViews({ providers: 'oops' })
    } catch (e) {
      expect((e as Error).message).toBe('providers table is not an object')
    }
  })

  test('R3b: provider not object → 门仍触发 + 定位显文', async () => {
    const r = await runCliFifo(synthSettings({ bad: 42 }))
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain(
      "provider 'bad' is not an object",
    )
  })

  test('R3c: models entry without string id → 门仍触发 + 定位显文', async () => {
    const r = await runCliFifo(
      synthSettings({ p1: { models: [{ noId: true }] } }),
    )
    expect(r.code).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain(
      "provider 'p1' has a models entry without a string id",
    )
  })
})

describe('W-PSREAD-1 C 形：写面防再入门锁腿（existing-behavior，§0 增量采认）', () => {
  test('R4a: parseUpdateRequest duplicate model id → invalid', () => {
    expect(() =>
      parseUpdateRequest({
        revision: 'r1',
        provider: { id: 'p1', models: ['a', 'b', 'a'] },
      }),
    ).toThrow(ProviderSettingsInvalidError)
    try {
      parseUpdateRequest({
        revision: 'r1',
        provider: { id: 'p1', models: ['a', 'b', 'a'] },
      })
    } catch (e) {
      expect((e as Error).message).toContain("duplicate model id 'a'")
    }
  })

  test('R4b: 非重复合法 update 解析零涉（门仅对重复触发）', () => {
    const req = parseUpdateRequest({
      revision: 'r1',
      provider: { id: 'p1', models: ['a', 'b'] },
    })
    expect(req.provider?.models).toEqual(['a', 'b'])
  })
})

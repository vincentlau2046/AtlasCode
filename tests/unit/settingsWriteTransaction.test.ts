/**
 * W-PROVIDERSETTINGS-1（0.1.152 候）W2 — settings 写入事务原语单测。
 *
 * 矩阵映射（L 簇基础腿；L01–L03 全腿随 W3 update 命令联测）：
 *   - 锁互斥（L04）：持锁下 withSettingsWriteLockSync 有界拒绝；释放后可获
 *   - 陈旧锁恢复（L04）：持锁进程「崩溃」（mtime 老化）→ stale 判定接管
 *   - 原子替换（L05）：内容落盘 / 无临时件残留 / mode 保持 / 失败注入原件
 *     不变零残留 / 符号链接 write-through
 *   - 多进程并发（L01 基础形）：3 独立进程经 engine updateSettingsForSource
 *     同文件并发写不同 provider——锁串行化后全部变更保留（无 lost update）
 */
import { describe, expect, test } from 'bun:test'
// 锁语义测试须真上锁：显式覆写（防同进程批跑时 mock-fs 文件的 lock=off env 泄漏；
// 正式 runner --isolate 无此面，防御性显式化）。
process.env['ATLAS_SETTINGS_WRITE_LOCK'] = 'on'
import { spawn } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  SettingsWriteLockError,
  atomicWriteFileSync,
  withSettingsWriteLockSync,
} from '../../src/kernel/utils/settings/writeTransaction'
import { lockSync } from '../../src/engine/messaging/lockfile'

function makeTmp(): string {
  return mkdtempSync(join(tmpdir(), 'ps-tx-'))
}

describe('withSettingsWriteLockSync（L04）', () => {
  test('互斥：持锁下有界拒绝（SettingsWriteLockError），释放后可获', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      const release = lockSync(file, { realpath: false, stale: 60_000 })
      try {
        expect(() =>
          withSettingsWriteLockSync(
            file,
            () => 'never',
            { staleMs: 60_000, waitBudgetMs: 30, stepMs: 10 },
          ),
        ).toThrow(SettingsWriteLockError)
      } finally {
        release()
      }
      const got = withSettingsWriteLockSync(
        file,
        () => 'ok',
        { staleMs: 60_000, waitBudgetMs: 200, stepMs: 20 },
      )
      expect(got).toBe('ok')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('陈旧锁恢复：mtime 老化 → stale 判定接管', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      const release = lockSync(file, { realpath: false, stale: 60_000 })
      // 模拟持锁进程崩溃：锁目录 mtime 老化（超过 stale 窗）
      utimesSync(file + '.lock', new Date(Date.now() - 120_000), new Date(Date.now() - 120_000))
      // 不 release（崩溃语义）
      void release
      const got = withSettingsWriteLockSync(
        file,
        () => 'recovered',
        { staleMs: 100, waitBudgetMs: 2_000, stepMs: 25 },
      )
      expect(got).toBe('recovered')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('异常释放：fn 抛错后锁已释放（下一次可获）', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      expect(() =>
        withSettingsWriteLockSync(
          file,
          () => {
            throw new Error('boom')
          },
          { staleMs: 60_000, waitBudgetMs: 30, stepMs: 10 },
        ),
      ).toThrow('boom')
      const got = withSettingsWriteLockSync(file, () => 42, {
        staleMs: 60_000,
        retries: 2,
        minTimeoutMs: 5,
        maxTimeoutMs: 5,
      })
      expect(got).toBe(42)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('atomicWriteFileSync（L05）', () => {
  test('内容落盘 + 零临时件残留 + 首次建档 0600', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      atomicWriteFileSync(file, '{"a":1}\n')
      expect(readFileSync(file, 'utf8')).toBe('{"a":1}\n')
      expect(readdirSync(dir).filter((n) => n.includes('.tmp-'))).toEqual([])
      expect(statSync(file).mode & 0o777).toBe(0o600)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('已存在文件 mode 收窄到 0600 上限（凭据面——审查 ③轮 #4）', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      writeFileSync(file, 'old', { mode: 0o640 })
      atomicWriteFileSync(file, 'new\n')
      expect(readFileSync(file, 'utf8')).toBe('new\n')
      // 原 0640 宽于凭据面 0600 上限 → 发布收窄到 0600
      expect(statSync(file).mode & 0o777).toBe(0o600)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('已存在文件更窄 mode 保原值（0400）', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      writeFileSync(file, 'old', { mode: 0o400 })
      atomicWriteFileSync(file, 'new\n')
      expect(statSync(file).mode & 0o777).toBe(0o400)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('符号链接 write-through', () => {
    const dir = makeTmp()
    try {
      const real = join(dir, 'real.json')
      writeFileSync(real, 'old')
      const link = join(dir, 'settings.json')
      symlinkSync(real, link)
      atomicWriteFileSync(link, 'through\n')
      expect(readFileSync(real, 'utf8')).toBe('through\n')
      expect(existsSync(link) && lstatSync(link).isSymbolicLink()).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('失败注入：目录只读 → 抛错、原件不变、零残留', () => {
    const dir = makeTmp()
    try {
      const file = join(dir, 'settings.json')
      writeFileSync(file, 'ORIGINAL')
      chmodSync(dir, 0o500)
      try {
        expect(() => atomicWriteFileSync(file, 'should fail')).toThrow()
      } finally {
        chmodSync(dir, 0o700)
      }
      expect(readFileSync(file, 'utf8')).toBe('ORIGINAL')
      expect(readdirSync(dir).filter((n) => n.includes('.tmp-'))).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// ── 多进程并发（L01 基础形：engine 入口透传）────────────────────────────

const ROOT = join(import.meta.dir, '../..')
const FIXTURE = join(ROOT, 'tests/fixtures/settingsWriterFixture.ts')

async function spawnWriter(
  home: string,
  providerId: string,
  startBarrier: string,
): Promise<number | null> {
  const child = spawn(process.execPath, [FIXTURE, providerId, startBarrier], {
    env: {
      ...process.env,
      ATLAS_CONFIG_DIR: join(home, '.atlas'),
      HOME: home,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let err = ''
  child.stderr!.on('data', (c: Buffer) => { err += c.toString() })
  const code = await new Promise<number | null>((resolve, reject) => {
    const t = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`writer timeout: ${err}`)) }, 30_000)
    child.on('close', (c) => { clearTimeout(t); resolve(c) })
    child.on('error', (e) => { clearTimeout(t); reject(e) })
  })
  return code
}

describe('engine updateSettingsForSource 事务收口（L01 基础形）', () => {
  test('3 独立进程并发写不同 provider → 全部保留（锁串行化，无 lost update）', async () => {
    const home = makeTmp()
    try {
      mkdirSync(join(home, '.atlas'), { recursive: true })
      const barrier = join(home, `barrier-${Date.now()}-${Math.random()}`)
      const writes = [
        spawnWriter(home, 'alpha', barrier),
        spawnWriter(home, 'beta', barrier),
        spawnWriter(home, 'gamma', barrier),
      ]
      // 三 writer 已并行启动（进程 boot ~300ms），此时落屏障 → 同 tick 消费，
      // 并发窗口最大化（真独立进程屏障，非睡眠猜时序）。
      writeFileSync(barrier, 'go')
      const codes = await Promise.all(writes)
      expect(codes).toEqual([0, 0, 0])
      const final = JSON.parse(
        readFileSync(join(home, '.atlas', 'settings.json'), 'utf8'),
      ) as { providers: Record<string, unknown> }
      expect(Object.keys(final.providers).sort()).toEqual(['alpha', 'beta', 'gamma'])
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  }, 60_000)
})

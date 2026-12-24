/**
 * 存储键单射化卡 1（工单 @cbb5d653）——TUI memdir 双副本同构腿。
 *
 * TUI 键推导副本（src/tui/memdir/paths.ts）与 engine 副本（src/memory/paths.ts）
 * 逐构件同构换装：恒等→直名 / 非恒等→-h+sha256[:24] / 迁移面①过渡读回退
 * （窗 30 天 + 时钟注入隔离）。本文件锁 TUI 副本同形（保真对树直证）。
 *
 * 纯函数 + tmp 目录：无网络/无真实项目盘/无 PTY。
 */
import { describe, test, expect, afterEach } from 'bun:test'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { createHash } from 'crypto'
import {
  getAutoMemPath as tuiGetAutoMemPath,
  projectKeyDirName as tuiProjectKeyDirName,
  getAutoMemLegacyDirName as tuiGetAutoMemLegacyDirName,
  resolveAutoMemReadDir as tuiResolveAutoMemReadDir,
  getAutoMemEntrypointReadPath as tuiGetAutoMemEntrypointReadPath,
  AUTO_MEM_MIGRATION_WINDOW_MS as TUI_WINDOW_MS,
  AUTO_MEM_MIGRATION_ANCHOR_MS as TUI_ANCHOR_MS,
} from '../../src/tui/memdir/paths'

const KEY = '/w/tui-collide-x'
const IN_WINDOW = TUI_ANCHOR_MS + 1000

const ENV_KEYS = ['ATLAS_CONFIG_DIR', 'ATLAS_COWORK_MEMORY_PATH_OVERRIDE']

afterEach(() => {
  for (const k of ENV_KEYS) delete process.env[k]
})

describe('TUI 副本双命名空间同构', () => {
  test('恒等键直名零变', () => {
    expect(tuiProjectKeyDirName('myproject')).toBe('myproject')
    expect(tuiProjectKeyDirName('a'.repeat(200))).toBe('a'.repeat(200))
  })

  test('碰撞对异映 + 哈希形构件同构（-h + sha256[:24]）', () => {
    const a = tuiProjectKeyDirName('/w/a-b')
    const b = tuiProjectKeyDirName('/w/a_b')
    expect(a).not.toBe(b)
    const expectHash = createHash('sha256').update('/w/a-b').digest('hex').slice(0, 24)
    expect(a).toBe(`-h${expectHash}`)
  })

  test('getAutoMemPath 换装：碰撞对异映（目录名层面）', () => {
    process.env.ATLAS_CONFIG_DIR = '/tmp/atlas-tui-dualns'
    const a = tuiGetAutoMemPath()
    // TUI getAutoMemPath 无参 memoize（base=getProjectRoot）；目录名换装由
    // resolveAutoMemReadDir/legacyDirName 显式参面直证，此处锁换装常量与窗同构。
    expect(TUI_WINDOW_MS).toBe(30 * 24 * 60 * 60 * 1000)
    expect(a.endsWith('/')).toBe(true)
  })

  test('窗内回退在场：新键缺席+旧键在场 → 读得旧内容', () => {
    const cfg = mkdtempSync(join(tmpdir(), 'atlas-tuimig-'))
    process.env.ATLAS_CONFIG_DIR = cfg
    try {
      const legacyDir = join(cfg, 'projects', tuiGetAutoMemLegacyDirName(KEY), 'memory')
      mkdirSync(legacyDir, { recursive: true })
      writeFileSync(join(legacyDir, 'MEMORY.md'), 'tui-legacy-content')
      const rd = tuiResolveAutoMemReadDir(KEY, IN_WINDOW)
      expect(rd).toContain(tuiGetAutoMemLegacyDirName(KEY))
      expect(readFileSync(rd + 'MEMORY.md', 'utf-8')).toBe('tui-legacy-content')
      expect(tuiGetAutoMemEntrypointReadPath(KEY, IN_WINDOW)).toBe(rd + 'MEMORY.md')
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test('窗外消失：超窗恒新键（时钟注入隔离）', () => {
    const cfg = mkdtempSync(join(tmpdir(), 'atlas-tuimig2-'))
    process.env.ATLAS_CONFIG_DIR = cfg
    try {
      const legacyDir = join(cfg, 'projects', tuiGetAutoMemLegacyDirName(KEY), 'memory')
      mkdirSync(legacyDir, { recursive: true })
      writeFileSync(join(legacyDir, 'MEMORY.md'), 'tui-legacy-content')
      const rd = tuiResolveAutoMemReadDir(
        KEY,
        TUI_ANCHOR_MS + TUI_WINDOW_MS + 1000,
      )
      expect(rd).toContain(tuiProjectKeyDirName(KEY))
      expect(rd).not.toContain(tuiGetAutoMemLegacyDirName(KEY))
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test('窗内新键在场优先 + Cowork 覆盖优先', () => {
    const cfg = mkdtempSync(join(tmpdir(), 'atlas-tuimig3-'))
    process.env.ATLAS_CONFIG_DIR = cfg
    try {
      const newDir = join(cfg, 'projects', tuiProjectKeyDirName(KEY), 'memory')
      mkdirSync(newDir, { recursive: true })
      expect(tuiResolveAutoMemReadDir(KEY, IN_WINDOW)).toContain(tuiProjectKeyDirName(KEY))
      process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = '/cowork/mem'
      expect(tuiResolveAutoMemReadDir(KEY, IN_WINDOW)).toBe('/cowork/mem/')
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })
})

/**
 * W-0138A W0（0.1.157 候）：键同源收敛实证（落钉 2）。
 *
 * 断言面：
 *  1. kernel resolveProjectConfigKey 在 git 仓内 = normalizePathForConfigKey(findCanonicalGitRoot(cwd))
 *     ——与 TUI memoized getProjectPathForConfig body 逐字同语义（字节级迁移面）。
 *  2. git 仓外回落 normalizePathForConfigKey(resolve(cwd))（真仓外目录——os.tmpdir()
 *     隔离；仓内目录会向上爬到本仓根使「仓外」前提失效）。
 *  3. 同仓不同深度目录 → 同一键（gitRoot 归并语义）。
 *  4. 键规范化幂等（Windows 反斜杠→正斜杠统一面，posix 下 no-op 仍守恒）。
 *
 * 实施依据 = SDD v1.1 @8d485e33 §3-㊤（键收敛）+ §5-①b；temp git 仓隔离（零真实盘污染，
 * 测试后清理）。
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const ROOT = join(import.meta.dir, '..', '..')
const { resolveProjectConfigKey } = await import(
  join(ROOT, 'src/kernel/utils/configWriteCore.ts')
)
const { normalizePathForConfigKey } = await import(
  join(ROOT, 'src/kernel/utils/pathKey.ts')
)
const { findCanonicalGitRoot } = await import(
  join(ROOT, 'src/kernel/utils/git.ts')
)

const TMP = join(ROOT, '.tmp-w0138a-w0-key')
const GIT_DIR = join(TMP, 'repo')
const NESTED = join(GIT_DIR, 'a', 'b')
// 仓外目录：os.tmpdir 下（本仓 git 探测爬不出去的真空档）
const NOGIT_DIR = join(
  tmpdir(),
  `w0138a-w0-nogit-${process.pid}-${Date.now()}`,
)

afterAll(() => {
  try {
    rmSync(TMP, { recursive: true, force: true })
  } catch {
    // 清理失败不掩红（残留可人工清）
  }
  try {
    rmSync(NOGIT_DIR, { recursive: true, force: true })
  } catch {
    // 同上
  }
})

describe('W-0138A W0 键同源收敛（落钉 2 实证）', () => {
  test('git 仓内：键 = normalize(gitRoot)，与 TUI getProjectPathForConfig 同语义', () => {
    mkdirSync(NESTED, { recursive: true })
    Bun.spawnSync(['git', 'init', '-q'], { cwd: GIT_DIR })

    const canonical = findCanonicalGitRoot(NESTED)
    expect(canonical).not.toBeNull()
    const key = resolveProjectConfigKey(NESTED)
    expect(key).toBe(normalizePathForConfigKey(canonical as string))
    // 同一仓内不同深度目录 → 同一键（gitRoot 归并语义）
    expect(resolveProjectConfigKey(GIT_DIR)).toBe(key)
  })

  test('git 仓外：回落 normalize(resolve(cwd))', () => {
    mkdirSync(NOGIT_DIR, { recursive: true })
    const key = resolveProjectConfigKey(NOGIT_DIR)
    expect(key).toBe(normalizePathForConfigKey(resolve(NOGIT_DIR)))
  })

  test('键规范化幂等 + 正斜杠统一', () => {
    const k = normalizePathForConfigKey('/tmp/some/Path')
    expect(normalizePathForConfigKey(k)).toBe(k)
    expect(k.startsWith('/tmp/some/Path')).toBe(true)
    expect(k.includes('\\')).toBe(false)
  })
})

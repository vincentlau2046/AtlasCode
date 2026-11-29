/**
 * W-ISS-B 双信号判别单测（工单 docs/2026-11-30-wissb-updater-result-ticket.md，
 * issues #7①/#7②/#9/#17 四格）：
 *  - 格 1（#7① TUI 面单源化）：resolveInstallRootPackage（shared/installRoot walk）
 *    在 dev 树命中仓 package.json（name === identity PACKAGE_NAME）；
 *    UPDATE_PKG_SPEC 与之同值（派生链同源直证；镜像纪律下 @atlaswork 安装
 *    自动派生 @atlaswork 目标名——本测试以符号断言，不硬编码串）。
 *  - 格 2（#7② update 缓存回写）：updateHandler 经注入 seam（updateCache /
 *    npmViewLatest / npmUpdate / installChannel）判别——--check npm 成功回写恰一次
 *    {latest, checkedAtMs>0}；查询失败支不写；全量 npm 支升级成功后回写；
 *    npmUpdate 抛错不写；cache.write 抛错静默不炸；git 通道 --check 零回写。
 *  - 格 3（#9 result permission_denials 恒在）：SDKPermissionDenialSchema 三元组
 *    契约（array().parse 须过 / 缺键即抛 / reason 附加键 parse 面 strip——语义钉
 *    emit/raw-JSON 面，parse 面不可见非缺陷）+ print.ts 源面钉（buildResultMessage
 *    体 permission_denials 恒在场）。
 * unit 层纪律：零真盘（cache 全注入 mem port）/ 零真网（viewLatest/update 注入）/
 * 零 PTY。git 全量通道会跑真 git pull——判别只走 --check git 支（纯报告面，零副作用）。
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { SDKPermissionDenialSchema } from '../../src/kernel/entrypoints/sdk/coreSchemas'
import { updateHandler } from '../../src/cli/handlers/update'
import { UPDATE_PKG_SPEC } from '../../src/tui/utils/updateCheck'
import { resolveInstallRootPackage } from '../../src/shared/installRoot'
import { PACKAGE_NAME } from '../../src/shared/identity'
import type { UpdateCacheEntry, UpdateCachePort } from '../../src/shared/updateCache'

/** 内存 cache port（零真盘）：记录 write 调用序。 */
function memCache(): UpdateCachePort & {
  writes: UpdateCacheEntry[]
} {
  const writes: UpdateCacheEntry[] = []
  return {
    writes,
    read: async () => writes[writes.length - 1] ?? null,
    write: async (entry: UpdateCacheEntry) => {
      writes.push(entry)
    },
  }
}

const EXIT_CODE_KEY = 'exitCode'
function resetExitCode(): void {
  process[EXIT_CODE_KEY] = 0
}
afterAll(resetExitCode)

describe('W-ISS-B 格 1：安装根自识别单源（shared/installRoot）', () => {
  test('dev 树 resolveInstallRootPackage 命中仓包根（name === identity PACKAGE_NAME）', () => {
    const pkg = resolveInstallRootPackage()
    expect(pkg).not.toBeNull()
    expect(pkg?.name).toBe(PACKAGE_NAME)
    expect(pkg?.version.length ?? 0).toBeGreaterThan(0)
    expect(pkg?.root.endsWith('package.json')).toBe(false)
  })

  test('UPDATE_PKG_SPEC 与 walk 派生同值（dev 树 = 仓包名；镜像派生链同源直证）', () => {
    expect(UPDATE_PKG_SPEC).toBe(resolveInstallRootPackage()?.name ?? PACKAGE_NAME)
    expect(UPDATE_PKG_SPEC).toBe(PACKAGE_NAME)
  })
})

describe('W-ISS-B 格 2：update 缓存回写（注入 seam 判别）', () => {
  test('--check npm 查询成功 → 回写恰一次 {latest, checkedAtMs>0}', async () => {
    const cache = memCache()
    let viewCalls = 0
    await updateHandler({
      checkOnly: true,
      installChannel: 'npm',
      npmViewLatest: async () => {
        viewCalls++
        return '9.9.9'
      },
      updateCache: cache,
    })
    expect(viewCalls).toBe(1)
    expect(cache.writes.length).toBe(1)
    expect(cache.writes[0]?.latest).toBe('9.9.9')
    expect(cache.writes[0]?.checkedAtMs).toBeGreaterThan(0)
    resetExitCode()
  })

  test('--check npm 查询失败（null）→ 不回写 + exitCode=1', async () => {
    const cache = memCache()
    await updateHandler({
      checkOnly: true,
      installChannel: 'npm',
      npmViewLatest: async () => null,
      updateCache: cache,
    })
    expect(cache.writes.length).toBe(0)
    expect(process[EXIT_CODE_KEY]).toBe(1)
    resetExitCode()
  })

  test('全量 npm 支升级成功 → 回写恰一次（latest 取升级后 registry 权威值）', async () => {
    const cache = memCache()
    const updated: string[] = []
    await updateHandler({
      installChannel: 'npm',
      npmUpdate: async name => {
        updated.push(name)
      },
      npmViewLatest: async () => '9.9.9',
      updateCache: cache,
    })
    expect(updated).toEqual([PACKAGE_NAME])
    expect(cache.writes.length).toBe(1)
    expect(cache.writes[0]?.latest).toBe('9.9.9')
    expect(cache.writes[0]?.checkedAtMs).toBeGreaterThan(0)
    resetExitCode()
  })

  test('全量 npm 支升级失败（真通道形：exitCode=1 返回不抛）→ 不回写', async () => {
    const cache = memCache()
    await updateHandler({
      installChannel: 'npm',
      // 镜像 npmChannelUpdate 真实失败支：置 exitCode=1 返回（不抛）
      npmUpdate: async () => {
        process[EXIT_CODE_KEY] = 1
      },
      npmViewLatest: async () => '9.9.9',
      updateCache: cache,
    })
    expect(cache.writes.length).toBe(0)
    expect(process[EXIT_CODE_KEY]).toBe(1)
    resetExitCode()
  })

  test('全量 npm 支注入 npmUpdate 抛错 → rejection 透传 + 不回写（失败支不写）', async () => {
    const cache = memCache()
    let rejected: unknown = null
    try {
      await updateHandler({
        installChannel: 'npm',
        npmUpdate: async () => {
          throw new Error('npm install failed')
        },
        npmViewLatest: async () => '9.9.9',
        updateCache: cache,
      })
    } catch (e) {
      rejected = e
    }
    expect((rejected as Error | null)?.message).toBe('npm install failed')
    expect(cache.writes.length).toBe(0)
    resetExitCode()
  })

  test('cache.write 抛错 → 静默吞（不炸 update 主流程，主流程照常完成）', async () => {
    const boomCache: UpdateCachePort = {
      read: async () => null,
      write: async () => {
        throw new Error('disk full')
      },
    }
    // --check 成功支：回写炸但不阻塞报告主流程（exitCode 不因缓存败置 1）
    await updateHandler({
      checkOnly: true,
      installChannel: 'npm',
      npmViewLatest: async () => '9.9.9',
      updateCache: boomCache,
    })
    expect(process[EXIT_CODE_KEY]).toBe(0)
    resetExitCode()
  })

  test('--check git 通道（纯报告面）→ 零回写（git 通道全量支亦不回写，registry latest 与源码通道无涉）', async () => {
    const cache = memCache()
    await updateHandler({
      checkOnly: true,
      installChannel: 'git',
      npmViewLatest: async () => '9.9.9',
      updateCache: cache,
    })
    expect(cache.writes.length).toBe(0)
    expect(process[EXIT_CODE_KEY]).toBe(0)
    resetExitCode()
  })
})

describe('W-ISS-B 格 3：result permission_denials 恒在 + 元素契约', () => {
  test('SDKPermissionDenialSchema 三元组元素 array().parse 须过（reason 附加键在 emit 形）', () => {
    const element = {
      tool_name: 'Bash',
      tool_use_id: 'toolu_01',
      tool_input: { command: 'rm -rf /' },
      reason: 'user denied',
    }
    const parsed = SDKPermissionDenialSchema().array().parse([element])
    expect(parsed.length).toBe(1)
    expect(parsed[0]?.tool_name).toBe('Bash')
    expect(parsed[0]?.tool_use_id).toBe('toolu_01')
    expect(parsed[0]?.tool_input).toEqual({ command: 'rm -rf /' })
  })

  test('parse 产物 strip reason（zod 附加键语义——权威 parse 面不可见非缺陷，语义钉 emit/raw-JSON 面）', () => {
    const parsed = SDKPermissionDenialSchema().array().parse([
      { tool_name: 'Bash', tool_use_id: 't1', tool_input: {}, reason: 'denied' },
    ])
    expect(Object.keys(parsed[0] as object).sort()).toEqual([
      'tool_input',
      'tool_name',
      'tool_use_id',
    ])
  })

  test('三元组缺键即抛（tool_use_id / tool_input 必填契约）', () => {
    expect(() =>
      SDKPermissionDenialSchema().array().parse([
        { tool_name: 'Bash', tool_input: {} },
      ]),
    ).toThrow()
    expect(() =>
      SDKPermissionDenialSchema().array().parse([
        { tool_name: 'Bash', tool_use_id: 't1' },
      ]),
    ).toThrow()
  })

  test('print.ts 源面钉：buildResultMessage 体 permission_denials 恒在场 + wrapper 记账点在案', () => {
    const src = readFileSync(
      new URL('../../src/cli/print.ts', import.meta.url).pathname,
      'utf8',
    )
    expect(src).toContain('permission_denials: permissionDenials')
    expect(src).toContain('routePermissionVerdict')
    expect(src).toContain('verdict.allowed === false')
  })
})

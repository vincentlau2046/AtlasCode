/**
 * W44-CS §5-④（0.1.171 候）——单组织首发钉形守卫单测。
 *
 * 工单 docs/2026-12-23-w44-cs-ticket.md §5-④（F4 终审双签 + review PASS）：
 *   - package.json name 与 src/shared/identity.ts PACKAGE_NAME **同一变更
 *     钉形**（两处恒同值——name 行改而常量留旧 = 单源漂移）。
 *   - @atlaswork/atlascode = 0.1.171 起唯一发布通道（镜像纪律废止）。
 *   - 两代安装源 update 语义：≤0.1.170 @atlasharness 安装 = 终版（update
 *     恒无更新，正确终态）；0.1.171+ 查 @atlaswork 自然续链。
 *   - 旧 org 字面 src 非注释行清零（字面清单 packageNameLiteral 已重锚
 *     @atlaswork——literal-inventory.test ③ 腿同面）。
 */
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PACKAGE_NAME } from '../../src/shared/identity'
import { UPDATE_PKG_SPEC } from '../../src/tui/utils/updateCheck'

const ROOT = join(import.meta.dir, '..', '..')

describe('W44-CS §5-④ 单组织首发钉形', () => {
  test('P1 identity PACKAGE_NAME = @atlaswork/atlascode（单源值）', () => {
    expect(PACKAGE_NAME).toBe('@atlaswork/atlascode')
  })

  test('P2 package.json name 与 identity 常量同值（同一变更钉形）', () => {
    const pkg = JSON.parse(
      readFileSync(join(ROOT, 'package.json'), 'utf8'),
    ) as { name: string }
    expect(pkg.name).toBe(PACKAGE_NAME)
  })

  test('P3 src 非注释行旧 org 字面清零（@atlasharness/atlascode 终版语义）', () => {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs')
    const files: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name)
        if (statSync(p).isDirectory()) walk(p)
        else if (/\.(ts|tsx)$/.test(e.name)) files.push(p)
      }
    }
    walk(join(ROOT, 'src'))
    const offenders: string[] = []
    for (const f of files) {
      for (const [i, line] of readFileSync(f, 'utf8').split('\n').entries()) {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue // 注释行豁免（历史语义显文）
        if (line.includes('@atlasharness/atlascode')) {
          offenders.push(`${f}:${i + 1}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  test('P4 UPDATE_PKG_SPEC fallback = PACKAGE_NAME（dev 回落单源；同值钉形）', () => {
    // 无安装根（node_argv 域外）时回落 identity 常量——本进程 cwd 树内
    // package.json 在场，派生名亦必为 @atlaswork/atlascode（P2 同值）。
    expect(UPDATE_PKG_SPEC).toBe(PACKAGE_NAME)
  })
})

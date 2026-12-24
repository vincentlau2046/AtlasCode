/**
 * P1 rider 修形判别腿（f4 采认 2026-12-25，低-卫生级卫生卡）：
 *
 * 根因定谳（回执三要件，f4 §九 @e0f7f5d5）：bun build 对
 * `createRequire(import.meta.url)('proper-lockfile')` 动态形不内联——发布
 * tgz 裸解包布局（无 node_modules）下运行时解析 MODULE_NOT_FOUND →
 * engine/tasks 列锁抛 → D6 封闭面吞成 bare storage_error（stderr 空）。
 * npm install 布局依赖树 hoisted 解析照常 → 健康。版本区间说撤（布局条
 * 件说成立；条件自 0.1.163 tasks CLI 写面 × 裸解包消费共存起）。
 *
 * 修形 A：messaging 惰性访问器改静态 import（bun 内联 → 裸解包自包含）；
 * 修形 B：tasksWriteCore storage_error 封闭面 ATLAS_DEBUG_STORAGE 显文。
 *
 * 判别腿（本文件）：
 *   L1 源码形反回归——messaging/lockfile.ts 无 createRequire 动态形（bun
 *      打包内联判据的源码级等价；gate 另验 bundle 伪影 + 裸解包复跑）。
 *   L2 静态 import 在场（模块解析面真依赖声明）。
 *   L3 功能回归——lockSync/unlock 真锁往返（静态 import 形为真可执行）。
 *   L4 显文 helper 默认静默（对外 JSON 契约零变）。
 *   L5 显文 helper ATLAS_DEBUG_STORAGE=1 → stderr 单行内因（scope+错误体）。
 *   L6 显文接线形——tasksWriteCore 三 storage_error catch 站点均经
 *      reportStorageDebug（引用链全形，禁散文）。
 */

import { describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { lockSync } from '../../src/engine/messaging/lockfile'
import {
  reportStorageDebug,
  _storageDebugScopes,
} from '../../src/cli/handlers/tasksWriteCore'

const ROOT = join(import.meta.dir, '../..')
const LOCKFILE_SRC = readFileSync(
  join(ROOT, 'src/engine/messaging/lockfile.ts'),
  'utf-8',
)
const WRITE_CORE_SRC = readFileSync(
  join(ROOT, 'src/cli/handlers/tasksWriteCore.ts'),
  'utf-8',
)

describe('P1 修形 A：messaging lockfile 静态 import', () => {
  test('L1: lockfile.ts 无 createRequire 动态形（反回归，剥注释后断言）', () => {
    const code = LOCKFILE_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(
      /\/\/.*$/gm,
      '',
    )
    expect(code.includes('createRequire')).toBe(false)
  })

  test('L2: 静态 import proper-lockfile 在场', () => {
    expect(
      /import \* as lockfile from 'proper-lockfile'/.test(LOCKFILE_SRC),
    ).toBe(true)
  })

  test('L3: 真锁往返（静态形可执行）', () => {
    const dir = join(
      tmpdir(),
      `p1-lockfile-leg-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    )
    mkdirSync(dir, { recursive: true })
    const target = join(dir, 'target.lock')
    writeFileSync(target, '')
    const release = lockSync(target)
    expect(typeof release).toBe('function')
    expect(existsSync(`${target}.lock`)).toBe(true)
    release()
    expect(existsSync(`${target}.lock`)).toBe(false)
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('P1 修形 B：storage_error 封闭面显文', () => {
  test('L4: 默认（env 未设）stderr 恒静默', () => {
    const saved = process.env.ATLAS_DEBUG_STORAGE
    delete process.env.ATLAS_DEBUG_STORAGE
    const errSpy = (output: unknown[]) => {
      output.push('called')
    }
    const captured: unknown[] = []
    const orig = console.error
    console.error = (...args: unknown[]) => errSpy(captured.push(args))
    try {
      reportStorageDebug('tasks.create', new Error('x'))
    } finally {
      console.error = orig
      if (saved !== undefined) process.env.ATLAS_DEBUG_STORAGE = saved
    }
    expect(captured.length).toBe(0)
  })

  test('L5: ATLAS_DEBUG_STORAGE=1 → stderr 含 scope+错误体单行前缀', () => {
    const saved = process.env.ATLAS_DEBUG_STORAGE
    process.env.ATLAS_DEBUG_STORAGE = '1'
    const captured: unknown[][] = []
    const orig = console.error
    console.error = (...args: unknown[]) => {
      captured.push(args)
    }
    try {
      reportStorageDebug('tasks.create.list', new Error('MODULE_NOT_FOUND'))
    } finally {
      console.error = orig
      if (saved !== undefined) process.env.ATLAS_DEBUG_STORAGE = saved
      else delete process.env.ATLAS_DEBUG_STORAGE
    }
    expect(captured.length).toBe(1)
    const line = captured[0].map(String).join(' ')
    expect(line.includes('[storage-debug]')).toBe(true)
    expect(line.includes('tasks.create.list')).toBe(true)
    expect(line.includes('MODULE_NOT_FOUND')).toBe(true)
  })

  test('L6: 三 storage_error catch 站点均经 reportStorageDebug（引用链全形）', () => {
    for (const scope of _storageDebugScopes) {
      expect(WRITE_CORE_SRC.includes(`reportStorageDebug('${scope}'`)).toBe(
        true,
      )
    }
    expect(_storageDebugScopes.length).toBe(3)
    // 反回归：裸 catch{} 吞形不得回潮（catch 后直接 return storage_error
    // 而无显文调用的站点 = 本修形 B 退化）。
    const bareSites = WRITE_CORE_SRC.match(
      /catch \{[^}]*storage_error/g,
    )
    expect(bareSites).toBeNull()
  })
})

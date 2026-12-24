/**
 * W44-CS CS1（0.1.171 候）— settings-read additive `view` 投影单测。
 *
 * 契约锚 = SDD §CS1（docs/2026-12-23-web-01x-settings-workbench.md @96eb0cad）
 * + 工单 docs/2026-12-23-w44-cs-ticket.md §1/§5-①。
 *
 * 封闭枚举四集分列（工单 §5-① 裁定）：
 *   - view.origin: user|project|local|policy（应用面=providers[].origin）
 *   - view.providers[].source: user|project|local|policy|environment（五值）
 *   - view.settings_file_errors[].source: user|project|local（三值）
 *   - code: corrupt|invalid
 * （wire §5 通用 source 七值辖 list 类命令，不辖 settings-read 面内字段。）
 *
 * 禁返面：env 原文 / apiKey 值 / 全量配置路径。读取零副作用（CS-03）。
 * I/O 限本文件自建 temp 根（用户根经 ATLAS_CONFIG_DIR，项目根经 chdir）。
 */
import { describe, test, expect, afterEach } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildProviderSettingsReadResponse,
  buildSettingsView,
  type SettingsViewDeps,
} from '../../src/cli/providerSettingsCore'
import { getConfigDirNameForProject, getFsImplementation } from '../../src/shared'
import { getSettingsForSource, resetSettingsCache } from '../../src/engine'

const K = Buffer.alloc(32, 7)

interface Roots {
  userRoot: string
  projectDir: string
  savedEnv: string | undefined
  savedCwd: string
}

function makeRoots(): Roots {
  const userRoot = mkdtempSync(join(tmpdir(), 'w44cs-user-'))
  const projectDir = mkdtempSync(join(tmpdir(), 'w44cs-proj-'))
  const savedEnv = process.env['ATLAS_CONFIG_DIR']
  const savedCwd = process.cwd()
  process.env['ATLAS_CONFIG_DIR'] = userRoot
  process.chdir(projectDir)
  resetSettingsCache()
  return { userRoot, projectDir, savedEnv, savedCwd }
}

function teardownRoots(r: Roots): void {
  process.chdir(r.savedCwd)
  if (r.savedEnv === undefined) delete process.env['ATLAS_CONFIG_DIR']
  else process.env['ATLAS_CONFIG_DIR'] = r.savedEnv
  resetSettingsCache()
  rmSync(r.userRoot, { recursive: true, force: true })
  rmSync(r.projectDir, { recursive: true, force: true })
}

function projectSettingsPath(projectDir: string): string {
  return join(projectDir, getConfigDirNameForProject(), 'settings.json')
}

function writeUserSettings(userRoot: string, obj: unknown): void {
  writeFileSync(join(userRoot, 'settings.json'), JSON.stringify(obj), 'utf8')
}

function writeProjectSettings(projectDir: string, obj: unknown): void {
  mkdirSync(join(projectDir, getConfigDirNameForProject()), { recursive: true })
  writeFileSync(projectSettingsPath(projectDir), JSON.stringify(obj), 'utf8')
}

const USER_PROVIDERS = {
  providers: {
    sh: {
      baseURL: 'https://u.example/v1',
      api: 'openai-completions',
      apiKey: 'sk-test-user-value',
      models: [{ id: 'm-u' }],
    },
  },
}

describe('W44-CS CS1 buildSettingsView（settings-read additive view）', () => {
  let roots: Roots
  afterEach(() => {
    if (roots) teardownRoots(roots)
  })

  test('V1 双隔离根分列（CS-01）：project 声明胜出 origin=project，切根零串读', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    writeProjectSettings(roots.projectDir, {
      providers: { sh: { baseURL: 'https://p1.example/v1' } },
    })
    const view = buildSettingsView(
      getSettingsForSource('userSettings') as Record<string, unknown>,
    )
    const sh = view.providers.find((p) => p.id === 'sh')
    expect(sh).toBeDefined()
    expect(sh!.origin).toBe('project')
    expect(sh!.source).toBe('project')
    expect(sh!.baseUrl).toBe('https://p1.example/v1')
    expect(sh!.writable_via_cli).toBe(false)
    expect(sh!.policy_locked).toBe(false)

    // 切第二项目根（无 project 表）：回落 user 声明，零串读零残留
    const proj2 = mkdtempSync(join(tmpdir(), 'w44cs-proj2-'))
    try {
      process.chdir(proj2)
      resetSettingsCache()
      const view2 = buildSettingsView(
        getSettingsForSource('userSettings') as Record<string, unknown>,
      )
      const sh2 = view2.providers.find((p) => p.id === 'sh')
      expect(sh2).toBeDefined()
      expect(sh2!.origin).toBe('user')
      expect(sh2!.baseUrl).toBe('https://u.example/v1')
      expect(sh2!.writable_via_cli).toBe(true)
      expect(view2.providers.filter((p) => p.id === 'p1only')).toHaveLength(0)
    } finally {
      process.chdir(roots.projectDir)
      resetSettingsCache()
      rmSync(proj2, { recursive: true, force: true })
    }
  })

  test('V2 policy 声明与锁：policy 表声明胜出 origin=policy；锁面按 id 命中', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    const deps: SettingsViewDeps = {
      policySettings: {
        providers: {
          sh: { baseURL: 'https://policy.example/v1' },
          gov: { baseURL: 'https://gov.example/v1' },
        },
      },
    }
    const view = buildSettingsView(undefined, deps)
    const sh = view.providers.find((p) => p.id === 'sh')
    expect(sh!.origin).toBe('policy')
    expect(sh!.policy_locked).toBe(true)
    expect(sh!.baseUrl).toBe('https://policy.example/v1')
    const gov = view.providers.find((p) => p.id === 'gov')
    expect(gov!.origin).toBe('policy')
    expect(gov!.policy_locked).toBe(true)
    // user 独有声明不被锁面误标
    writeProjectSettings(roots.projectDir, {
      providers: { other: { baseURL: 'https://other.example/v1' } },
    })
    resetSettingsCache()
    const view2 = buildSettingsView(undefined, deps)
    const other = view2.providers.find((p) => p.id === 'other')
    expect(other!.origin).toBe('project')
    expect(other!.policy_locked).toBe(false)
  })

  test('V4 settings_file_errors：corrupt（JSON 坏）与 invalid（schema 拒）分立；clean 恒空', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    // corrupt：project settings JSON 非法
    mkdirSync(join(roots.projectDir, getConfigDirNameForProject()), {
      recursive: true,
    })
    writeFileSync(projectSettingsPath(roots.projectDir), '{not-json', 'utf8')
    let view = buildSettingsView(undefined)
    expect(view.settings_file_errors).toEqual([
      { source: 'project', code: 'corrupt' },
    ])

    // invalid：JSON 合法但 schema 拒（env 值须字符串）
    writeProjectSettings(roots.projectDir, { env: { X: 123 } })
    resetSettingsCache()
    view = buildSettingsView(undefined)
    expect(view.settings_file_errors).toEqual([
      { source: 'project', code: 'invalid' },
    ])

    // user corrupt（读响应主面本就容忍——settings=null 空表；view 明示）
    writeFileSync(
      join(roots.userRoot, 'settings.json'),
      '}broken{',
      'utf8',
    )
    resetSettingsCache()
    view = buildSettingsView(undefined)
    const userErr = view.settings_file_errors.find((e) => e.source === 'user')
    expect(userErr).toEqual({ source: 'user', code: 'corrupt' })

    // clean 根 → 恒空数组
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    writeFileSync(projectSettingsPath(roots.projectDir), '{}', 'utf8')
    resetSettingsCache()
    view = buildSettingsView(undefined)
    expect(view.settings_file_errors).toEqual([])
  })

  test('V5 additive：既有 providers/roles/revision 字段零动 + default_model_* 注入投影', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    const fs = getFsImplementation()
    const userSettings = JSON.parse(
      fs.readFileSync(join(roots.userRoot, 'settings.json'), {
        encoding: 'utf8',
      }),
    ) as Record<string, unknown>
    const response = buildProviderSettingsReadResponse(K, userSettings, {
      defaultModel: { status: 'resolved', ref: 'sh/m-u', source: 'user' },
    }) as unknown as Record<string, unknown>
    // 既有五字段零动
    expect(response['schemaVersion']).toBe(1)
    expect(response['status']).toBe('ok')
    expect(typeof response['revision']).toBe('string')
    expect((response['providers'] as unknown[]).length).toBe(1)
    expect(response['roles']).toBeDefined()
    // additive view
    const view = response['view'] as Record<string, unknown>
    expect(view).toBeDefined()
    expect(view['default_model_ref']).toBe('sh/m-u')
    expect(view['default_model_source']).toBe('user')
    // unavailable → 双 null（fail-closed 不猜）
    const response2 = buildProviderSettingsReadResponse(K, userSettings, {
      defaultModel: { status: 'unavailable' },
    }) as unknown as Record<string, unknown>
    const view2 = response2['view'] as Record<string, unknown>
    expect(view2['default_model_ref']).toBeNull()
    expect(view2['default_model_source']).toBeNull()
  })

  test('V6 禁返面：apiKey 值 / env 原文 / 配置文件路径零泄漏', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, {
      ...USER_PROVIDERS,
      env: { SECRET_ENV_VAR: 'secret-env-value' },
    })
    const fs = getFsImplementation()
    const userSettings = JSON.parse(
      fs.readFileSync(join(roots.userRoot, 'settings.json'), {
        encoding: 'utf8',
      }),
    ) as Record<string, unknown>
    const raw = JSON.stringify(
      buildProviderSettingsReadResponse(K, userSettings),
    )
    // 主面（既有）本就零密钥——view 亦然
    expect(raw).not.toContain('sk-test-user-value')
    expect(raw).not.toContain('secret-env-value')
    expect(raw).not.toContain('.atlas')
    expect(raw).not.toContain(roots.userRoot)
    expect(raw).not.toContain('apiKey')
  })

  test('V7 读取零副作用（CS-03）：目录清单前后恒等', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    writeProjectSettings(roots.projectDir, {
      providers: { sh: { baseURL: 'https://p1.example/v1' } },
    })
    const beforeUser = readdirSync(roots.userRoot).sort()
    const beforeProj = readdirSync(roots.projectDir).sort()
    buildSettingsView(undefined)
    expect(readdirSync(roots.userRoot).sort()).toEqual(beforeUser)
    expect(readdirSync(roots.projectDir).sort()).toEqual(beforeProj)
  })

  test('V8 封闭枚举四集分列：origin 四值 / source 五值 / errors source 三值 / code 二值', () => {
    roots = makeRoots()
    writeUserSettings(roots.userRoot, USER_PROVIDERS)
    const ORIGINS = new Set(['user', 'project', 'local', 'policy'])
    const SOURCES = new Set([
      'user',
      'project',
      'local',
      'policy',
      'environment',
    ])
    const ERR_SOURCES = new Set(['user', 'project', 'local'])
    const CODES = new Set(['corrupt', 'invalid'])
    const deps: SettingsViewDeps = {
      policySettings: { providers: { gov: {} } },
      localSettings: { providers: { loc: {} } },
    }
    const view = buildSettingsView(
      getSettingsForSource('userSettings') as Record<string, unknown>,
      deps,
    )
    for (const p of view.providers) {
      expect(ORIGINS.has(p.origin)).toBe(true)
      expect(SOURCES.has(p.source)).toBe(true)
    }
    for (const e of view.settings_file_errors) {
      expect(ERR_SOURCES.has(e.source)).toBe(true)
      expect(CODES.has(e.code)).toBe(true)
    }
    // 声明源逐字投影
    expect(view.providers.find((p) => p.id === 'loc')!.origin).toBe('local')
    expect(view.providers.find((p) => p.id === 'sh')!.origin).toBe('user')
    expect(view.providers.find((p) => p.id === 'gov')!.origin).toBe('policy')
  })
})

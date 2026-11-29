/**
 * W-STUB-1（0.1.137 候）判别单测：bootstrapState.ts stub 契约家族七格修形
 * （工单 docs/2026-11-30-wstub1-stub-contract-ticket.md @2429ca33 §1/§2）。
 *
 * 修形总形：11 枚 truthy `(() => ({}))` stub → 契约惰性哨兵（null/[]/false）：
 *   格 1 ⑨   getApiKeyFromFd / getOauthTokenFromFd → null（authFileDescriptor
 *            getCached 契约 `string|null|undefined`，null = 「已知无凭据」诚实
 *            短路命中；现态 `{}` truthy 穿透 = auth status 谎报 loggedIn 根）。
 *   格 2 ⑬   getInlinePlugins → []（loadPluginCommands `--bare` 短路
 *            `getInlinePlugins().length === 0` 恢复；现态 `.length` undefined
 *            恒不短路 = --bare 失效根）。
 *   格 3 ⑭   getIsScrollDraining → false（三守卫复活：orphan interval 轮询 /
 *            LSP 初始化通知 / IDE 探测窗；现态 truthy 恒 return = 守卫死面）。
 *   格 4 ⑭伴 getLastAPIRequest → null（Feedback reportData.lastApiRequest
 *            诚实 null；现态 `{}` 垃圾对象）。
 *   格 5 ⑯   getCodeEditToolDecisionCounter / getCommitCounter / getPrCounter
 *            → null（`null?.add` 意图中立 no-op；现态 `({})?.add(1)` =
 *            `undefined(1)` TypeError throw-face）。
 *   格 7     getSessionCronTasks → []（for…of/.map 可迭代）/ getPromptId →
 *            null（`?? undefined` 穿透消除 = transcript 零 "promptId":{} 垃圾）/
 *            getScheduledTasksEnabled → false（start() 不 auto-enable，诚实惰性）。
 * 格 6 ⑫（useNpmDeprecationNotification.tsx 字面段模板化）= 源级锚覆盖。
 *
 * 九枚 setter 全不动（面激活界）——源级锚断言现态保持。
 * 判据依据同文件先例：getPromptCache1h*（#279 null 哨兵）/ getTokenCounter /
 * getStatsStore（`() => null` optional-face）。零网络零模型。
 */
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dir, '../../src')
const BOOTSTRAP_SRC = readFileSync(
  join(SRC, 'tui/bootstrapState.ts'),
  'utf8',
)

const {
  getApiKeyFromFd,
  getOauthTokenFromFd,
  getInlinePlugins,
  getIsScrollDraining,
  getLastAPIRequest,
  getCodeEditToolDecisionCounter,
  getCommitCounter,
  getPrCounter,
  getSessionCronTasks,
  getPromptId,
  getScheduledTasksEnabled,
} = await import('../../src/tui/bootstrapState.js')

describe('W-STUB-1 格 1（⑨ fd 凭据 getter → null 诚实命中）', () => {
  test('getApiKeyFromFd() === null（合同缓存值「已知无凭据」，非 truthy 垃圾）', () => {
    expect(getApiKeyFromFd()).toBe(null)
  })

  test('getOauthTokenFromFd() === null', () => {
    expect(getOauthTokenFromFd()).toBe(null)
  })

  test('契约命中判断直证：null 命中 `cached !== undefined` 短路返 null（诚实「已知无凭据」）', () => {
    // authFileDescriptor 命中判断 = `if (cached !== undefined) return cached`：
    // `{}` 非 undefined → 命中后返 `{}` = 谎报「有凭据」；
    // null 非 undefined（严格不等为 true）→ 同样命中，但返 null = 诚实短路。
    const truthyFace = {} as any
    expect(truthyFace !== undefined).toBe(true) // 修前谎报形：{} 命中后被返出
    expect(null !== undefined).toBe(true) // 修后：null 命中 → 短路返 null
  })
})

describe('W-STUB-1 格 2（⑬ getInlinePlugins → [] --bare 短路恢复）', () => {
  test('getInlinePlugins() 深等 [] 且 .length === 0（--bare 短路合同）', () => {
    const plugins = getInlinePlugins()
    expect(plugins).toEqual([])
    expect(plugins.length).toBe(0)
  })

  test('消费形直证：`isBareMode() && getInlinePlugins().length === 0` 短路判定 true', () => {
    const isBareMode = true
    // loadPluginCommands.ts:438/:874 gate 形——现态 {}.length === undefined，
    // undefined === 0 恒 false = 短路失效；修后 [] 短路恢复。
    expect(isBareMode && getInlinePlugins().length === 0).toBe(true)
  })
})

describe('W-STUB-1 格 3（⑭ getIsScrollDraining → false 三守卫复活）', () => {
  test('getIsScrollDraining() === false（严格布尔；truthy 形使 `if (getIsScrollDraining()) return` 守卫全死）', () => {
    expect(getIsScrollDraining()).toBe(false)
  })
})

describe('W-STUB-1 格 4（⑭伴 getLastAPIRequest → null 诚实 payload）', () => {
  test('getLastAPIRequest() === null（Feedback reportData.lastApiRequest 契约形）', () => {
    expect(getLastAPIRequest()).toBe(null)
  })

  test('Feedback.tsx payload 字段源级锚：lastApiRequest: getLastAPIRequest() 在场', () => {
    const src = readFileSync(join(SRC, 'tui/components/Feedback.tsx'), 'utf8')
    expect(src).toContain('lastApiRequest: getLastAPIRequest()')
  })
})

describe('W-STUB-1 格 5（⑯ counter 三枚 → null throw-face 消除）', () => {
  test('getCommitCounter() === null 且 `null?.add(1)` no-throw（意图中立）', () => {
    expect(getCommitCounter()).toBe(null)
    expect(() => {
      const c = getCommitCounter() as any
      c?.add(1)
    }).not.toThrow()
  })

  test('getCodeEditToolDecisionCounter() === null 且 no-throw（permissionLogging 决策路径形）', () => {
    expect(getCodeEditToolDecisionCounter()).toBe(null)
    expect(() => {
      const c = getCodeEditToolDecisionCounter() as any
      c?.add(1, {})
    }).not.toThrow()
  })

  test('getPrCounter() === null 且 no-throw（gitOperationTracking 三分支 `?.add` face）', () => {
    expect(getPrCounter()).toBe(null)
    expect(() => {
      const c = getPrCounter() as any
      c?.add(1)
    }).not.toThrow()
  })

  test('truthy 现态 throw-face 直证：`({})?.add(1)` = `undefined(1)` TypeError（?. 不防非 nullish 缺方法）', () => {
    const truthyFace = {} as any
    expect(() => truthyFace?.add(1)).toThrow(TypeError)
  })
})

describe('W-STUB-1 格 7（普查勘正三枚契约哨兵）', () => {
  test('getSessionCronTasks() 深等 []：for…of no-throw（cronScheduler.ts:345 session 支消费形）', () => {
    const tasks = getSessionCronTasks()
    expect(tasks).toEqual([])
    expect(() => {
      for (const _t of tasks as any[]) {
        void _t
      }
    }).not.toThrow()
  })

  test('getSessionCronTasks().map no-throw（cronTasks.ts:288 消费形；FEATURE_AGENT_TRIGGERS gate-on tick 面）', () => {
    expect(() => (getSessionCronTasks() as any[]).map(t => t)).not.toThrow()
  })

  test('truthy 现态 face 直证：`{}` 非迭代——for…of 现态即 TypeError（门后 tick 未捕获崩形）', () => {
    const truthyFace = {} as any
    expect(() => {
      for (const _t of truthyFace) {
        void _t
      }
    }).toThrow(TypeError)
  })

  test('getPromptId() === null 且 `?? undefined` 不穿透（transcript JSONL 零 "promptId":{} 垃圾）', () => {
    expect(getPromptId()).toBe(null)
    expect((getPromptId() as any) ?? undefined).toBeUndefined()
    // 垃圾形对照：JSON.stringify({promptId: {}}) 产出 {} 垃圾；null/undefined 省略。
    expect(JSON.stringify({})).not.toContain('promptId')
  })

  test('getScheduledTasksEnabled() === false（start() 不 auto-enable，诚实惰性；flag-on file-backed 同不 fire）', () => {
    expect(getScheduledTasksEnabled()).toBe(false)
  })
})

describe('W-STUB-1 格 6（⑫ 字面段模板化，源级锚）', () => {
  const HOOK = 'tui/hooks/notifs/useNpmDeprecationNotification.tsx'
  test('NPM_DEPRECATION_MESSAGE 用 ${UPDATE_PKG_SPEC} 模板段（运行时拼接同值）', () => {
    const src = readFileSync(join(SRC, HOOK), 'utf8')
    expect(src).toContain('npm install -g ${UPDATE_PKG_SPEC}')
    expect(src).toContain("from '../../utils/updateCheck.js'")
  })

  test('全串 @atlasharness/atlascode 字面段清零（@atlaswork 安装面自正）', () => {
    const src = readFileSync(join(SRC, HOOK), 'utf8')
    expect(src).not.toContain('npm install -g @atlasharness/atlascode')
  })
})

describe('W-STUB-1 源级锚（修形行逐字 + 九 setter 不动界）', () => {
  test('11 枚 getter 修形行逐字在场（无一残留 truthy 形）', () => {
    const fixed = [
      'export const getCodeEditToolDecisionCounter : any = (() => null) as any;',
      'export const getCommitCounter : any = (() => null) as any;',
      'export const getPrCounter : any = (() => null) as any;',
      'export const getInlinePlugins : any = (() => []) as any;',
      'export const getIsScrollDraining : any = (() => false) as any;',
      'export const getLastAPIRequest : any = (() => null) as any;',
      'export const getPromptId : any = (() => null) as any;',
      'export const getApiKeyFromFd : any = (() => null) as any;',
      'export const getOauthTokenFromFd : any = (() => null) as any;',
      'export const getSessionCronTasks : any = (() => []) as any;',
      'export const getScheduledTasksEnabled : any = (() => false) as any;',
    ]
    for (const line of fixed) {
      expect(BOOTSTRAP_SRC).toContain(line)
    }
  })

  test('九枚 setter 面激活界不动（现态 `(() => ({}))` 保持）', () => {
    const setters = [
      'export const setApiKeyFromFd : any = (() => ({})) as any;',
      'export const setOauthTokenFromFd : any = (() => ({})) as any;',
      'export const setInlinePlugins : any = (() => ({})) as any;',
      'export const setPromptId : any = (() => ({})) as any;',
      'export const setScheduledTasksEnabled : any = (() => ({})) as any;',
      'export const setPromptCache1hAllowlist : any = (() => ({})) as any;',
      'export const setPromptCache1hEligible : any = (() => ({})) as any;',
      'export const setLastApiCompletionTimestamp : any = (() => ({})) as any;',
      'export const setStatsStore : any = (() => ({})) as any;',
    ]
    for (const line of setters) {
      expect(BOOTSTRAP_SRC).toContain(line)
    }
  })

  test('同文件先例三枚不动（getPromptCache1h* null 哨兵 + getTokenCounter/getStatsStore）', () => {
    expect(BOOTSTRAP_SRC).toContain(
      'export const getPromptCache1hAllowlist : any = (() => null) as any;',
    )
    expect(BOOTSTRAP_SRC).toContain(
      'export const getPromptCache1hEligible : any = (() => null) as any;',
    )
    expect(BOOTSTRAP_SRC).toContain(
      'export const getTokenCounter : any = () => null;',
    )
    expect(BOOTSTRAP_SRC).toContain(
      'export const getStatsStore : any = (() => null) as any;',
    )
  })
})

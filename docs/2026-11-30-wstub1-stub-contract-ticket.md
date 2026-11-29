# W-STUB-1 工单——bootstrapState.ts stub 契约家族波（⑨⑬⑭ + 普查顺销 ⑯ + 勘正三枚格 7 + ⑫ 折入）→ 0.1.137 候

> 出处：挂账池 `docs/2026-11-28-debt-pool-schedule.md` ⑨/⑬/⑭/⑯（普查新枚前置销）/
> ⑫ + 既定版本自动推进（用户 2026-10-23 裁定，W-ISS-C 收口 @ee2c8e99 后链）。
> **0.1.137 候 = 带 2 第三版**（0.1.135–139 现役余三版；授权非跳门——本波仍走
> 波前方案 + 双门 + gate + 段 L 全链）。排程依据 @ master `ee2c8e99`。

## §0 活码重核（@ ee2c8e99，2026-11-30 f4 全量实勘）

- **文件态**：`src/tui/bootstrapState.ts` 最后实质变更 = `e7a20896`（W-RC1 切片 1，
  0.1.112 期）——池档三枚写定后**零漂移**。四组 stub 活态逐字合：
  ⑬ getter 对 :133/:202；⑭ :151/:152；⑨ 双 fd getter :260/:261。
- **修形模板在场（同文件三先例）**：:247–253 #279 wave-C `null` 哨兵
  （getPromptCache1hAllowlist/Eligible，注释明言「改返 null = 正确『特性未接线』
  哨兵」）；:273 `getTokenCounter = () => null`（注释「OTel token counter —
  optional, cost-tracker uses ?.」）；:274 `getStatsStore = (() => null)`。
- **池档路径勘误（全路径补全，行号零漂移）**：authFileDescriptor =
  `src/tui/utils/authFileDescriptor.ts`（契约 :107 `getCached: () => string | null
  | undefined` + 命中判断 :110–113 `if (cached !== undefined) return cached` +
  :180 = oauth getCached 接线、:191 = apiKey 函数头〔:196 = apiKey getCached〕）；
  loadPluginCommands / pluginLoader =
  `src/tui/utils/plugins/`（:438/:874 双 gate + :3188–3193 良性面）；gracefulShutdown
  = `src/tui/utils/gracefulShutdown.ts`（:274–289，`process.stdin.isTTY` 门内 30s
  interval）；ide = `src/tui/utils/ide.ts`；useLspInitializationNotification =
  `src/tui/hooks/notifs/`（:81–101 轮询回调）；Feedback = `src/tui/components/`（:212）。
- **counter 三枚 throw-face 直证（⑯ 前置销依据）**：`?.` 不防非 nullish 缺方法
  → `getCommitCounter()?.add(1)`（gitOperationTracking.ts:198，现态 `({})` →
  `.add` = undefined → `undefined(1)` **TypeError**，#279 `{}.some` 同形崩点）。
  可达面两处：`src/tui/hooks/toolPermission/permissionLogging.ts:110`（TUI
  code-edit 工具权限决策每次触发，`.then` 回调内 `void` 丢弃 = unhandled-
  rejection 形，**全平台**）+ `src/tui/tools/PowerShellTool/PowerShellTool.tsx:491`
  （trackGitOperations 全仓唯一直调方，PowerShell lane 平台界；BashTool 零接线）。
- **ide.ts:637 活性勘定（⑭ 三守卫之一非死面）**：`findAvailableIDE` 活——
  `initializeIdeIntegration`（ide.ts:1279）:1288/:1314 两调 ← `useIDEIntegration
  .tsx:54`（TUI hook）。**auto-connect 仍四门制**：addIde（useIDEIntegration.tsx:33）
  `autoConnectIde config || flag || isSupportedTerminal() || ATLAS_SSE_PORT ||
  ideToInstallExtension || ATLAS_AUTO_CONNECT_IDE` 门 + `ATLAS_AUTO_CONNECT_IDE`
  falsy 否决——修形后探测轮真跑（lockfile + ps 每 1s × 30s 有界窗），连接决策面
  零变 = 上游原意恢复形。
- **普查（新枚账，本波零触全落池）**：全文件 `(() => ({}))` 形 60+ 枚；**有活消费
  且真值语义未定**（= 需域裁定，非本波惰性哨兵形）新池候选：getStrictToolResult
  Pairing（messages.ts:5444 pairing 模式门）/ preferThirdPartyAuthentication
  （auth.ts:195 auth 优先门）/ hasExitedPlanModeInSession（attachments.ts:1109 +
  ExitPlanModeV2Tool.ts:5，getter+setter 对）/ needsPlanModeExitAttachment +
  needsAutoModeExitAttachment（attachments.ts:1145/:1276，getter+setter 对）/
  hasShownLspRecommendationThisSession（useLspPluginRecommendation.tsx:65 推荐死面）/
  getCachedClaudeMdContent（yoloClassifier.ts:414）/ getSdkAgentProgressSummaries
  Enabled（LocalAgentTask.tsx:403 + resumeAgent.ts:253）/ getLastApiCompletion
  Timestamp（sideQuery.ts:218 NaN 算术面）/ getCurrentTurnTokenBudget +
  getBudgetContinuationCount（REPL.tsx:2735/:2798/:2802 + attachments.ts:3389 +
  Spinner.tsx:234，TOKEN_BUDGET gate 门后）/ registerHookCallbacks（hook 注册
  sink no-op 面：loadPluginHooks:148/:206 + sessionFileAccessHooks:155）/
  waitForScrollIdle（await 零效面）/ getSessionCounter（`src/tui/entrypoints/
  init.ts:8` 死 import 候）。**零活消费澄清**：isReplBridgeActive =
  peerBridge.ts:51 自有真实现（bootstrap 枚仅注释引用）。〔出稿原「getPromptId /
  getSessionCronTasks = engine 整砍注释零活」系误判——审计勘正：TUI 孪生文件
  活消费在案（throw-face/垃圾落盘），已折格 7——⑬ 孪生/注释面判死须活码穷举
  教训复演二例。〕
- **action-stub 族（审计注记 1，census getter-only 盲区）**：`(() => ({}))` 非
  getter 型有活 TUI 消费全 no-op——regenerateSessionId（clear/conversation.ts:183）
  / markPostCompaction ×3 / handlePlanModeTransition ×4 / clearBetaHeaderLatches /
  setStatsStore / setUseCoworkPlugins ×4 / resetSdkInitState / handleAutoMode
  Transition / clearInvokedSkills（clear/caches.ts:105）/ markScrollActivity
  （ScrollBox.tsx:107）/ clearRegisteredPluginHooks ×2——按 §5-1 setters 面激活
  口径不入本波；**closure 时 pool ledger 单列「action-stub 族」账**。
  〔消费点增补（审计建议 3）：getSdkAgentProgressSummariesEnabled 另有
  AgentTool.ts:282；getCurrentTurnTokenBudget 另有 attachments.ts:3389 /
  Spinner.tsx:234。路径补全：messages.ts:5444 = `src/tui/utils/messages.ts`。〕
- **⑫ 活码**：`useNpmDeprecationNotification.tsx:10` 全串在位（含
  `npm install -g @atlasharness/atlascode` 字面段）；消费链 = REPL.tsx:754
  `useNpmDeprecationNotification()` hook 调用（⑫ 档消费引用合）；模板源 =
  `src/tui/utils/updateCheck.ts:54` `export const UPDATE_PKG_SPEC`（W-ISS-B 单源
  活体）。

## §1 波内容（七格修形 spec，全单文件族 = bootstrapState.ts 例外格 6）

| 格 | 池项 | 修形（逐字） | 语义 |
|---|---|---|---|
| 1 | ⑨ | :260 `getApiKeyFromFd` + :261 `getOauthTokenFromFd` → `(() => null) as any` | 「已知无凭据」诚实命中（null = 合同缓存值，短路返 null）；fd/well-known 凭据注入面**维持未接线**（CCR env-manager 面，面激活独立裁）；setter :262/:263 不动 |
| 2 | ⑬ | :133 `getInlinePlugins` → `(() => []) as any` | `--bare` 短路恢复文档语义（loadPluginCommands.ts:438/:874）；:3191 良性面行为恒等（`[].length > 0` ≡ `{}.length > 0` ≡ false）；`setInlinePlugins` :202 不动（面激活界）；:434–437 注释零触 |
| 3 | ⑭ | :151 `getIsScrollDraining` → `(() => false) as any` | 三守卫复活（同 getIsRemoteMode :150 `() => _isRemoteMode` 文档形）：gracefulShutdown orphan interval / useLspInitializationNotification 轮询 / ide.ts:637 探测轮；真实 scroll-drain 状态接线 = 面激活独立裁不入 |
| 4 | ⑭伴 | :152 `getLastAPIRequest` → `(() => null) as any` | Feedback.tsx:212 payload 诚实 null（现态 `{}` 垃圾对象） |
| 5 | ⑯ | :114 `getCodeEditToolDecisionCounter` + :115 `getCommitCounter` + :162 `getPrCounter` → `(() => null) as any` | throw-face 消除 → 意图中立 no-op（`null?.add`）；:273/:274 同文件先例形 |
| 6 | ⑫ | useNpmDeprecationNotification.tsx:10 消息字面段模板化：`npm install -g @atlasharness/atlascode` → `` npm install -g ${UPDATE_PKG_SPEC} ``（import 自 updateCheck.ts） | 主面渲染产物逐字不变（运行时拼接同值）；@atlaswork 安装面自正（镜像 org 自报本名）；REPL.tsx:754 消费零触 |
| 7 | 普查勘正（审计必改 2 折入裁） | :265 `getSessionCronTasks` → `(() => []) as any`；:163 `getPromptId` → `(() => null) as any`；:278 `getScheduledTasksEnabled` → `(() => false) as any` | 三枚契约已定（array ∥ string\|nullish ∥ boolean）= 惰性哨兵形同 ⑬ 判据：cronScheduler.ts:345 `for…of` + cronTasks.ts:288 `.map` 现态 `{}` 非迭代 = 门后 throw-face（feature('AGENT_TRIGGERS') 默认 off；门开时 truthy `getScheduledTasksEnabled` 使 start() 恒 enable → 1s tick 未捕获 TypeError 复现）；sessionStorage.ts:1029 `getPromptId() ?? undefined` truthy 穿透 → transcript JSONL `"promptId":{}` 垃圾（**无门核心持久化路径**）；setters :212/:266/:267 不动（面激活界） |

**范围外显文**：§0 普查新枚（⑰+ 候）本波零触，closure 时落池；⑪/⑮ 维持不排；
⑩ cosmetic（atlascode/cli.ts 注释差一）不同文件族不折。

## §2 判据面预注册（gate RED/GREEN 形）

- **格 1**：RED = env -i seeded HOME `auth status` 谎报 loggedIn:true（0.1.136 实录）
  + setup-token 空环境误报「already have authentication」；GREEN = 两形诚实 +
  **非回归** = 真 env 凭据在位 loggedIn:true 照常（其他 auth 源路径零扰）。
- **格 2**：RED = `--bare` + seeded marketplace → 插件命令在场（短路失效实录）；
  GREEN = `--bare` → 插件命令零（skip 恢复）；非回归双腿 = 非 bare 照常加载 +
  bare+`--plugin-dir` 惰性死面形不变（显文非回归）；:3191 session-only 零加载照旧。
- **格 3**：RED = PTY 形 seeded LSP failed 状态 → 错误通知不浮出（truthy 轮询死）；
  GREEN = 同形错误通知浮出 + 健康 PTY boot >35s 无 spurious shutdown（orphan
  interval 活不误杀）+ ide 探测窗有界（30s）boot 资源形显文。
- **格 4**：判别单测（null 形 + Feedback payload 字段断言）；e2e 不设腿
  （feedback submit 不可 e2e 显文）。
- **格 5**：RED = 判别单测直证 truthy 现态 `getCommitCounter()?.add(1)` throw +
  permissionLogging 决策路径 rejection 观测形；GREEN = no-throw no-op + 决策路径
  零 rejection。
- **格 6**：RED = @atlaswork 安装 TUI 启动提示指错 org（字面 `npm install -g
  @atlasharness/atlascode` 实录，0.1.136 制品在位）；GREEN = 同形提示自报本名 +
  主面渲染**逐字不变**（运行时拼接同值）；制品级 = cli.js `@atlasharness` 字面账
  **2 → 1**（0.1.136 实测基线 = identity `PACKAGE_NAME` 单枚 + deprecation 全串
  两枚〔审计直证 offset 5737/17326565〕；UPDATE_PKG_SPEC 已于 W-ISS-B 0.1.134
  去字面化——出稿「3→2」系 0.1.133 前旧账转录勘误，W-FC-2「跨版对账预告须先核
  基线在盘形态」教训复演登记；模板化后仅 identity 单枚留存）。
- **格 7**：RED = 判别单测直证 truthy 现态 `for (const t of getSessionCronTasks())`
  throw + `getSessionCronTasks().map` throw + `getPromptId() ?? undefined` = `{}`
  穿透形 + FEATURE_AGENT_TRIGGERS=true env 形 tick TypeError 复现；GREEN =
  `[]` 迭代/.map no-throw（gate-on env 形）+ transcript promptId 零垃圾
  （undefined 落盘省略形）+ `getScheduledTasksEnabled()` false 形 start() 不
  auto-enable（诚实惰性）。**环境钉（审计点核微注记 1，gate 判定单显文义务）**：
  isCronEnabled() = `feature('AGENT_TRIGGERS') && !isEnvTruthy(ATLAS_DISABLE_CRON)
  && getFeatureValue_CACHED_WITH_REFRESH('atlas_cron', true)`（prompt.ts:34–41）
  ——RED 腿除 `FEATURE_AGENT_TRIGGERS=true` 外须钉 `ATLAS_DISABLE_CRON` unset +
  atlas_cron 未显式关（默认 true 路径）；GREEN 连带显文 = setScheduledTasksEnabled
  实写 = 面激活界不动 → flag-on 形 file-backed scheduled_tasks 任务同样不 fire
  （诚实全惰性，非回归）。
- **Δ 账预注册**：cli.js 变（TUI 源码入 bundle）量级 = 七格单行改（小负向或小正向，
  不预注符号）；三 web bundles 恒等预期；carrier 恰 version 单行；fileCount 139
  恒等；零 .d.ts；**全树 diff 恰 3 = cli.js + package.json version + carrier
  version 单行**（0.1.136 T6 同形口径定稿——七格源文件皆入 cli bundle，pack 无
  src）；**Δ 非单窗法**（TUI 源码散布 mid-bundle，0.1.134 先例）→ 全树 diff +
  carry-over 锚组（0.1.136 五组维持计不变）+ 版本零嵌入 + 字面账（格 6）。
- 判别单测新件入 tests/（不入 pack）。

## §3 波序与载体

串行链（0.1.130 段 L 时序教训）：双门齐 → 双信号 → Main 落码 → f4 全量核验 →
gate → 0.1.137 段 L（bump/tag/双远端/npm 双 org 直发/round-trip/SRI）→ T6 →
收口。带 2 第三版；0.1.137 后余 0.1.138–139 两版。

## §5 审视记录（f4 自决闭环，候审计/判词驳）

1. **setters 全不动**（:202/:262/:263 等）= 池档既有「面激活决策」界——自决采。
2. **格 5/格 6 折入** = 池项前置销（同文件模板先例 + 带经济；格 6 message-face
   旗标已标）——自决采；**普查新枚 ⑰+ 全部不折**（真值语义未定者非惰性哨兵形，
   折入即域扩权）——自决采。
3. **ide.ts:637 活化险面** = TUI boot 30s ps 轮询资源形——上游原意恢复 + auto-
   connect 四门制不变 + 有界窗，gate 显文腿覆盖——自决采。
4. **well-known-file 凭据面维持未接线**（格 1 null 短路与现态同面、去垃圾化）
   ——fd/well-known 注入 = CCR env-manager 面，本 build 无 wire——自决采。
5. **:434–437 注释零触**（intent 记录；--plugin-dir 激活独立裁）——自决采。
6. **Δ 不预注符号**（七格改向混合：`({})` 7 字符 → `null`/`[]`/`false` 均更短，
   格 6 增 import + 模板段；净向凭实测）——自决采。
7. **格 4 无 e2e 腿**（不可 e2e 显文，单测判据充分）——自决采。
8. **⑩/⑪/⑮/新枚不折**——维持池档。
9. **审计回票折入（@回票轮）**：必改 1（格 6 字面账 3→2 勘正为 2→1，基线 = 审计
   registry 直测两枚，UPDATE_PKG_SPEC 已 0.1.134 去字面化——出稿旧账转录勘误）+
   必改 2（getPromptId/getSessionCronTasks「零活」误判勘正 + 三枚契约哨兵形折入
   格 7：getSessionCronTasks→[]、getPromptId→null、getScheduledTasksEnabled→false
   ——契约已定非真值语义未定，同 ⑬ 判据）——自决采。建议 1（Δ 全树 diff 恰 3
   定稿）/ 建议 2（路径行号精确化）/ 建议 3（census 消费点增补）/ 注记 1（action-stub
   族 closure 时 pool ledger 单列账）——自决采。注记 2/3 复核确认收档。
10. **census 方法论注记**：本波普查仅覆盖 getter 型 = 系统性盲区（审计注记 1
   直证）——后续 census 须含 action-stub 型活消费穷举（⑬ 孪生教训泛化）。

## §8 判词侧审视（Atlasweb-F4 §8 落盘）

对象 = **@2c5625c7**（出稿 9785645c → 审计折入 565346fb → 点核顺修
2c5625c7——判词门对折入后终版判；点核 delta 判词侧 diff 直证 = 恰格 7 环境
钉判据增补 + authFileDescriptor 行号措辞 + 标题/§5-6 计数，七格实质 spec 零
变）。§0 活码基线 @ `ee2c8e99` = 判词实勘树同 src 面（ee2c8e99..2c5625c7
零 src commit 直证）。方法 = 七格根面逐件源级实勘 + 消费面穷举枚扫描（含
.tsx）+ 审计折入复核（不背书门）+ 判据面/十自决/Δ 预注册/带账核 + 判词门
独立枚。

- **锚① stub 活态逐字合**：bootstrapState.ts 九枚格线全读零漂移——格 1
  :260/:261、格 2 :133（setter :202 在场不动界）、格 3 :151（:150
  getIsRemoteMode 文档形 + :146–148 truthy 警告码注逐字）、格 4 :152、格 5
  :114/:115/:162、格 7 :163/:265/:278（setter :212 在场不动界）——与 §1 表
  逐字对准。同文件三先例在场：:247–253 #279 null 哨兵（:251「改返 null =
  正确『特性未接线』哨兵」注释逐字）+ :273 getTokenCounter `() => null` +
  :274 getStatsStore `(() => null)`——格 1/4/5/7 修形模板即同文件活体。
- **锚② 格 1 链核真**：authFileDescriptor.ts 契约 :107
  `getCached: () => string | null | undefined` + 命中 :110–113
  `if (cached !== undefined) return cached`——null = 「已知无凭据」诚实短路
  命中（现态 `{}` truthy 垃圾穿透 = 谎报根）；:180 oauth getCached /
  :191 apiKey 函数头 / :196 apiKey getCached——点核轮行号精确化措辞逐字合。
  §5-4 同面自决成立（fd/well-known 注入面两态皆未接线，仅去垃圾化）。
- **锚③ 格 2 链核真**：loadPluginCommands.ts :438/:874 双 gate 逐字
  （`isBareMode() && getInlinePlugins().length === 0`——现态 `.length` =
  undefined 恒不短路 = --bare 失效根）；:434–437 注释在场（:435「set by
  main.tsx」intent 记录，零触界）；pluginLoader.ts :3188/:3191 良性面
  （`{}.length > 0` ≡ `[].length > 0` ≡ false 恒等直证，预注册成立）；
  main.tsx :879 码注「Wire it up here so getInlinePlugins() works
  everywhere」+ :886 setInlinePlugins 调用 + :887 clearPluginCache——
  「调用在、效果零」原样（setters 不动界下维持登记面，§5-5 一致）。
- **锚④ 格 5 throw-face 链逐枚对准**：gitOperationTracking.ts（实路径
  `src/tui/tools/shared/`）:198 `getCommitCounter()?.add(1)` 逐字 +
  **:206/:231/:247 getPrCounter().add 三分支同 face（判词门补枚）**；
  permissionLogging.ts:110 `getCodeEditToolDecisionCounter()?.add(1,
  attributes)`（void .then 回调丢弃 = unhandled-rejection 形）。可达双点：
  PowerShellTool.tsx:491 trackGitOperations（全仓唯一直调方 grep 直证，
  BashTool 零接线）+ permissionLogging 决策路径（全平台）。`?.` 不防非
  nullish 缺方法 → `({})`.add = undefined → `undefined(1)` TypeError 面成立。
- **锚⑤ 格 7 链 + 环境钉核真**：cronScheduler.ts:345
  `for (const t of getSessionCronTasks())`（`dir === undefined` session 支）
  + cronTasks.ts:288 `.map` + sessionStorage.ts:1029
  `getPromptId() ?? undefined` truthy 穿透（**无门核心持久化路径**直证——
  每 user 消息落盘 `"promptId":{}` 垃圾）。start() 门链：useScheduledTasks
  :51 `!isCronEnabled() return` 早退 + :110 start()。**环境钉三条件逐字合**
  （ScheduleCronTool/prompt.ts:34–41：`feature('AGENT_TRIGGERS') ?
  !isEnvTruthy(ATLAS_DISABLE_CRON) && getFeatureValue_CACHED_WITH_REFRESH
  ('atlas_cron', true, CRON_REFRESH_MS) : false`）。机械推演：现态 truthy
  `{}` → gate-on 形 :451 `getScheduledTasksEnabled()` 恒真 → en() 恒启 →
  1s tick → :345 非迭代 TypeError（RED env 形成立）；修形 false → :448
  hasTasks 支 auto-enable 经 :212 no-op setter 不落 → :451/:457 恒 false =
  flag-on file-backed 同不 fire（诚实全惰性 GREEN 连带显文成立，面激活界
  不动自洽）。
- **锚⑥ 格 3 三守卫 + 活性勘定核真**：gracefulShutdown.ts :274–289
  （`process.stdin.isTTY` 门内 30s interval，:280 scroll-drain 守卫 =
  现 truthy 恒 return → orphan 检测死面）；useLspInitializationNotification
  :81–101（:85 守卫，failed → addError 通知浮出面死）；ide.ts :623–645
  （30s 有界窗 1s 轮询，:637 守卫——现态 30s 纯 sleep 空转）。活性：
  findAvailableIDE :623 活——initializeIdeIntegration :1279 双调
  :1288/:1314 ← useIDEIntegration.tsx:54；addIde :33 auto-connect 四门制
  + `ATLAS_AUTO_CONNECT_IDE` falsy 否决逐字（连接决策面零变 = 上游原意
  恢复形成立）。
- **锚⑦ 审计折入复核（不背书门）全核真**：**必改 1**（格 6 字面账 2→1）
  ——判词侧 0.1.136 制品独立直测：tgz sha256 **d930f0c5…** = 段 L 申报逐字
  → cli.js `@atlasharness` 计 **2**（identity PACKAGE_NAME + deprecation
  全串）/ `@atlaswork` 计 0 / 全串 `npm install -g @atlasharness/atlascode`
  计 1；UPDATE_PKG_SPEC 去字面化源级直证（updateCheck.ts:54
  `resolveInstallRootPackage()?.name ?? PACKAGE_NAME`，零字面）——出稿
  「3→2」系 0.1.133 前旧账转录勘误成立，基线 2→1 预注册可兑现；**必改 2**
  （普查误判勘正三枚折格 7）——活消费实勘如锚⑤（getPromptId 无门路径 +
  getSessionCronTasks 双消费 + getScheduledTasksEnabled start() 链），
  「孪生/注释面判死须活码穷举」教训复演二例吸收成立；**建议 1**（Δ 全树
  恰 3 定稿）/ **建议 2**（路径行号精确化）/ **建议 3**（census 消费点
  增补）核真。
- **锚⑧ 判据面七格采认**：RED/GREEN + 零回归腿全在——格 1 双形 RED +
  真 env 凭据非回归；格 2 --bare 双形 + 非 bare/`--plugin-dir` 惰性死面
  显文双非回归；格 3 PTY RED + 通知浮出/orphan 不误杀/探测窗有界三 GREEN；
  格 4 判别单测（e2e 不设腿自决合理——feedback submit 不可 e2e 显文）；
  格 5 throw 直证 + rejection 观测；格 6 双 org 提示 + 主面渲染逐字不变 +
  制品级字面账 2→1（基线经锚⑦独立直测）；格 7 三 RED（含 gate-on env
  tick TypeError 复现）+ 三 GREEN（含诚实全惰性连带显文）。
- **锚⑨ §5 十自决复核成立**：setters 全不动（面激活界）/ 格 5·6 前置销
  + 普查新枚全不折（惰性哨兵形 vs 真值语义未定界清）/ ide 活化险面（有界
  窗 + 四门制不变 + gate 显文腿）/ well-known 未接线 / :434–437 注释零触 /
  Δ 不预注符号 / 格 4 单测判据 / ⑩⑪⑮新枚不折 / 审计回票折入（必改 1·2 +
  建议 1·2·3 + 注记）/ census 盲区方法论——十条全自决闭环零报裁。
- **锚⑩ Δ 预注册复核自洽**：cli.js 变（七格源皆 TUI 域入 cli bundle）+
  三 web bundles 恒等预期（判词侧直证：src/web + shared/index.ts 零
  import bootstrapState/notifs hook——C1/C2 cli 域先例同形）+ fileCount 139
  恒等 + 零 .d.ts（九枚改动皆函数体级，`as any` 声明面不变体）+ 全树恰 3
  （0.1.136 T6 同形口径）+ **非单窗法**（TUI 源码散布 mid-bundle，
  0.1.134 先例）→ 全树 diff + carry-over 锚组维持 + 版本零嵌入 + 格 6
  字面账——预注册完整可判。
- **锚⑪ 判词门独立枚（消费面穷举含 .tsx，八 getter 全扫）**：
  getIsScrollDraining 恰 3 守卫（ticket 枚举完备）/ getLastAPIRequest 恰 1
  （Feedback.tsx:212）/ fd 双 getter 恰 authFileDescriptor 两处 /
  getInlinePlugins 活消费恰 loadPluginCommands ×2 + pluginLoader:3188 +
  **tui/utils/swarm/spawnUtils.ts:66 = 死码面**（孪生文件零 importer 判词
  侧再勘——全仓唯 importer = src/swarm/index.ts:196 活孪生自引；⑬ 判死
  维持，:66 不入判据，importer-first 教训已行）/ getPromptId 恰 1 /
  getScheduledTasksEnabled 恰 cronScheduler :444/:448/:451/:457 四处 /
  getSessionCronTasks 恰 2——七格消费枚举完备无漏。census ⑰+ 候选行
  抽点合 bootstrapState 实线（:113/:116/:165/:167/:169/:188/:192/:237/
  :246/:257/:259/:268/:276/:277 全在场）。
- **报裁项：无**。

**随件（三则，零阻塞）**：

1. **路径补全**：格 6 触面实路径 = `src/tui/hooks/notifs/
   useNpmDeprecationNotification.tsx`（§0/§1 引名省 notifs/ 段）；
   gitOperationTracking 实路径 = `src/tui/tools/shared/`（§0 counter 段同
   ）——收口文书引证补全（同 engine/ 前缀先例族）。
2. **isCronEnabled 同名双面**：engine face = schedulePrompt.ts:39–41（仅
   ATLAS_DISABLE_CRON kill-switch 两态）∥ TUI face =
   ScheduleCronTool/prompt.ts:34–41（三条件）——本波环境钉 TUI face 正确
   （useScheduledTasks start() 链消费）；双面登记防后续误引。
3. **getPrCounter 三分支补枚**：:206/:231/:247 同文件三 throw 点（PR
   action 分支，同 trackGitOperations/PowerShell lane 可达）——格 5 判别
   单测任一 face 覆盖即可，四 face 同根登记。

**Verdict：PASS**（七格判据面完整 + 环境钉三条件逐字 + 审计折入复核全核
真〔含格 6 字面账制品级独立直测〕+ 十自决成立 + Δ 预注册自洽 + 带账带 2
第三版核毕〔0.1.137 后余 0.1.138–139 两版〕+ 消费面穷举无漏；随件三则零
阻塞）。双门齐后按 §3 信号面行——双信号 → Main 落码 → f4 全量核验 →
gate → 0.1.137 段 L（带 2 第三版，授权非跳门）→ T6 → 收口。

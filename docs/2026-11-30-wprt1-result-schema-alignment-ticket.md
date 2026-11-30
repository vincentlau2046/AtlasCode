# W-PRT-1 工单——headless result 消息 vs SDK 权威 schema 整体对齐（⑪ 主体 + ⑩ cosmetic 搭车）

> 波源：挂账池 **⑪**（W-ISS-B 审计注记 4 落池 + 家族并记第二 producer，
> 池档 `docs/2026-11-28-debt-pool-schedule.md` ⑪ 条）+ **⑩**（cosmetic
> cli.ts 注释措辞差一，搭车同 cli 图）。载体 **0.1.140 候**——用户
> 2026-11-30 于 f4 session 亲键「同意」= 0.1.140 单版载体发布步亲署
> （l4-auth 授权账在案；**授权非跳门**）。对象 @ master **a5f07208**
> （W-MCP-1 收口册终态）。落码归 Main；本工单 = f4 出稿。
>
> **审计折入版**：Atlas-reveiw 审计回票（2026-11-30）= 方向 PASS +
> 必改 1 全采（⑩ 族数实为 **6** 非 5——出稿算术自缴，格 4 目标词
> 及清单标签连带勘正）+ 建议 3 全采（格 2 permissionDenials 变量
> 引用真值形 / modelUsage 覆盖面码注两行 / RED prep 钉三点）+ 注记
> 9 折入（行位勘正 :1807/:1804 / 既有钉 iv 相容直证 /
> aggregateResultUsage 调用面恰 2 / AtlasWeb carrier 零敏感 closure /
> 格 3 deferred 补 duration_api_ms:0 键集一致裁定 / 仪器注记
> grep --include）。折入点核由 f4 出稿侧自缴（零报裁项）。
>
> **判据面勘正（2026-11-30 执行段，e2e RED 呈报 + f4 裁定 A 采 §5-10）**：
> e2e RED ② 实测 inline 致命支 emitted keys **无 usage**（出稿 §0-3
> 「缺 2」实为**缺 3**；zod ^4.5.4 `z.unknown()` missing=FAIL bun 直验，
> wire JSON.stringify 丢 undefined → error 形 safeParse PASS 不可达）
> → §2 error 形判据修正「FAIL 但 issue 集恰 = usage 单路径」（判据
> 本意等价且更严）。

## §0 活码重核十点定谳（@a5f07208 实勘）

1. **两 producer 现址**（src/cli/print.ts）：① 主 producer
   `buildResultMessage`（:1731-1761，`as SDKMessage` cast @:1760——
   runHeadless 闭包内 const）+ deferred 挂起 result（writeDeferredSuspendResult
   实址 :1807 起〔出稿 :1822 span 起点微差，审计注记 1 勘正〕，加性值
   注释实址 :1804〔出稿 :1816 勘正〕，cast @:1848）；② inline 致命
   错误 result（runHeadless catch 支 :2100-2113，`as unknown as
   StdoutMessage` cast）。
2. **权威 schema**（src/kernel/entrypoints/sdk/coreSchemas.ts）：
   `SDKResultSuccessSchema`（:1468-1487）/ `SDKResultErrorSchema`
   （:1489-1507）/ union `SDKResultMessageSchema`（:1509-1511）；
   `ModelUsageSchema` = **camelCase 七字段**（inputTokens /
   outputTokens / cacheReadInputTokens / cacheCreationInputTokens /
   webSearchRequests / contextWindow / maxOutputTokens，z.record 值形
   必填）；`permission_denials: z.array(SDKPermissionDenialSchema())`
   双 schema 必填。
3. **缺席差集定谳**（emit 面 vs schema 必填面逐字段）：
   - success 形（subtype 'success'）缺 **4**：duration_ms /
     duration_api_ms / stop_reason / modelUsage。
   - error_max_turns 形（buildResultMessage
     `terminated=false` 支）缺 **5**：上 4 + `errors`（Error schema
     必填 `z.array(z.string())`）。
   - error_during_execution 形（inline 致命 producer）缺 **3**：
     modelUsage / permission_denials / **usage**（duration_ms:0/
     duration_api_ms:0/stop_reason:null/errors 已产；**e2e RED ② 制品
     实测 + 活码 :2100-2113 直证 emitted 10 keys 无 usage 键**——出稿
     「缺 2」系 f4 点核遗漏，2026-11-30 勘正）。usage 缺席不可本波补：
     schema `usage: NonNullableUsagePlaceholder()`（:1311，z.unknown()）
     在 zod ^4.5.4 下 missing 键 = FAIL（bun 直验 missing FAIL / 显式
     undefined PASS），wire JSON.stringify 丢 undefined 值键 → wire 面
     永键缺；强补空对象 = 伪数据面（裁定 §5-10 A 采）。
4. **SDKMessage 双定义面**：cli 权威 = `src/cli/sdkTypes.ts:88` 封闭
   4 成员 union，但成员 `SdkResultMessage`（:72-78）= **开放弱形**
   （`subtype?: string` + `[key: string]: unknown`）——TS 接口面不承载
   字段约束，`as SDKMessage` cast 无痛根因；TUI 面
   `src/tui/entrypoints/sdk/{runtimeTypes,coreTypes}.ts` `SDKMessage =
   any`。**schema 面才是唯一权威**。
5. **schema 消费面零直证**：`SDKResultMessageSchema`/
   `SDKResultSuccessSchema`/`SDKResultErrorSchema` 在 src/ + tests/ +
   user-e2e/ **全零消费**（grep 直证，仅 coreSchemas.ts 定义处）——
   纯声明权威；本波判别单测 = safeParse 首用（schema 对齐回归锚）。
6. **数据源四项**：`stop_reason` **在场**（kernel/types/message.ts:5
   AssistantMessage.stop_reason + modelprovider 产点 :709/:1079
   interrupted/:1129）；`duration_ms` 无现成锚（runHeadless 内零计时
   面，:2104 零值系 inline 支字面）；`duration_api_ms` **无现成源**
   （modelprovider 仅 healthCheck latencyMs :507/:1140-1153，请求面
   零计时）；`modelUsage` 四 token 字段**可零新遍历聚合**
   （aggregateResultUsage :854-908 同遍历已读 per-message model
   :890 + usage :876）。
7. **deferred 形**：subtype 'deferred' = AD-45 开放加性值（print.ts
   :1816 注释显文「SDK result subtype 开放串加性值」）；schema union
   封闭（success/error 两成员）**不含** deferred。
8. **⑩ 注释现址**（src/atlascode/cli.ts:62-70）：清单 {agents,
   doctor, auth, plugin(s), install, setup-token} = **6 族**（Set
   :70-78 7 词 − plugins 别名 = 6 族，plugin+plugins 同组；出稿
   「7 词 = 5 族」系 f4 算术自缴，审计勘正 7−1=**6**）+ **TUI main
   顶层注册实勘恰 6 组全在场**（auth :2992 / plugin+plugins 同组
   :3040 / setup-token :3193 / agents :3204 / doctor :3244 / install
   :3268；:3124 pluginCmd install 系 plugin 族子命令非独立组）——
   病面两处：:65「实有此**四面**注册」+ :62-63 清单标签「**五族**」
   （原发差一在标签，承袭至 :65）——修形 = 双处统一「**六族**」。
9. **外部 wire 消费面**：headless result JSON 新增键 = additive
   （JSON 消费者未知键忽略语义）——零破坏预注记；既有字段
   （usage 恒在〔**buildResultMessage 形限定**；inline 致命支 usage 键
   缺席系既有 wire 形（0.1.120 钉 iv「无事件=无消耗」同族），本波零变
   不扩——§0-3 勘正 + §5-10 裁定〕 / total_cost_usd 条件在 / result /
   num_turns / is_error / session_id / uuid / subtype）逐字零变。
10. **permissionDenials :1479** = runHeadless 函数体级声明（catch 时点
    已定格，数组引用不因异常失效，信息保真严格 ≥ []）——格 2 裁
    **变量引用**（审计建议 1 采：与 buildResultMessage 同源同真值，
    「恒在」语义升级「恒在且真值」；SDKPermissionDenialSchema =
    非严格三必填〔tool_name/tool_use_id/tool_input，zod 默认 strip
    ——collector 条目 reason 附加键 parse 时剥除不报错〕schema 兼容
    直证；SIGINT abort 面同真）。

## §1 修形 spec（四格 + 判别格）

### 格 1 —— buildResultMessage 对齐（src/cli/print.ts）

- **duration_ms**：runHeadless 入口锚 `const headlessStartedAt =
  Date.now()`（函数体可证首执行点）→ buildResultMessage 与 deferred
  构造处 `duration_ms: Date.now() - headlessStartedAt`。
- **duration_api_ms**：恒 `0` + 注释显文「API 请求耗时未聚合（engine
  请求计时面缺席），0 = 未测非零耗；真值锚归 engine 面独立候选」。
- **stop_reason**：新顶层 helper `extractFinalAssistantStopReason(
  loopResult: AgentLoopResult): string | null`——extractFinalAssistantText
  （:800 顶层可测先例）同型反向定位：末 assistant 消息取用形双查
  `m.stop_reason ?? m.message?.stop_reason ?? null`（aggregateResultUsage
  :876 嵌套/顶层同形先例）；无 assistant 消息 → null。buildResultMessage
  与 deferred 构造调用。
- **modelUsage**：aggregateResultUsage 扩展——同遍历 per-model 桶
  `Record<string, ModelUsageWire>`（camelCase 七字段：四 token 字段
  真值累加 + webSearchRequests / contextWindow / maxOutputTokens 钉 0
  显文）；model 非 string 消息跳桶（主聚合零扰）；返回形扩为
  `{ usage, modelUsage, totalCostUsd? }`。buildResultMessage 与
  deferred 构造补 `modelUsage: aggregated.modelUsage`（inline 支见格 2）。
  **码注义务两行**（审计建议 2 折入）：「modelUsage 覆盖 =
  string-model 消息集，可与 usage 不等（跳桶面）」+「三零字段 =
  未接面占位 0（schema 必填），非零值语义（contextWindow/
  maxOutputTokens 非零上限、webSearchRequests 非零计数）」。
- **errors**：error_max_turns 形补 `errors: []`（截断态非错误事件；
  schema 必填最小 additive；错误事件语义归格 2 inline 支）。

### 格 2 —— inline 致命 producer 对齐（src/cli/print.ts catch 支）

补两键：`modelUsage: {}`（执行失败无消耗——0.1.120 钉 iv「无事件 =
无消耗」同族；审计注记 2 直证：headless-usage-result.test.ts:215-228
`not.toMatch(/\busage\b/)` 大小写敏感，modelUsage 不触 = 零破既有
测试）+ `permission_denials: permissionDenials`（审计建议 1 采——
变量引用真值形，§0-10；非 [] 字面）。既有字段逐字零变
（duration_ms:0 等 维持）。

### 格 3 —— deferred 形 schema 归宿裁定

**schema 不扩**（union 维持 success/error 两成员；deferred 开放加性值
显文维持；后续候选 = SDKResultDeferredSchema 若上游 SDK 引入 deferred
成员时独立波——审计注记 5 采认）。deferred 构造同步接 duration_ms
锚 + modelUsage + stop_reason + **duration_api_ms: 0**（审计注记 6
裁定采「补 0」：与 success/error 形键集一致 > 差异显文成本；deferred
字段级断言同形覆盖）；deferred 判别 = 字段级断言，不入
SDKResultMessageSchema safeParse。

### 格 4 —— ⑩ cosmetic 措辞（src/atlascode/cli.ts:62-65，双处）

「实有此四面注册」→「实有此六族注册」+ **连带同块清单标签「五族」
→「六族」**（:62-63；审计必改 1：族数实为 6〔Set 7 词 − plugins
别名〕，原发差一在标签承袭至 :65，单修 :65 则错账永续）。零行为。
同 commit 顺手，防字面账残留。

### 判别格 —— tests/unit/wprt1-result-schema.test.ts（新文件）

1. aggregateResultUsage modelUsage 桶形（per-model 累加 / 非 string
   跳桶 / 三零字段恒在 / 空消息集 → 空 record）。
2. extractFinalAssistantStopReason 定位形（末 assistant / 嵌套双查 /
   顶层 fallback / 无 assistant → null）。
3. schema safeParse 基线锚：success 全必填手工样本形
   SDKResultMessageSchema.safeParse PASS（schema 契约防漂移锚）。
4. ⑩ 字面账：cli.ts「六族注册」在场（计 ≥1）+ 「四面注册」与
   「五族注册」**零出现**（split 计次形照 W-MCP-1 先例；审计必改 1
   同步——旧词双形俱禁）。
5. **真 emit 面 safeParse 归 e2e gate**（runHeadless 真跑 JSON）。

## §2 判据（gate 预注册）

- **RED @0.1.139 制品**：真跑 `-p` → result JSON →
  SDKResultMessageSchema.safeParse **FAIL**（zod 报路径直证缺
  duration_ms/duration_api_ms/stop_reason/modelUsage）。
- **GREEN @落码制品**：同探针 safeParse **PASS** + 字段值抽验
  （duration_ms > 0 / modelUsage 桶键 = 实际模型 / permission_denials
  恒在 / stop_reason nullable 满足）。
- **error_during_execution 形**：gate 真 replica（现成致命错误探针族
  ——env -i 或非法配置形）**safeParse FAIL 但 zod issue 集恰 = usage
  单路径**（= modelUsage/permission_denials 补齐直证——判据本意等价
  且更严：恰单残留 = 完备直证；usage 键缺席系既有 wire 形不可补，
  §0-3 勘正 + §5-10 裁定 A 采 2026-11-30；errors: [String(error)]
  既有）。
- **deferred 形**：字段级断言（duration_ms/modelUsage/stop_reason 在
  场；不入 union safeParse——格 3 裁定）。
- **负对照**：stream-json verbose assistant 事件面零变；`atlas mcp
  list` 双 build IDENTICAL（N2 形复用）。
- 判别单测独立复跑 + tsc 0 + 全量恰合账（基线 6375 + 新判别 N 恰合）。
- **RED 探针 prep 钉三点**（审计建议 3 折入）：① zod 取自仓内
  node_modules（版本随 lock，非全局/非 bunx 拉新）；② result 抽取 =
  `-p --output-format json` stdout **末行** JSON.parse（json 面 =
  整对象 stringify 直达，:1961/:1986/:2039；stream-json 混行面不用）；
  ③ 探针族复用 C2/W-MCP-1 seeded HOME + glm-5 网关形（零真实
  ~/.atlas/~.claude 触碰）。

## §3 边界

- **零触面**：engine/loop/modelprovider/**coreSchemas.ts**（schema 面
  本波零改——deferred 不扩裁定；duration_api_ms 钉 0 = engine 计时缺席
  显文，engine 请求计时锚 = 独立候选不入契约波）。
- **触面** = `src/cli/print.ts` + `src/atlascode/cli.ts`（注释）+
  `tests/unit/wprt1-result-schema.test.ts`（新）。
- **Δ 预注册**：cli.js 变（print.ts + cli.ts 皆 cli 图）；三 web
  bundles 恒等预期（26ddb7d4/9bbb766a/b14e2ea5）；fileCount 139 恒等
  （tests 不入 pack）。
- **wire additive-only**：新增键（duration_ms/duration_api_ms/
  stop_reason/modelUsage/errors/permission_denials② 支）零破坏；
  既有字段逐字零变。

## §4 枚计预注册（cli.js，锚 = 0.1.139 registry 基线 ce006b03）

- aggregateResultUsage 命中数 → 现值 + N（桶形扩直证；**调用面恰 2**
  = :1739 buildResultMessage / :1829 deferred——审计注记 3 直证，
  返回形扩 additive 零扰第三调用点）。
- `modelUsage` 词面：现值 → +N。
- `extractFinalAssistantStopReason`：0 → N（新枚）。
- `SDKResultMessageSchema` 计数：cli 图内现值核（coreSchemas 若不入
  cli 图则 0=0 注记——落码时实核）。
- duration_ms / duration_api_ms 词面变化（格 1/2 直证）。
- carry-over 维持：W-MCP-1 组（closeAll 17 / pendingChildren 12 /
  getPendingServerNames 10）+ 锚组 7 组 + 三 pattern 8=8 分列。

## §5 审视记录（f4 逐点自决）

1. **duration_api_ms 三案**（A 0 显文 / B wall 同值 / C engine 计时
   锚）→ **A 采**：engine 零触边界 + 0=未测显文诚实；案 B 谎报语义
   不采；案 C 扩波界（engine 触碰）不采，归独立候选。
2. **stop_reason 取值**：末 assistant 双查 → null 缺省（schema
   nullable 满足；extractFinalAssistantText 同型先例）。
3. **modelUsage 三零字段**（webSearchRequests/contextWindow/
   maxOutputTokens）：钉 0 显文（schema 必填；token 四字段为主判读
   面；contextWindow/maxOutputTokens 可自 model meta 取但引入 settings
   依赖面——YAGNI，独立候选）。
4. **model 非 string 跳桶**：主聚合容错先例同形（:876）；桶可能空
   record（schema z.record 空 object 过）。
5. **errors（error_max_turns）空数组**：截断态非错误事件，最小
   additive。
6. **deferred schema 不扩**：对齐方向 = emit 迎 schema，非 schema
   迁就 emit（union 扩成员 = 公开契约面变更超本波语域）；:1816 开放
   加性值显文在案。
7. **⑩ 目标词「五族注册」**：实清点直证（§0-8）；「四面」系 W-ISS-A
   出稿期笔误残留，措辞面零行为。
8. **格 2 permission_denials 变量引用采**（审计建议 1 折入，出稿
   [] 字面撤销）：[] 论据「收集器状态不可信」不成立——:1479 函数体
   级声明、catch 时点已定格、信息保真严格 ≥ []；schema 非严格三必填
   strip 模式兼容直证（§0-10）。W-ISS-B「恒在」语义升级「恒在且
   真值」；SIGINT abort 面同真。
9. **deferred 补 duration_api_ms: 0**（审计注记 6 裁定）：键集与
   success/error 形一致 > 差异显文成本；deferred 字段级断言同形覆盖。
10. **error 形 usage 缺席 + 判据面勘正**（e2e RED ② 呈报 2026-11-30，
    f4 自决闭环——bun 直验 + 0.1.139 制品实测双证，无授权面无险面）：
    三候选 A〔判据改「FAIL 但 issue 集恰 = usage 单路径」+ §0-3 缺 3
    勘正〕/ B〔格 2 扩第三键 usage:{} 伪空对象〕/ C〔Main 自缴扩键
    无工单依据〕→ **A 采**：判据本意（modelUsage/permission_denials
    补齐直证）等价且更强（恰单残留 = 完备直证）；B 伪数据面违「0=未
    测」诚实显文精神（duration_api_ms 案 A 同族裁定）+ 折入级变更语
    义面劣；C 无工单依据；schema 零触边界（§3）禁 optional 化 usage；
    §0-9「usage 恒在」限定 buildResultMessage 形随勘。

## §6 待办链

工单出稿 commit → **Atlas-reveiw 审计**（方向 PASS + 必改 1 + 建议 3
+ 注记 9，2026-11-30）→ f4 折入 → **Atlasweb-F4 判词 §8** → 双门齐 →
双信号（Main 落码 + e2e gate）→ f4 全量核验 → **0.1.140 段 L**（亲署
在案）→ lane 自洽腿 + T6 → 收口（⑪ 销 + ⑩ 销；**池档 ⑩ 条原句
「与五族清单差一」承袭同误，收口时随勘「六族」**——审计必改 1 连带）。

**执行段追加账（2026-11-30）**：双门齐版 4b46c57b → 双信号已发 →
e2e RED 四腿毕（主腿 FAIL 字段级四缺逐字合 §0-3 / error 形 replica
FAIL 三 issue 呈判据缺口 / stream-json verbose 基线 / §4 枚计基线锚
ce006b03：aggregateResultUsage=3〔定义+调用面 2 合账〕/ modelUsage=67 /
extractFinalAssistantStopReason=0 / SDKResultMessageSchema=3 等）→
判据面勘正折入（§0-3 缺 3 + §0-9 限定 + §2 error 形判据修正，§5-10
裁定 A 采 f4 自决）→ 候 Main 落码回票 + e2e GREEN 全腿（error 形腿按
修正判据执行）→ Atlas-reveiw 点核回票（2026-11-30，对象 71b940a1）：
独立复现双证 + diff 六处点核 + 裁定 A 采认零异议**审计侧闭环**；
**审计同漏对称登记**（其自缴诚实账：缺席差集审计侧亦仅对 success 形
全枚、未对 error schema 必填集全枚〔:1501 usage 在场未对照 emit 面〕
——§0-3 缺 2 之误双门共担，e2e RED 实测补此缺）→ 判词侧点核回票
（71b940a1 采认零异议零报裁项：独立复验四面全合〔inline 支全块 10
keys 无 usage / node_modules zod 实装 4.6.5（^4.5.4 域内）bun 直验
missing=FAIL / :1311 逐字合 / §2 修正判据与其成员级探针直接兼容〕+
判词钉版显文——§8 与九锚零冲突，锚⑥未 assert 键数差集，「缺 2」系
出稿侧自缴项非判词锚定内容；判词侧点核自此毕）。

**仪器注记**（审计注记 9）：schema 零消费直证 / 字面账 grep 须
--include 过滤（user-e2e/home 有 7.6MB 二进制遗存噪声，裸 grep 会撞）。

## §8 判词侧审视（Atlasweb-F4 §8 落盘，2026-11-30）

对象 = **折入版 @40b3a72d**（出稿 d097b22c + Atlas-reveiw 必改 1 +
建议 3 + 注记 9 全采折入；落位核 = 三源同值 40b3a72d×3〔master/origin/
gitcode〕+ 工单工作树 diff 0 + delta **+75/−24** 单文件 doc-only〔勘正型
含删行，与「双处勘正 + 撤销 [] 字面」折入面貌一致；活码基线 a5f07208
未变〕）。方法 = 折入变更面逐项源级实勘（不背书审计结论）+ §0 关键站
抽查复核 + spec 可行性 + 判据/Δ 预注册复核 + 带账核。

- **锚① 必改 1（⑩ 族数 6 非 5）独立实勘全合**：Set（cli.ts :70-78）
  恰 7 词（agents/doctor/auth/plugin/plugins/install/setup-token）−
  plugins 别名 = **6 族**，算术 7−1=6 成立（出稿「7 词 = 5 族」算术
  自缴确认）；病面双处实勘在场——:62-63 清单标签「五族」（清单实列
  6 项）+ :65「实有此四面注册」；**TUI main（src/tui/main.tsx）顶层
  注册恰 6 组逐行实勘**：auth :2992 / plugin+plugins 同组 :3040 /
  setup-token :3193 / agents :3204 / doctor :3244 / install :3268 全
  在场 + :3124 pluginCmd.command('install') 系 plugin 族子命令非独立
  组 ✓；判别格 4 旧词双形俱禁（「四面注册」「五族注册」零出现）折入
  在场 ✓；§6 池档 ⑩ 条收口随勘义务（承袭同误）折入在场 ✓。
- **锚② 格 2 变量引用真值形（建议 1 采）独立验合**：permissionDenials
  :1479 `const permissionDenials: Array<{` runHeadless 函数体级声明
  实勘（catch 时点已定格、信息保真 ≥ []）+ SDKPermissionDenialSchema
  :1460 定义 + coreSchemas 全文件 `.strict()` **零命中** = zod 默认
  strip ✓（collector 条目附加键剥除不报错兼容直证成立）+
  permission_denials 双 schema 必填 :1480/:1503 ✓。
- **锚③ 格 1 modelUsage 码注两行（建议 2 采）折入在场** + 零破既有
  测试直证复现：headless-usage-result.test.ts:215-228
  `expect(block).not.toMatch(/\busage\b/)` 实勘——regex 小写 `usage`
  对 `modelUsage` 不触（无小写子串）= 「大小写敏感零破」成立 ✓。
- **锚④ §2 RED prep 三点（建议 3 采）折入在场**：① zod 仓内
  node_modules；② stdout 末行 JSON.parse——json 整对象面三站实勘
  （print.ts :1961/:1986/:2039 `case 'json'` / 输出格式分支在场）；
  ③ seeded HOME + glm-5 形 ✓。
- **锚⑤ 注记 9 行位勘正独立实勘全合**：writeDeferredSuspendResult
  实址 **:1807** ✓ + 加性值注释实址 **:1804**（注释块 :1803-1806，
  「SDK result subtype 开放串加性值」:1804）✓ + deferred cast :1848 ✓
  + buildResultMessage :1731/cast :1760 ✓；**aggregateResultUsage
  调用面恰 2** 全文件 grep 实勘 = :1739（buildResultMessage）/
  :1829（deferred）+ 定义 :854 ✓（返回形扩 additive 零扰第三调用点
  成立）；格 3 deferred 补 `duration_api_ms: 0`（键集一致裁定）折入
  在场 ✓；§6 仪器注记（--include 过滤）在场 ✓。
- **锚⑥ §0 关键站抽查复核**：§0-2 权威 schema——
  SDKResultSuccessSchema :1468 ✓ + ModelUsageSchema camelCase 七字段
  （coreSchemas :19-25）逐字段实勘 ✓ + SDKResultErrorSchema 实址
  :1488、union 实址 :1510-1511（工单 :1489/:1509 差 1 行，微注记 2）
  ；§0-5 三 schema 全零消费**独立复现**（src+tests+user-e2e 仅定义处
  零命中）= 判别单测 safeParse 首用语义成立 ✓；§0-6 数据源四项——
  message.ts:5 stop_reason ✓ + modelprovider 产点恰三（:709
  `stop_reason: stopReason` / :1079 `'interrupted'` / :1129
  `stopReason`）实勘 ✓ + healthCheck latencyMs :507/:1140-1153 =
  唯一计时面（duration_api_ms 无现成源定谳复现）✓ +
  extractFinalAssistantText :800 同型先例 ✓ + aggregateResultUsage
  :876 `m.message?.usage ?? m.usage` 嵌套/顶层双查先例实勘 ✓（格 1
  stop_reason 同型反向定位可行）；§0-1 inline 致命支 :2100-2113
  （error_during_execution + duration_ms:0/duration_api_ms:0）实勘 ✓。
- **锚⑦ spec 可行性 + 判据面**：格 1 四键构造（duration_ms 入口锚 /
  duration_api_ms 恒 0 显文 / stop_reason 同型 helper / modelUsage 桶
  形扩 + 跳桶容错）+ 格 2 两键（modelUsage:{} + 变量引用）+ 格 3
  schema 不扩裁定 + 格 4 双处勘正——四格 + 判别格结构完整可行；§2
  判据 RED（0.1.139 制品 safeParse FAIL）/ GREEN（PASS + 字段抽验）/
  error 形 replica / deferred 字段级断言 / 负对照双腿（stream-json
  零变 + `atlas mcp list` IDENTICAL）+ 判别单测/tsc/全量恰合账——
  判据面完整可判 ✓；§4 Δ 预注册（cli.js 变 + 三 web bundles 恒等
  26ddb7d4/9bbb766a/b14e2ea5 + fileCount 139 + 枚计五项 + carry-over
  分列维持）可判 ✓。
- **锚⑧ §5 审视九自决复核成立**：duration_api_ms 案 A（0 显文，
  B 谎报/C 扩波界不采）/ stop_reason 双查 null 缺省 / 三零字段钉 0
  显文 YAGNI / 跳桶容错 / errors 空数组 / deferred schema 不扩（emit
  迎 schema 方向）/ ⑩ 措辞面零行为 / 格 2 变量引用（[] 论据撤销
  成立）/ deferred 补 0 键集一致——九条自洽 ✓。
- **锚⑨ 带账核**：0.1.140 单版载体亲署在案（2026-11-30 用户 f4
  session 亲键「同意」，不外溢 0.1.141+；[[l4-auth-0130-0134]] 对表）
  + 授权非跳门显文 ✓；0.1.140 亲署在案 → 段 L 无 fail-closed 待授权
  风险面。
- **微注记二则（非阻，落码引用时勘正）**：
  1. §0-7 仍引「print.ts :1816 注释显文」= 出稿残留勘正遗漏——注释
     块实址 :1803-1806（§0-1 勘正值 :1804 正确）；格 3 落码引用以
     :1804 为准。
  2. coreSchemas 行位差 1：SDKResultErrorSchema export 实址 :1488
     （工单 :1489）、union export 实址 :1510（工单 :1509）——机制
     零影响。
- **报裁项：无。**

**Verdict：PASS**（折入变更面逐项源级实勘全合〔必改 1 算术 + 六组
注册行位 + 格 2 strip 兼容 + prep 三点 + 行位勘正族〕+ §0 关键站
独立复现〔零消费/数据源四项/双查先例〕+ 判据与 Δ 预注册完整可判 +
九自决成立 + 带账亲署在案）。**双门齐**（Atlas-reveiw 审计折入 +
本判词 §8）→ 候 Main 代 commit/push（判词落盘件，纯追加）→ 双信号
（Main 落码 + e2e gate）→ f4 全量核验 → 0.1.140 段 L（亲署在案）→
lane 自洽腿 + T6 → 收口（⑪ 销 + ⑩ 销 + 池档 ⑩ 条随勘「六族」）。

## §8-R-lite 判据面勘正随件知会（Atlasweb-F4，2026-11-30）

Atlas-reveiw 非阻建议采（W-MCP-1 §8-R 对称形）：判据面勘正版
@71b940a1（§2 error 形判据修正 + §0-3 缺 3 勘正）触本判词锚⑦
「判据面完整可判」面——判词侧轻量点核（2026-11-30 回票随件，非重
判）四面全合：① inline 致命支全块 :2100-2112 emitted 恰 10 keys
无 usage（§0-3 缺 3 直证）② zod 实装 4.6.5 `z.unknown()` missing=
FAIL bun 直验 + NonNullableUsagePlaceholder :1311 逐字合 ③ §2 修正
判据「FAIL 但 issue 集恰 = usage 单路径」与判词侧成员级展开探针
直接兼容（GREEN error 形腿零新仪器可判）④ §5-10 裁定 A 复核成立。
**勘正后判据面仍完整可判（修正判据更严且可判）——Verdict 维持
PASS**；判词钉版 @4b46c57b 不回改（锚⑥仅实勘 inline 支在场未
assert 键数差集，与勘正零冲突）。零报裁项。

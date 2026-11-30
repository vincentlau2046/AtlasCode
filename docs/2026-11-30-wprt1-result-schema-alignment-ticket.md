# W-PRT-1 工单——headless result 消息 vs SDK 权威 schema 整体对齐（⑪ 主体 + ⑩ cosmetic 搭车）

> 波源：挂账池 **⑪**（W-ISS-B 审计注记 4 落池 + 家族并记第二 producer，
> 池档 `docs/2026-11-28-debt-pool-schedule.md` ⑪ 条）+ **⑩**（cosmetic
> cli.ts 注释措辞差一，搭车同 cli 图）。载体 **0.1.140 候**——用户
> 2026-11-30 于 f4 session 亲键「同意」= 0.1.140 单版载体发布步亲署
> （l4-auth 授权账在案；**授权非跳门**）。对象 @ master **a5f07208**
> （W-MCP-1 收口册终态）。落码归 Main；本工单 = f4 出稿。

## §0 活码重核十点定谳（@a5f07208 实勘）

1. **两 producer 现址**（src/cli/print.ts）：① 主 producer
   `buildResultMessage`（:1731-1761，`as SDKMessage` cast @:1760——
   runHeadless 闭包内 const）+ deferred 挂起 result（writeDeferredSuspendResult
   :1822-1849，cast @:1848）；② inline 致命错误 result（runHeadless
   catch 支 :2100-2113，`as unknown as StdoutMessage` cast）。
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
   - error_during_execution 形（inline 致命 producer）缺 **2**：
     modelUsage / permission_denials（duration_ms:0/duration_api_ms:0/
     stop_reason:null/errors 已产）。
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
8. **⑩ 注释现址**（src/atlascode/cli.ts:62-70）：「五族 {agents,
   doctor, auth, plugin(s), install, setup-token}」列举 ✓（Set :70-78
   7 词 = 5 族，plugin+plugins 同族）+ **TUI main 五族注册全在场直证**
   （.command( 各命中：agents 1 / doctor 1 / auth 1 / plugin 1（alias
   plugins 同组 :3040）/ install 2 / setup-token 1）——「实有此**四面**
   注册」（:65）数字措辞病 = 唯一修形点，目标词「五族注册」。
9. **外部 wire 消费面**：headless result JSON 新增键 = additive
   （JSON 消费者未知键忽略语义）——零破坏预注记；既有字段
   （usage 恒在 / total_cost_usd 条件在 / result / num_turns /
   is_error / session_id / uuid / subtype）逐字零变。
10. **permissionDenials :1479** = runHeadless 函数体级声明（catch 支
    理论可得）——格 2 裁 **[] 字面**（异常路径收集器状态不可信；
    「零拒绝 = []」W-ISS-B 格 3 语义同形；零作用域依赖）。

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
- **errors**：error_max_turns 形补 `errors: []`（截断态非错误事件；
  schema 必填最小 additive；错误事件语义归格 2 inline 支）。

### 格 2 —— inline 致命 producer 对齐（src/cli/print.ts catch 支）

补两键：`modelUsage: {}`（执行失败无消耗——0.1.120 钉 iv「无事件 =
无消耗」同族）+ `permission_denials: []`（W-ISS-B 格 3「零拒绝 = []」
恒在同形）。既有字段逐字零变（duration_ms:0 等 维持）。

### 格 3 —— deferred 形 schema 归宿裁定

**schema 不扩**（union 维持 success/error 两成员；deferred 开放加性值
显文维持）。deferred 构造同步接 duration_ms 锚 + modelUsage +
stop_reason（一致性）；deferred 判别 = 字段级断言，不入
SDKResultMessageSchema safeParse。

### 格 4 —— ⑩ cosmetic 措辞（src/atlascode/cli.ts:65）

「实有此四面注册」→「实有此五族注册」（§0-8 实清点直证）。零行为。

### 判别格 —— tests/unit/wprt1-result-schema.test.ts（新文件）

1. aggregateResultUsage modelUsage 桶形（per-model 累加 / 非 string
   跳桶 / 三零字段恒在 / 空消息集 → 空 record）。
2. extractFinalAssistantStopReason 定位形（末 assistant / 嵌套双查 /
   顶层 fallback / 无 assistant → null）。
3. schema safeParse 基线锚：success 全必填手工样本形
   SDKResultMessageSchema.safeParse PASS（schema 契约防漂移锚）。
4. ⑩ 字面账：cli.ts「五族注册」在场 + 「四面注册」零出现（split
   计次形照 W-MCP-1 先例）。
5. **真 emit 面 safeParse 归 e2e gate**（runHeadless 真跑 JSON）。

## §2 判据（gate 预注册）

- **RED @0.1.139 制品**：真跑 `-p` → result JSON →
  SDKResultMessageSchema.safeParse **FAIL**（zod 报路径直证缺
  duration_ms/duration_api_ms/stop_reason/modelUsage）。
- **GREEN @落码制品**：同探针 safeParse **PASS** + 字段值抽验
  （duration_ms > 0 / modelUsage 桶键 = 实际模型 / permission_denials
  恒在 / stop_reason nullable 满足）。
- **error_during_execution 形**：gate 真 replica（现成致命错误探针族
  ——env -i 或非法配置形）safeParse PASS（modelUsage/permission_denials
  补齐直证；errors: [String(error)] 既有）。
- **deferred 形**：字段级断言（duration_ms/modelUsage/stop_reason 在
  场；不入 union safeParse——格 3 裁定）。
- **负对照**：stream-json verbose assistant 事件面零变；`atlas mcp
  list` 双 build IDENTICAL（N2 形复用）。
- 判别单测独立复跑 + tsc 0 + 全量恰合账（基线 6375 + 新判别 N 恰合）。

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

- aggregateResultUsage 命中数 → 现值 + N（桶形扩直证）。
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
8. **格 2 [] 字面 vs permissionDenials 变量**：[] 字面采（§0-10）。

## §6 待办链

工单出稿 commit → **Atlas-reveiw 审计** → f4 折入 → **Atlasweb-F4
判词 §8** → 双门齐 → 双信号（Main 落码 + e2e gate）→ f4 全量核验 →
**0.1.140 段 L**（亲署在案）→ lane 自洽腿 + T6 → 收口（⑪ 销 + ⑩ 销）。

# W-ALLOWLIST-1 @0.1.150 | 模型查询与 headless 执行的白名单一致性

2026-12-17 · v1.2 · **审计方向 PASS，候折入核对，未放行实施**

v1.1（基于 v1.0 @83cbf28d）补充权限模式、配置时点、角色通配边界、验收和 PR 处置建议，供审计复核。

**v1.2 折入账（2026-12-17，f4 按审计回票折入）**：审计方向 PASS + 折入必改 2 + 精确化 2 + 建议 2——① 必改 1 = 新增 §3a「确定账」（基线 ±0 + 有向 delta 通道逐条列名 + help 快照零 diff 预注册）；② 必改 2 = 场景 5 增补**表内家族别名执行腿**（availableModels=['premium'] 通配语义执行侧与查询同判）；③ 精确化 = 配置时点钉启动序具体位（--settings/flag 合并后、print.ts:1352 首次解析前）+ 缓存重置调用点名（resetSettingsCache）入判定单；④ 建议 = errors **恰单元素** `["policy_denied"]` 断言（防 errors:[String(error)] 惯性带 raw）+ 非零退出码逐场景显判 + 判定单披露各请求路径可达性表；⑤ 场景 2 池走预设注记（若 RED 实测 0.1.149 无角色池走行为则此腿改格「本波不引入池走（另案）」禁预填）。折入核对 = Atlas-reveiw。

用户已裁决范围与错误格式。f4 负责工单、证据复核，Atlas-reveiw 先审计，Main 待审计通过后实施，e2e 跑全 gate。0.1.150 超出 pre-0150 授权范围，段 L 须用户重新亲署。工单不授权发布或对外通知。

## 1. 需求与基线

- [AtlasCode PR #42](https://github.com/vincentlau2046/AtlasCode/pull/42) 的 [固定原文](https://github.com/vincentlau2046/AtlasCode/blob/b777e55587d286f5b8007168ab1d7099a7e43fa0/docs/atlasweb-headless-model-policy.md) 见附录。基线为 origin/master @eb9ae875，发布版 0.1.149。
- [契约 v1 快照](contracts/atlasweb-model-config-contract-v1-snapshot.md) 与 [现行 schema](model-config-schema-v1.md) 已登记查询拒绝及执行差异。PR 报告空表下查询拒绝、执行成功，须按 §4 独立复现。当前未跑 RED。
- 已核对远端两个独有文档分支。#41 内容已逐字纳入快照，#42 为本单需求，未发现独有运行时代码。实施前按 AGENTS.md 重新核对最新主线及待合入工作。

## 2. 裁决和兼容边界

1. 本次仅收紧 headless。查询和执行共用解析后判定，保持查询的配置来源、优先级、信任边界、角色池及规范引用语义。保持通用 `resolveModel` 的解析行为。未配置 `availableModels` 保持原行为，显式 `[]` 拒绝全部可解析模型。未知模型、角色未配置等原有错误保留。
2. 显式引用、角色别名和生效默认值一旦被拒，整个任务在首次推理前失败，即使池中还有允许项也不得偷偷换模型。只有已经进入合法重试路径，才跳过被拒备用项，按原顺序尝试下一合法候选。保持原重试条件、次数上限、去重及中断语义。
3. 执行策略拒绝复用 `result` 的 `errors: ["policy_denied"]`。查询继续返回 `status: "unavailable"`、`reasonCode: "policy_denied"`，查询成功产出响应仍退出 0。禁止增加事件、subtype 或顶层 reasonCode。
4. TUI 的启动、菜单、手动选择、默认、恢复、发请求和重试均保持 0.1.149 行为。长期是否把白名单作为所有入口的强制策略另案评估，含配置诊断及恢复体验。本版不得宣称实现全局强制策略。
5. 模型策略独立于工具权限模式。即使显式传入 `--dangerously-skip-permissions` 或 `--permission-mode bypassPermissions`，首选及每个备用候选仍须过同一策略判定。不得依赖可被跳过的工具授权回调。保留 restricted 等模式原有的参数拒绝及配置源限制。

**破坏性变化**　已配置白名单的用户原本可以通过 headless 使用名单外的模型。升级后首选被拒会直接失败，备用被拒会减少可用重试机会，空表会阻断全部 headless 推理。模板和初始化程序均会写入三个角色名（`settings.template.json:20`、`src/tui/utils/modelSetup.ts:74`），未统计覆盖率。

**角色通配边界**　三角色齐全通常覆盖全部有效角色池成员。按 `modelConfigQuery.ts:isRefDisclosable`，角色项按解析后的 modelId 匹配池成员，并保留角色首选匹配。跨 Provider 同 ID 也可能命中。仅在 providers 中登记、ID 与各角色池及首选均不匹配的模型，仍可能被拒。显式主选及备用参数不能自行扩充授权池。空表、部分角色、具体 ID 或规范引用清单以及三角色下的池外选择均需评估，缺少分布数据时不推断哪类用户受影响最多。

迁移时核对实际生效的默认、环境覆盖、角色池及备用引用，用查询验证后改选允许项，确需放行时由配置管理者按权限调整。不得自动扩大白名单。

## 3. 实施边界与审计重点

| 位置（基线） | 必须验证的行为 |
|---|---|
| `src/modelprovider/modelConfigQuery.ts:108`、`roles.ts:147,223,247` | 提取共享判定，查询及 headless 均以实际解析结果为准。保留 modelId、provider/model、角色池的既有匹配语义。避免解析与策略递归。核对同 ID 不同 provider 的边界。 |
| `src/cli/print.ts:1352,1498,2315` | 跟踪实际首选与配置注入时序，覆盖未传参数、环境覆盖及别名。拒绝须能写出终态，不能照搬未知引用的 stderr 提前退出。 |
| `src/modelprovider/modelprovider.ts:625,784,906` | 逐条追踪 headless 可达的请求内候选，包括角色池与单数 `--fallback-model`。解析后、创建客户端和推理前检查。审计记录各路径可达性及其他可绕过的发请求点。 |
| `src/engine/query/loop.ts`、`loopFallbackStore.ts` | 复数 `--fallback-models` 是回合级重试。候选先判定，再确认切换并记账。跳过拒绝项须推进游标，防止重复重试。store 只记录状态。 |
| `src/tui/commands/model/model.tsx:122`、`src/tui/utils/model/` | 共享引擎显式区分 headless 调用上下文，避免进程全局开关污染 TUI。保留已有菜单过滤、手动拒绝及恢复回退逻辑。 |

### 配置读取时点（v1.1 审计项；v1.2 精确化）

采用每次 CLI 调用的启动快照。快照时点 = **启动序中 `--settings`/flag 合并完成之后、`print.ts:1352` 首次模型解析之前**（判定单记 instrumentation 点）。在该点固定该次判定所需的白名单、默认角色、角色映射、Provider 模型映射及相关环境值。查询的 choices、effectiveDefault、requested 共用本次视图。headless 主选与两类重试均按其自身启动视图解析并逐候选判定，不逐请求重读或混用不同版本。只限定模型选择相关输入，不修改全局缓存或 TUI 刷新语义。

查询与执行是独立进程。相同有效输入必须同判，执行启动时必须重新读取当时生效的配置，禁止沿用上次查询的放行结果。运行中改变白名单（包括撤销许可）在下一次调用生效，不承诺即时撤销。审计须核对 `src/engine/config/settings.ts:getInitialSettings` 的缓存重置（**`resetSettingsCache` 调用点与时机入判定单**）与 `src/modelprovider/roles.ts` 直读环境变量路径，避免只固定白名单而角色池发生漂移。

### §3a 确定账（v1.2 折入，照 W-DOC-1/W-MODELCFG-1 先例）

- **基线**：开工时 master tip `bun run test` 全量先测后改，基线账（pass/fail/expect/tests·files）落判定单；终账 = 基线 ±0。
- **有向 delta 通道**：新增共享判定单测、loopFallbackStore 跳过腿、print.ts 终态写腿、家族别名执行腿等新测试件——逐条列名报备，禁止无账 delta。
- **help 快照预期**：本波零新 flag/零新子命令 → 主 help 与 0.1.149 发布件 **diff = 0** 预注册（仪器㉕教训：发布件直验腿照 §5-4 三层形）。
- tsc / lint 既有账照先例。

### 混合失败归因提案（待审计确认）

A 已发请求并发生可重试的 Provider 故障，剩余 B 全被拒时，保留 A 的真实失败类别，禁止把跳过 B 写成任务主因或泄漏候选列表。A 直接被策略拒绝则只报策略错误。若审计认为需改变外部错误语义，回报用户确认后再实施。

### 结果协议预注册

策略拒绝的结构化终态恰一条，进程非零退出（**v1.2：退出码非零逐场景显判入腿断言**；`errors` **恰单元素** `["policy_denied"]`——防既有 `errors:[String(error)]` 惯性携带 raw message，断言锁形）。以下仅展示关键字段，完整必填字段按现有 SDK schema 输出。

```json
{"type":"result","subtype":"error_during_execution","is_error":true,"errors":["policy_denied"]}
```

- 保留原有 JSON、stream-json 封装及文本模式输出约定。文本模式提供安全原因。禁在错误、诊断、聚合失败中输出白名单、候选池、凭据或原始配置。用独立哨兵值扫描 stdout/stderr，保留契约要求的用户输入和已确认引用。
- legacy 不加 modelMetadata。显式 `--model-metadata-version 1` 按既有约束输出，requestedRef 为显式参数或 null，observedRefs 仅收运行时确认项，首次拒绝为 []。跳过拒绝项不得据此标记 used。保留 used/not_used/unknown 三态，未武装为 unknown。测试有先前确认记录时不得丢失。
- 实施时同步修订 [schema](model-config-schema-v1.md) 的可达性表及已知差异，写明字段位置、精确值、退出语义、作用范围及上述元数据规则。保留历史契约快照。

## 4. 验收预注册

使用隔离 HOME、同一工作区与信任状态、固定配置及本地模拟 Provider。A、B、C 为不同已配置模型，按端点与请求体 model 记录真实推理请求顺序和次数。禁用真实凭据和外部推理。每例重置计数器，确认模拟端健康及允许例确实发出请求。

**RED → GREEN**　在安装的 0.1.149 与候选件上分别运行同一组命令。以实际可解析的 A 替换示例，白名单设为 []。

```sh
atlas models resolve --json --schema-version 1 --ref provider/A
atlas -p ping --model provider/A --output-format stream-json --verbose
```

预期 RED 为 choices 空、requested 拒绝但执行成功且 A 计数大于零。GREEN 为查询不变、执行按 §3 拒绝、全部推理计数为零。先建立允许 A 的正对照。若基线无法复现，核查版本、配置来源和请求路径，记录差异后复审，禁止预填通过。

| 场景 | 输入和判据 |
|---|---|
| 1. 两个允许项 | 放行 A、C，分别显式执行成功，B 被拒。以 B 为默认及显式主选各测一次，即使 A 可用也零请求。 |
| 2. 备用被拒 | 强制 A 可重试失败，B 禁止，C 允许。角色池及复数参数分别验证 A→C，B 零请求。单数参数另测 A→B 仅 A 实发。补全剩余全拒、不可重试、重复项及中断，核对 §3 归因和三态。 |
| 3. 缺席 | 删除该键，与基线比对默认、显式、角色及两类重试路径的结果和请求序列。 |
| 4. 空表 | 默认、显式、别名均拒绝，所有端点零请求。主选被拒而备用获准的对照见场景 1。 |
| 5. 别名 | 角色映射到 A，分别通过角色名、裸 ID、规范引用验证允许和拒绝。覆盖角色池非首成员、同 ID 跨 provider、环境覆盖与可信/不可信项目配置。**（v1.2）表内家族别名执行腿**：`availableModels: ['premium']` 形态下 premium 池成员放行、他池成员拒绝——执行侧通配语义与查询同判（aliases.ts:18-25 核心语义的执行面直证）。 |
| 6. 场景 2 池走注记（v1.2） | 场景 2「角色池 A→C」预设 0.1.149 存在角色池失败重试走池行为——若 RED 阶段实测该走池不存在，此腿改格为「本波不引入池走（另案）」**禁预填**；RED/GREEN 自然暴露，判定单如实记。 |

**查询与执行计数对照**　对每个可解析主选独立查询 requested 或 effectiveDefault，再以相同输入执行。查询阶段推理与 hooks 计数均为零。在健康端点上，查询策略拒绝集合 = 执行策略拒绝集合 = 零请求的主选集合，允许项须命中预期端点和模型。备用项仅统计由故障注入证明已走到的候选，逐项对照查询和请求轨迹，禁止把未走到的候选当作拒绝。不可解析项另测原错误。不能仅凭 choices 缺席或 observedRefs 为空判定。

### 补充对照（v1.1）

- **权限模式**　在允许启动 bypass 的隔离环境中，分别以默认模式和两种 bypass 写法复跑允许 A、拒绝 B 及 A 故障跳过 B 到 C。核实实际生效模式、两类备用路径、终态和逐模型计数。启动参数被拒或降级不能算策略测试通过。
- **跨调用改配**　查询放行 A 后、执行前改为空表，新执行必须拒绝并零请求。反向改配后新调用恢复放行。每个配置版本另跑一组同配置查询与执行对照，跨版本结果单列。
- **调用内改配**　在模拟端收到 A 后暂停响应，改变隔离配置再返回可重试故障。分别验证原先被拒的 B 当次不会被新增放行，原先允许的 C 当次不会因改配被跳过，新进程按新表判定。单测另覆盖缓存重置和角色环境值变化。用信号同步，避免定时猜测。
- **三角色模板**　三角色有效池含 A、C，B 仅登记在 providers 且 ID 独有。验证 A、C 放行，B 作显式主选时拒绝、作备用时跳过。另以同 ID 跨 Provider 对照锁定查询现有语义。

**协议与消费方**　成功、策略拒绝、混合失败均跑 legacy 和 opt-in stream-json、严格 SDK 解码及消费方 fixture，覆盖 JSON、文本、脱敏和既有 flag 约束。核对真实终态、退出码、计数和 metadata，保留 [既有 schema 测试](../tests/unit/wprt1-result-schema.test.ts)。

**TUI 基线对照**　同配置比对 0.1.149 与候选件的启动和首轮、菜单过滤、允许/禁止的 /model、/model default、历史恢复提示及实际回退、空表、默认池外、三角色初始化配置、共享引擎备用请求。记录提示、可继续操作性和实际请求序列。任何新增阻断或放宽均退回。

## 5. 审计、交付和发布

1. **Atlas-reveiw 先审**。逐条核对附录与 §2–4，重点查 §4 补充对照、撤销生效时点、两类重试覆盖、首选拒绝不可绕行、混合失败归因、TUI 隔离、结构化终态、脱敏和计数证据。回填审计人、日期、工单版本、结论、必改项及复核证据。必改项折入并复核通过后方可由 Main 落码。
2. **Main 与 e2e**。先核对环境、脚本、基线产物和模拟端健康，再复现 RED、实施、跑全 gate。包含 Bun 全仓、tsc、lint 基线、help 快照、§4 全项、打包试装与 CLI、runtime/execution bundle 差异对账。监控真实报告和进程终态，停滞或缺件报警。
3. **f4 复核**。判定单落 `user-e2e/reports/`，记录版本与散列、命令、脱敏配置、RED→GREEN 输出、逐模型计数、TUI 对照、全 gate 和实际产物复核；**（v1.2）披露各请求路径可达性表**（§3 modelprovider 三点 + 其他发请求点排查结论——审计重点项）。CHANGELOG、判定单及 `docs/sri/v0.1.150.md` 均显文破坏面与迁移方法。
4. **段 L**。全绿后单独报请用户亲署。获准发布后从官方 registry 分别拉取双组织指定版本，核对 SRI、包内 CLI 与运行时产物，干净安装后实跑 §4 核心查询、拒绝、允许、重试及协议对照，证据回填判定单。发布件直验通过后方可按授权通知 AtlasWeb。

### PR #41 / #42 处置建议

段 L 前由 f4 核对两份草稿的最新状态、head 与已纳入文本的差异，向维护者登记逐单处置结论。#41 对照契约快照和 0.1.149 发布证据，#42 对照附录及本单验收。若无新增内容且保留现有文档为权威来源，建议 #41 核对后、#42 在 0.1.150 发布件直验通过后分别关联证据并关闭。若需独立正式文档，先确定权威路径和互引再合并。新增要求须先复核差异。此项不阻塞落码，未授权直接操作 PR。

审计记录：待审。实施、gate、段 L、发布件直验均未执行。

## 附录 · PR #42 原文快照

```markdown
# Align headless model selection with the model query

AtlasCode 0.1.149 accepts an explicit --model in headless mode even when the same workspace's models resolve --ref reports policy_denied. Reproduced using availableModels: [] and a configured model. The query returned an empty list and rejected the reference, while headless returned a successful terminal result.

Share the effective model allowlist decision across the query and headless execution. Apply it after canonical resolution and before initiating inference. Cover the effective default, explicit references, role aliases and every fallback attempt. An omitted allowlist preserves existing behavior. An empty allowlist denies every model. Reuse existing source precedence and trust semantics.

On denial, emit the existing structured failure shape with a safe reason. Never start an inference request for the denied candidate. Preserve legacy stream-json shape and the opted-in model metadata contract. Tests should include two allowed models, a denied fallback, no allowlist, an empty allowlist and an alias. Verify the query and the actual request counter agree. Run the full release gate and confirm the published CLI artifact before notifying AtlasWeb.
```

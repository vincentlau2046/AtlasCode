# CS / CB · 设置中心和工作台的引擎配套 SDD

[总入口](2026-12-23-web-01x-index.md) · 对应计划 Web **0.1.44 / W44** 和 **0.1.45 / W45**。Web 负责页面、导航、草稿和本地布局。引擎只提供真实配置、执行和授权事实。**本设计不要求仅因界面重排而发布新 Code 版本。** 每张卡先跑当前正式件，证据足够即关闭；只有明确缺字段时才按本页增量评审。

## 开工闸门与主责

1. **CS1–CS3** 由 AtlasCode 设置接口执行人主责，Web 设置执行人协审。W43 验收发布后启动，先回报 Code master、Web main、实际 CLI、正式包 SRI 和在途设置改动。
2. **CS1 只审计，不改运行时。** 用隔离 HOME、配置根、临时项目和合成凭证核对用户级、项目级、环境及策略覆盖。每项标可复用、部分、缺失、未测，附真实命令、脱敏 JSON 和退出码。
3. **CS2 的新字段、命令或事件均为待契约评审。** 先冻结 schema、source/reason 枚举、revision、权限、错误和旧端行为，双签后才允许实现。已有接口满足时直接关闭缺口，不虚构新 Code 版本。
4. **CS3** 交付 CS-01～07、打开页面零副作用计数、保存与测试分离、冲突回读和正式件证据。Web 再跑 S1–S6，二者不能互相替代。
5. **CB0–CB3** 由 AtlasCode 执行契约执行人主责，Web 工作台执行人协审。W44 验收发布后启动。CE2 已在 0.1.170 发布，宿主只需消费，不重开 CE2；通用运行事实仍有缺口才进入 CB2/CR0。

**共同停止条件**　跨项目读写、密钥回显、打开面板产生推理/探测/扩展执行、并发覆盖、以 TUI 可用代替公共接口、以 mock 代替正式包，均需停止并回协调 session。

## CS1 · 设置接口对表

按 CS1a 配置根隔离、CS1b 来源与有效值、CS1c 写入与回读、CS1d 主动测试四步执行。每一步先保存旧版样本和副作用计数。只读检查不得调用 provider-test、mcp-probe、模型推理或任何写入动词。

| 页面 | 先查实现 | 所需证据及禁区 |
|---|---|---|
| 引擎与模型 | [模型解析](../src/modelprovider/modelConfigQuery.ts)、[权限能力](../src/cli/permissionsCapabilitiesCore.ts)、[P39 判定](2026-12-22-p39g2-verdict.md) | 同一 cwd、配置根和角色下核对默认模型、可选模型、来源和禁用原因。session.model 只表示历史，不能当下一轮预测。首轮覆盖、resume、fork 分开测 |
| 供应商与角色 | [配置核心](../src/cli/providerSettingsCore.ts)、[配置设计](2026-12-18-provider-settings-sdd.md) | 复用脱敏读、带 revision 的局部更新和独立连接测试。记录真实配置根的类别，不回传全路径或旧密钥。用户级写入不得误改任务副本，策略禁止要保留 |
| 信任与权限 | [信任](../src/cli/permissionsTrustCore.ts)、[规则](../src/cli/permissionsRulesCore.ts) | 读执行环境使用的信任，区分直接与继承；撤销直接信任后再查。区分会话/工作区规则及工具范围。不能借查询更改规则或开启 Bypass |
| Auto 故障 | [分类器](../src/cli/permissionsAutoClassifier.ts) | small 角色可解析不证明服务可用。分别返回或验证模型不可用、分类器未配置、策略不允许、服务异常、响应无法解析、正常拒绝。未有结构化证据时显示原因未报告，禁从异常正文猜测 |
| MCP | [清单](../src/mcp/mcpInventory.ts)、[检测](../src/mcp/mcpProbe.ts) | 清单零启动、零网络。仅明确确认后检测单个目标。有效配置与 revision 绑定，拒绝旧版本。密钥不能进入子进程、响应或日志 |

## CS2 · 缺口契约，待评审后实施

1. 在两个隔离配置根设置不同的合成模型 ID。先读 user，再读 project 和受策略影响的有效值。保存一个角色，核对文件差异只有本次 patch，外部同时更新则拒绝覆盖。不能把 TUI 与 Web 根不同误判为引擎丢配置。
2. 验证当前角色配置、预检和实际启动的解析顺序。若缺来源或范围，提议在显式协商的响应中增加 configured/effective/source/editable 及原因，source 按现有枚举映射。不能返回密钥、配置原文、环境变量、服务请求正文或全量诊断。
3. 针对历史 GLM 分类失败，脚本化服务分别返回有效允许、有效拒绝、无法解析、超时、缺认证。记录分类调用和实际工具次数。若现有协议无法区分故障与拒绝，建议在显式版本协商后增加受控分类结果，取 allow / deny / unavailable，失败原因只提供稳定类别。现行拒绝逻辑不放宽。不向用户提供隐藏推理，不能为了诊断自动探测或调用真实模型。
4. 只在测试服务已授权时做真实 provider 检测。打开页面、切页、编辑、保存与版本冲突时推理计数恒零。确认测试只产生一次用户指定的探测，若既有重试可能计费先查清并显文。取消和过期不调用。
5. 暂不扩展 effort 写入、供应商分层编辑、插件管理权限。若产品确需，分别登记作用域、冲突策略和兼容矩阵，不能用通用配置读写替代专用接口。

## CS3 · 定向测试、验收与交付

```bash
bun test --isolate tests/unit/providerSettingsCli.test.ts tests/unit/providerSettingsCore.test.ts tests/unit/providerSettingsTest.test.ts tests/unit/providerSettingsUpdate.test.ts tests/unit/wp39g2-capabilities-sessionid.test.ts tests/unit/w0138-trust-realpath.test.ts
```

| ID | 必跑场景 | 销项证据 |
|---|---|---|
| CS-01 | 两个隔离配置根和同名项目，用户级与项目级值不同 | 来源、有效值、写入目标和 realpath 正确，无串读串写 |
| CS-02 | 两个窗口持同 revision 更新不同及相同字段 | 冲突不覆盖，当前 revision 可回读，非敏感草稿可恢复 |
| CS-03 | 打开、编辑、保存、取消测试、确认测试、过期测试 | 前四类及取消零主动调用，确认仅一次，过期不调用 |
| CS-04 | 分类器允许、拒绝、无法解析、超时、缺认证 | 失败与拒绝按现有能力如实分类，策略不放宽，正文不泄露 |
| CS-05 | 模型、角色、权限和 MCP 清单读取 | 插件、Hook、MCP 子进程、推理和主动网络计数均为零 |
| CS-06 | 配置回执与实际启动进程对比 | 历史 session.model 不冒充下轮预测，实际模型与权限有独立回执 |
| CS-07 | 新旧 Web/Code 交叉和未知字段 | 旧端可读，未知枚举安全关闭写动作，不静默改写配置 |

给 Web 的交接表逐项列出可用命令、输入、成功/失败 JSON 投影、支持版本、未验证项。凭据存在与经过验证分开。若 CS2 未获实施，只交能力矩阵和契约评审稿，不能宣称 W44 配套完成。

## CB0 · 已发布 CE2 对表与宿主交接

指定任务执行以 [CE2 契约](2026-12-23-ce2-task-execution-binding.md)、[schema v1](2026-12-23-ce2-task-execution-schema-v1.md) 和 `@atlaswork/atlascode@0.1.170` 为基线。Code 侧入口为 `src/cli/parse.ts`、`src/cli/handlers/taskExecutionLaunch.ts`、`src/cli/handlers/tasksExecutionsCore.ts`，执行与事件位于 `src/engine/tasks/execution.ts` 和 `src/engine/coordinator/tasks/sdkEventQueue.ts`。

1. 用正式包确认五旗标同现同缺、`--output-format stream-json`、宿主 UUID、owner=execution_id 和五类启动前拒绝。
2. 确认 task_execution 的 execution_id/turn_id/sequence/status 和 task_execution_result 的 execution_id/task_id/final_status/revision_after。执行终态不自动改项目任务状态。
3. 确认 `atlas tasks executions get|list --json --version-contract 1 [--cwd <dir>]` 的成功、失败 JSON 和退出码。Web 经 CLI 代调，禁直读记录文件或推导列键。
4. 核对 schema 概述与当前 `tasksExecutionsCore.ts` 对业务失败退出码的实际实现。若不一致，先登记文档/实现差异并裁定消费判据，不能让 Web 把退出 0 当查询成功。
5. 将 CE-01～07 的正式包回执和 Web WE-01～08 所需样本交给工作台组。CE2 未提供的能力进入 CR/CD/CP 对应卡，不能在这里顺带扩展。

## CB1 · 工作台的事实来源

任务执行关联由独立的 [CE0–CE4](2026-12-23-web-01x-task-execution.md) 负责，CB1 不再用可选 `task_refs` 含糊代过。W45 必须消费权威 `execution_id` 关联，缺关联时分开显示。

分别核验目标、会话、回合、Task、后台作业、工具调用、用户提问、审批、文件证据的真实 ID 和可恢复期。用临时任务跑出原始顺序，在测试程序内匹配，不持久化正文。输出三列「当前进程可得 / 进程退出后可查 / 无公开支持」。没有显式关联时禁止按时间或同名合并。

| ID | 探针 | 验收 |
|---|---|---|
| CB-01 | 普通问答、无工具、带任务、同时待答与待批 | 事件不会重复、串会话或以审批替代回答；不能通过推断构造百分比 |
| CB-02 | 两个独立工作区、同名项目、派生、刷新、断连 | 核对回执归属，重连不重复执行。历史数据标出来源，不用旧回执冒充当轮值 |
| CB-03 | 一任务含多个工具，同一作业跨轮，子 Agent 和单独后台命令 | 只有引擎提供引用时才互链。状态 unknown 与完成明确分开 |
| CB-04 | 实际 CLI 取消回合、任务完成、测试失败、文件改动已发生 | 四个状态分别可证，不宣称回滚或验收通过 |
| CB-05 | 查看清单、切页签、返回会话、窄屏折叠 | 无模型探测、无写入或启动后台任务，不因界面切换重复启动进程 |

### CB2 · 通用运行事实缺口，交 CR0 审计

运行时勘查从 [事件队列](../src/engine/coordinator/tasks/sdkEventQueue.ts)、[作业输出](../src/engine/tools/tasks/taskOutputTool.ts)、[作业停止](../src/engine/tools/tasks/taskStopTool.ts) 和 print 转发开始，完整步骤和验收转 [CR0/CR1](2026-12-23-web-01x-execution-recovery.md)。只有实测需要时才提出按授权上下文绑定的 run_id、parent_id、状态、序号、输出游标和停止回执。不能用裸 PID、审批 stdin 或扫描临时文件替代。无跨进程控制先只做存活期读取，若需常驻服务另行评审。工作台重排不依赖此扩展。

### CB3 · 工作台销项和后续分派

| 项目 | 责任卡 | 本卡退出条件 |
|---|---|---|
| 指定任务执行 | CE2 正式件 + Web W45-E | CE-01～07 样本移交，Web 负责 WE-01～08，本卡不重开 CE2 |
| 工作台通用事实 | CB-01～05 | ID、事件归属、重连、零隐式启动和状态分离均有真实样本 |
| Run / 子 Agent / 时间线 / 恢复 | [W46 / CR](2026-12-23-web-01x-execution-recovery.md) | 本卡只登记缺口，后续 CR0 审计和 CR1 评审后实施 |
| 文件、测试、恢复和交付 | [W47 / CD](2026-12-23-web-01x-review-delivery.md) | 本卡不宣称回滚、验收或完整文件审批 |
| 目标、上下文、记忆、用量与扩展 | [W48 / CX](2026-12-23-web-01x-project-extensions.md) | 本卡不把 TUI 面板存在当公共接口 |

每项回填可复用、部分、缺失、未测之一。没有调研、契约评审与授权前，不把提案字段写进公共协议。

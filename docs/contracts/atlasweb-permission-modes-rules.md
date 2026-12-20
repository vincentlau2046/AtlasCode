# AtlasWeb permission modes & approval rules — 冻结契约 v1

- 波：W-APPROVALRULES-1（0.1.156 候）· 契约稿 @d5fb3fea 扩冻 · 2026-12-20
- 对齐：AtlasCode Main ↔ AtlasWeb main 双向（2026-12-20，SDD「先对齐再交付」讫）——采纳面/缺面补齐/命名改定均经消费面立场回复定谳
- 上游锚：PR #47 SDD v1 + 工单 v1.1 @d20b2f59 + 0.1.155 approval wire v2（完整预览前置）

## 1. 前置与门

- `--approval-rules-version 1` opt-in，依赖 stream-json 审批通道 + 0.1.155 完整预览在役。
- 仅 default 模式下普通可记忆 ask 提供 offer 候选；强制人工确认/敏感输入/预览不完整（state≠complete）/身份范围不可验证不提供；伪造拒。
- 旧 approval wire v2 决策语义零变：旧 approved 仍只批一次；禁附带旧 decision 字段触发一次性批准。

## 2. 三消息形（字段冻结）

### 2.1 rule_offer（engine → host，pending 时到达）

| 字段 | 形 | 说明 |
|---|---|---|
| `type` | `'rule_offer'` | |
| `v` | `1` | schema 自述 |
| `rule_id` | string | engine 生成不透明 |
| `display_name` | string | **engine 生成 human-readable**（对齐缺面补齐：如 `WebSearch q="foo" · workspace`）——管理 list/revoke 面可读目标必需 |
| `operation_id` | string | 绑定当前 pending，一次性消费锚 |
| `approval_id` | string | 关联待批决策 |
| `kind` | `command\|file\|network\|other` | 沿用 approval wire v2 四类 |
| `preview` | object | 复用 approval wire v2 digest 投影；`state=complete` 才可 offer |
| `scopes` | `Array<{id:'session'\|'workspace'}>` | 候选集；差异描述由宿主按 §3 渲染 |
| `expiry` | — | 沿用 pending 既有超时权威，宿主零新计时器 |
| `match` | `{tool, params}` | **逐字参数键值窄匹配**（v1 禁通配/前缀/Bash 前缀/写入类） |

### 2.2 approval_decide_and_save（host → engine 决策行）

`{type:'approval_decide_and_save', approval_id, operation_id, scope:'session'|'workspace', expected_revision, session_id}`

- **禁附带旧 decision 字段**（一次性批准语义隔离）。
- 宿主侧 workspace 确认义务：**分步确认形**（workspace 规则确认卡独立于 session 决策卡呈现；workspace offer 可作独立事件晚于 approval_request 到达——契约不保证同帧）。

### 2.3 approval_rule_result（engine → host）

- 成功：`{type:'approval_rule_result', v:1, rule_id, scope, revision}`
- 失败：`{type:'approval_rule_result', v:1, error:{code, message}}`
- 失败码八枚举：`invalid_request/scope_denied/expired/cancelled/already_consumed/stale/policy_denied/storage_error`（stale=过时可重试 / already_consumed=勿重复操作 / expired=过期重建——宿主 UI 三区分必需）。

### 2.4 回执失败事件形（落钉 A 定形，对齐选定）

- 回执校验不过（work_id/workspace_id/session_id 绑定不符等）→ **独立失败事件**（engine→host）+ **运行继续**——静默 = saved-rule 权限幻觉（安全反模式）；决策本身不受规则保存失败拖累。宿主消费：决策卡/rules 面即时回执失败码。

## 3. scope 双形（语义冻结）

| scope | 匹配域 | 继承 | 确认形 |
|---|---|---|---|
| `session` | 同用户同工作区同会话 | resume 有效；fork/新会话不继承 | 随决策卡 |
| `workspace` | 同用户同工作区新会话 + fork 可重新匹配 | 禁跨工作区 | **单独明示确认（分步）**；差异写入授权预览 |

## 4. v1 可批准工具清单（落钉 D 冻结）

- **入**：`WebSearch`（逐字参数）；身份明确（trust 注册）MCP 服务器只读具名工具（逐字参数）。
- **不入**：任意 Bash/PowerShell 前缀、通配符、写入类（Edit/Write/NotebookEdit）、身份不明 MCP；**WebFetch v1 不入**（url 逐字匹配复用价值低，留 v2 观察——对齐定谳）。
- 客户端禁提交规则文本/替换参数/扩 scope（engine 生成窄规则唯一来源）。

## 5. 管理命令（D6 形冻结）

`atlascode permissions rules list|revoke|result --version-contract 1 --json`

- 七业务码（scope_denied/expired/cancelled/already_consumed/stale/policy_denied/storage_error）= **rc0 + `{"v":1,"error":code,…}` 同形响应**；argv 形 invalid_request = rc2 stdout 空；意外内部 = rc1 stdout 空。
- 只出安全预览（含 `display_name`），禁原始敏感参数；第二进程可调。

## 6. permission_mode 回执 v1 增字段（对齐改定）

- 字段：`work_id` → **`workspace_id`**（对齐改定：与 scope 术语一致，避 task work 混读）+ `session_id` + `requested` + `effective` + `v`。
- wire 层 snake_case（宿主 `permission_mode` 消费同域，实勘无键冲突）；首个推理或工具动作前 await 写出一次，**零工具轮也发**；恢复读最终 session_id、fork 新 ID。
- Auto fail-closed：显式 Auto 不可用 → 推理/MCP/工具副作用前结构化失败 + 非零退出；禁静默降级；**不触任务工具族/TodoWrite 回落**（落钉 E 显文——TodoWrite 仅 autoMode allowlist 成员非模式级回落）。

## 7. 落钉 B 定形（W3，0.1.156 候冻结）

- **分类器超时值 = 30,000 ms**（`AUTO_CLASSIFIER_TIMEOUT_MS`，`src/permissions/autoMode/classifier.ts` 单源）。超时 → deny（reason=`classifier timeout`），fail-closed 与 deny/异常/不可解析同族（SDD §2.3「均拒绝并返回分类原因」）。
- headless 分类器 = 真实 provider chat 调用（role `small` 池头 + `classify_result` 工具 schema，max_tokens 4096）；`classifierAvailable` 投影 = `small` 角色池非空（配置面可解析，零网络探针）；运行中分类器故障 → per-call deny → 目标工具零执行（gate 站点在工具执行前，结构性保证）。
- 优先序不变：强制策略 / 工具禁用 / 路径限制 / 硬拒绝先于分类器（分类器只在 gate ask 层被咨询，`autoDecide` 门禁同时封审批通道与 SDK prompt 路由）。
- 分类计数（A03）：run 级计数器（`getHeadlessClassifierCallCount`），每次真实分类 +1，verdict + 计数走 debug 日志证据面。

## 8. 落钉 C 定形（W4，0.1.156 候冻结）

- **pending offer 生命周期 = 进程内存**（`Map`，`src/cli/approvalRulesStore.ts` 单源）：组装（default 模式普通可记忆 ask + §4 合格工具）即登记；`decide_and_save` 消费后标记 consumed（一次性）；**重启即失效**——decide 引用未知/已消失 `offer_id` → error **`expired`**（禁 `invalid_request`——落钉 C 语义：失效是预期路径非客户端形错）。
- 候选有效期 = 10 min（`RULE_OFFER_TTL_MS` 单源）；过期 decide → `expired`；候选过期与持久规则寿命（§3 scope 矩阵）**分开**。
- `decide_and_save` 校验链依序：offer 存在（unknown→expired）→ 未消费（→`already_consumed`）→ 未过期（→`expired`）→ scope ∈ offer.scopes（→`scope_denied`）→ 事务保存（revision 不符→`stale`；IO 失败→`storage_error`）。
- 保存失败**不拖累决策**：approved + 保存失败 → 决策仍 allow（`approval_rule_result` failed 事件独立；§5 七业务码同族），禁静默——两事件都发。
- 匹配语义：`tool_name` + **全量参数逐字 deep-equal**（stableStringify 键序无关/数组序敏感）；禁前缀/通配/子集匹配；scope 双形（session=同 workspace+session；workspace=同 workspace）。
- 引擎生成窄规则唯一来源（§4 复申）：params 从 pending 固化（非客户端提交面）；display_name 引擎生成。

## 9. 落钉 A 定形（W2，0.1.156 候冻结）

- permission_mode 校验失败事件形：`{"type":"system","subtype":"permission_mode_failed","v":1,"workspace_id":…,"session_id":…,"requested":"auto","reason":<五腿不达码>}`（stream-json 门内 emission；text/json 车道 stderr 单行安全诊断同码）。
- **续止语义 = 终止**：结构化失败后 `process.exit(1)`，零推理/零 MCP/零工具副作用先于事件（fail-closed 前置；宿主 W01「绑定不符不得显示已启用」消费面依赖此语义）。
- reason 码域 = resolvePermissions 五腿不达码（`workspace_untrusted` / `model_unsupported` / `classifier_unavailable` / …，`atlascode permissions capabilities --json` 投影同源）。

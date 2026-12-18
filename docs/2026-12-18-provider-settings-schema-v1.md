# AtlasCode provider settings 协议 v1 · 冻结 schema（W0 交付件）

2026-12-18 · W-PROVIDERSETTINGS-1 · 依据：PR #44 契约 @00bda71a + SDD v1.1 @070f560c（D1–D5）+ 工单 v1.1 @c6d4a69a §2a 四冻结项 + 决策表。冻结后实施不放宽；偏离须回票 f4。

## 1. 通用

- 三命令：`atlas models settings-read|settings-update|settings-test`，均 `--json --schema-version 1`。
- exit：0 = 协议响应（conflict/invalid/denied 属正常响应）；2 = CLI 参数/版本错；1 = 内部失败（fd 3 异常、锁超时、文件读写失败、声明不可无损披露）。非零 exit stdout 恒零字节；stderr 单行固定安全诊断。
- stdout 恰一 UTF-8 JSON 对象 + newline。永不回显凭据/上游正文/头/请求体/prompt。
- fd 3：恰 32 原始字节 + EOF（mcpPanelKey 同形，中性读取器 `src/cli/fd3Key.ts`）；缺/非管道/31|33 字节/无 EOF/超 500ms → exit 1。不继承给子进程。
- stdin（update/test）：≤256 KiB 严格 UTF-8 JSON 对象，输入总时限 5s；超限/截断/多对象/未知键 → exit 0 + invalid。
- revision：`"ps1." + hex(HMAC-SHA-256(K, canonical))`；K = fd 3 密钥；用途前缀域分离：canonical 首元素 = `"atlascode-provider-settings-rev-v1"`（MCP 面独立前缀 `"mcp-id-v1"/"mcp-rev-v1"` 不共用）；恒定时间比较等长值。

## 2. settings-read 响应（exit 0）

```json
{"schemaVersion":1,"status":"ok","revision":"ps1.…",
 "providers":[{"id":"…","baseUrl":"…|null","protocol":"openai-completions","models":["…"],"hasKey":true}],
 "roles":[{"id":"premium|fast|small","configuredRef":"p/m|null","effectiveRef":"…|null","source":"…|null"}]}
```

- providers = **用户层声明**（userSettings `providers` 表，按 id 排序）。protocol = 磁盘 `api` 原值；models = 磁盘 `models[].id` 有序表；hasKey = 非空自有 `apiKey`。
- **§2a-1 baseUrl**：含 userinfo/query/fragment → `null`（原值保留于 revision 计算与 update 省略保留语义）；可安全披露 → 规范形原串（保端口/API 路径）。
- roles 固定覆盖 premium/fast/small：configuredRef = 用户层直配 `model` 或池首 raw ref（无 = null）；effectiveRef = 工作区引擎解析 canonical ref；source = 模型查询 v1 六值或 null。
- **§2a-4 / D4**：仅生效引用受限（availableModels/policy）→ effectiveRef 与 source 双 null，configuredRef 保留。声明禁止披露或配置损坏不可无损表达（重复 provider id / 重复模型 id / 结构坏型）→ exit 1 stdout 空，禁伪造空表。
- 零副作用：不建锁/临时件/目录，不改 mtime，零网络/扩展/hooks。

## 3. settings-update 请求/响应（exit 0）

请求（stdin）：`{"revision":"ps1.…","provider":{…}|省略,"roles":[{…}]|省略}`（至少一项变更）。

- provider：id = upsert 键；可选 baseUrl/protocol/models/credential；省略字段保留原值；**新建**必须 baseUrl+protocol+models 齐。credential = `{"operation":"keep"}` | `{"operation":"replace","value":"非空"}` | 省略（=keep）；禁止 null/删除/其他字段。
- **§2a-1 baseUrl 显式 null → invalid**（Provider 不可无端点）。
- **§2a-3 端点同一性** = scheme+host+port+path 规范形（path 在比较内）；尾斜杠/默认端口等价；userinfo/query/fragment 永不为比较基。
- **D1**：已有密钥且规范化端点变化（含同源换路径）→ 仅 replace 合法；keep/省略 → denied（整单不写，content+mtime 双不变）。地址不变可 keep。
- roles：`{"id":…,"ref":"p/m"|null}`；ref null = 清空用户映射两表示（直配 model + 池首成员连带删除——**§2a-2**：有效性以清空后 configuredRef 实算 null 复验，含池首回退路径；单成员池清空连带删池；多成员池或会损失备用配置 → denied）。非空 ref = 用户首选：直配 model 与 models 首位对齐（去重保序保元数据）。
- models：省略不变；提供 = 有序整表替换；允许移除未引用成员；按最终态拒空表/重复 ID/悬空引用；同 ID 保原元数据。
- **§2a-4 决策表（冻结）**：存储面拒绝只打「锁结构」——policy/availableModels/受管端点覆盖目标 → denied（**U06**）；普通用户声明可存（形状+引用存在性校验）；使用面由 D4 双 null + 推理门（W-ALLOWLIST-1）承担；策略禁止引用在锁定结构内 → U06 denied；仅生效引用受限 → 可存 + 双 null。
- 校验序：严格白名单 schema（未知/不可编辑字段拒）→ 组合全变更 → 引用/策略/凭据校验（复用引擎逻辑 + D1 判据）→ 锁内比较 revision（不符 = conflict，content+mtime 双不变，零写零临时件）→ 原子整写 → 保存零网络。

## 4. settings-test 请求/响应（exit 0）

请求（stdin）：`{"revision":"ps1.…","providerId":"…","modelId":"…"}`。
响应 status：connected / conflict / invalid / denied / auth_required / model_unavailable / timeout / failed。

- 前置序（任一拒绝零请求）：严格解析 → revision 比较（stale=conflict）→ provider 存在 + model 成员 + D3 最终态校验（=invalid）→ 策略/实际绑定核对（=denied）→ 端点协议校验（非 http(s)/嵌入凭据/未知协议 = invalid 零请求）。
- 传输：保存配置单目标一次 `chat.completions` 非流式，messages = 固定 `ping`，最小输出预算，**零重试零回退零池轮询**；10s 总时限（连接+读响应）实际中止；响应大小受限；禁 200 即成功（须合法 JSON 体）。
- **D5**：所有 3xx 停止禁跟随（含同源 307/308）→ failed；401+认证面 → auth_required；明确模型不存在/不可用 → model_unavailable；403/普通 404/429/5xx/网络/格式异常 → failed。
- 无认证本地服务保留（无密钥照发）；禁继承全局/其他角色/其他 Provider 密钥；全程不写设置不更新验证状态。

## 5. 预注册形（§6 门禁）

① bun 确定账：开工 tip a980f57b ±0 + TDD delta 列名；② 三命令 bin 壳早分发（`models settings-*` 窄形），help Δ=0 双面（0.1.151 同形），parse.ts/main.tsx 零触碰；③ 双 parser 一致性腿；④ G01 既有协议回归（models resolve/headless/TUI/MCP）P0。

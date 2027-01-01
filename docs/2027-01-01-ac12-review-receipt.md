# AC12 · 版本化行评审回执 v1

AtlasCode #50 的本地联验工单。Web 保有 Git 快照、差异侧、行区间和用户确认。CLI 每次显式请求只绑定一条意见。

- `atlas reviews capabilities --json` 返回 `{v:1,review_receipt:1}`。单文本 `-p --output-format stream-json` 可传 `--web-review-request <JSON>`。输入键为 `v`、`review_id`、`session_id`、`path`、`expected_sha256`。路径为工作区相对路径，哈希为完整文件字节摘要。
- 在恢复会话后、模型或待重评工具执行前校验会话、工作区内常规文件和当前字节。版本不合返回 `stale`。无效请求、越界、会话不一致或无法证明执行写入返回 `failed`。文件无法读取时哈希字段为 `null`。
- 现有 Edit/Write 原子写入为归属证据，按目标文件的预期内容校验与既有审批校验同时生效。成功改动需匹配此回合实际写入的字节及最终读取。Bash 等其他渠道的改动不会被归因为行意见已修复。模型正常返回且文件一致时可返回 `unchanged`。
- `review_receipt` 为单条 `system` 事件，带请求标识、会话、路径、状态及前后摘要。正常回合在 `result` 前发射，校验拒绝只发拒绝回执并非零退出。旧调用未带选项时输出和许可语义沿用。CP1 与 AC06 继续暂停。

联验先覆盖一次 Edit 成功、无改动、旧摘要零推理、会话不符、路径逸出、并发改动，以及 0.1.182 无能力的兼容降级。用本地隔离网关和候选包验证，发布另行授权。

## 本地联验制品

- 候选包 `/tmp/atlascode-ac12-candidate.FPV9N0/atlaswork-atlascode-0.1.182-ac12.local.1.tgz`，SHA-256 `866f8dee0e67a9c7829a6915f1752222ef0c8fe98af98f0589e2c51d522fc312`。将 AC12 叠加在 0.1.182 交接源码上，保留回合证据接口。仅供本地联验。
- 候选包在 Node 下通过九条 `tests/func/web-review-receipt.test.ts`，覆盖 BOM/CRLF 原字节、真实恢复会话、无改动、旧摘要零推理、错误会话与符号链接拒绝、并发改动、以及 Bash 改动未归因。写入校验与检查点回归共 27 项通过。正式 0.1.182 包没有 `review_receipt` 能力。
- Chromium 首次用例停在 Web 首条发送按钮，未进入模型调用。Web 的 CLI 健康检查仅接受纯数字版本。Web 会话已接手候选版本识别及双意见联验。

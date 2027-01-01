# AtlasCode 回合内补充指令

AtlasWeb #50 A5 的本地联调切片。以已经用于 0.1.182 的工作区、会话、回合和运行实例标识为归属。将 .182 的现有回合证据源代码归到当前 AtlasCode 工作树，保留历史节点派生和 AC12。候选只用于本地联调。

## CLI 契约

- `atlas turns capabilities --json` 的 v1 能力加 `turn_steer:1`。运行单提示的 `-p --output-format stream-json --verbose` 时显式传 `--turn-steer-version 1 --web-turn-id UUID --web-run-id UUID --turn-record-version 1`。已有 `--approval-channel stream-json` 和 `--ask-channel stream-json` 可一起启用。AC12 的 `--web-review-request` 组合单独运行，避免补充指令引起的编辑被归入原评审意见。启动通过后由引擎在 stdout 发同一绑定的 `system/turn_steer_ready`。
- stdin 独立事件为 `{type:"turn_steer",v:1,workspace_id,session_id,turn_id,run_id,steer_id,text}`。同一绑定加相同 ID 和文本是重送。ID 内容变化、越域、已结算、已取消、超限或格式错误明确拒绝。单线程有界分流把普通审批、提问、补充指令交给各自的处理器。补充文本不影响权限模式、审批决定或提问答案。
- stdout `system/turn_steer_receipt` 绑定四项身份和 `steer_id`，状态为 `accepted`、`applied`、`rejected` 或 `not_applied`。重复请求回报已知状态。准备传入模型不构成 `applied`，须实际收到该请求的模型响应来证实消费。仅在当前回合安全轮间边界接入文本，同时遵循既有轮数、信号和工具通道约束。若现有推理无工具但仍有已接收补充指令，可在同一回合再进行一次受预算约束的推理。回合先停止则清算待应用项，Web 可恢复为编辑稿。
- CLI 现有回合终态仍由 `atlas turns get` 回读。超出进程可核实范围时保留未知状态。功能只在 opt-in 时使用新分流器和回合接线。普通交互、默认 headless、历史节点派生的能力及既有发布行为分别维持。

### Web 并行接线

现有 Web 宿主的 `bindTurnEvidence` 已经分配 `turnId`、`runId` 并传 `--web-turn-id`、`--web-run-id`。复用该绑定及它在父进程中登记的子进程句柄。准备事件的四项身份必须与该句柄的记录完全相符。该子进程开放 stdin 后，只向它发送补充指令；重跑、重连后的另一进程需有新的运行 ID 和独立准备事件。

```text
atlas turns capabilities --json → {"v":1,...,"turn_steer":1}
stdout → {"type":"system","subtype":"turn_steer_ready","v":1,"workspace_id":"...","session_id":"...","turn_id":"...","run_id":"..."}
stdin  → {"type":"turn_steer","v":1,"workspace_id":"...","session_id":"...","turn_id":"...","run_id":"...","steer_id":"...","text":"先检查配置"}
stdout → {"type":"system","subtype":"turn_steer_receipt","v":1,"workspace_id":"...","session_id":"...","turn_id":"...","run_id":"...","steer_id":"...","status":"applied"}
```

拒绝或未应用的回执仍采用 `turn_steer_receipt`，可附 `reason`。候选原因包括 `invalid_request`、`stale_binding`、`id_conflict`、`queue_full`、`turn_settled`、`turn_cancelled` 和 `turn_failed`。前端只在 `applied` 后显示模型已接收。若请求已经发往模型，随后中断或响应丢失，`not_applied` 表示应用未获证实。进程异常退出且无应用回执时也提示结果未知，并保留草稿或提供重新提交。

验收用实际 CLI、隔离模型及一条工作区测试文件。模型消费与同一会话、回合和运行 ID 的回执同时取证。分别覆盖普通推理、待审批、待提问、重复请求、错域或已结算请求，以及中断时未应用的文本。审批前禁止工具副作用，只有真正的审批与回答事件可解除对应等待。保持 CP1 与 AC06 暂停。

## 本地候选与 CLI 验收

候选版本为 `0.1.182-steer.local.1`，SHA-256 为 `f311c7b179e48f3b8d9c87ee0179221786a0ccba3c69c68a3cb9d7fd080b986f`。解包后用 Node 运行 `--version`，并分别核对 `turns`、`sessions` 和 `reviews` 的能力查询。[AtlasCode 本地候选](/tmp/atlascode-turn-steer.km4LPN/atlaswork-atlascode-0.1.182-steer.local.1.tgz)

实际包通过 11 条补充指令 CLI 用例和 134 条断言。正式 0.1.182 不声明该能力。同一绑定的真模型请求、工具审批、提问、两条 Bash 审批依次处理、重复投递、轮数预算和回合终态均已复验。修复前，真实待批或待答时 Ctrl+C 会挂起。修复后保持 stdin 打开也能结算并退出。普通 stdin 半关闭保留已经接收的补充指令，用户可继续读回执。未拿到模型响应的中断返回 `not_applied`。历史节点派生和 AC12 行评审另有 18 条 CLI 回归通过。[A5 CLI 日志](/tmp/atlascode-turn-steer.km4LPN/cli-steer-gate.log) · [派生和行评审 CLI 日志](/tmp/atlascode-turn-steer.km4LPN/history-and-review-gate.log)

用 AtlasWeb 0.1.57 修订候选与此引擎包实跑 5 条 Chromium/CLI 联验，全部通过。首轮从选行发送时错误地同时启用了两种 argv，Web 宿主修正后，两条行评审意见分别完成审批并收到对应文件版本回执。回合内补充验证待批时保留草稿且不落盘，批准后模型在原回合消费补充文本，Web 收到 `applied` 再清稿。其余回归覆盖历史节点派生、排队编辑和会话查找恢复。此轮使用隔离模型及本地宿主。[AtlasWeb 联验包](/tmp/atlasweb-desktop-verified.ojp9nF/atlaswork-atlasweb-0.1.57.tgz) · [Chromium 联验日志](/tmp/atlascode-turn-steer.km4LPN/web-corrected-chromium.log)

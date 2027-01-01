# AtlasCode 历史节点派生

AtlasWeb #50 的本地联调切片。沿用 headless `--resume SOURCE --fork-session --session-id TARGET --resume-session-at ASSISTANT_UUID`，以 `atlas sessions capabilities --json` 协商版本。实现只接受正规 UUID 与本工作区的可信源会话路径。按源会话当前有效的主线确定节点资格，不从其他分支或其他工作区回捞。

- 有效节点是已完成的 assistant 消息。确认节点的工具调用已配对或拒绝该节点。只播种截至节点的可重建上下文，保留之前正常的工具配对。后续回合、未解决的工具操作和源会话待办不随派生传入。
- 源会话、节点或目标校验失败时使用非零退出和稳定错误标识，在派生转录创建、模型运行和工具审批之前失败。禁止复用原会话 ID、写入已有目标转录、接受其他工作区或显式 JSONL 路径。检查路径存储键可能碰撞的情形。
- 保留源文件字节，首轮模型沿用现有执行及权限路径，审批明确绑定目标会话。普通 `--resume` 与整段 `--fork-session` 保持既有行为。回合内 steer 独立跟踪。

验收跑真实 CLI 和隔离模型。至少覆盖首个 assistant 历史节点、缺失节点、用户消息 UUID、其他工作区、目标冲突、源文件字节、首次审批与正常的非节点派生。以包含已验 CLI 的本地候选交付，保持待发布状态。

## AtlasWeb 接线

- `atlas sessions capabilities --json` 返回 `{"v":1,"history_node_fork":1}` 时才显示历史节点派生。保留现有 `atlas turns capabilities --json` 的回合证据协商。
- 用户确认派生后，宿主仍先分配目标会话 UUID，再在现有派生参数上追加 `--resume-session-at`。值取源转录中已核实的 assistant UUID。首轮的权限模式、模型元数据、任务快照、审批、提问和回合记录可按现有能力协商传入。
- 稳定拒绝为 `history_node_fork:` 加 `invalid_options`、`source_unavailable`、`node_unavailable`、`target_exists` 或 `target_unavailable`。目标一旦被认领，如果播种存储失败，应换新目标 UUID 重试。审批和模型运行需等目标转录验证完成。

## 本地候选

`0.1.182-historyfork.local.1` 叠加到 0.1.182 与 AC12 的联调源码。候选包含既有的回合记录及行评审能力。包 SHA-256 为 `8d265ec18b9b0073c75f959defb7f41c334f9abc1aa186a9183b0b64b09c729f`。[AtlasCode 本地候选包](/tmp/atlascode-history-fork.NnO7jQ/atlaswork-atlascode-0.1.182-historyfork.local.1.tgz)

包内 Node CLI 通过 9 条端到端用例和 65 条断言。覆盖真实祖先工具配对、首轮审批、外域与存储键碰撞、废弃分支、目标冲突和同目标并发。旧整段派生另有 2 条源码集成回归通过。使用 AtlasWeb 当前的附加回合参数时，新会话也能回读 `completed` 终态。正式 0.1.182 的同组九场景均未满足新契约判据。[包内 CLI 日志](/tmp/atlascode-history-fork.NnO7jQ/cli-gate.log) · [回合终态证据](/tmp/atlascode-history-fork.NnO7jQ/web-wire.json)

Chromium 安装两端本地候选后分别通过历史回复派生及 AC12 双意见。历史用例实际确认新会话不含截点后的回复、首轮工具显式获批、源转录逐字节保全。未发布。[Chromium 联验日志](/tmp/atlasweb-history-fork-gate.OS3hrs/chromium.log)

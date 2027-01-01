# AtlasWeb AC10–AC12 契约核对

需求入口 [AtlasCode #50](https://github.com/vincentlau2046/AtlasCode/issues/50) 和 [AtlasWeb PR #7](https://github.com/vincentlau2046/AtlasWeb/pull/7)。本次以 AtlasCode master 3171280c、Mac 交接分支的 0.1.182 源码、以及正式 0.1.181 和 0.1.182 包为证据。0.1.182 已发布，其提交仍待单主线归拢。CP1 与 AC06 继续暂停。

## AC10 主回合

- **0.1.173 起**可运行 `atlas runs capabilities --json --version-contract 1`，并以 `-p --output-format stream-json --run-events-version 1` 接收当前进程的运行活动。现有 `turn_stop:true` 由宿主终止其持有的回合进程实现。直接送达该 headless 进程的 SIGINT 会触发 abort。
- **0.1.182 起**可运行 `atlas turns capabilities --json`。仅在能力协商成功后，启动时传 `--web-turn-id UUID --web-run-id UUID --turn-record-version 1`，在相同工作区 cwd 和配置目录查询 `atlas turns get --session-id UUID --turn-id UUID --run-id UUID --json --version-contract 1`。可回读 `completed` 或 `failed`。记录缺失、损坏或强停未落盘时响应 `status:"unknown",terminal:false`。当前 ask 事件、run 事件各有序号，终态查询缺少覆盖整轮的最后序号与持久取消回执。
- **后续契约**由 AtlasCode 提供作用域明确的取消请求和持久终态。同一 run 的自然完成或取消只允许一个终态。取消被接受后仍需等待结果，强停且缺证继续返回未知。AtlasWeb 以工作区、会话、回合、运行实例、事件族及序号核对与去重。浏览器断连、子进程退出、引擎终态分别记录。AC05 的当前计划版本校验独立核对既有计划审批字段。

### A5 回合内补充指令

正式 0.1.182 的组合入口 `-p --output-format stream-json --approval-channel stream-json --ask-channel stream-json` 尚无回合内文本能力。结构化 `user` 消息进入下一回合队列，审批和提问分流器只认识各自的类型。实跑正式包，在待审批时发了一条含同一审批 ID 的独立 `turn_steer` 记录。模型调用次数保持一次，命令未执行，也没有 steer 回执。另发真实审批响应后，原回合正常结束。

本地候选 `0.1.182-steer.local.1` 已实现 opt-in `--turn-steer-version 1`。只有 `atlas turns capabilities --json` 声明 `turn_steer:1` 后才启用。原子进程的 stdout 返回四项身份绑定及 `accepted`、`applied`、`rejected`、`not_applied` 回执。引擎收到带补充文本的模型请求的有效响应后发 `applied`。审批、提问、补充指令经单个有界 stdin 分流器独立处理。Web 在 `applied` 时清理对应草稿，版本化评审的回合保留独立输入契约。[协议、候选及实测记录](2027-01-01-turn-steer-plan.md)

## 从历史节点派生

正式 AtlasCode 0.1.181、0.1.182 和修复前的本地构建均复现以下行为。测试用独立配置和本地假网关，在源会话连续发两轮，再用第一轮 assistant 消息的转录 UUID 启动派生。

```sh
atlas -p "$prompt" --output-format stream-json --verbose \
  --approval-channel stream-json --ask-channel stream-json \
  --resume "$source_id" --fork-session --session-id "$destination_id" \
  --resume-session-at "$assistant_uuid"
```

| 场景 | 观察 |
| --- | --- |
| 第一轮的有效 assistant 节点 | 模型请求和派生转录均包含第一轮与第二轮。目标会话 ID 生效，源转录逐字节未变 |
| 派生首轮工具审批 | 审批事件归属目标会话。批准前没有文件写入。显式批准后写入工作区标记，回合成功且进程以 0 退出 |
| 不存在的 UUID 或 user 消息 UUID | 两种输入均提交给模型并以 0 退出。派生转录包含两轮源历史 |
| 其他工作区传入源会话 ID | 未读取源历史。CLI 仍提交一次模型请求，创建新的目标转录并以 0 退出 |

这些版本的参数解析会接收 `resumeSessionAt`。headless 启动只检查它与 `--resume` 的组合，恢复逻辑仍选择加载到的会话尾节点。源文件缺失时走空历史回退。已发布版本的现有派生仍按整段历史处理。

联调验收要求在模型请求及目标转录写入之前核验工作区、源会话、可派生的 assistant 节点和目标会话 ID。对于找不到的源会话、错域节点、错误消息类型、不可恢复的工具半回合及已占用的目标 ID，需返回可区分的错误。有效节点只继承其祖先链及构成该节点所需的同轮完整消息，要求模型请求和派生转录都不含后来回合。能力协商与回执单独版本化，继续验证源文件字节和派生首轮审批。

正式 0.1.182 的版本、审批和回合终态均使用发布归档重新核对。初次探针使用的 baseline 安装目录实际为 0.1.181。两版的截点结论一致。[正式 0.1.182 回执](/tmp/atlas-node-fork-formal-0182-verified.json) · [候选接线与验收](2027-01-01-history-node-fork-plan.md)

## AC11 子代理

- **0.1.170 起**可运行 `atlas tasks executions list --json --version-contract 1 --cwd DIR` 与 `atlas tasks executions get EXECUTION_ID --json --version-contract 1 --cwd DIR`。查询对象为显式绑定到该受信工作区任务列的执行记录，可跨进程回读。其中含 `execution_id`、`task_id`、`turn_id`、`status` 和 `sequence`，0.1.172 起发布的记录可含 `session_id`，旧记录允许缺席。业务拒绝如 `scope_denied` 或 `not_found` 随 rc0 JSON 返回。
- 实时 `run_event` 可展示关联当前回合的活动。v1 的 `parent_run_id` 固定为 null，任务执行记录也缺少 `agent_id` 和 `parent_agent_id`。两者都无法构造完整的子代理树。两个已跑的正式版本均报告 `single_item_stop:false`、`cross_process_stop:false`、`cross_process_attach:false`、`persistent_run_history:false`。主进程退出后遗留的 running 记录只能当最后观测。
- **后续契约**先提供可查询的代理归属与状态，再单独协商停止。停止请求须绑定工作区、会话、回合及代理身份，重复调用返回同一结算，越域拒绝。未声明单代理停止时，Web 只提供明确标注的整轮停止。

## AC12 行级评审

- 首批由 Web 从只读差异生成草稿。Web 保存定位，用户发送后可随普通提示词让引擎阅读。当前没有公开的结构化评审定位输入，也没有可验证的逐意见修订回执。普通提示词和普通回合结果只提供会话上下文。
- 后续协商独立 v1 输入，以 `review_id` 标识评论。宿主提供 `snapshot_id`、`base_oid`、工作区相对路径、差异侧、行区间和内容摘要。工作区侧另需当前文件版本，供 AtlasCode 在应用前核对。旧快照、文件变化及并行编辑返回可定位的冲突，供 Web 请求重新选行。修订回执关联 `review_id`、`turn_id`、结果版本及验证状态。文件存在、内容变更和测试通过分别记录，部分结果可逐项继续。

## 复现与联验

- 实跑正式 0.1.181、0.1.182 的能力命令和未授权工作区读拒绝，实跑 0.1.182 的未知主回合。0.1.181 顶层解析拒绝 `turns capabilities --json`，Web 应按能力缺席处理。
- 主回合基线用 0.1.182 的 `tests/unit/web-turn-evidence.test.ts`，覆盖首次终态胜出与损坏证据。任务执行及能力基线用 `bun test --isolate ./tests/unit/wpce2-task-execution.test.ts ./tests/unit/taskExecutionCorrelation.test.ts ./tests/unit/runsCapabilities.test.ts ./tests/unit/kernel-execution.test.ts`，本机 60 项通过。AC05 基线用 `./tests/unit/wp40ac05-plan-arm.test.ts`，覆盖旧内容版本变化和审批结束后的回执。
- 跨仓回归补断网后重连、自然完成与取消竞争、CLI 强停、宿主重启、三个代理各自完成/失败/运行、工作区越域拒绝、并行修改同一行、过期快照与部分交付重试。Web 的五条正式包 Chromium 用例和主机重启待验状态沿用 PR 反馈。

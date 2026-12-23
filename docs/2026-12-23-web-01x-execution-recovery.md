# CR · W46 执行观察、干预与恢复的 AtlasCode 配套 SDD

[总入口](2026-12-23-web-01x-index.md) · 对应计划 Web **0.1.46（Code 0.1.173）**。主责为 AtlasCode 实施组，Web W46 执行人协审。共同协议面见 [线规格 v1](2026-12-23-web-01x-code-wire-v1.md)。前置为 W45 验收发布（Code 0.1.172 + Web 0.1.45 锁定配对）。

## 架构事实（已实勘，实施前必读）

Web 宿主每回合 spawn 一个 CLI 进程（`atlas -p <text> [--resume id|--session-id id] --output-format stream-json --verbose --approval-channel stream-json`，`packages/web-host/src/execution/upstream.ts:233-254`）。后台任务活在该回合进程的 AppState 内（`registerTask`，`src/engine/coordinator/tasks/framework.ts`），输出文件在 `getProjectTempDir()/<sessionId>/tasks/<taskId>.output`。`--approval-channel stream-json` 与 `--input-format stream-json` 互斥（`src/cli/parse.ts:454-466`）。回合结束进程退出，宿主 abort 时 `reapRider` 杀整个进程组。

**因此本卡不做也不承诺**：跨进程附着、跨进程/PID 停止、单后台项停止、事后 stdout 重建。新的短命 `atlas runs` 进程读不到另一存活回合进程的内存 AppState。任何宣称上述能力的实现都停止并回协调 session。

## CR0 · 运行事件流（--run-events-version 1）

### CR0a · opt-in 旗标与事件形

新增 headless 旗标 `--run-events-version 1`（要求 `--output-format stream-json`，默认关闭，旧消费者流上零新行）。开启后，回合进程对进程内观察到的后台任务发射：

```json
{"type":"system","subtype":"run_event","v":1,"run_id":"<公开 run id>","session_id":"<uuid>","turn_id":"<uuid>","parent_run_id":null,"kind":"shell","status":"running","sequence":1,"description":"npm test","output":{"text":"...","truncated":false},"started_at":"2026-12-23T00:00:00Z"}
```

封闭枚举与字段规则：

- `kind: shell|agent|workflow`；`status: running|completed|failed|stopped`。
- `sequence` 单调递增，进程内唯一；`run_id` 由内部 `task_id` 显式映射为公开 ID，不复用内部名。
- `output.text` ≤ 32 KiB/事件，超出 `truncated:true`；**永不发射 output_file 路径**。
- `ended_at` 仅终态事件出现；`description`/`summary` 有界。

### CR0b · 实施步骤

1. RED：`tests/unit/runEvents.test.ts`——未带旗标时流上无 run_event；带旗标时后台任务启动/完成/失败各发一事件；sequence 单调；output 超 32 KiB 截断；run_event 不含 output_file。
2. 实现：`src/cli/print.ts` 事件发射点（镜像 task_snapshot 先例，enqueueSdkEvent headless 门内）；内部 task 状态迁移处挂钩。最小 diff，不动 TUI。
3. GREEN：`bun test --isolate tests/unit/runEvents.test.ts`。

## CR1 · runs capabilities 只读命令

新增 `atlas runs capabilities --json --version-contract 1`（早期拦截，零副作用）：

```json
{"v":1,"status":"ok","capabilities":{"live_turn_run_events":true,"turn_stop":true,"single_item_stop":false,"cross_process_attach":false,"cross_process_stop":false,"postmortem_output":false,"persistent_run_history":false}}
```

消费判据：`false` 旗标是**通过条件**——Web 看到即隐藏对应按钮，永不回退到 PID 扫描或伪造 `runs` 调用。回合级停止继续走宿主既有 abort（`reapRider`）。

### 实施步骤

1. RED：`tests/unit/runsCapabilities.test.ts`——argv 正确返回上形；`--version-contract 2` rc2；无 stdin 读取；零文件写入。
2. 实现：`src/atlascode/cli.ts` 早期拦截 + 纯 core。
3. GREEN 后接正式包。

## CR2 · control_request 未知子类型显式错误

现状（已实勘）：`src/cli/print.ts` `handleControlRequestLocal`（约 868-916 行）`default:` 分支只 log 不响应，存在挂死风险。

修复：default 分支发射 `control_response` `{"subtype":"error","request_id":"<原 id>","error":"unsupported_control_subtype"}`，与既有 `mcp_set_servers` 分支同形。`interrupt` 与回合停止语义不变；不改 stdin 行分发（approvalChannel 独占 stdin pending 行）。

1. RED：`tests/unit/controlRequestUnknown.test.ts`——未知 subtype 收到 error control_response；已知 subtype 行为不变。
2. 最小实现 + GREEN。

## CR3 · 正式包与交叉验收

发布 Code 0.1.173，锁配对行，`@atlaswork` 清洁安装 0.1.173 + Web 0.1.46 跑全量场景。

| ID | 场景 | Code 侧通过证据 | 对应 Web |
|---|---|---|---|
| CR-01 | 两后台作业交错输出，重复读取 | run_event sequence 单调，无重复结算，截断可见 | R1 |
| CR-02 | CE2 执行与后台作业并存 | execution 三元组与 run_id 不串 | R2 |
| CR-03 | 只停回合 | 单项停止旗标为 false，Web 隐藏单项停止按钮 | R3 |
| CR-04 | 回合 abort | 进程组终止，子作业随回合结束，回执如实 | R4 |
| CR-05 | 断线重连 | 结果未知显式表达，不自动重放 | R5 |
| CR-06 | 进程消失后查询 | 无 persistent_run_history，capabilities 如实 false | R6 |
| CR-07 | 历史会话新回合 | 新 turn 独立 run_id 序列 | R7 |
| CR-08 | 旧 Web + 新 Code | 旧端流上零新行（默认关闭）；未知 control_request 得显式错误 | R8 |

**停止条件**：发射 output_file 路径、伪造跨进程控制、未带旗标出现新事件、capabilities 报假 true、default 分支继续静默。出现即停。

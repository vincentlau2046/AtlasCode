# Task 管理与运行时修复 · SDD v1.0

[PR #45](https://github.com/vincentlau2046/AtlasCode/pull/45) @d134c1ba · 主线 @089dd6f2 · 正式包 0.1.152 · **D1–D6 已裁决，待独立审计，未放行实施**

本版承接[入库单 v1.2](2026-12-19-watlasweb036-intake.md)，以本版覆盖其中的待裁建议，尤其是 revision、会话归属和错误退出码。附录保留提案原文。双平台故障来自提案方，本端仅静态核对。[验收矩阵](2026-12-19-atlasweb-tasks-acceptance.csv)按工单分组。

## 1. 交接顺序

vince-pc 由 f4 分单，Atlas-reveiw 逐单审计，记录版本、发现、修订和复核结论。每单审计通过后 Main 方可实施。顺序为 W-TASKLIST-FIX-1 → W-BGTASK-1 → [W-APPROVALPREVIEW-1](2026-12-19-atlasweb-approval-sdd.md) → W-TASKSNAPSHOT-1。设计与审计可并行。Always 另案。热修候选 0.1.153，其他版本未定。段 L 另需亲署。

计划任务按会话持久化，运行时作业按本进程管理。快照只含前者。任务文件的数字 ID 不得用作操作系统作业的控制凭据。

## 2. W-TASKLIST-FIX-1 · D1 共享 Dialog 兼容修复

0.1.152 的 src/tui/components/tasks/FileTaskDialog.tsx:185、220 将 Box 作为 subtitle。共享 src/tui/components/design-system/Dialog.tsx:79 外包 Text，违反渲染约束。:105 的 inputGuide 也须核查。不要把详情页当唯一故障源。

先以四任务依赖图复现。共享 Dialog 的纯文本保留原 dimColor、斜体及间距，布局节点放在 Text 外。核查片段、复合组件、默认提示和自定义 inputGuide，避免只检查顶层元素名。列出非字符串调用者并回归。保留键盘行为。独立修复，不等待快照协议。

## 3. W-BGTASK-1 · D2 统一注册，D3 退出回收

src/engine/tools/bash/bashTool.ts:151、247 使用模块 Map，子进程 detached 并 unref。taskStopTool.ts:135 与 taskOutputTool.ts:315 查询 appState.tasks。两套状态缺少共同的作业身份和生命周期。

- 由运行时任务注册表统一持有本次会话的 ID、进程句柄、输出及终态。复用现有 stop/output 框架，禁止双表分头更新。只允许本进程、本会话所属作业。不得按外部传入 PID 停进程。
- 成功启动且注册可见后才返回 ID，启动事件先于终态。覆盖立即退出、启动失败、登记失败、停止与自然退出竞争。登记失败须回收已创建的子进程。TaskOutput 非阻塞读取运行中输出，终态在本进程仍可查询。停止幂等，终态仅一次。按既有系统事件协议核实 task_started 与终态通知，审核 strict consumer，禁止意外增加 legacy 事件种类。
- Headless 正常结束、取消、可捕获异常与终止信号均清理本次持有的作业及派生进程，先有界等待再强制回收，释放输出句柄并排空通知。清理失败可观测。不可捕获强杀不承诺进程内清理。未结束作业不跨进程续跑，resume 不复活作业。发布说明显文此行为及影响。
- 核查 TUI 使用哪条 Bash 路径，保留原有生命周期。不得为测试引入浏览器停止命令或复用审批 stdin。双作业验收须保持原 CLI 存活至第二个自然结束，另测 CLI 提前退出。

## 4. W-TASKSNAPSHOT-1 · D4 私有作用域

宿主先授权调用者、工作区及 session，按真实执行 cwd、配置根启动 CLI。浏览器只提供候选会话标识，不能指定路径、任务列或 team。CLI 独立从受信会话记录核对 UUID、工作区、配置根及私有列归属。不得直接用新进程 session、当前目录默认列表或客户端传入 ID 拼路径作为归属证明。

- 新会话独立空列，resume 延续同一私有列，fork 从空列开始，禁止共享写入。旧会话只有能证明私有归属才可恢复。合法私有会话从未建列时允许空快照。
- src/engine/tasks/tasks.ts:320 的 ATLAS_TASK_LIST_ID、teammate、team 优先级不能照搬。显式共享、团队、未知、跨域、归属歧义统一 scope_denied。路径规范化冲突、符号链接越界不得穿透。执行与查询共用判定，执行前验证，运行中不得切换到共享域。
- 未开启新选项时保留现有 TodoWrite、ATLAS_ENABLE_TASKS 和 TUI 行为。v1 不提供浏览器编辑、调度、删除或停止接口。

### 4.1 查询、事件与失败

查询命令为 `atlas tasks snapshot --session-id <uuid> --json --schema-version 1`。在普通启动和扩展装配前分发。零推理、零 hooks、零工具、零持久化，禁止创建目录、锁文件或修复数据。stdout 只有一行 JSON。

| 结果 | 退出码与输出 |
|---|---|
| 成功 | 0，直接返回附录的 snapshot |
| 合法调用中的业务错误 | 0，返回 `{"schemaVersion":1,"error":"scope_denied"}` 同形，枚举 invalid_request、scope_denied、unavailable、inconsistent、too_large |
| CLI 缺参、UUID 语法非法、未知版本或不兼容参数 | 2，stdout 空 |
| 未预期内部错误 | 1，stdout 空，stderr 仅安全诊断 |

**D6 覆盖草稿非零退出带错误对象的约定**。AtlasWeb 必须先判 error 再消费 tasks。以上退出表仅适用于查询。执行仍沿用 headless 终态协议。

`-p --output-format stream-json --verbose --task-snapshot-version 1` 显式启用四个 Task 工具。宿主先验证已发布版本支持，未知版本和不安全域在推理前拒绝，不回退 Todo。每次提交成功后以及最终 result 前各发权威快照，删除最后一项发空表，终局即使 revision 相同也发。建议事件形如下。

```json
{"type":"system","subtype":"task_snapshot","session_id":"<uuid>","snapshot":{"schemaVersion":1,"sessionId":"<uuid>","revision":"<opaque>","mode":"tasks","tasks":[]}}
```

查询与事件用同一投影器。外部 TUI 更新经刷新和终局重读反映，不承诺实时监听。终局读取失败不得用旧表或空表冒充成功，实施前冻结现有失败终态的安全错误映射。

### 4.2 已提交视图与 D5 revision

src/engine/tasks/tasks.ts:552 的 listTasks 会把目录读取异常映射为空表并过滤坏记录。blockTask 分步写两端。taskCreateTool.ts:155–166 会在落盘后执行 Hook 并可能删除回滚。只延后事件不能保护读端。

审计须证明所有写者（含 TUI）对同一列的提交边界可见。建议用写端事务标记与单调代际，读端只读核对前后代际、进行中标记及文件一致性，变动时有界重读。Hook 拒绝、失败回滚、双向依赖更新期间禁止暴露中间态。不得持不可重入锁运行外部 Hook。未能证明一致时返回错误，不能仅靠两次相同读取证明已提交。核实旧版写者及崩溃残留，明确兼容限制。

仅投影附录白名单字段。过滤内部记录，subject 和可选 owner 脱敏，无法安全展示时用固定占位或省略可选项。blockedBy 仅含本列未完成的可见依赖。悬空、跨域、无法安全投影的依赖或坏记录整读 inconsistent，不返回内部 ID。读取故障 unavailable，超限 too_large。建议审计冻结上限为 1000 条、单个标签 512 UTF-8 字节、完整快照 1 MiB，并限制原始读取总量；这些数值待审。

D5 仅对公开脱敏投影计算稳定摘要，不使用 fd 3。建议以 schemaVersion、sessionId、mode、tasks 组成固定键序 UTF-8 JSON，任务和依赖按 ID 稳定排序，排除 revision 自身、时间戳与隐藏字段，使用标准库 SHA-256。标识只比较相等性，不作授权、写入凭证或版本先后依据。仅内部数据变化不应改变公开标识。

## 5. 验收与发布

在隔离 HOME、ATLAS_CONFIG_DIR 和本地脚本化端点上跑 macOS、Ubuntu。热修与后台作业先记录 0.1.152 RED，再同夹具验证候选 GREEN。新协议补旧版不支持及无 flag 回归。分单执行当期全 gate、严格消费方、清洁构建及试装，报告落 user-e2e/reports/。发布获准后双组织实拉，核 SRI、已安装版本与本单关键路径，记录发现机制和首个支持版本后才交给 Web 启用。禁止将提案复现记为本次已测。

## 附录 · #45 原文 @d134c1ba

# AtlasWeb 0.1.36 — Task snapshot and runtime regressions, proposed v1

Baseline master 15903ec5. Real npm 0.1.152 on macOS (@atlasharness) and Ubuntu (@atlaswork), isolated HOME and ATLAS_CONFIG_DIR, localhost scripted OpenAI-compatible tool requests. No public inference or real keys. These are engine tests, not Web UI acceptance.

## Reproduce separately

1. PTY atlas, create four TaskCreate entries, TaskUpdate addBlockedBy 2←1, 3←1, 4←2+3, complete 1. TaskList and inline UI show 1 done and 3 open. Enter /tasklist. Both terminals report "Error: <Box> can't be nested inside <Text> component". Fix populated list, filter, detail and back without exiting.
2. atlas -p <prompt> --output-format stream-json --verbose --approval-channel stream-json. Default offers TodoWrite, not four Task tools. ATLAS_ENABLE_TASKS=1 exposes all four. Same script plus --resume <session> preserves #4 blocked by #2 and #3. stdout assistant tool_use lines show intent, not committed state. Preserve old default.
3. Same default headless invocation. Two successive Bash calls with run_in_background=true, sleep 12 and sleep 15, approve both via channel. Next model call TaskStop with first returned task id before sleep elapses yields InputValidationError No task found with ID on both systems. No system task events observed in this probe. Verify actual child lifecycle, TaskOutput nonblocking, task_started and terminal delivery. Stop only first, confirm second survives until its own completion. If unsupported, explicit unsupported before starting. No promise of jobs across process exit. Track separately from snapshot delivery.

## Proposed first deliverable, read only

- Host grants workspace and validates session ownership before launch. CLI atlas tasks snapshot --session-id <uuid> --json --schema-version 1 in same scoped cwd and config root as execution. No raw list ID, paths or team override from browser. Reject foreign or ambiguous domain including explicit shared list or team without authorized binding. Resolve the requested session independently of new process ID. No inference, hooks, directory creation, tools or writes. No automatic enabling on legacy invocations.
- Request opt-in execution flag --task-snapshot-version 1 for the same -p invocation. Enable Task tools only for scoped opt-in, fail before inference for unsafe domain. Emit system subtype task_snapshot with session_id and snapshot after committed changes and at final reconciliation, including empty after deletion. Query returns identical snapshot as single JSON line. Legacy output unchanged. Do not use approval stdin for control.
- Snapshot {schemaVersion:1,sessionId:string,revision:string,mode:"tasks",tasks:[{id:string,subject:string,status:"pending"|"in_progress"|"completed",owner?:string,blockedBy:string[]}]}. revision opaque equality token, stable for same projection. Only unresolved dependencies. Filter internal records, no raw metadata, descriptions, prompts, paths or secrets. Redact unsafe labels, bound size, reject inconsistent or oversized reads rather than returning false empty. Error {schemaVersion:1,error:"invalid_request"|"scope_denied"|"unavailable"|"inconsistent"|"too_large"} with nonzero exit. No silent fallback to Todo.
- Acceptance includes rollback after TaskCreated hook, refused TaskCompleted, concurrent TUI update, same numeric IDs across sessions, fork isolation, refresh, no new data on read. Confirm supported discovery/version before Web enables the option. Manual mutations, scheduling and browser stop commands outside this snapshot contract.

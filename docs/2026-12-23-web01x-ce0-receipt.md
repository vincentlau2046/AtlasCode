# CE0 回执 · 任务执行绑定正式件核查（2026-12-23）

- 卡号：CE0（task-execution SDD「CE0 先核查正式件，CE1 两端评审签字后才 CE2 动运行时」；零落码取证卡）
- 取证件：**@atlaswork/atlascode 0.1.168 发布件**（registry 装 B02 布局 `/tmp/ce0-168`；registry tgz = 仓内 pack sha256 三方 MATCH `f4ad370c…`；`--version` 实读 "0.1.168 (AtlasCode)"）
- 环境：HOME/ATLAS_CONFIG_DIR 全隔离零用户配置写入；授信仅经正式入口 `permissions trust grant`；**mock 标记**：引擎会话腿用确定性假网关（scripted tool_call/text）——取证对象为工具注册面/店面/事件流/ID 形，非模型行为；CLI 直测腿全真实进程
- 执行者：atlas-mainline-f4（f4 lane）

## 一、命令与工具面清点（正式件实读）

**CLI 面（四命令）**：
- `tasks list --json --version-contract 1 [--cwd <dir>]`
- `tasks create --json --version-contract 1 --cwd <dir> --subject <text> --expected-revision <n> [--description] [--owner] [--blocked-by <id>]…`
- `tasks update --json --version-contract 1 --cwd <dir> --task-id <id> --expected-revision <n> [--status pending|in_progress|completed] [--owner] [--subject] [--description] [--operation-id]`
- `tasks snapshot --session-id <uuid> --json --schema-version 1`
- **缺席**：`tasks delete`（commander "too many arguments" rc1——CLI 面不存在）；`tasks claim/start/assign`（同）；bare `tasks` 落交互接缝（"壳波 #152 前向接缝（launchRepl 未落盘）" exit 1）。

**引擎工具族（tools 数组活测）**：headless 缺省 41 工具，task 名族仅 `TaskOutput`/`TaskStop`（后台任务管理族，非任务列表）；`ATLAS_ENABLE_TASKS=1` → 44 工具，增 `TaskCreate`/`TaskGet`/`TaskList`/`TaskUpdate`。**门控双形**（dist 结构面）：`isTodoV2Enabled`（env ∨ snapshot-events）与 `isTodoV2Enabled2`（env ∨ **!getIsNonInteractiveSession()**）→ **TUI（交互）缺省开、headless 缺省关**。

**店面**：
- CLI 店 = `$ATLAS_CONFIG_DIR/tasks/{列键}/{taskId}.json` + `.revision` + `.lock`（proper-lockfile 跨进程事务实物；列键=项目归一，CT0 已证 git root 字面归一）。
- 引擎店 = **会话内存态**：引擎会话内 TaskCreate 成功（"Task #1 created successfully"）但全 HOME 文件零变化、跨进程零持久。
- 桥面 = `--task-snapshot-version` 旗标（须 `--output-format stream-json` + session-private task list，team 域拒绝 exit 2）→ `setTaskSnapshotEventsEnabled(true)` + 事件订阅；`tasks snapshot --session-id` 读事件流——**缺省源关**：对会话内存任务活测 rc0 `{"schemaVersion":1,…,"mode":"private","tasks":[],"revision":"ed1162…"}`（空转形；revision=D5 冻结哈希 outlier 与 W-P40-6 D1 显文一致）。

## 二、必答问题表（task-execution SDD CE0 五问）

| 必答问题 | 判定 | 证据 |
|---|---|---|
| Q1 宿主能否指定项目清单任务启动（模型不自选） | **不满足** | 零 task→execution 绑定参数（顶层/会话旗标无 task 面）；唯一执行绑定 = teammate inProcessRunner `tryClaimNextTask`（空闲 poll → `findAvailableTask`：pending+无主+blockedBy 全解 → `claimTask` owner 独占 → `formatTaskAsPrompt` 合成 "Complete all open tasks. Start with task #N" 驱动）——**runner 自取非宿主指定**；prompt 塞任务标题 = SDD 明令禁形。→ CE1 登记启动接口 |
| Q2 启动后跨进程查询关联与结果 | **不满足** | `execution_id` 概念缺席；CLI list 与执行实例零关联字段；引擎任务=进程存活期内存态（零持久零恢复） |
| Q3 会话任务与项目任务隔离 | **满足（双向实证）** | 引擎 TaskCreate → CLI list `{revision:0,tasks:[]}`；CLI create（revision:1 持久）→ 引擎 TaskList **"No tasks found"**；引擎店零磁盘 vs CLI 店列键文件；git root 三方核对无串写 |
| Q4 Plan 是否经用户审阅 | **满足（0.1.169 形）** | default+通道 = 人工审阅全形（B02 六格 + CP0 回执）；auto/bypass+通道 = 计划回路开形（CP0-F1/F2 已销项，SRI v0.1.169）；无通道 = `plan_review_unavailable` deny。auto/bypass 无通道两模式不构成批准依据（SDD 红线）与 0.1.169 在役形一致 |
| Q5 回合/审批/任务/文件证据关联 | **部分（字段级映射见下）** | stream-json 稳定 ID 活测：`session_id`×3 + per-message `uuid` + timestamp；**`turn_id`/`turnId`/`execution_id`/`sequence`/`request_id` 全零出现**（type 清单 {system,assistant,result}）；审批面 = `approval_request{approval_id, operation_id}`（CP0 腿在档）；任务面 = CLI 回执 `revision` 计数 / 引擎 transcript `toolUseResult.task`。→ **SDD 预设条款触发：引擎无稳定回合 ID，CE1 必须明确 turn_id 生成方与进程边界传递** |

附：CT0 发现 1（symlink 别名列键分歧）本卡未重跑——CT2 候裁在途，维持「宿主调用传 realpath 后的 cwd」规避注记。

## 三、缺席能力清单（诚实形，零推测）

1. 宿主指定任务启动接口（无）。
2. execution_id / 跨进程执行关联与结果查询（无）。
3. turn_id 稳定回合 ID（无——CE1 须定生成方）。
4. CLI delete / claim / start / assign 命令（无；claim 逻辑 `claimTask`+`already_claimed`+busy-check 仅 teammate runner 内部路径，外部零可达面）。
5. 引擎任务持久化（无——内存态，进程终即灭）。
6. 执行状态 ↔ task status 自动联动（零实证：状态迁移仅显式 `TaskUpdate`；认领写 owner 不触 status 自动迁移调用点）。
7. Web 契约面 task 暴露（`web-contract`/`web-session-runtime` task tokens = 0/0/1——零任务面）。
8. TUI 面活测（未驱——结构面注记：无 `/tasks` slash 匹配；引擎任务工具交互缺省 on）。

## 四、可交付 Web vs 禁开放入口

**可交付（现役形，W45 消费）**：
- `tasks list/create/update` 项目列契约（CT0 + W-P40-6 在役形，0.1.168 全可用）。
- `tasks snapshot --session-id` 桥面 + `--task-snapshot-version` 旗标语义（宿主判据：旗标须 stream-json + session-private task list；缺省空转形如实告知）。
- Plan 审阅 default 全形（CP0 + 0.1.169）。
- CT0 发现 1 规避注记（宿主传 realpath cwd）。

**禁开放入口（零证据支撑即禁承诺）**：
- 任务执行绑定承诺（Q1/Q2 缺席；禁以 prompt 内任务标题充当绑定）。
- 执行恢复 / 跨进程执行查询承诺（引擎任务零持久）。
- auto/bypass 无通道模式下的计划审阅承诺（CP0 红线 + X2 resume pending 不恢复增补——重启后不得承诺计划重审）。

## 五、工单化需求（回票列明）

- 执行绑定契约 = CE1 评审稿范围（本卡零落码达成取证面）；CE1 冻结 argv/事件/schema 面后若需双签裁决 → 届时按令另出轻量工单。

## 证据位

r4/ce0-engines.ts + ce0-leg2.ts + ce0-c2.ts + ce0-snap.ts + ce0-ids.ts（Bun 探针，假网关已标）；CE0 腿原始输出在本回执表内逐字引用；push 回执随交付知会附送。

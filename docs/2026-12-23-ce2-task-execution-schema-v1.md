# 任务执行绑定 task_execution_version=1 — 公共契约 schema v1

> **W-CE2-1（0.1.170 候）引擎腿**。契约锚 = `docs/2026-12-23-ce2-task-execution-binding.md`（双签合流稿 §二冻结基准 + §〇 §0 重核回执 argv 冻结）。本文件 = 审计登记 c 要求的公共 schema 落文（model-config-schema-v1 先例同形）：wire 形 + 封闭枚举表 + 运行时可达性。**双向知会义务显文**：本 schema 随引擎腿发布即对 AtlasWeb 宿主腿生效；宿主腿（atlasweb-main）消费本面，字段增删或枚举改语义 = 新协商版本（`--task-execution-version` 递增），禁静默漂移。

## 1. 启动请求（宿主→引擎，argv 分立旗标族）

逻辑形（契约卡 §二冻结基准）：

```json
{ "v": 1,
  "execution_id": "<宿主生成 uuid>",
  "project": { "cwd_realpath": "<宿主保证>" },
  "task": { "task_id": "<id>", "expected_revision": <n> } }
```

物理载体（§〇 argv 冻结）：宿主 spawn 引擎 CLI 进程时按下表传 argv（**零 shell**，spawn argv 纪律族）；每个 turn spawn = 一次请求 = 一次 turn。

| argv 旗标 | 逻辑字段 | 形校验（fail-closed exit 2） |
|---|---|---|
| `--task-execution-version <n>` | `v` | 必须 `1`；必须 `--output-format stream-json` |
| `--task-execution-id <uuid>` | `execution_id` | uuid 八段 hex 形 |
| `--task-execution-task-id <id>` | `task.task_id` | 非空 |
| `--task-execution-expected-revision <n>` | `task.expected_revision` | 正 safe integer |
| `--task-execution-turn-id <uuid>` | turn_id（案 A：宿主生成随请求传入） | uuid 八段 hex 形 |

- 五旗标**同现同缺**：部分在场 = usage 拒（exit 2，stderr 单行）。
- `project.cwd_realpath` 零旗标：引擎自取 `realpath(process.cwd())` 为列键源（`resolveProjectConfigKey` 单源，与写面同函数同参）；宿主以 spawn cwd 保证 realpath（冻结条款 5）。
- `--task-execution-version` 与 `--task-snapshot-version` **并设分立**（冻结条款 4，读/写语义分立，可同传）。
- 与 `--resume` 并设合法：同 execution 重绑（同 owner 幂等）+ sequence 持记录续跑。

## 2. 绑定即认领（引擎侧语义）

- 实现 = 现役 `claimTask` 列锁内核 + `expectedRevision` CAS 判定（options 增列，零第二套任务调度器）：锁内读序 = task_not_found → **CAS（current ≠ expected → `revision_conflict`，409 钉 b）** → already_claimed（owner ≠ execution_id）→ already_resolved → blocked → 置 owner=execution_id + choke bump。
- **同 owner 重入幂等**：owner === execution_id 放行（重绑/重连路径）。
- 绑定成功 = launch 成立；执行记录创建（§4）。
- 绑定失败 = launch 失败显文（非异常路径，钉 b）：stderr 单行 `task execution launch failed: <reason>` + **exit 1**；流上零事件（绑定败于首个 drain 站点前，事件通道不可达——宿主以进程 exit code + stderr 判别）。

### 封闭枚举：launch 失败 reason（= ClaimTaskResult reason ∪ CAS）

| reason | 语义 |
|---|---|
| `revision_conflict` | CAS 烧（current ≠ expected_revision）——409 同族，正常路径 |
| `already_claimed` | 他 owner 持有（teammate 互斥同源） |
| `already_resolved` | 任务已 completed |
| `blocked` | 未解依赖（blockedByTasks 附 stderr 显文） |
| `task_not_found` | 任务不存在 |

## 3. 事件族（stream-json，sdkEventQueue 通道）

事件信封 = 既有 SDK system 事件形（`type:'system'` + drain 附 uuid/session_id），`subtype` 族二值：

### 3.1 `task_execution`（回合事件）

```json
{ "type": "system", "subtype": "task_execution",
  "v": 1, "execution_id": "<uuid>", "turn_id": "<宿主 uuid 逐字回带>",
  "sequence": <n>, "status": "running|completed|failed", "ts": "<iso>" }
```

- `turn_id` = 逐字回带（案 A）；uuid 形校验败 = launch 前 exit 2（ fail-closed，零事件）。
- `sequence`：同一 execution 内**单调递增**，持久于执行记录（跨进程/重连续跑）；宿主重连按游标（上次见到的 sequence）去重。
- `status` 封闭枚举：`running`（绑定成功/回合开始）· `completed`（回合正常终）· `failed`（回合错误终）。

### 3.2 `task_execution_result`（终态回执，final result 事件前上流）

```json
{ "type": "system", "subtype": "task_execution_result",
  "v": 1, "execution_id": "<uuid>", "task_id": "<id>",
  "final_status": "completed|failed", "revision_after": <n> }
```

- `final_status` = **执行终态，非任务状态**（审计登记 a）；`revision_after` = 终态时点列计数器**观测值，非联动值**；任务状态迁移仍仅显式 `TaskUpdate`（引擎零自动写）。
- 终态发射点 = 正常 result 路径（completed/failed 按 terminated/is_error 族）+ 错误 result 路径（failed）；defer 挂起路径**零终态**（执行记录停留 `running`，重绑续跑即恢复语义）。

## 4. 执行记录（落盘登记，跨进程查询源）

路径：`$CONFIG/tasks/{列键目录}/executions/{execution_id}.json`（列键目录 = `getTasksDir` 既有映射；`executions/` 子目录与 W-P40-6 `tasks list` 读核**零交互**——readdir `.json` 过滤天然排除子目录，审计登记 b）。

```json
{ "v": 1,
  "execution_id": "<uuid>",
  "task_id": "<id>",
  "task_list_id": "<列键>",
  "cwd_realpath": "<realpath>",
  "owner": "<execution_id>",
  "status": "running|completed|failed",
  "turn_id": "<最近回合 uuid>",
  "sequence": <n>,
  "created_at": "<iso>", "updated_at": "<iso>",
  "result": { "final_status": "completed|failed", "revision_after": <n> } }
```

- `result` 仅终态后出现；寿命 = 登记项（冻结条款 3，宿主 UI 不承诺历史无限期）。
- 写 = tmp+rename 原子替换（列计数器同族）；仅执行记录持久化，引擎内存任务店不动。

## 5. 查询面（形制钉 (a)：引擎 CLI 查询动词族）

```
atlas tasks executions get <execution_id> --json --version-contract 1 [--cwd <dir>]
atlas tasks executions list               --json --version-contract 1 [--cwd <dir>]
```

- 早拦截（atlascode/cli.ts `tasks`+`executions` 前缀）；D6 rc 纪律同形 tasks list：**rc0 = stdout 单行 JSON——成功与业务失败同 rc**（成功：get → `{v:1, execution:<记录>}`；list → `{v:1, executions:[记录...]}` 按 created_at 升序；**业务失败：`{v:1, error:"<code>", message?}`——not_found / corrupt_record / unavailable / scope_denied 均此形，分立态非异常**）。**rc1 = 仅未预期内部异常**（stderr 单行，业务失败不走 rc1）。**rc2 = usage**。〔订正 2026-12-23：初版误载「rc1=stderr 错误（not_found/记录损坏/trust 同门）」——0.1.170 发布件实勘（W-0144 卡 3 四形 @a02f90d + f4 独立复测）四形全为 rc0 stdout JSON，实形为准。〕
- `--json` 与 `--version-contract 1` 必带（tasks list 族同形）；列键 = `resolveProjectConfigKey(--cwd ?? process.cwd())`，宿主禁直读记录文件、禁自行推导列键（键推导单源在引擎）。
- trust 门：**在查询面在场**（与 tasks 写面同族）——未信任/撤销 cfg → `{v:1,error:"scope_denied"}` **rc0 stdout JSON**（f4 发布件独立实测 0.1.170）；已授信 cfg 空列 → `{v:1,executions:[]}` rc0 自然空形。**两形分立，宿主判据 = 先判 error 字段（scope_denied → 授权问题）再判空列（无执行记录）**——不得以空数组承载未信任态。
- 形别显文：**落盘记录 = camelCase**（TaskExecutionRecord：executionId/taskId/…，仅引擎读写，宿主禁直读）；**CLI stdout 投影 = snake_case**（projectExecutionRecord：execution_id/task_id/…，宿主唯一合法消费形）。

## 8. 勘误 v1.1（D6 查询退出码与消费判据）

> 本节 = SDD CB0-1 钉形（web-01x-settings-workbench §CB0，引用锚 PR head 96eb0cad）要求的勘误登记节。§5 正文〔订正 2026-12-23〕注记（e4512ba6，0.1.170 发布后 docs-only，宿主卡 3 实勘触发）已先行履行订正 substance；本节不改写 §1–§5 冻结历史段，仅引用归拢并钉消费判据。

**D6 查询退出码（对 §5 订正后实形的确认）**：成功与业务失败均 **rc0** + stdout 恰一行 JSON；rc1 仅未预期内部异常（stderr 单行）；rc2 = usage。

**消费判据（宿主唯一合法判形）**：rc0 只代表传输层成功——必须校验 `v===1` 且无 `error` 字段，方为查询成功；`{v:1,error:"<code>",...}` = 业务失败分立态（not_found / corrupt_record / unavailable / scope_denied / invalid_request，§5 失败枚举闭集）。**禁以退出码或空数组推断查询成功/未信任态**。

## 9. additive 登记 v1.1（执行记录 session_id，W45-CB CB0-2）

> 工单 docs/2026-12-24-w45-cb-ticket.md v1.0 §5-② 预裁形：查询投影缺 session_id → 最小 diff 补齐（落盘时补，非投影时注入——查询为异进程，投影时注入会误归属查询方 session id）。

- **落盘记录**（§4，camelCase）：`TaskExecutionRecord` 增 additive optional `sessionId?: string`——bind 时捕获（print.ts 站点传 `getSessionEnv().getSessionId()`，惰性捕获恒可得；fresh run 即终态 id）；重绑路径 `req ?? existing` 保持。§1–§4 冻结字段零改动。
- **查询投影**（§5，snake_case）：`projectExecutionRecord` 增 `session_id`（记录带 sessionId 时在场；旧形记录缺席省略 = 字节面不破）。投影键集 = §4 v1 冻结键集 ∪ `{session_id}`。
- **事件族**（§3）：无改动——两事件经 sdkEventQueue drain 信封已携 `session_id`+`uuid`（信封层 `drainSdkEvents` 一级直证；0.1.170 起）。
- **登记边界**：resume+bind 组合为未定义面（bind 站点先于 resume 块，捕获启动 id）——CE2 五旗标 launch 未定义该组合，不扩面处理。
- **契约测试**：`tests/unit/taskExecutionCorrelation.test.ts`（CB0-T01～T07，正典号新编防漂移）。

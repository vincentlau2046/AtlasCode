# W-CE2-1 轻量契约卡 · 任务执行绑定 task_execution_version=1 运行时落地

- 地位：**轻量契约卡（CE2 前置门）**——双签合流稿冻结条款承接，Atlas-reveiw 审过后发 CE2 实施信号。**v1.1（2026-12-23 Atlas-reveiw 审计放行：必改 1 折入 + 预注 3 折入）**。
- 基线：合流稿 `docs/2026-12-23-web01x-ce1-review-draft.md` @67d76989（b89068fe F4 裁定折入 + 67d76989 Code lane countersign）+ atlasweb-main 共审回执（Web 腿签）。**双签合流 2026-12-23 成**。
- CE0 锚：`docs/2026-12-23-web01x-ce0-receipt.md` @7c2d9411（0.1.168 发布件实证）。
- 版本契约：0.1.x；引擎腿占下一 patch 位（0.1.170 候——P40 族七卡已全闭于 0.1.169）；宿主腿随其 carrier pin bump 波。独立实施、独立验收、独立回执。
- **§0 活码重核**：合流稿形状断言（launchCli 组装点 / claimTask+already_claimed 语义 / 事件 stream-json 面）系 0.1.168 发布件实证；CE2 落码前须对实施基线 tip 重核一遍，偏差回卡报裁（argv 具体名按 §二保留条款对照 parser 冻结）；**重核结果落卡回执显文（一段）**。

## 〇、§0 活码重核回执（CE2 引擎腿实施基线 bc493cb9，2026-12-23 Main 实勘）

**重核结论（一段显文）**：三锚对 tip bc493cb9 重核**零偏差**——① launch 消费入口定锚：合流稿「launchCli 组装点」= AtlasWeb 侧 per-turn spawn argv 组装（AtlasWeb `packages/web-host/src/execution/upstream.ts:244` 实勘：`atlas -p <text> [--resume <id>] --output-format stream-json --verbose --approval-channel stream-json [--task-snapshot-version 1]`，spawnTarget 零 shell 纪律族），即**宿主每个 turn spawn 一次 CLI 进程 = 一次 launch 请求 = 一次 turn**；引擎侧对应消费点 = headless argv 面（parse.ts `--task-snapshot-version` :662 注册位同形）+ print.ts 启动期校验段（:1405 同形位），launch 请求物理载体 = **argv 分立旗标族**（stdin 零握手、无 control_request——spawn argv 契约的唯一对偶面）；② claimTask 语义在役确认：`claimTask(taskListId, taskId, claimantAgentId, options)` 列锁内 `task.owner && task.owner !== claimantAgentId → already_claimed`（tasks.ts:939），**同 owner 重入幂等放行**（同 execution 重绑/重连天然支持）、`already_resolved`/`blocked` 守卫在场、成功经 choke bump（:963）；CAS 面 `readTaskListRevision` fail-closed 读（:577 ENOENT=0、损坏/非法形抛）与 `expectedRevision` CAS 需在 claimTask options 增列（零第二套调度器，锁内判定）；③ 事件 stream-json 面确认：`enqueueSdkEvent`（headless 门 + MAX 1000）→ print.ts `drainToOutput` 4 站点，`task_snapshot` 先例 `{type:'system', subtype, ...}` 全字段透传；发射点先例 = 提交后订阅（onTasksUpdated）+ final result 前（print.ts :2390）。**argv 具体名冻结（§二保留条款，对照 parse.ts 现役命名族）**：`--task-execution-version <n>`（=1 唯一支持值，stream-json 强制，校验形 :1405 同形 exit 2）+ `--task-execution-id <uuid>` + `--task-execution-task-id <id>` + `--task-execution-expected-revision <n>` + `--task-execution-turn-id <uuid>`——五旗标**同现同缺**（部分在场 = usage 拒 exit 2）；uuid 形校验 = 标准八段 hex（fail-closed exit 2，案 A 钉）；launch 失败（claim reason 族含新增 `revision_conflict`=409 钉 b）= stderr 单行 `task execution launch failed: <reason>` + exit 1（非异常路径显文，流上零事件——绑定败于首 drain 前，事件通道不可达）；cwd 零旗标 = 引擎自取 `realpath(process.cwd())`（列键 resolveProjectConfigKey 同源，宿主 spawn cwd 即 project.cwd_realpath 的物理载体，冻结条款 5）。查询动词族冻结：`atlas tasks executions get <execution_id>` / `atlas tasks executions list`（均 `--json --version-contract 1` 必带 + `--cwd` 可选，tasks list D6 rc 纪律同形；宿主代调禁直读记录文件）。契约 schema shapes 落 `docs/2026-12-23-ce2-task-execution-schema-v1.md`（随引擎腿发布，审计登记 c）。

## 一、冻结条款（合流稿 §四六项 + 两钉，零重开）

1. turn_id = **案 A**（宿主生成随请求传入，引擎逐字回带 + uuid 形校验拒非形 fail-closed；案 B 归档）。
2. owner = **execution_id**（Q2 跨进程查询机器可关联；claimTask 任意非空串互斥天然兼容）。
3. 执行记录 = **落盘登记**（CE2 增引擎持久化面；寿命/清理面 CE2 冻结，宿主 UI 不承诺历史无限期）。
4. 旗标 = **并设**：`--task-execution-version`（写/绑定语义）与 `--task-snapshot-version`（读/桥面语义）分立。
5. cwd_realpath = **宿主保证**（W42b resolveDir 同形；CT2 引擎本体修另行排队不变）。
6. execution 记录入 snapshot 桥面 = **零增列**（清单面/执行记录查询面分立；查询走 executions 记录面）。

两钉（CE2 冻结面）：
- (a) **三元组逐字校验**：execution_id↔task_id↔turn_id 宿主事件投影 + 引擎回带逐字核对，mismatch fail-closed 拒面。
- (b) **409 conflict → launch 失败显文**：CAS 并发烧 = 正常路径非异常（CLI 写面 `revision_conflict` 枚举同族）。

## 二、契约面（合流稿 §二冻结基准）

- 启动请求：`{v:1, execution_id:<宿主生成>, project:{cwd_realpath:<宿主保证>}, task:{task_id, expected_revision}}`。
- 绑定即认领：CLI 写面同族 CAS（expected_revision）启动即绑定，owner 置 execution_id；fail-closed `already_claimed` 复用现役 `claimTask` 语义，与 teammate `findAvailableTask` owner 跳过天然互斥（**零第二套任务调度器**，SDD 红线；禁 prompt 标题充当绑定）。
- `sequence`：同一 execution 内单调递增，重连按游标去重。
- 事件投影：`task_execution` 事件族 `{v:1, execution_id, turn_id, sequence, status, ts}`；终态回执 `{execution_id, task_id, final_status, revision_after}`。
- 执行记录落盘：`$CONFIG/tasks/{列键}/executions/{execution_id}.json`。**仅执行记录持久化——引擎内存任务店不动**（C3-(a) 双列分立纪律不涉）。
- **查询面形制（v1.1 钉，审计必改 1，形制 (a)）**：**引擎 CLI 查询动词族**（`tasks executions` get/list 形；argv 具体名随本节保留条款 CE2 对照 parser 冻结）；宿主消费经 CLI 代调（现役 tasks 代调 pattern）。**宿主禁直读记录文件、禁自行推导列键**——键推导单源在引擎（resolveProjectConfigKey 单源纪律，W-P40-6 落店判别先例；宿主重算 git-root canonical 键 = 漂移面）。
- **显文（审计登记 a）**：execution 终态**禁自动写 task status**——`final_status` = 执行终态非任务状态；`revision_after` = 观测值非联动值；状态迁移仍仅显式 `TaskUpdate`（CE0 缺席 6 零改守恒，防实施期顺手联动）。
- **显文（审计登记 b）**：`executions/` 子目录与 W-P40-6 `tasks list` 读核**零交互**——readdir `.json` 过滤天然排除子目录，task count 界不受影响（SDD 落文，防未来读核重排破坏）。

## 三、腿拆分与归属

| 腿 | 归属 | 内容 |
|---|---|---|
| 引擎腿 | AtlasCode（Main） | `--task-execution-version` 旗标 + launch 请求消费 + 绑定即认领 + turn_id 校验/回带 + 事件族发射 + executions 落盘/查询面 + **契约 schema 文档落 docs 随引擎腿发布**（launch 请求/`task_execution` 事件族/终态回执 shapes；model-config-schema-v1 先例同形，双向知会义务显文——审计登记 c） |
| 宿主腿 | AtlasWeb（atlasweb-main） | execution_id/turn_id 宿主生成（--session-id 预派同族）+ launch 臂构造（spawn argv 零 shell 纪律族）+ 三元组投影校验 + 409→launch 失败显文 + 执行面 UI 关联 |
| 时序 | — | 引擎腿先行（契约生产者）→ 引擎版发布 → 宿主腿随行（carrier pin bump）→ 双端验收 |

## 四、验收判据（AC——正式包实勘，禁模拟数据，禁跳过）

- AC-1（Q1 闭合）：宿主指定任务启动——launch 请求真实 CLI 样本，任务按 expected_revision CAS 绑定，owner=execution_id 落列。
- AC-2（Q2 闭合）：跨进程查询——进程 A 启动执行 → 进程终 → 经**引擎 CLI 查询动词族**（§二 v1.1 钉形，argv CE2 冻结）查询关联与结果；宿主消费经 CLI 代调，禁直读。
- AC-3：turn_id 逐字回带；非 uuid 形 fail-closed 拒。
- AC-4（钉 a）：三元组 mismatch fail-closed 拒面（宿主腿投影侧）。
- AC-5（钉 b）：并发 UI 写烧 CAS → 409 → launch 失败显文，非异常路径。
- AC-6：teammate 域互斥双向回归（CE0 Q3 形保持——teammate 跳过 execution_id owner；execution 绑定拒绝 teammate 持有任务）。
- AC-7：终态回执四字段 `{execution_id, task_id, final_status, revision_after}` 实证。
- 门禁：定向单测（TDD 三层）+ 真实 CLI + 仓规门禁 + `@atlaswork` 正式包清洁安装核 CE-01～07 + 直验三层形 + 双端验收 → 既有发布流程。

## 五、禁开放（合流稿 §三 + CE0 §四逐字 + Web 补行）

- 执行绑定承诺（**本契约签署并 CE2 落地前**）、执行恢复/跨进程查询承诺、auto/bypass 无通道计划审阅承诺、重启后计划重审承诺（X2）。
- 零改承诺：CLI delete/claim/start/assign 命令面（缺席 4）、执行状态↔task status 自动联动（缺席 6）、web-contract task 暴露（缺席 7）。
- **W-0142 写面≠执行绑定承诺**（Web 侧补行）；**CE0/CE1 文档通过不等于执行能力通过**（SDD 原文）。

## 六、流序

Atlas-reveiw 审 → 引擎腿实施（Main）→ gate → 引擎版发布 → 宿主腿实施（atlasweb-main）→ carrier pin bump → 双端验收 → 回执（CE-01～07 销项表）。

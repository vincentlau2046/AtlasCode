# CE1 评审稿 · 任务执行绑定最小协议（提案——字段均为待评审，零落码）

- 地位：**双端评审传阅件**（AtlasWeb lane + AtlasCode lane）；两端评审签字前不授权 CE2 动运行时（task-execution SDD 流序）。
- 消费：CE0 回执 `docs/2026-12-23-web01x-ce0-receipt.md` @7c2d9411（0.1.168 发布件实证：五问三不满足/隔离双向实证/turn_id 缺席/缺席能力清单八项）。
- 起草：atlas-mainline-f4（2026-12-23）。
- **F4 裁定折入（2026-12-23，msg 采认链）**：turn_id = **案 A（宿主生成回带）**终裁——launch request 本含 execution_id = 宿主命名空间自洽、宿主预派 id 为既定 pattern（--session-id 预派/R2-HIGH 判例）、零引擎侧计数器状态；**引擎侧 = uuid 形校验拒非形（fail-closed）**。绑定即认领（claimTask 语义复用 + teammate 域互斥）采认入稿。**路由 = 契约卡流（CE2 前置）**：提案稿 → Web 侧共审（atlasweb-main 已派）→ 双侧签 → 轻量工单（新 wire/CLI 契约 = 双签流不豁免）→ CE2 运行时实现。

## 一、三面能力差异表（CE0 实证基座）

| 维度 | TUI（交互） | Headless（-p / CLI） | Web（宿主 carrier） |
|---|---|---|---|
| 任务列表工具 | 引擎 TaskCreate/Get/List/Update **缺省 on**（isTodoV2Enabled2 交互支） | 同工具**缺省 off**（ATLAS_ENABLE_TASKS=1 才开） | 契约零 task 暴露（web-contract tokens=0） |
| CLI 命令面 | 同左 | `tasks list/create/update/snapshot` 四命令（0.1.168 实读签名） | 经宿主进程代调 |
| 店面 | 引擎=会话内存（零磁盘） | CLI 店=`$CONFIG/tasks/{列键}/`（proper-lockfile 持久）+ 引擎内存店，**两面互不可见（双向实证）** | 经 Headless 代调可达 CLI 店 |
| 执行绑定 | teammate runner 自取（tryClaimNextTask） | **无**（零 task→execution 绑定参数） | **无** |
| Plan 审阅 | 交互审批面 | default+通道=人工审阅全形；auto/bypass+通道=计划回路开形（0.1.169）；无通道=deny | 同 Headless（CP0 判据在档） |
| 稳定 ID | — | stream-json：session_id + per-message uuid + timestamp；**turn_id/execution_id/sequence 零出现** | session.model 消费面已役（0.1.39） |
| 事件面 | — | `--task-snapshot-version` 旗标（须 stream-json + session-private task list）；缺省空转形 | 经旗标协商可达 |

## 二、执行绑定契约提案（`task_execution_version=1`，全部字段待评审）

**总形**：在现有 Headless stream-json 上显式协商，**禁第二套任务调度器**（SDD 红线）。argv 具体名由 CE2 对照 parser 后冻结。

**启动请求（宿主→引擎）**：
```json
{ "v": 1,
  "execution_id": "<宿主生成>",
  "project": { "cwd_realpath": "<宿主保证 realpath——CT0 发现 1 前置>" },
  "task": { "task_id": "<项目列任务>", "expected_revision": <n> } }
```
- 绑定语义提案：启动即按 CLI 写面同族 CAS（expected_revision）绑定任务 = **绑定即认领**（owner 置为执行身份；fail-closed `already_claimed` 复用现役 `claimTask` 语义——与 teammate `findAvailableTask` 的 owner 跳过天然互斥，零引擎改动即两域不撞）。
- 宿主指定启动 = Q1 缺席面的补齐；**禁 prompt 标题充当绑定**（SDD 红线承接）。

**turn_id（CE0 Q5 触发条款）**：引擎无稳定回合 ID 已实证。**已裁 = 案 A（F4 终裁 2026-12-23）**：宿主生成 turn_id 随每请求传入，引擎回执逐字回带；引擎侧对传入 id 做 uuid 形校验、拒非形 fail-closed（零引擎计数器状态）。~~案 B（引擎侧计数器）~~ 落选归档。`sequence`：同一 execution 内单调递增，重连按游标去重（SDD 形承接）。

**事件投影（stream-json 增族，待 CE2 冻结 schema）**：`task_execution` 事件族 `{v:1, execution_id, turn_id, sequence, status, ts}`；终态回执 `{execution_id, task_id, final_status, revision_after}`。

**跨进程查询面（Q2 补齐提案）**：执行记录落盘 `$CONFIG/tasks/{列键}/executions/{execution_id}.json`（寿命=登记项，候裁决 §四-3）；查询=读记录 + CLI list 现役形。

**与现役域关系**：teammate runner `tryClaimNextTask` 原域不动；`--task-execution-version` 与 `--task-snapshot-version` 关系候裁决（§四-4）。

## 三、Web 可交付 vs 禁开放分界（照 CE0 §四逐字承接）

- 可交付：tasks list/create/update 项目列契约 + snapshot 桥面（旗标判据）+ Plan default 全形 + realpath cwd 规避注记。
- 禁开放：执行绑定承诺（本契约**签署并 CE2 落地前**）、执行恢复/跨进程查询承诺、auto/bypass 无通道计划审阅承诺、重启后计划重审承诺（X2）。

## 四、待两端裁决清单（合流终裁 2026-12-23——F4 六项 + atlasweb-main 四点意见合流，Code lane countersign 折入）

1. turn_id 生成方：**已裁 = 案 A**（宿主生成回带，引擎 uuid 形校验 fail-closed）——F4 终裁 + 双侧核认，闭。
2. owner 语义：**已裁 = execution_id**（采认 Web：Q2 跨进程查询面按 execution_id 机器可关联；agent 标识语义弱且与 teammate 域互斥判定无涉——现役 claimTask owner 任意非空串即互斥，owner=execution_id 天然兼容）。
3. 执行记录寿命：**已裁 = 落盘登记**（采认 Web：CE0 Q2 五缺席含持久化——内存态进程终即灭不可跨进程查；CE2 增引擎持久化面；寿命/清理 CE2 冻结，宿主 UI 不承诺历史无限期）。
4. 旗标形制：**已裁 = 并设**——`--task-execution-version`（写/绑定语义）vs `--task-snapshot-version`（读/桥面语义）分立（D1 双义分立同形理据，W-P40-6 先例）。
5. cwd_realpath 宿主保证：**已裁 = 采认**（W42b resolveDir 已役；CT2 过渡条款宿主侧消化零候；CT2 引擎本体修另行排队不变）。
6. execution 记录入 snapshot 桥面：**已裁 = 零增列**（清单面/执行记录查询面分立，D1 禁混族同形；查询走 executions 记录面）。

**契约卡两钉（Web 侧建议采认，CE2 冻结面）**：
- (a) **三元组逐字校验**：execution_id↔task_id↔turn_id 宿主事件投影 + 引擎回带逐字核对，mismatch fail-closed 拒面。
- (b) **409 conflict → launch 失败显文**：CAS 并发烧 = 正常路径非异常（与 CLI 写面 `revision_conflict` 枚举同族）。

## 五、后续流序

**契约卡流（双签合流形）**：本稿（countersign 讹）→ F4 出轻量契约卡 → Atlas-reveiw 审 → CE2 落码（CE0 缺席能力 1/2/3 为 CE2 范围；4/6/7 零改承诺）→ 定向单测 + 真实 CLI + 仓规门禁 → @atlaswork 正式包清洁安装核 CE-01～07。**CE0/CE1 文档通过不等于执行能力通过**（SDD 原文）。
**分界认领**：照 CE0 §四 + CE1 §三逐字，含 Web 侧补行「W-0142 写面≠执行绑定承诺」。

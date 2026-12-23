# CE · 项目任务执行绑定契约 SDD

[总入口](2026-12-23-web-01x-index.md) · 评审提案 · 供 AtlasWeb W45 消费。本文只冻结工作分解，不表示下列参数、事件或命令已经存在。CE0 先核查正式件，CE1 经两端评审签字后才允许 CE2 修改运行时。当前正式基线为 0.1.168，CP0 的实测限制见 [Plan 回执](2026-12-23-web01x-cp0-receipt.md)。

## 要闭合的用户路径

```text
创建项目任务 → 审阅并批准指定版本 Plan → 执行此任务
→ 用 execution_id 关联会话、回合、文件与测试证据
→ 分别核对执行结果和验收结果 → 用户决定任务状态
```

现有 `atlas tasks` 是项目清单接口。会话内 TaskCreate / TaskUpdate 默认按环境、team 或 session 解析任务列，不能假定它读写项目清单。`turnId` 是 Web 宿主回合身份，`operation_id` 只标识一次审批操作，都不能替代本次引入的 `execution_id`。

## CE0 · 正式件与旧接口核查，先行且无运行时改动

使用独立 HOME、配置根、临时 Git 仓和合成凭证。对正式 CLI 跑一项有两个前置的项目任务，分别完成普通启动、已批准 Plan 启动、双次提交、断线和取消。记录原始事件中的稳定 ID，但不把正文写入证据。

| 必答问题 | 通过证据 | 不满足时 |
|---|---|---|
| 能否由宿主指定项目清单中的一个任务启动，而不让模型自行选任务 | 公开 argv/stdin、真实事件和回读同时指向同一项目及任务 | 登记 CE1 启动接口，禁止用提示词中的任务标题充当绑定 |
| 启动后能否跨进程查询关联与结果 | 同一 `execution_id` 的启动回执、状态查询和终态 | 未查明持久寿命前只承诺进程存活期，不伪造恢复 |
| 会话任务与项目任务是否隔离 | 项目回读、会话清单和 git root 三方核对 | 发现串写即阻断，不能修改会话工具默认解析来绕开 |
| Plan 是否经用户审阅 | 完整正文、版本和人工决定回执 | CP0 已证明 Auto 分类器代批、Bypass 零审阅。两模式不能作为已批准依据 |
| 现有回合、审批、任务与文件证据如何关联 | 字段级映射及缺失项 | 没有时间、标题、退出码或相同数字的启发式关联 |

同时复验 CT0 的 symlink 别名问题。Web 未修复前只能使用宿主授权的 realpath cwd。这不是任务关联的长期解决方案。

## CE1 · 冻结最小协议，字段均为待评审提案

优先在现有 Headless stream-json 上显式协商 `task_execution_version=1`，不建立第二套任务调度器。具体 CLI 参数名由 CE0 对照 parser 后确定。以下给出语义和 JSON 投影，实施前须把实际 argv、stdin、stdout、退出码、schema 注册和旧端行为逐项写入冻结版。

### 启动请求

```json
{
  "v": 1,
  "execution_id": "01HOST_GENERATED_EXECUTION_ID",
  "project": {"cwd_realpath": "/tmp/example"},
  "task": {"task_id": "3", "expected_revision": 7},
  "session": {"session_id": "s1"},
  "plan": {"mode": "approved", "approval_id": "p1", "version": "<64位小写SHA-256>"},
  "permission_mode": "default"
}
```

`execution_id` 由宿主生成，推荐 UUID 或 ULID，在一次用户启动及其结果核实期间保持不变。它不是秘密，也不接受模型生成。浏览器不能传 cwd、环境、额外任务或任意 CLI 参数，宿主从已授权绑定重建完整请求。

首版一次执行只绑定一个项目任务，字段仍用 `task` 单数，避免隐含批量执行。未来批量能力另开协议版本。会话内后续消息不扩大任务范围。需要处理另一任务时创建新的 `execution_id`。

用户选择受控规划时，Plan 是必需前置，`plan.version` 必须仍匹配用户批准的完整正文。未选择 Plan 的普通任务执行使用显式 `plan:{mode:"not_requested"}`，仍可按当前权限模式运行。任何模式都不能把 Auto 或 Bypass 当作计划批准。CE1 冻结 `plan.mode=approved/not_requested` 的判别联合，两个分支的必填和禁填键须逐项列出。

### 启动与后续事件

启动只返回接受或失败，不返回任务完成。接受和每个相关事件的公共绑定建议如下。

```json
{
  "v": 1,
  "execution_id": "01HOST_GENERATED_EXECUTION_ID",
  "project": {"project_key": "<引擎稳定项目键>"},
  "task": {"task_id": "3", "revision": 7},
  "session_id": "s1",
  "turn_id": "t1",
  "state": "running",
  "sequence": 4
}
```

`turn_id` 首版必填，供 Web 映射已有 `turnId`。若 CE0 证明引擎没有稳定回合 ID，CE1 必须明确由谁生成并在进程边界如何传递，不能让 Web 自造后当成引擎事实。`sequence` 只在同一 execution 内单调递增，重连按游标去重。引擎若已有等价游标须复用。

执行状态闭集建议为 `accepted / running / waiting_user / succeeded / failed / cancelled / lost / outcome_unknown`。只有前四项由引擎正常发出。宿主失联时映射 `lost`，已发出启动但无法判断时映射 `outcome_unknown`，必须保留来源，不能伪装成引擎终态。

任务状态保持 `pending / in_progress / completed`。Plan 决定、工具结果、文件结果和测试验收各自独立。启动或 Agent 成功都不自动把项目任务置为 completed。是否自动置 in_progress 在 CE1 决定，默认建议只在启动接受后由宿主按已有带 revision 的任务写接口更新，失败时显示执行与任务状态不一致并允许回读，禁止重放执行。

### 查询与错误

查询只接受 `execution_id` 和宿主重建的项目授权上下文，返回最后权威状态、任务关联、已知 turn/session 和下一游标。进程退出后不支持查询时必须返回 `unsupported` 或 `execution_not_found` 的冻结类别，Web 显示历史不可恢复，不能重新启动。

启动前失败闭集建议为 `unsupported / invalid_request / scope_denied / task_not_found / revision_conflict / dependency_blocked / task_state_conflict / plan_required / stale_plan / plan_not_approved / mode_incompatible / execution_exists / unavailable`。启动后失败另用 `outcome_unknown / internal_error`。冻结时可合并，但不可让同名错误同时表示未启动和已经启动。

同一项目、会话和 `execution_id` 重试必须返回原绑定及当前状态。相同 ID 但任务、项目、会话、Plan 或权限不同，启动前拒绝 `execution_exists`，绝不能新建执行。不同 ID 才是另一次执行。重复按钮由 Web 先防抖，引擎仍须兜底。

## CE2 · 实现顺序与不可破坏的不变量

1. **先写失败测试。** 固化旧 CLI 样本、项目/会话隔离、重复启动、过期 revision、未完成依赖、未批准 Plan 和跨会话伪造。先做所有启动前拒绝，再做接受路径。
2. **复用既有执行链。** 在 `src/cli/parse.ts`、`src/cli/print.ts` 和现有事件出口定位一个可信绑定构造点。审批 stdin 继续只有一个读取者。不要修改 `approvalChannel` 的 `operation_id` 语义，也不要把宿主 `turnId` 全局改名。
3. **权威记录任务关联。** 执行上下文显式持有项目任务 ID 和项目键。模型可以使用会话任务工具，但不得借此改写项目绑定。项目任务的实际变更仍走带 revision 的公共写路径。
4. **落实幂等与断线。** 接受前重复不启动推理，接受后断线只查询或标未知。取消仅取消该 execution，取消不代表文件回滚、测试失败或任务完成。迟到事件不得结算另一次执行。
5. **最后接成功路径。** 权威终态必须带同一绑定。文件、测试和交付证据只有存在明确引用时才挂入执行。没有关联时保留独立列表，由后续专项补齐。

## CE3 · 兼容、正式包与退出条件

| ID | 场景 | 必须证明 |
|---|---|---|
| CE-01 | 空项目、有效任务、缺前置、已完成任务、revision 过期 | 仅合法任务可接受，所有失败在推理前，项目回读无意外变化 |
| CE-02 | 双击、同 ID 同体重试、同 ID 改任务、不同 ID 同任务 | 原执行至多一次，冲突拒绝，不同执行不误合并 |
| CE-03 | default 人工批准 Plan、Auto、Bypass、正文改变、未请求 Plan | 受控规划仅可执行当前人工批准版本，Auto/Bypass 不代批，正文变化重新审阅。未请求 Plan 的普通执行按权限策略运行，不伪造 Plan 状态 |
| CE-04 | 同项目两会话、同名项目、项目任务与会话任务同名、symlink | 不串项目、会话或清单，不靠标题关联 |
| CE-05 | 等待审批、拒绝、工具失败、取消、断线、进程死亡 | 执行、审批、任务和文件状态各自正确，未知不写成成功 |
| CE-06 | Agent 成功但测试失败，文件已变但执行失败 | 不自动验收或完成任务，不回滚用户文件 |
| CE-07 | 旧 Web + 新 Code、新 Web + 旧 Code、未协商新能力 | 旧参数和旧事件兼容，新 Web 隐藏动作并解释，不静默退回普通执行 |

先跑定向单测和真实 CLI，再按仓规跑完整门禁。发布独立补丁后用 @atlaswork 正式包清洁安装，核对 SRI、运行时版本和 CE-01～07。CE0/CE1 文档通过不等于执行能力通过。

## CE4 · 交给 AtlasWeb 实施组的最小回执

```text
CE 卡号 / 实施人 / 基线 SHA / 变更 SHA / 当前状态
实际正式包版本、SRI、CLI 路径与运行时版本
冻结的 argv、stdin、事件、查询、错误和退出码文档链接
execution_id ↔ project/task ↔ session/turn 的脱敏成功样本
重复、拒绝、取消、断线、结果未知的脱敏样本
任务、Plan、工具、文件、测试五类状态的更新责任方
旧版兼容结论 / Web 可开放动作 / 仍须关闭动作
测试命令、退出码、通过/跳过/失败数 / 证据位置 / 下一接收方
```

AtlasCode 组负责协议和引擎事实，AtlasWeb 组负责宿主映射与端到端体验，本协调 session 负责交叉复审。任一组发现接口缺口都先回 CE1，不在实施分支单方面改字段。

# W-ATLASWEB036 波系工单 · 四单（Task 修复×2 + 契约×2）@ 0.1.153/0.1.154

- 出单：atlas-mainline-f4 · 2026-12-19 · 状态：v1.2（**四单逐单审计全过零架构必改** + 冻结落钉 9 项折入 §6；用户双授权在档——四单按序放行实施）
- 需求锚：SDD v1.0 @6b05f777（tasks D1–D6 + approval D7–D9）+ PR #45 @d134c1ba + PR #46 @c6c2aedb + 入库单 v1.2 @089dd6f2 + 验收矩阵两份（tasks 28 项 / approval 21 项）
- 基线：SDD 自载主线 @089dd6f2 / 0.1.152 正式包双 org

## §0 版本计划（答用户：两 patch）

| 版本 | 波 | 理由 |
|---|---|---|
| **0.1.153** | W-TASKLIST-FIX-1 + W-BGTASK-1（同 PR #45 缺陷面） | 0.1.152 在役实崩（/tasklist）+ 落空承诺（TaskStop/TaskOutput）须先解，不候契约实施；SDD 自载「热修候选 0.1.153」 |
| **0.1.154** | W-APPROVALPREVIEW-1 + W-TASKSNAPSHOT-1（双 additive opt-in 契约） | 两新 wire 面互不依赖、共享 gate 直验成本、同版一起验收；风险隔离——契约问题不阻塞热修 |

拒单版（热修被契约工期拖住）拒四版（段 L×4 开销不成比例）。段 L 各版亲署照旧。

## §1 W-TASKLIST-FIX-1（D1 共享 Dialog 兼容修复，热修）

- 根因（审计定谳 + f4 实证）：`src/tui/components/design-system/Dialog.tsx:79` subtitle 外包 `<Text dimColor>`，FileTaskDialog.tsx:185 构造 `filterTabs=<Box>` 于 :220 传入 → Box-in-Text 每渲染必崩；:105 inputGuide 同形（Box 系 inputGuide 消费者同险）。
- 修形：共享 Dialog 纯文本保留 dimColor/斜体/间距，**布局节点置于 Text 外**；核查片段、复合组件、默认提示与自定义 inputGuide（勿只查顶层元素名）；**RED = 四任务依赖图复现 + 非 string subtitle/inputGuide 消费者清单 + 键盘行为回归**；独立修复不等快照协议。
- 验收：矩阵 tasks 族 C-区相关腿 + 0.1.152 RED → 候选 GREEN 同夹具。

## §2 W-BGTASK-1（D2 统一注册 + D3 退出回收，热修）

- 根因（实证）：bashTool.ts:151 模块级 `backgroundTasks` Map（:247 注册，子进程 detached+unref）↔ taskStopTool.ts:135 / taskOutputTool.ts:315 仅查 `appState.tasks`；coordinator registerTask（framework.ts:109，尾部 enqueue task_started:140）后台 Bash 支从不调用 → 后台 shell 只 spawn 不可停不可读；bashTool.ts:120 工具描述双承诺落空。
- 修形（D2）：**运行时任务注册表统一持有本会话 ID/进程句柄/输出/终态**；复用现有 stop/output 框架禁双表分头更新；仅本进程本会话作业；禁按外部 PID 停进程。
- 修形（D3）：成功启动且**注册可见后才返回 ID**，启动事件先于终态；覆盖立即退出/启动失败/登记失败（须回收已建子进程）/停止与自然退出竞争；TaskOutput 非阻塞读运行中输出、终态本进程可查询；停止幂等终态仅一次；task_started 与终态按既有系统事件协议核实 strict consumer，**禁增 legacy 事件种**；headless 正常结束/取消/可捕获异常/终止信号均清理本次作业及派生进程（先有界等待再强制回收，释放句柄排空通知，清理失败可观测）；不可捕获强杀不承诺进程内清理；未结束作业不跨进程续跑，resume 不复活；发布说明显文。
- 核查：TUI 使用哪条 Bash 路径并保留原生命周期；双作业验收保原 CLI 存活至第二作业自然结束 + CLI 提前退出腿。

## §3 W-APPROVALPREVIEW-1（D7+D8，契约 0.1.154）

- 现状锚：approvalChannel.ts:35 `DIGEST_VALUE_MAX_CHARS=200` slice 截取；print.ts:1633-1641 approved 即放行 / :1686-1695 拒绝记录原始输入 / :1936、:2374 permission_denials 回传；parse.ts:87 PERMISSION_MODES（permissionMode.ts **五值** default/acceptEdits/bypassPermissions/dontAsk/plan——附录「六值」不作扩展依据）。
- D7 完整性：kind 四类映射（command=Bash 及显式登记命令工具须最终完整命令含末参；file=Read/Edit/Write **变更内容无可核验方案前禁仅凭路径批写**；network=WebFetch/WebSearch 目标完整不可删关键地址；other=未登记 unavailable 禁批）；complete=逐字一致禁修剪规范化、LF 多行允许、终端控制/方向控制/不可安全显示拒绝、8192 UTF-8 字节超限 → truncated 且无 command；**state≠complete 不发正文片段禁批含伪造 approved**；reason 四值闭集；purpose ≤256 单行引擎强制脱敏 + UI 标「模型提供未经验证」+ 禁作授权依据；input_digest 仅从安全投影派生禁另截原文；临时展示终态/取消/过期/断线即清。
- D8 绑定与一次性：不可变待批记录（approval_id + 不透明 operationId + 会话 + 工具身份 + 参数 + 目标 + 权限上下文 + 生命周期）；响应 decision 闭集 **{approved,denied,expired}** 拒未知动词/额外规则字段/错会话/过期/重复（含忽略 Always 附带后仍批准之缝）；仅 complete 且当前 pending 可入批准路径；不新增竞争计时器（沿用既有超时权威）；旧 ID 不复活；执行前以实际工具/完整参数/会话/cwd 复核重用当前策略，变更即失效；最终检查与工具调用同一份已核实输入；真实工具调用计数证拒绝/过期/失效零执行、重复批准最多一次。
- permission_mode 回执：首次工具前 system subtype（requested/effective 与会话关联）；无显式请求 default；bypass 快捷参数按实际含义映射；**冻结组合矩阵**（permission-prompts none/restricted/会话恢复/显式模式）；运行中 effective 变更先重发再调工具；不可用模式副作用前拒绝不静默降级；bypass 仅本轮显式、恢复不继承；双 org 逐值实测 + 双解析器核对。
- 端到端数据边界：全出口追踪（assistant/tool_use/流式增量/approval_request/回显/permission_denials/reason/错误终态/stderr/遥测/证据/历史/导出/重连回放）禁原始命令或秘密旁路达浏览器/报告/调试日志；审计表标每出口引擎/宿主侧责任与过滤位置；未完成跨端验证不宣称全链脱敏；合成哨兵查分片拼接仅记命中。

## §4 W-TASKSNAPSHOT-1（D4+D5+D6，契约 0.1.154）

- D4 私有作用域：宿主先授权调用者/工作区/session；CLI 独立从受信会话记录核对 UUID/工作区/配置根/私有列归属（禁新进程 session/cwd 默认列/客户端传入 ID 拼路径作归属证明）；新会话独立空列、resume 延续、fork 空列禁共享写；tasks.ts:320 ATLAS_TASK_LIST_ID/teammate/team 优先级不照搬——显式共享/团队/未知/跨域/歧义统一 scope_denied；路径规范化冲突/symlink 越界不穿透；执行与查询共用判定、运行中不切共享域；未开启新选项保留 TodoWrite/ATLAS_ENABLE_TASKS/TUI 现行为；v1 无浏览器编辑/调度/删除/停止。
- D6 退出表（**覆盖草稿非零退出约定**）：成功 rc0+snapshot；**合法调用业务错误 rc0 + `{"schemaVersion":1,"error":…}` 五枚举同形**（invalid_request/scope_denied/unavailable/inconsistent/too_large——AtlasWeb 先判 error 再消费 tasks）；缺参/UUID 语法非法/未知版本 rc2 stdout 空；未预期内部 rc1 stdout 空 stderr 仅安全诊断。仅适用查询；执行仍沿 headless 终态协议。
- 接入：`atlas tasks snapshot --session-id <uuid> --json --schema-version 1`（普通启动和扩展装配前分发；零推理/hooks/工具/持久化/目录创建/锁文件/修复数据；stdout 恰一行 JSON）；`-p … --task-snapshot-version 1` opt-in 启四 Task 工具（未知版本/不安全域推理前拒，不回退 Todo）；task_snapshot 事件 = 每次提交成功后 + 最终 result 前各一次权威快照（删最后一项发空表；终局即使 revision 同也发）；查询与事件同一投影器；终局读取失败禁旧表/空表冒充，失败终态安全错误映射实施前冻结。
- D5 revision：**无键 SHA-256**（仅对公开脱敏投影；固定键序 UTF-8 JSON = schemaVersion/sessionId/mode/tasks，任务与依赖按 ID 稳定排序；排除 revision 自身/时间戳/隐藏字段；标准库 SHA-256；标识仅比较相等性，不作授权/写入凭证/版本先后依据；仅内部数据变化不改公开标识）——不用 fd 3。
- 4.2 提交边界：tasks.ts:552 listTasks 目录异常映射空表 + 坏记录过滤、blockTask 分步写两端、taskCreateTool.ts:155-166 落盘后 Hook 可能删回滚——审计须证所有写者（含 TUI）对同列提交边界可见：写端事务标记 + 单调代际，读端只读核对前后代际/进行中标记/文件一致性，变动有界重读；Hook 拒绝/失败回滚/双向依赖更新期间禁暴露中间态；**不得持不可重入锁运行外部 Hook**；未能证明一致返回错误（两次相同读取不足证已提交）；旧版写者及崩溃残留兼容限制显文。
- 投影：仅白名单字段；过滤内部记录；subject/可选 owner 脱敏（不安全 → 固定占位或省略可选项）；blockedBy 仅本列未完成可见依赖；悬空/跨域/不可安全投影/坏记录整读 inconsistent 不返回内部 ID；读取故障 unavailable；上限建议（1000 条/单标签 512B/快照 1MiB/原始读取总量）待审冻结。

## §5 信号面与流程

1. **逐单审计先行**：Atlas-reveiw 按 §1→§4 逐单审计（设计与审计可并行）；每单必改复核通过后 Main 方可实施该单；跨单共享发现随账。
2. 实施：Main TDD；Mac 端同步；热修波先记录 0.1.152 RED 再 GREEN；契约波补旧版不支持/无 flag 回归。
3. gate：每版判定单 + 双 counter + 发布件直验三层形 + SRI + CHANGELOG 破坏面显文（W-BGTASK-1 发布说明显文清理行为 + resume 不复活）。
4. 段 L：0.1.153、0.1.154 **用户亲键预授权**（2026-12-19「版本发布授权提前给」；授权非跳门——gate/直验三层形/SRI/双 org/CHANGELOG 照旧；超波系版本仍需新鲜亲署）。
5. Always = W-APPROVALRULES-1 另出 SDD（D9 独立立项；决策动词闭集已由 D8 钉死防缝）。

## §6 审计冻结落钉（Atlas-reveiw 四单全过；a–j 九项，各单开工前就位冻结 schema）

- **a）运行中输出驻留上限**（W-BGTASK）：注册表持有输出无界增长面——上限/轮转 + 截断可观测，冻结 schema 落数。
- **b）detached+unref 句柄持有形**（W-BGTASK）：回收须注册表持 pid/句柄，unref ≠ 失管，实现显文。
- **c）v1 Edit/Write 恒非 complete**（W-APPROVALPREVIEW）：v1 preview wire 无内容字段（仅 command?/target?）→ Edit/Write 事实不可批（state 非 complete，reason=unknown 或 sensitive），Read 可 complete；写操作可批化须 wire 内容扩展先报审，禁实现层自开旁路。
- **d）purpose ≤256 UTF-8 字节单行**（W-APPROVALPREVIEW）：引擎强制，冻结落数。
- **e）tool_use/流式增量出口归类**（W-APPROVALPREVIEW）：会话流 tool_use input 渲染 = 安全投影（非 raw），职责表逐出口标引擎/宿主侧责任（P09 哨兵腿可判）。
- **f）结构化字段保留类型 = 安全投影或空对象**（W-APPROVALPREVIEW）：approval_request 例 input_digest:{} 即此形。
- **g）ID 排序语义**（W-TASKSNAPSHOT）：数字感知或零垫形冻结（字典序 1,10,2 陷阱，跨实现稳定）。
- **h）写者清点单冻结件**（W-TASKSNAPSHOT）：对同列提交边界可见义务前提——engine tools + coordinator 全清点（镜像 provider-settings 53 文件纪律）。
- **i）私有列绑定推导形冻结**（W-TASKSNAPSHOT）：会话记录新增字段 vs f(session_id) 派生——D4 隐含前者，显文。
- **j）按错误类宿主重试指引 + 终局读取失败事件流安全错误映射**（W-TASKSNAPSHOT）：too_large/inconsistent 确定性禁重试、unavailable 可有界重试；终局失败映射实施前冻结。

**0.1.153 CHANGELOG 破坏面补一行**：后台 Bash 开始发 task_started/终态事件（既有事件种、新增触发域），strict consumer 须容忍。

# W-ATLASWEB036 gate 判定单 r-20261220-watlasweb036-gate

- 波：四单（① W-TASKLIST-FIX-1 ② W-BGTASK-1 → 0.1.153 热修；③ W-APPROVALPREVIEW-1 ④ W-TASKSNAPSHOT-1 → 0.1.154 契约）
- 基线：origin/master @f507beef｜worktree `AtlasCode/worktrees/watlasweb036` @8cb11e8f+（7 提交：56f35043 / 5156fc85 / fe6a6ae5 / 238c2975 / 236d0f79 / 5cc64693 / 8cb11e8f）
- 工单：入库单 v1.2 @089dd6f2 + SDD tasks/approval v1.0 @6b05f777 + 验收矩阵两份（tasks 28 / approval 21）
- 授权：段 L 预授权在档（gate 照旧，逐单免回呈）

## 一、四件套实跑（2026-12-20，worktree @8cb11e8f）

| 项 | 命令 | 结果 |
|---|---|---|
| tsc | `npx tsc --noEmit` | **0 错** |
| lint | `npx eslint`（全触面文件 + eslint.config.mjs） | **0 错 0 警** |
| test | `bun test --isolate tests/unit/`（443 文件 / 5788 测试） | **5784 pass / 4 fail**——4 fail 恰 = 既有基线红（colorize-d4 ×3 FORCE_COLOR 族 + literal-inventory ③ envPrefixLiteral），零新增红；runProbeStdio 历史 1 flaky 两轮复跑均未复现 |
| build | `bun run build` | **exit 0**（3958 modules，cli.js 18.40 MB） |

基线对账：f507beef 处同 4 红为已知（本波零触碰）；0.1.152 RED 复跑见 ①（git stash 修形 → 2 腿复现 `<Box> can't be nested inside <Text>` reconciler.ts:321 → stash pop GREEN）。

## 二、矩阵覆盖映射（tasks 28 项）

| 编号 | 覆盖 | 证据 |
|---|---|---|
| F01 | ✅ 单测 | tests/unit/dialog-subtitle-node.test.ts（Box-in-Text 崩复现 + FileTaskDialog 四任务依赖图腿，pollUntil 轮询）|
| F02 | ✅ 单测 | 同上（键盘行为零触碰核 + taskstore 既有测试绿）；窄终端布局腿候 gate PTY |
| F03 | ✅ 单测 | isTextSafeNode 递归判定单测（string/number/Text/fragment/数组/Box 系/未知复合五腿）|
| F04 | ⏳ gate | 双平台安装重跑 = 发布面（段 L 后生产 lane）|
| B01 | ✅ 单测 | bgtask-registry.test.ts started-before-return 腿（fake spawner，注册可见才返回 ID）|
| B02 | ✅ 单测 | stop 腿（进程消失 + 第二作业不受扰）；真进程双作业 CLI 存活腿 ⏳ gate 探针 |
| B03 | ✅ 单测 | 事件序腿（started 先于唯一终态 + 停止幂等）|
| B04 | ✅ 单测 | spawn error/立即退出/终态恰一次/登记失败回收腿 |
| B05 | ✅ 单测 | session 界腿（resolve 仅本会话；外会话 not_found）|
| B06 | ◐ 部分 | registerCleanup 有界等待→SIGKILL 链单测（SIGTERM→2s→SIGKILL 落钉 b）；**进程树派生进程回收真进程腿 ⏳ gate**（unit 零真进程纪律）|
| B07 | ◐ 部分 | resume 不复活 = registry 会话内生命周期（未结作业不跨进程，显文待 CHANGELOG）；TUI 车道核查已做（LLM run_in_background 与 headless 同走 engine bashTool 车道）；TUI 对照腿 ⏳ gate |
| B08 | ⏳ gate | 双 org 安装版验证 = 发布面 |
| S01 | ✅ 单测 | task-snapshot.test.ts 空列腿（ENOENT → 空表；零目录创建/零持久化 = 纯只读实现）|
| S02 | ◐ 部分 | 私有列派生 f(session_id) 单测（两会话不同列 = 派生隔离）；resume 延续双腿 ⏳ gate |
| S03 | ◐ 部分 | fork 空列 = 新 session 派生新列（同形）；fork 专项双腿 ⏳ gate |
| S04 | ✅ 单测 | 受信记录核对 4 腿（缺席 scope_denied 不披露列内容/跨工作区扫到/ENOTDIR unavailable/核对先于列读 fail-closed）|
| S05 | ✅ 单测 | scope_denied 统一拒绝（getTaskListId 优先级链不照搬 = 派生形冻结）+ 执行面 hasUnsafeTaskDomain 推理前拒（print.ts exit 2）；symlink 越界审计 ⏳ gate 抽核 |
| S06 | ✅ 单测 | 未开启选项零行为变更（isTodoV2Enabled 基线腿）+ v1 四工具启用腿 + 未知版本推理前失败（print 校验段 rc2 形）|
| S07 | ◐ 部分 | Hook 回滚窗显文（docs/task-snapshot-writers.md §3-3，回滚前短命任务可见 = 记录真实列态）；事务标记+代际 = v1 显文限制候 f4 采认；S07 专项并发腿 ⏳ gate |
| S08 | ◐ 部分 | blockTask 分步写中间态容忍显文（writers.md §3-2，非对称不报 inconsistent、悬空才报）；写入中断注入腿 ⏳ gate |
| S09 | ✅ 单测 | 已完成依赖过滤/悬空 inconsistent/坏 JSON inconsistent/ENOTDIR unavailable 四腿 |
| S10 | ✅ 单测 | task-snapshot-events.test.ts（提交后/删末空表/终局 revision 同也发/终局 error 禁冒充/事件先于 result = drain 站点① result 前）|
| S11 | ✅ 单测 | revision 恒等/直核/隐藏字段不改标识/公开字段变则变（同投影器单源 engine/tasks/snapshot.ts）|
| S12 | ✅ 单测 | 脱敏腿（[unsafe] 占位）+ 白名单投影（description/metadata 不出）|
| S13 | ✅ 单测 | rc0 同形（result + error 五枚举闭集）单行 JSON |
| S14 | ✅ 单测 | 参数面 rc2 四支 + 内部 rc1 stderr 仅类名（taskSnapshotCli 显式判别）|
| S15 | ◐ 部分 | 上限常量在码（1000/512B/1MiB too_large 面）**待 f4 采认冻结**；边界专项腿 ⏳ gate |
| S16 | ⏳ gate | 正式安装版 + Web 刷新 = 发布面 |

## 三、矩阵覆盖映射（approval 21 项）

| 编号 | 覆盖 | 证据 |
|---|---|---|
| P01 | ✅ 单测 | cli-approval-channel.test.ts：v2 digest 契约（逐字一致禁修剪；旧 200 截形已裁除）|
| P02 | ✅ 单测 | DIGEST_COMPLETE_MAX_BYTES=8192 边界（truncated 无正文）|
| P03 | ✅ 单测 | LF 多行允许 + description 逐字（DIGEST_KEYS 键序）|
| P04 | ✅ 单测 | UNSAFE_DISPLAY_RE（终端控制/方向控制 U+202A-202E/U+2066-2069/U+200E/200F/U+00AD → 非 complete）|
| P05 | ✅ 单测 | fail-closed 通用门（`approved && state!=='complete'` → deny；安全审查加固腿 truncated/unavailable 均拒）|
| P06 | ✅ 单测 | per-tool 投影（file 系 Edit/Write/NotebookEdit 恒非 complete——变更内容无可核验方案禁仅凭路径批写）|
| P07 | ✅ 单测 | WebFetch→url / WebSearch→query 必需投影 + other→unavailable 禁批 |
| P08 | ✅ 单测 | sanitizePurpose（≤256 UTF-8 单行/控制字符空格替换/`\x1b` 腿）+ reason 四值闭集 |
| P09/P10 | ◐ 部分 | 引擎侧投影单源（isSafeDisplayValue 共享）；**全出口旁路扫描表 ⏳ gate**（工单端到端数据边界审计项）|
| P11 | ✅ 单测 | 未知版本推理前失败（print 校验段模式同构）；旧消费方零新增字段（wire v2 opt-in 加性）|
| P12 | ✅ 单测 | decision 闭集 {approved,denied,expired} + 非 complete deny + 重复/过期拒（D8 五腿）|
| P13 | ✅ 单测 | 错会话拒/额外字段拒/一次性（allowedKeys 锁面）|
| P14 | ◐ 部分 | operation_id 不透明绑定（会话+工具+参数）复核面在码；变更即失效专项腿 ⏳ gate |
| P15 | ✅ 单测 | 分类器拦截支 deny→ask 既有链 + 硬拒绝零执行（既有 P0 封口链）|
| P16 | ⏳ gate | 五运行时模式逐值 = 双 org 实测面（工单显文：双 org 逐值实测 + 双解析器核对）|
| P17 | ✅ 单测 | permission_mode 回执契约钉（print.ts 首调用守卫 + system subtype requested/effective）|
| P18 | ◐ 部分 | 回执单发守卫在码；运行中切换先重发专项腿 ⏳ gate |
| P19 | ✅ 单测 | 未知动词/always 附带/规则字段拒（D8 extra-fields 腿——D9 Always 独立立项未实施，P0 无 Always 面 = 天然满足）|
| P20 | ✅ 静态 | P0 无 Always UI/规则写入面（独立立项未开工）|
| P21 | ⏳ gate | 双平台正式包 + 联用 = 发布面 |

## 四、gate 面汇总（候 e2e gate / 生产 lane，不阻塞落码判定）

1. 双平台安装重跑族：F04 / B08 / S16 / P16 / P21。
2. 真进程探针族：B02 双作业 CLI 存活 / B06 进程树回收 / B07 TUI 对照（unit 零真进程纪律的既定边界）。
3. 并发/注入专项：S07 Hook 回滚并发 / S08 写入中断 / P14 变更失效 / P18 运行中重发。
4. 端到端数据边界出口扫描表（P09/P10）。
5. 待 f4 采认：上限建议值冻结（1000/512B/1MiB）；blockTask 中间态容忍 + Hook 回滚窗作 v1 显文限制（docs/task-snapshot-writers.md §4）。

## 五、版本波待办（段 L 前置）

CHANGELOG（0.1.153 三破坏面显文：清理行为 + resume 不复活 + 后台 Bash task_started/终态 strict consumer 容忍；0.1.154：approval wire v2 + permission_mode + tasks snapshot）→ bump → 每版 gate 判定单回填实测列 → 双 counter → 发布件直验三层形 → SRI → 段 L（预授权在档）。

## 六、f4 采认（2026-12-20）

**采认：PASS，gate 闭。双版段 L 放行（预授权在档）。** f4 独立核证（自跑）：

| 项 | f4 实证 |
|---|---|
| 提交账 | 8 commits（56f35043…d7d09a04）29 files +2566 −113；版面拆分：0.1.153 = ①②（56f35043/5156fc85）、0.1.154 = ③④+判定单（fe6a6ae5…d7d09a04） |
| tsc / lint / build | 0 错 / 3 既有基线 / rc 0（4a70d525…）✓ |
| test | worktree 5784 pass / 4 fail 恰基线集（3 SGR + literal③；master@f507beef 同形——0.1.152 已修 workspace 族）→ **0 新红** ✓ |
| help Δ | **Δ=0**（tasks snapshot bin 壳早分发——判定单缺载预注册腿，f4 补跑确证）✓ |
| 实包腿 | tasks snapshot 缺参/坏版本/坏 UUID 均 rc 2 stdout 恒空（D6 参数层 fail-closed 活体）✓ |
| 红线抽核 | approvalChannel.ts:300 `approved && state!=='complete'` → deny（D8 fail-closed 在码）✓；taskSnapshot.ts scope_denied 优先级链不照搬显文 ✓ |
| 判定单位置 | 实落 docs/2026-12-20-watlasweb036-gate.md——本次采认移位 user-e2e/reports/r-20261220-watlasweb036-gate.md 合三件分置约定 |

**两项采认裁定**：
1. **上限值冻结**：TASK_SNAPSHOT_MAX_TASKS=1000 / MAX_SUBJECT_BYTES=512 / MAX_BYTES=1MiB——与 SDD §4.2 建议值一致，冻结（S15 → ✅）。
2. **v1 显文限制采认**：blockTask 中间态容忍（非对称=合法形、悬空才 inconsistent）+ Hook 回滚窗记录（短命任务=真实列态）——达成 SDD「未能证明一致时返回错误」意图（fail-visible 无误导数据）；**条件 = 写端事务标记 + 单调代际记为后续波候选义务**（writers.md 为冻结显文，改写路径须同步，fail-visible 纪律同字面清单制）。

gate 面五族（双平台安装/真进程探针/并发注入/出口扫描/⑪ 残腿）= 段 L 后生产 lane 域，不阻塞双版发布判定。

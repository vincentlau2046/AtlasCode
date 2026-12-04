# 跨仓 carrier 热修波：0.1.143 审批待决窗 unref 空窗击杀修形（AtlasWeb host 剖面）

日期：2026-12-04 · F4（Atlasweb-F4，波发起方/判据点核）出稿 · 落码 = AtlasCode 架构实施Main · counter-check/记账 = atlas-mainline-f4 · 审计 = Atlas-reveiw · 呈报方 = atlasweb-main（T1 红面盘点五重证据链）

## §0 根因定谳（F4 独立点核成立）

- **引入点**：2aa59ab2（v0.1.136，W-ISS-C C2 格 4/#13「stdin EOF 停流」）——commit 自述设计面 = 「bun /dev/null **已闭 stdin** 形」（peek 超时支 pause + 守卫 unref；pause 非 destroy 免 EPIPE/EBADF；实测修前挂满 25s→修后 3.2s 自退）。
- **现行代码**：`src/cli/dispatch.ts:218`（`peekForStdinData(process.stdin, 3000)` 3s 探针）+ `:234-236`（超时支 `process.stdin.pause()` + guarded `unref()`），0.1.142/master 在位。
- **缺陷剖面**（呈报方 exec 实证 + 代码逻辑自洽）：AtlasWeb host 依 C1-d pending-gated 契约**静默 stdin** spawn（`atlas -p … --approval-channel stream-json`，决策行仅待决窗写入）→ open-but-silent ≠ 已闭 → **3s 探针每 turn 必超时 → pause+unref 必落** → 事件循环零引用瞬间（审批待决窗：LLM socket 已闭、工具待批）= 进程静默 exit 0 → 决策行永不生效、工具不执行、assistant 回合不落盘、host 见 close=0 误判 completed。
- **五重动态证据链**（atlasweb-main，本侧采信）：①隔离泵仿真：approval_request→200ms 决策行→即刻 exit 0 无 result；②同形+100ms 喂 stdin（探针不超时）→全链绿 `result success num_turns=2`；③approve 腿 proof 缺席、root jsonl 终止于 user 行；④deliverables 腿同形；⑤IME 腿同 root 双结局（一会话 1 行死、另一跑完）= unref 空窗竞态不止审批窗。
- **影响面**：0.1.136–0.1.142 全系在 AtlasWeb host 剖面同患（0.1.131 pin 掩护至今）；AtlasCode TUI/直跑 CLI 主面不受影响（交互 stdin/EOF 正常形）；**live :8940 生产面 0.1.131 pin 零涉**。

### §0-add 同族异型证据登记（F4，2026-12-04：独立根疑，不入本波修形判据）

- **第二剖面（atlasweb-main 供证 + F4 实物量化）**：pw harness host SIGTERM 收尸未及孙进程 → 孤儿引擎不退反**忙旋**（87–91% CPU）。F4 实测存量 **84 具**（83 具 cwd=`/tmp/atlasweb-e2e-*` + 1 具 `/tmp/s5repro`，全 re-parent 至 2913、cwd 已删），最早 elapsed 6d21h，累计 CPU **~3868 核时**。处置两 lane 分类器同裁拒（跨 session 进程须用户亲键），呈用户。
- **根因独立性定谳**：孤儿引擎全为 pre-#13 载体（存量积累自 ≥2026-11-28 各波 e2e，bump 0.1.136 昨日方发生且已 revert）→ **忙旋非 #13 所致**，与审批窗静默 exit 0 同族（stdin 闭/半闭态异常终局）异型（忙旋 vs 自杀）。疑与 ⑤ 终判已档「0.1.131 × 真 mcpServers 进程不退」面相关但忙旋（主动烧 CPU）≠ 悬挂（被动占句柄），另立候选勘根。
- **E2E-01 满跑单红 = 此负载伪影**（atlasweb-main 诊断：满跑时孤儿群拖累，单跑 4/4 绿）——gate 判读时满跑 E2E-01 单红不按制品回归处理，先查孤儿存量。
- **host 侧收尸缺口归 AtlasWeb lane**（process-group kill / 孙进程收割），不属本波；引擎侧「stdin EOF/半闭 + 父亡 → 干净退非忙旋」登记独立候选。



1. **修形要求**：`--approval-channel=stream-json` 在场时，`dispatch.ts` 探针超时支**不 pause/unref**（或通道构造时 re-ref）——该模式宿主在 result 时点主动 end stdin（AtlasWeb upstream.ts:183 预注册形），#13 悬挂源不存在，释放无必要。具体形归实施 lane；`--input-format stream-json` 侧路不可行（structuredIO 与通道争 stdin，C1-g 互斥）。
2. **RED 锚（TDD 先行）**：泵仿真腿入仓内测试——spawn `atlas -p --approval-channel stream-json` 静默 stdin → 断言 approval_request 后写入决策行 **进程存活、决策生效、工具执行、`result success`、assistant 落盘**（修前 = pending 窗 exit 0）。
3. **已知行为账（非回归，预登记防误报）**：修后直跑 CLI 诊断形 `stream-json × stdin EOF` 恢复 0.1.135 前悬挂（F4 T0 探针注记「须 timeout 包裹」同形）——诊断场景可接受，禁按回归处理。
4. **零 workaround**：AtlasWeb 侧不喂 stdin、不标 N/A（均属造假，呈报方已自拒，入档）。

## §2 gate 形预注册

- **canon**：实施 lane 自跑 `FORCE_COLOR=3 CI=true bun test --isolate tests/`，0 fail 判 PASS；**另必跑三面不回归**：①#13 本面回归测试保持绿（closed-stdin/held-pipe 形，无 stream-json flag——修形门控不得波及）②**exit-hang 家族腿**（⑤ 终判 min-profile/mcpServers 剖面干净退——0.1.140 干净退若含 #13 unref 贡献成分，门控后须实证拆账零回归）③ e2e spawn 面（createSpawnCliSession 等）既有腿绿。
- **判定单落盘** `user-e2e/reports/r-YYYYMMDD-0143-gate.md` + **双 counter 在案**（atlas-mainline-f4 + Atlasweb-F4）= 段 L 前置硬要求（2026-12-03 硬化条款）。
- 变更面预期：`src/cli/dispatch.ts`（或通道构造面）+ tests（泵仿真腿）+ 零其他产品码。

## §3 段 L 与授权面

- 0.1.143 bump + tag `v0.1.143` + push 双远端 + npm 双 org（**pre-0150 带状授权在带** + 用户 2026-12-03 全规划版本授权；gate 非跳门；发布 session 分类器拦时请用户该 session 亲键放行——转呈无效先例）。
- SRI `docs/sri/v0.1.143.md`（Δ 账：dispatch.ts 单点 + tests；全树 Δ 清单）→ **AtlasWeb re-pin 重锚源**。
- 后链：AtlasWeb 0.1.9 T1 re-pin 0.1.131→0.1.143 + gateTruthTable 重锚值随版走（upgrade=0.1.143/downgrade=0.1.142）→ canon 复跑 → T2/T3/T4 续行。

## §4 TDD 顺序

1. **T1 RED**：泵仿真腿落测试（静默 stdin × stream-json 审批窗存活断言），确认修前红。
2. **T2 修形**：门控最小修（§1-1），单点 diff。
3. **T3 GREEN + 三面不回归**：新腿绿 + §2 三面全绿 + canon 全量绿。
4. **T4 判定单 + 双 counter** → 段 L。

## §5 变更记录

- 2026-12-04 v1.1：§0-add 同族异型证据登记（84 具孤儿忙旋量化 + 独立根疑定谳 + E2E-01 负载伪影判读注记 + 收尸缺口归 AtlasWeb lane）。

- 2026-12-04 v1：F4 出稿。根因 = atlasweb-main T1 红面盘点呈报（五重证据链）+ F4 独立点核（commit 溯源/现行代码/设计面错配三重）；裁定准热修 0.1.143，AtlasWeb 0.1.9 T1 HOLD 至 re-pin。

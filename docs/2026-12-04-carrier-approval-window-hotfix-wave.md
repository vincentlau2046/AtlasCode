# 跨仓 carrier 热修波：0.1.143 审批待决窗 unref 空窗击杀修形（AtlasWeb host 剖面）

日期：2026-12-04 · F4（Atlasweb-F4，波发起方/判据点核）出稿 · 落码 = AtlasCode 架构实施Main · counter-check/记账 = atlas-mainline-f4 · 审计 = Atlas-reveiw · 呈报方 = atlasweb-main（T1 红面盘点五重证据链）

## §0 根因定谳（F4 独立点核成立）

- **引入点**：2aa59ab2（v0.1.136，W-ISS-C C2 格 4/#13「stdin EOF 停流」）——commit 自述设计面 = 「bun /dev/null **已闭 stdin** 形」（peek 超时支 pause + 守卫 unref；pause 非 destroy 免 EPIPE/EBADF；实测修前挂满 25s→修后 3.2s 自退）。
- **现行代码**：`src/cli/dispatch.ts:218`（`peekForStdinData(process.stdin, 3000)` 3s 探针）+ `:234-236`（超时支 `process.stdin.pause()` + guarded `unref()`），0.1.142/master 在位。
- **缺陷剖面**（呈报方 exec 实证 + 代码逻辑自洽；v1.2 措辞勘正 per Atlas-reveiw 注记 2）：AtlasWeb host 依 C1-d pending-gated 契约**静默 stdin** spawn（`atlas -p … --approval-channel stream-json`，决策行仅待决窗写入）→ open-but-silent ≠ 已闭 → **3s 探针每进程一次必超时（getInputPrompt 系 parse.ts:445 启动期一次，非每 turn）→ off+pause+unref 必落** → 句柄此后不再锚环；审批待决窗（LLM socket 已闭、工具待批、approvalChannel.ts:113 拉式 `await next()` 挂起）= 事件循环零引用显影点 → 进程静默 exit 0 → 决策行永不生效、工具不执行、assistant 回合不落盘、host 见 close=0 误判 completed。
- **五重动态证据链**（atlasweb-main，本侧采信）：①隔离泵仿真：approval_request→200ms 决策行→即刻 exit 0 无 result；②同形+100ms 喂 stdin（探针不超时）→全链绿 `result success num_turns=2`；③approve 腿 proof 缺席、root jsonl 终止于 user 行；④deliverables 腿同形；⑤IME 腿同 root 双结局（一会话 1 行死、另一跑完）= unref 空窗竞态不止审批窗。
- **影响面**：0.1.136–0.1.142 全系在 AtlasWeb host 剖面同患（0.1.131 pin 掩护至今）；AtlasCode TUI/直跑 CLI 主面不受影响（交互 stdin/EOF 正常形）；**live :8940 生产面 0.1.131 pin 零涉**。

### §0-add 同族异型证据登记（F4，2026-12-04：独立根疑，不入本波修形判据）

- **第二剖面（atlasweb-main 供证 + F4 实物量化）**：pw harness host SIGTERM 收尸未及孙进程 → 孤儿引擎不退反**忙旋**（87–91% CPU）。F4 实测存量 **84 具**（83 具 cwd=`/tmp/atlasweb-e2e-*` + 1 具 `/tmp/s5repro`，全 re-parent 至 2913、cwd 已删），最早 elapsed 6d21h，累计 CPU **~3868 核时**。处置两 lane 分类器同裁拒（跨 session 进程须用户亲键），呈用户。
- **根因独立性定谳**：孤儿引擎全为 pre-#13 载体（存量积累自 ≥2026-11-28 各波 e2e，bump 0.1.136 昨日方发生且已 revert）→ **忙旋非 #13 所致**，与审批窗静默 exit 0 同族（stdin 闭/半闭态异常终局）异型（忙旋 vs 自杀）。疑与 ⑤ 终判已档「0.1.131 × 真 mcpServers 进程不退」面相关但忙旋（主动烧 CPU）≠ 悬挂（被动占句柄），另立候选勘根。
- **E2E-01 满跑单红 = 此负载伪影**（atlasweb-main 诊断：满跑时孤儿群拖累，单跑 4/4 绿）——gate 判读时满跑 E2E-01 单红不按制品回归处理，先查孤儿存量。
- **host 侧收尸缺口归 AtlasWeb lane**（process-group kill / 孙进程收割），不属本波；引擎侧「stdin EOF/半闭 + 父亡 → 干净退非忙旋」登记独立候选。



1. **修形要求**：`--approval-channel=stream-json` 在场时，`dispatch.ts` 探针超时支**不 pause/unref**（或通道构造时 re-ref）——该模式宿主在 result 时点主动 end stdin（AtlasWeb upstream.ts:183 预注册形），#13 悬挂源不存在，释放无必要。具体形归实施 lane；**倾向 (a) flag 门控（Atlas-reveiw 建议 1）：(b) re-ref 有 parse 期空窗险（unref 落点 parse.ts:445 启动期 ~3s，至 runHeadless 通道构造间无锚）+ pause() 残留与拉式消费耦合二险；(a) 留存态 = off-only 实测持环 = pending 窗活，diff 最小**。`--input-format stream-json` 侧路不可行（structuredIO 与通道争 stdin，C1-g 互斥，parse.ts:426-436 实证在场）。**门控零误伤三证（注记 1 采）**：互斥面在场 → flag 在场 ⇔ inputFormat='text' ⇔ 探针支必走（精确重合）；`--input-format stream-json` 结构性不入探针支（dispatch.ts:200-202 早期 return）；mcp argv 支前置排除。**范围纪律：TUI main.tsx:802 同族 peek 系 pre-#13 形（只 warn），本波零涉勿顺手修**。
2. **RED 锚（TDD 先行；v1.2 必改 1 全形）**：泵仿真腿入仓内测试——spawn `atlas -p --approval-channel stream-json` 静默 stdin → 断言 **(i) mid-turn**：approval_request 后写入决策行进程存活、决策生效、工具执行、`result success`、assistant 落盘（修前 = pending 窗 exit 0）；**(ii) post-result 出口**：宿主 result 时点 end stdin 后**限界内自退**（修前 = 0.1.131 悬挂形；此断言堵「以 post-result 滞留换 mid-turn 存活」坏修形——同一 unref 两面定谳，机制依据见 §1-3）。**模型依赖面钉定（必改 1b）**：approval_request 须真 tool_use 回合 → 钉**本地 stub server**（wave0181 oauth-headers 先例形：脚本化 tool_use→决策→终文本全确定），**禁 live gateway 入 gate 腿**（非确定面纪律）；**DI 级通道单测不可替代**——in-process 看不见进程 lifetime，恰为缺陷所在空间。
3. **已知行为账（非回归，预登记防误报；v1.2 必改 3 亚形勘正——机制级重述）**：stdin 环持有规则（Atlas-reveiw 机制矩阵，node 实证）：flowing/off-only × held-open = **持环**；EOF 自释放；pause/unref 释放。→ 修后账 = **2×2 矩阵钉账**（EOF 形 vs held-open 无 EOF 形 × 修前/修后），**2×2 钉账在制品实跑 runtime（node——bin shebang `#!/usr/bin/env node` + W-USE-1 golden parity「引擎消费形 node 非 Bun」双证；v1.3 必改 4 勘正：v1.2 误归属 bun 系 harness runtime ≠ 制品 runtime）下取证；仓内 RED/GREEN 腿随 harness runtime（bunBin 形直跑 TS 源）自证，RED 先行确认随腿 runtime 如实落账（若 bun RED 无法复现 = bun/node stdin 语义分叉暴露面，预注册如实记，防 fudge）**（#13 注记自身已档 bun/node 分叉：bun /dev/null 无 unref）：EOF 形修后自退 rc=0（**非**「恢复悬挂」——v1 原述亚形判错）；**真恢复悬挂亚形 = held-open（`sleep N |` 形）rc=124**，直跑 CLI 诊断场景可接受、禁按回归处理。**险面明示：若 T3 探 EOF 形见自退误判「账不成立」，或有人把 held-open 悬挂当回归 re-add unref「修」回去 = 本缺陷复发。**
4. **零 workaround**：AtlasWeb 侧不喂 stdin、不标 N/A（均属造假，呈报方已自拒，入档）。

## §2 gate 形预注册

- **canon**：实施 lane 自跑 `FORCE_COLOR=3 CI=true bun test --isolate tests/`，0 fail 判 PASS；**另必跑三面不回归（v1.2 必改 2 落地基准勘定——三面照抄会落空，逐面钉到仓内实存物）**：①**#13 本面**：仓内原无 held-pipe 真 spawn 腿（cli-sc4 系 in-process；25s 探针系修形期手工件）→ **新增真 spawn 腿：flag 缺席 × held-pipe（`sleep N |` 形）× 限界自退**（crash-backstop spawnSync harness 先例形）+ 既有 in-process 腿保持绿；②**exit-hang 家族**：⑤ 终判腿在 AtlasWeb user-e2e lane 不在本仓 → 仓内代表 = §1-2(ii) post-result 出口断言；**真面（mcpServers 剖面干净退）验证明文归 AtlasWeb 0.1.9 回链 canon 复跑**（§3 已排）；③**spawn 面**：~~createSpawnCliSession~~ **仓内零命中**（系 AtlasWeb 侧 API，v1 误列）→ 改为仓内实存 spawn 腿 = crash-backstop-wiring 既有腿 + 新泵腿。
- **同批小项（注记 4，同一分支一行级）**：flag 剖面 3s 超时警告文案「redirect stdin explicitly: < /dev/null」误导——宿主遵循即 EOF → ApprovalStreamClosedError → fail-closed deny；建议跳过或改写该警告（实施 lane 自决折否，折则入 Δ 账）。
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
- 2026-12-04 v1.3：**Atlas-reveiw 复核折入（必改 4 + 随手修 1）**——必改 4：§1-3 制品 runtime 归属勘正 bun→**node**（shebang + golden parity 双证，F4 实证 `#!/usr/bin/env node` 采认；v1.2 误归属系我认领——harness runtime ≠ 制品 runtime）+ bun RED 复现失败=runtime 分叉暴露面预注册防 fudge；随手修 1：§1-2(ii) 悬空引用 §2-② 改指 §1-3（face 重写后定谳句已移位）。
- 2026-12-04 v1.2：**Atlas-reveiw 审计折入（方向 PASS + 必改 3 + 建议 1 + 注记 4）**——必改 1：RED 腿补 post-result 出口断言（同一 unref 两面定谳升格入 §2-②）+ stub server 钉定（wave0181 先例形禁 live gateway；DI 单测不可替代）；必改 2：三面 gate 落地基准逐面钉实存物（face① 增真 spawn held-pipe 腿/face② 仓内代表+真面归 AtlasWeb 回链/face③ createSpawnCliSession 仓内零命中勘误改实存腿）；必改 3：预登记账亚形勘正（EOF 形修后自退非悬挂；真悬挂=held-open rc=124；2×2 矩阵 bun 制品 runtime 钉账 + re-add unref 复发险明示）；建议 1：修形 (a) 优于 (b)（parse 期空窗+pause 残留二险）；注记 1：门控零误伤三证 + TUI main.tsx:802 范围纪律；注记 2：§0 措辞勘正（探针每进程一次非每 turn）；注记 3：机制矩阵采引（off-only×held=持环，五重证据一机制全释）；注记 4：警告文案误导小项同批自决。F4 点核：parse.ts:426-436 互斥/approvalChannel.ts:113 拉式消费/dispatch.ts:200-202 早期 return 三主张实证成立。

- 2026-12-04 v1：F4 出稿。根因 = atlasweb-main T1 红面盘点呈报（五重证据链）+ F4 独立点核（commit 溯源/现行代码/设计面错配三重）；裁定准热修 0.1.143，AtlasWeb 0.1.9 T1 HOLD 至 re-pin。

# 缺陷候选工单:引擎孤儿死 socket 100% 自旋 + 宿主亡不退

- 出具:atlas-mainline-f4,2026-12-06(用户报障当日);状态 = **候选排程**(候网恢复 push + 波前审视)
- 触发:用户报 4 个 `atlascode` 引擎孤儿进程各 ~101% CPU 持续 11.5h(4 核满载,负载均值 4.69,nice=5)

## 0. 实证账(2026-12-06 现场诊断,证据在卷)

| 面 | 实证 |
|---|---|
| 身份 | AtlasWeb e2e(W-DLV-1 green3 腿,~05:05)拉起的引擎子进程 ×4,PID 205040/206571/210260/212617 |
| 来源铁证 | env `ATLASWEB_TGZ=/tmp/wdlv1/green3/atlaswork-atlasweb-0.1.10.tgz` + `ATLASWEB_E2E_MINIMAL_PROFILE=1`;cwd=`/tmp/atlasweb-e2e-*/ws (deleted)` |
| 孤儿态 | 父亡转 `systemd --user`;stdio=socketpair **对端(host/harness)已亡**;零子进程、零 tty;用户自行 kill 清讫 |
| 自旋 | `awk '{print $14+$15}' /proc/PID/stat` 前后差 300 ticks/3s = 恰满 1 核/进程 |

引擎构建 = 2026-12-06 晨 master era(0.1.144 后);确切自旋点位 T1 bisect 定谳。

## 1. 双缺陷面

1. **引擎不退**(⑮ 家族延伸,关联 W-MCP-1 0.1.139 / #13 0.1.143):宿主亡 + 工作区删后,控制对端 socketpair 断,引擎不退。
2. **死 socket 100% 自旋(新增面,比挂起更糟一级)**:非安静挂起,在 EOF/ECONNRESET 上无背压打转。嫌疑点位(未证,须 bisect):stdin 泵把对端关闭当重试条件 / 会话轮询循环 / event-loop 空转路径。

## 2. 修形方向(T 候)

- **E1 引擎侧**:控制对端(stdin 或 stdout)EOF/ECONNRESET ⇒ 定级为宿主亡,优雅退出(现行为 = 挂起或自旋);任何重试路径必须带背压(退避),禁紧循环。
- **E2 e2e harness 侧**:teardown 收尾按 spawn 账 reap 引擎子进程(killGroup 家族已有,补引擎子账),保证跑后零孤儿。
- 红线:不得误伤 detached+unref 常驻 host 面(AtlasWeb host 常驻是合法形态;判别 = host 有 control.json+存活监听,引擎孤儿无)。

## 3. 验收草图

- RED 复现:socketpair stdio spawn 引擎 → 关对端 → 断言进程 ≤5s 退出且 CPU 归零(现行为 = 不退 + 100% 自旋)。
- harness leg:e2e 跑后 `pgrep` 零引擎孤儿(cwd 已删形态)。
- 回归:AtlasWeb host 正常启停 / `/webui` 命令四分支矩阵 / 0.1.143 #13 修形腿全绿。

## 4. 关联账

- 孤儿诊断配方 +「诊断问题≠清理授权」纪律:memory `e2e-orphan-engine-spin`。
- F4 报告的同日注记:writeSidecarJson 0600 化(AW 侧硬化候选,另波);PDEATHSIG rider 同族(atlasweb-main 留痕)。

## 5. T1 bisect 定谳(2026-12-07,判定单)

**根因 = crashBackstop ↔ 死管道异步 EPIPE 反馈自旋环**(`src/cli/crashBackstop.ts`),非工单 §1.2 嫌疑三点(stdin 泵/轮询/event-loop 空转均排除——静态排除 + b1/b3 对照 EOF 路径干净)。

机制链(mid-turn 宿主亡形态):

1. 宿主 mid-turn 亡 → 引擎 stream-json 增量写 stdout → **stdout EPIPE** → 无 error listener → 升级 `uncaughtException`;
2. 兜底 handler → `writeCrashDiag` → `process.stderr.write`(crashBackstop.ts 原 L57);
3. stderr 亦亡管道 → **异步** EPIPE error 事件(try/catch 只挡同步 throw,挡不住异步 error 事件)→ 无 listener → 再 `uncaughtException`;
4. → 2 → ∞:error→write 无限自旋。

**实证**(复现 rig:`repro-orphan/`,按 upstream.ts 形 spawn node dist/cli.js + 宿主 SIGKILL 成孤儿):

- RED 复现 b2(mid-turn 宿主亡,1200ms 时点,result 未出):孤儿 30s+ 不退,**CPU delta 300 ticks/3s = 恰满 1 核**,与现场孤儿逐字同;ppid=systemd --user、cwd deleted 全同现场形态。
- 对照 b1/b3(回合完成后宿主亡):干净 t≈0~4s 退,delta=0——EOF 路径本自洽,自旋专属 mid-turn 形态(回合执行期有 stdout 写在场)。
- 自旋画像:主线程 utime+stime 297/3s、wchan 空(纯用户态 JS);其余 10 线程 idle。strace-ptrace 被沙箱禁,改 node inspector(SIGUSR1 + Debugger.pause)抓栈:唯一业务帧 `writeCrashDiag @ crashBackstop bundle :149:19`,其余为 node stream write 链——自旋点铁证。

**修形面裁定**:E1 拆两点——①自旋环本体(crashBackstop);②快速退语义(print.ts 宿主亡 abort)。回合完成后 EOF 路径(b1/b3)零触碰(0.1.143 #13 修形腿回归面)。E2(AW harness reap)为独立腿,归 atlas-user-e2e lane。

## 6. E1 落码与验真(2026-12-07,worktree orphan-engine-spin)

| 提交 | 面 | 内容 |
|---|---|---|
| 2e1493b7 | E1① 自旋环拆断 | crashBackstop 注册时装 stdout/stderr no-op 'error' listener(Node 语义:stream error 有 listener 即不升级 uncaught)+ stdioDead/destroyed/writableEnded 静音守卫;log+存活语义不变;判别单测 ⑤(EPIPE 风暴下 stderr 写次数有界,缺陷形无界)RED→GREEN |
| dacf6f2a | E1②③ 快速退 | print.ts:control 通道(approval-channel 车道)EOF mid-turn → abort 回合走既有优雅退出链;stdout EPIPE error → turnRunning 时 abort;aborted 幂等守卫;非 approval-channel 车道零触碰 |

**rig 复验**(node dist/cli.js 修后构建,同 rig):

- b2(RED 案):修后 **t+1s 退、零自旋**(验收 ≤5s ✓,CPU delta 0);
- b1/b3(回归):t+1s 退、delta=0,行为不变 ✓;
- engine stderr 零 uncaughtException 刷屏(自旋环静默证)。

**四件套**:tsc --noEmit 0;crash-backstop + cli-headless-defer 判别 16/16;unit 全量见 gate 记录。

**剩余腿**:E2(AW harness teardown reap,atlas-user-e2e lane)+ 回归三腿(AW host 启停 //webui 四分支/#13 修形腿)随段 G gate。

## 7. f4 双 counter 回票(2026-12-07,atlas-mainline-f4)

**判定 PASS(GO)**——两腿全数独立复现,零保留。

- **①实物核**:拓扑核(基点 830ff055 ≡ master,线性 2e1493b7 → dacf6f2a → 9e67e222,merge-base = 基点);diff 逐行复核两提交——2e1493b7 no-op 'error' listener(Node 语义 stream error 有 listener 不升级 uncaught,自旋环拆断)+ stdioDead/destroyed/writableEnded 静音双闸 + 判别单测⑤有界断言(writes ≤2);dacf6f2a ② approvalChannel 守卫(control EOF mid-turn 才 abort,非审批车道 stdin 零触碰 = 红线兑现)③ stdout EPIPE abort + aborted 幂等守卫;两 listener 叠加共存形态核(backstop 管不崩不自旋,print.ts 管快退,分工互斥)。红线核:detached+unref 合法 host 面不触发(存活 host 无 EOF/EPIPE,零误伤);判定单落盘 = 9e67e222 §5/§6 在案(hardened 序第一件 ✓)。
- **②canon 日志物核 + 验证面独立复跑**(worktree,9e67e222):tsc --noEmit 0;crash-backstop + cli-headless-defer 16/16;#13 回归族(cli-approval-channel + atlas-headless-contract-boundary + crash-backstop)20/20;ESLint 改形三文件 RC=0;dist 双标记串在场(mtime 晚于源,= 修后构建);**canon 形全量**(`FORCE_COLOR=3 CI=true bun test --isolate tests/`,0.1.143 gate 同仪器):**6424 pass / 1 fail / 0 errors**(525 files / 6425 tests / 146.45s)。唯一 fail = tests/func/cli-approval-window-pump-fs.test.ts:345(审批待决窗泵仿真,approval_request absent + exit=1)——**A/B 定谳 = 基点 830ff055 同测试同签名同失败,预存环境形面,非本波击穿(Δ=0)**。
- **③rig 物核独立三跑 + RED 腿补全**(ENGINE_DIR 直指 worktree dist):b2 修后 **t+1s 退、零自旋、stderr 净**(≤5s 验收 ✓);b1/b3 t+1s 退 delta=0(行为不变);RED 对照 = 主 checkout 0.1.144-era dist 同 rig b2:**STILL ALIVE 30s+ + 299 ticks/3s 恰满 1 核**(与现场孤儿 300 ticks/3s 签名逐字同)——RED→GREEN 对在本 counter 内自洽闭环。rig 自有孤儿由脚本自清(所有权在案),跑后零残渣。
- **仪器注记(入 trap 账候选)**:非 `--isolate` 形下 bun test 单进程跨文件 `process.env` 泄漏(engine-config-sources 族改写 ATLAS_CONFIG_DIR/NAME + wave0182 mktemp `/tmp/atlas-l20-cfg-*`)→ tests/unit 假 fail 133/164 形(散布 settings/configDir/endpoint 家族);canon 形 `--isolate` 即消——**全量判读一律 canon 形,非并行/非隔离形成绩单不可作 counter 依据**。proxy env 剥除单变量对照无差(133 恒等),排除代理面。
- **段 L 前置核(hardened 序)**:判定单落盘 ✓(9e67e222)+ 本 counter 在案 ✓——双件齐,0.1.145 段 L 可走(pre-0150 授权带内)。

## 8. §7 勘误 + 审计必改收账（2026-12-07,atlas-mainline-f4）

**§7「pump-fs:345 基点同签预存 Δ=0」撤回**——我的基点 A/B 跑在主 checkout（共享活树）,dist 已被段 L 并行 build 为修后形态,伪证。干净仪器重验:detached worktree @830ff055 真建 dist（标记串 0/0）→ 泵测试 ×3 全绿 2/0。**Atlas-reveiw 审计定谳采认:dacf6f2a ② 系 racy false-fire 真回归**——`-p × approval-channel` 形下 structuredIO.input = 空数组(C1-d stdin 归审批道独占),drainPump 即时空完结被 ② 误读为宿主亡;race 面 = drainPump 续体 vs runTurn 同步前缀 turnRunning 置位。base/2e1493b7-only GREEN、tip RED、`--debug-to-stderr` 8/8 实锤(turn start +1ms abort 线落地而宿主实存活)。影响面 = `-p × approval-channel` 泵契约钉面(0.1.143 自身);AtlasWeb host 形(stream-json stdin 真消费)不受染(rig 三场景 GREEN 自洽)。**0.1.145 已发布带此 race → 0.1.146 热修波立(pre-0150 带内)**:必改1 = ② 真stdin消费结构守卫(createStructuredIO mode 旗: string→false / AsyncIterable→true,条件合取)+ ②③ 判别单测三腿(含 -p 零 abort 回归钉);必改2 = rig repro-orphan/ 落树(§3-first 门禁可独立执行)。落码归 Main lane;段 L 前置照 hardened 条款,counter 重走(基点对照一律 detached 真建)。仪器陷阱入账:**共享活树 dist 不可作基点对照物——A/B 必须 detached worktree 真建**。

## 9. 0.1.146 热修 f4 counter（2026-12-07,atlas-mainline-f4）

**判定 PASS（GO）**——判据逐条独立复现,零保留。

- **实物核**:拓扑净(master 3b8a31f8 ← b069c542 ← 8b4c57e6);b069c542 guard 形 = 判据原形(createStructuredIO 出 consumesRealStdin: string→false / AsyncIterable→true;② 泵守卫四条件合取,含既有 approvalChannel + aborted 幂等;③ stdout EPIPE 支零触);dist 束标记 consumesRealStdin ×4 在场;8b4c57e6 rig 七件落树(gate.sh §3-first 判别核 = 「orphan exited」在场 + 「STILL ALIVE」缺席,.cjs 后缀坑已处理)。
- **判别三腿独立复跑**:3 pass / 0 fail / 17 expect / 11.44s ≡ Main 账。
- **泵面 race 恒绿钉**:cli-approval-window-pump-fs ×5 连跑全绿 2/0(修前同件双态 RED/GREEN 两 canon 独立两见)——竞态消除实证。
- **树内 gate.sh §3-first 独立执行**(含 build):**GATE PASS**——b1/b2/b3 三场景孤儿均 t+1s 有界退、零 STILL ALIVE。
- **canon 形全量**(FORCE_COLOR=3 CI=true bun test --isolate tests/):**6428 pass / 0 fail / 0 errors**(526 files / 176.54s)= 0.1.145 tip 的 6424 pass + 1 fail(泵面两态)转 pass + 判别三腿 3,逐字对账闭合。
- **四件套余腿**:#13 回归族 20/20;tsc --noEmit rc=0;eslint(print.ts + 判别三腿)rc=0。
- **trap ⑲ 收账**(共享 ws 权限存储跨腿泄漏 → approval 流不 engage 假阴):判别 approval 流测试每 leg 全新 ws/cfg/HOME 三件套——采认,与 e2e lane 对齐。
- **基点对照注记**:race 在 0.1.145 tip(base 830ff055 + ②)已由审计 bisect(detached worktree ×2)+ 本 lane 干净重验(detached @830ff055 真建 ×3 绿)双重定谳,本波基点腿不重跑(仪器 = detached 真建,共享活树禁作基点物,§8)。
- **段 L 前置(hardened)**:本 counter 在案 ✓ + Main 判定单落盘候(其 canon 复跑中)——齐后 0.1.146 段 L 可走(pre-0150 带内)。

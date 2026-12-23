# Gate 判定单 · W-CE2-1 引擎腿（task_execution_version=1）——f4 复核线

- 判定：**采认放行段 L（0.1.170 候）**——2026-12-23 atlas-mainline-f4 gate 复核线
- 对象：worktree `worktrees/ce2-engine`（分支 worktree-ce2-engine，基 bc493cb9）；三提交 de4558ed / 0d3e7e76 / 7284033a；16 文件 +1520
- 工单：docs/2026-12-23-ce2-task-execution-binding.md v1.1 @bc493cb9（审计闭：Atlas-reveiw 五基点 PASS + 必改 1 + 预注 3）

## 一、全 diff 复核（对卡逐条）

冻结条款六项全履行在码：①turn_id 案 A（isValidUuidForm 八段 hex :31-35；launch 校验单源 taskExecutionLaunchFlags :72-77 双 id 拒非形）②owner=execution_id（execution.ts:171）③执行记录落盘（tmp+rename :113-123，$CONFIG/tasks/{列键}/executions/）④旗标并设分立（--task-execution-* 五旗标独立注册 parse.ts:678-694，未触碰 --task-snapshot-version）⑤cwd_realpath 引擎自取 realpath(process.cwd()) → resolveProjectConfigKey 列键单源（print.ts:1457-1460）⑥snapshot 桥面零增列（task_snapshot 事件族零改动）。两钉：(a) 三元组回带逐字（emit 用传入 turnId 原文 :234；宿主投影侧=宿主腿分界）(b) revision_conflict 入 launch 失败 reason 闭集 → stderr 显文 exit 1（:1463-1466）。**列锁内 CAS 先于 owner 判定**（tasks.ts :945-952，锁内读 revision → owner 判定）= 审计序主张对树直证。显文三守恒：(a) finalize 零 task store 写（:247-267 仅记录+观测 revision）(b) executions/ 与 W-P40-6 读核零交互（listRead `.json` 过滤排除子目录 + CE2-13 回归腿）(c) 契约 schema 文档落 docs（:26 字段表+封闭枚举+双向知会显文）。

## 二、四件套

1. **tsc --noEmit rc0**。
2. **eslint**：3 错全在未触碰文件（replayPaging.ts ×2 / session/types.ts ×1 = 候办池既有 master lint 3 债 2a353f7e/c059be37 同源）——**CE2 触件零 lint 错**，Main 主张核实。
3. **定向**：wpce2-task-execution 20/20（uuid 拒/CAS/409/互斥双向/重绑幂等/CE2-8 终态零 store 写/CE2-9 回带/CE2-10 四字段/CE2-11 sequence 跨进程/CE2-12 缺席零发射/CE2-13 零交互/查询面 trust 同门+corrupt fail-closed）；邻接回归 38 测 = 2 败（G-1/G-3）。
4. **全量 unit --isolate**：6978 pass / 10 fail（首轮）——败腿清册 triage 见 §三。
5. **负控（pristine bc493cb9 = master checkout 直跑）**：G-1/G-3 同形败 → 非回归实证；NO_PROXY 缀假红判别另跑（§三）。

## 三、全量败腿 triage（终版清册——NO_PROXY 补齐重跑 568 文件 6988 测）

**10 败全数基线既有，零回归**：
- Main 申报 5：G-1 深文件（negative control pristine 同败✓）/ G-3 闭集（同✓）/ colorize-d4 ×3（候办池在册候用户裁）。
- 环境依赖 5（pristine bc493cb9 master checkout 六文件负控**同形 5 败实证**）：0.1.143 泵仿真 + 0.1.146 racy 腿1（func pump 家族=候办池在册 master-baseline）/ G-α gelu + S5-4 NL + TUI PTY（live IFF 网关可达类，本跑环境网关不可达即红，与树无关）。
- Main 首跑报 5 fail 差异根因 = live 类在其跑窗网关可达 + 泵 flake 未触发；两跑对集相并即本清册，全部与 CE2 diff 无涉。

## 四、独立活体（gate 自跑，worktree 现建件 dist 14:25，隔离 HOME/CONFIG/trust 正门）

| 腿 | 实测 |
|---|---|
| AC-1 绑定 | rc0；`task_execution` running 事件 {v:1, execution_id, turn_id=逐字回带✓, sequence:1, ts}；`task_execution_result` {execution_id, task_id:1, final_status:completed, revision_after:2} 四字段 ✓；CLI list owner=execution_id ✓；执行记录落盘含 result ✓ |
| AC-2 跨进程查询 | 新进程 `tasks executions get` 回执全字段（白名单投影 snake_case）+ `list` count=1，trust 同门 ✓ |
| AC-3 uuid fail-closed | 非 uuid turn-id → exit 2 `Error: --task-execution-turn-id must be a uuid` ✓ |
| AC-5 钉 b | stale expected-revision → exit 1 `task execution launch failed: revision_conflict`（stderr 单行显文，正常路径）✓ |
| AC-6 互斥活体 | execution 先持 → 第二 execution 绑同任务（expected=当前 2 过 CAS）→ `already_claimed` exit 1 + owner 保持原 execution 不可夺 ✓；teammate 方向 = 单测 CE2-5 双向腿 |
| 守恒：部分在场 | 仅 --task-execution-version → exit 2 usage 拒 ✓ |
| 守恒：缺席 | 五旗标全缺 → rc0 成功会话、task_execution 事件零发射 ✓ |

**观察（非必改，登记）**：launch 绑定先于 `--print stream-json requires --verbose` 框架校验——校验败退出后执行记录停留 running（defer 挂起同形，同 execution_id 重绑续跑可达）。宿主形态判据： argv 组装校验属宿主腿职责（卡 §三宿主腿行），引擎侧无需前置重复校验。

## 五、§0 活码重核回执抽验

卡 §〇 一段显文在档（三锚：AtlasWeb upstream.ts:244 per-turn spawn 形 / claimTask 列锁 already_claimed+同 owner 重入幂等 / enqueueSdkEvent→drainToOutput 4 站点 task_snapshot 先例）；argv 冻结五旗标名与 parse.ts 实注册逐字一致。

## 六、补记

- 探针序勘误（gate 自身，两轮）：首轮活体 create 先于 trust 授信 → scope_denied 连锁假红（trust 门同源直证副作用）；AC6 首轮 stale revision 先撞 CAS（设计序=锁内 CAS 先于 owner 判定的活体旁证）→ expected=当前值重跑得 already_claimed 正形。
- 判定：**采认放行段 L**（0.1.170 候，F4 发令）；worktree 未清（候段 L 后授权）；@atlaswork 正式包 CE-01～07 清洁安装核归段 L 直验。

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

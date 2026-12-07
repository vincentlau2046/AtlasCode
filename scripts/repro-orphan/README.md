# repro-orphan — orphan engine rig（host-gone 形态判别仪器）

`-p --approval-channel stream-json` 形态下 host（父进程）死亡后的孤儿引擎判别 rig。
来源：0.1.145 生产 lane 回票（r-20261207-pl145-prodlane.md E 系）诊断过程物落树，
f4 #437 必改2。

## 文件

| 文件 | 作用 |
|---|---|
| `repro-parent.cjs` | 按 AtlasWeb upstream.ts 同形 spawn 引擎（3 管道 + detached），在场景选定时点 SIGKILL 自身，孤儿化引擎并留下死管道对端 |
| `stub-gateway.cjs` | 最小 OpenAI 协议 stub gateway（固定文本响应，无 tool call），让引擎跑完一回合进入 post-turn 等待 |
| `run-scenario.sh` | 单场景执行器：起 gateway → 写 cfg → 跑 parent → 采样孤儿 CPU tick / 存活窗口 → 清理孤儿（自清） |
| `probe-spin.sh` | 孤儿自旋深探：syscall profile（strace -c）+ 每线程 CPU tick |
| `inspector-pause.cjs` | 附加 inspector（SIGUSR1）暂停并 dump JS 调用栈（定位自旋点用） |
| `gate.sh` | 门禁入口：build → 顺序跑 b1/b2/b3 → 断言孤儿有界退（30s 内退场 + CPU tick 有界），任一失败即非零退出 |

## 场景

- **b1** — host 死于 result 之后，stdin 保持 open-silent（host 从未 end()）
- **b2** — host 死于回合中段（stdin open，result 未达）
- **b3** — host 死于 result 之后且已 end() stdin（upstream 真实形态）

## 用法

```bash
# 门禁（全流程，含 build；独立可执行，零外部状态）
scripts/repro-orphan/gate.sh

# 跳过 build（dist 已在）
scripts/repro-orphan/gate.sh --skip-build

# 单场景诊断
scripts/repro-orphan/run-scenario.sh b2

# 自旋深探（对 STILL ALIVE 的孤儿 pid）
scripts/repro-orphan/probe-spin.sh <pid> 3
```

环境变量：`ENGINE_DIR`（默认仓库根，即 `dist/cli.js` 所在）、`REPRO_ORPHAN_PORT`
（默认 18999）。运行产物全部落在 `mktemp -d` 临时目录，不污染树；脚本退出前清理
孤儿进程（自清），gateway 随脚本退出回收。

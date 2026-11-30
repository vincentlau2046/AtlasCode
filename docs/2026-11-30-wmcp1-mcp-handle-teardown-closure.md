# W-MCP-1 收口文书——MCP transport 子进程句柄挂起根修（⑮ 销，0.1.139 全链终态 = 带 2 末版）

> 工单 `docs/2026-11-30-wmcp1-mcp-handle-teardown-ticket.md`（双门齐版
> @113640e3，判词 §8 + §8-R 附录 @304b1abe）§1 三格修形 spec。收口日
> 2026-11-30。**带 2 第五版（末版）**——带 2 全耗讫（0.1.135–139 五版）；
> 0.1.139 后任何新版载体需新鲜亲署（fail-closed：无亲署则波停 gate 后
> 待授权）。

## §1 全链账（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前活码重核 | 工单 §0 五点定谳（@bdaff154）：handle 本体（`spawnMcpStdioClient` mcpJsonRpc.ts spawn 实址 :312-315 `stdio:['pipe','pipe','pipe']` 零 unref，child 三 pipe 钉事件循环）+ cleanup 全形在场（terminateChild SIGINT→100ms→SIGTERM→400ms→SIGKILL 链）+ 根因 = **出口缺调用非 closeAll 语义**（产品 closeAll 调用点恰二 handlers/mcp.ts :297/:374；print.ts :1414 自然退出注记）+ TUI 异形（gracefulShutdown failsafe 在场但 cleanup 清单零 MCP closeAll → 孤儿化 + 退出延迟吃满 failsafe）+ pending 态漏杀新勘（connections Map 两态，in-flight child 引用不可达） |
| 工单三段链 | f4 出稿 **08d9586b** → Atlas-reveiw 审计必改 3 全采折入 **113640e3**（格 2 机制重钉 = pendingChildren 旁账候选 A + 格 1 clearTimeout 义务 + G-2 慢 initialize 变体）→ Atlasweb-F4 判词 §8（@08d9586b 十锚）+ §8-R 折入版复核记（格 2 独立实勘 + 判词门自缴锚⑥可行性勘销）随工单 **304b1abe** 落盘 = **双门齐** |
| 落码 | Main worktree 落码 **e3550965**（5 files +264/−4）：格 1 `src/cli/print.ts` +31（runHeadless 公共尾汇流区 MCP 终结序——teammate exit guard 后、flushDebugSink 前：failsafe timer `setTimeout(process.exit(0), Math.max(2_000, 750×mcpExitCount)).unref()` + `try { await mcpManager.closeAll() } finally { clearTimeout(mcpTeardownTimer) }` + `if (mcpExitCount > 0)` 空面不臂）/ 格 2 `src/mcp/mcpConnectionManager.ts` +30/−4（`pendingChildren: Map<string, ChildProcess>` 旁账：connectStdio spawn 后 set + connectOnce finally 清 + closeAll 遍历 `[...pendingChildren]` 逐 child `await terminateChild`；头注「4 态」勘正两态+旁账）/ 格 3 `src/tui/utils/gracefulShutdown.ts` +13（runCleanupFunctions catch 后、SessionEnd hooks 前 `try { await getMcpConnectionManager().closeAll() } catch {}`）+ eslint.config.mjs tui allow +5 + `tests/unit/wmcp1-mcp-teardown.test.ts` 新 15 tests 4 describe → cherry-pick master **905c5c8a** → 双远端 push 304b1abe..905c5c8a ALIGNED → worktree 移除 |
| RED→GREEN | patch 法（W-STUB-1 固化形）：产品三文件 diff 存 patch → checkout 还原 → RED **0 pass 15 fail**（15/15 全红）→ apply 回 → GREEN **15/15**；patch 留档 `$J/wmcp1-prod.patch` |
| 四件套 | tsc `--noEmit` exit 0 + eslint touched ×5（含 eslint.config.mjs）**0w** + 全量 `FORCE_COLOR=3 CI=true bun test --isolate tests/` **6375 tests / 6367 pass / 8 skip / 0 fail**（159.74s；基线 6360 + 新判别 15 恰合账；Main 侧 8 skip vs f4 侧 0 skip = PTY 门控环境形差，W-CRASH-1 先例注记不裁） |
| f4 核验 | **PASS**（7 项全绿，对象 905c5c8a 三源同值）：diff 逐字 vs §1 spec 三格全合（格 1 插入点源级裁定成立、掩蔽防护三链兑现）+ 判别单测独立复跑 15/15 + tsc 0 + 全量 6375/0 + closeAll 附表复算兑现（产品 2→4 + 测试 reset 1）+ eslint 0w + RED 采认；**落码取舍六项全采**（N 口径 connected+pending 双计 fail-closed / mcpManager 复用支 / 裸 process.exit(0) = spec「硬退 exit 0」意图正形 / 枚计口径 / boundaries 采认〔零 bundle 面，版号判据不变〕/ parseHeadlessAgentsJson 三枚不扩） |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wmcp1-gate.md`：RED R7c 探针 @0.1.138 制品 exit=124 + GREEN 五腿（自退 exit 0 + wall 实测 + child 回收 ps 对照 + G-2 慢 initialize 变体 pending 真态 + 格 3 TUI 腿）+ 负对照双腿（零 MCP 照常 + `atlas mcp` 子命令零变）+ Δ 预注册兑现（三 web bundles 0/0/0×3 恒等 + closeAll 枚计 + carry-over 两块分列 8=8 ∥ 7 组） |
| 段 L | bump **80a4b76b** + tag v0.1.139 双远端 → build cli **ce006b03** 三源同值（本建 == gate 绿建 == registry 实拉双 org，**Δ+960B** = 18,250,679→18,251,639 单件）+ 三 web bundles **26ddb7d4/9bbb766a/b14e2ea5** 恒等六连 → npm 双 org 直发 **6cdf1a45**（@atlasharness）/**a1ee8f7d**（@atlaswork 镜像 name-only 恰 1）→ round-trip tgz 字节级双 MATCH + member 级 IDENTICAL 139（传播 after_try=4）→ npm view fileCount 139 / unpackedSize 19,400,543（+960 恰 cli 单件）/ 镜像 −3B name 自洽 → 全树 diff 恰 3（carrier/package.json 各恰 version 单行）→ 枚计表全组兑现（8=8 + closeAll 14→17 + pendingChildren 7→12 + carry-over 7 组 + 字面 1/0 + 版本计 0）→ SRI `docs/sri/v0.1.139.md` @**3a0698e8** 双远端（三源同值 3a0698e8×3 直证） |
| T6 | **GATE-PASS** `user-e2e/reports/r-20261130-wmcp1-t6-carrier-0139.md`（registry 实拉零偏差；口径含 §5 修复账显文 + 带账行） |
| 收口侧 | f4 挂账池翻转 @**c34cba12** 双远端三源同值：**⑮ 销**（全链账折入）。现役池余：**⑩/⑪/⑱**（⑱ C'' 架构波候不排程）。带 2 全耗讫（0.1.139 = 末版） |

## §2 修复兑现账 · 用户面终态

- **修复前（≤0.1.138）**：配置了健康 stdio MCP server 的用户跑 headless
  `-p` → run 完成后进程挂起直至外部 timeout 击杀 exit=124（CI 管道超时
  面 / 脚本误判失败面）；TUI 退出延迟吃满 failsafe 预算（≥5s）+ MCP
  server 进程孤儿残留；non-blocking 支出口时 pending 未完连接的 child
  同样漏杀。
- **修复后（0.1.139）**：headless run 完成 → MCP server 优雅终结
  （terminateChild SIGINT 链，connected 走既有 cleanup + pending 走
  pendingChildren 旁账直终结）→ 进程自退 exit 0（T6 registry 实拉直
  证）；TUI 退出序接入 MCP 终结——不再孤儿化 child、退出延迟病形消解；
  failsafe timer（max(2000, 750×N)）罩 MCP 段 fail-closed 兜底（挂超预
  算硬退，进程必退不变量），settle 即 clearTimeout（不溢出 teammate
  grace，W-D-A RED #3 exit-code 不变量守住）。
- **零 MCP 配置用户零感知**（负对照腿钉：exit 0 时长不回归 + `atlas mcp`
  子命令出口行为零变）。

## §3 随件显文义务三项（f4 点核清单）

**(a) 判词随件行号勘正三项兑现账**：

1. **spawn 实址 :312-315**（出稿 :310-313 差 2 行，判词随件①）：落码
   格 2 注释引用按勘正实址落——兑现。
2. **pending Set add/delete 实址 :492/:505**（折入版 §1 格 2 写
   :495/:508 差 3 行，§8-R 随件①）：manager 头注勘正注记按实址引用
   ——兑现。
3. **头注「4 态」注释行实址 :23-24**（折入版写 :18-19，§8-R 随件②）：
   勘正义务采认并落码——manager 头注改「connected/failed 两态 +
   pending/pendingChildren 旁账」；勘正注记现存唯一「4 态」自引 1 次
   = 勘正注记本身（判别单测 split 计次恰 1 锁定 + 禁旧描述形
   `connections Map（4 态）`）——兑现。

**(b) boundaries 工单外采取舍账**：格 3 gracefulShutdown 首稿深路径
import 被 boundaries lint 拦（element-types + entry-point 双 error）→
落码取舍 = ① 改门面 import `from '../../mcp'`（STR-1 index.ts 出口，
print.ts 先例同型）② eslint.config.mjs tui allow 面登记 `"mcp"` 新消
费边（Slice B 先例形「跨域重映射随切片头注扩 allow 登记」+
gracefulShutdown.ts 头注同登记）。**零 bundle 面直证**（f4 核验采认：
lint 配置不入 cli 图，版号判据「三文件产品码 → cli 变」不变）。

**(c) lane 分账四件 f4 裁处账**：

1. **TUI boot 零 MCP spawn → 不落池**：形态注记非缺陷——
   connectMcpStartup headless 专属（:475 源级直证闭环）；未来 TUI MCP
   装配波波前再勘。
2. **TUI 病形修正归档**：工单「退出延迟吃满 failsafe」病形实测修正
   ——failsafe 非必经路径，实测快退；格 3 价值 = 孤儿化消解，归档
   备查。
3. **pgrep cmdline 自匹配伪影** → verification-instrument-traps 登记
   **第七陷阱**（Monitor/pgrep 脚本 `pgrep -f` 匹配自身命令行永不退出
   族，字符类打散或任务通知代替）。
4. **budget 校准闭环**：failsafe 预算 `max(2000, 750×N)` 落码据 RED
   实测 wall 校准回票显文（工单 §1 审计必改 2 采 + §5-4 预注册纪律）
   ——N 口径 = 出口时 connected 台数 + pending 旁账台数（fail-closed
   双计，f4 采认）。

## §4 后链

- issue 面本波无绑定（工单 §5-10）→ 无回帖义务。
- 池档：⑮ 销归 f4 @c34cba12；现役池 ⑩/⑪/⑱（⑱ 架构波候不排程）。
- **带账：带 2 全耗讫（0.1.135–139 五版，0.1.139 = 末版）；0.1.139 后
  任何新版载体需新鲜亲署；带仅授发布步不授波内容。**
- 其余挂账：TUI 残余（agentLoopDeps:135）候微波；#294 flaky；#395
  2 push 安全 findings；issue #10 CLOSE 翻转候用户亲署；GitHub
  Releases 停 0.1.122。

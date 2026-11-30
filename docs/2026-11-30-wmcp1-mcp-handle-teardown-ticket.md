# W-MCP-1 波前工单——MCP transport 子进程句柄挂起根修（⑮，0.1.139 候 = 带 2 末版）

> f4 波前出稿 2026-11-30，活码重核基线 @**bdaff154**（W-CRASH-1 收口后
> master）。波源 = 挂账池 ⑮（`docs/2026-11-28-debt-pool-schedule.md`
> 滚动新增区）：健康 MCP server 形 headless run 完成后 exit=124（timeout
> 击杀），R7c/G7c 双码同形（`user-e2e/reports/r-20261130-wissc-c2-gate.md`
> §4-2 现成基座）；#13（stdin EOF 停流，0.1.136 已修 2aa59ab2 格 4）同族
> 病异 handle 型。**生产形先勘纪律已兑现**（§0 五点，非 ⑬ 孪生死码面：
> 探针形与生产形同根直证）。

## §0 波前活码重核（@bdaff154 五点定谳）

1. **handle 本体**：`src/mcp/mcpJsonRpc.ts:303-331 spawnMcpStdioClient`——
   `spawn(cmd, args, { stdio: ['pipe','pipe','pipe'] })`（:312-315，判词
   随件①勘正；出稿 :310-313 差 2 行）**零
   unref**，child 存活 + 三 pipe 开 = 事件循环 handle 钉住。client 绑
   stdout/stdin（:316）。
2. **cleanup 全形在场**：`src/mcp/mcpConnectionManager.ts:413-416`
   connection.cleanup = `stderr.off('data') + client.close() +
   await terminateChild(name, child)`；`terminateChild`（:141-172）=
   SIGINT→100ms→SIGTERM→400ms→SIGKILL 链（`process.kill(pid)`，pid 存活
   探测 :126-131）。**closeAll 语义对 connected 态充分**。
3. **根因 = 出口缺调用，非 closeAll 语义**：产品路径 closeAll 调用点
   枚举恰二——`src/cli/handlers/mcp.ts:297/:374`（`atlas mcp` 子命令
   serve/call 出口）+ `resetMcpConnectionManager`（:539-548，测试面）。
   **headless print.ts 正常完成出口零 MCP teardown**（:1414 注记「返回
   → 进程自然退出」= 依赖事件循环排空 → MCP child pipes 未关 → 不退 →
   R7c/G7c exit=124 病理）。#13 修形（2aa59ab2 格 4）= 用户 stdin 面
   getInputPrompt peek pause+unref，MCP child 句柄未涉（同族异 handle
   定谳复证）。
4. **TUI 面病形异构**：`src/tui/utils/gracefulShutdown.ts:408-421`
   failsafe 兜底在场（`Math.max(5000, hook+3500)` → forceExit，注释自证
   「cleanup hangs (e.g., MCP connections)」）——TUI 退出**不挂**但
   cleanup 清单**无 MCP closeAll** → 病形 = child 孤儿化 + 退出延迟吃满
   failsafe 预算；headless 面病形 = 永不退。两面同根（MCP 生命周期出口
   清理缺席）异形。
5. **pending 态 closeAll 漏杀面（本波新勘）**：
   `closeConnection`（:509-516）`if (current.type === 'connected')` 才
   cleanup，否则仅 delete 登记——**pending 态（spawn 已发生 :277、
   initialize 未完）child 已在飞但 cleanup 不走** → closeAll 对 pending
   态漏杀 → non-blocking 支（print.ts:496-508 ⑤
   MCP_CONNECTION_NONBLOCKING）run 早于连接完成时，出口 closeAll 仍不退。
   修形必须覆盖（fail-closed 纪律）。

## §1 修形 spec（三格）

**格 1（headless 出口 teardown，主格）**：`src/cli/print.ts` headless
主流程 run 完成、result 输出毕、函数 return 前，插入 MCP 终结序：

- `await getMcpConnectionManager().closeAll()`（connected 态逐台走既有
  cleanup → terminateChild 链，单台预算 ≤~500ms）。
- **插入锚显文（审计建议 1 采）**：runHeadless 公共尾汇流区
  （:2146-2154——成功支与 error_during_execution 支汇流，错误支
  exitCode=1 :2145 收口后）、teammate 强退块（:2159-2164）**之前**、
  `flushDebugSink`（:2154）**之前**（closeAll 日志入 sink）；print.ts
  已持同单例 `mcpManager`（:1279），复用变量与 `getMcpConnectionManager()`
  等价二取（落码取舍显文）。**早期 setup-error `process.exit(1)` 九枚
  （:622/:1197/:1201/:1211/:1222/:1228/:1245/:1251/:1604）均先于 MCP
  起连（:1279 单例取、连接段 :442-515）且 process.exit 强退零事件循环
  依赖——不扩**；错误支自然退出面同样会被 MCP child 钉住，公共尾覆盖
  即治本（枚举显文防落码误扩）。
- **fail-closed 兜底（含 timer 清除义务，审计必改 2 采）**：
  closeAll 外层 failsafe timer（`setTimeout(forceExit(0), budget).unref()`，
  budget = `Math.max(2000, 750×N台)`，N = 起连台数；落码时据 RED 实测
  wall 校准并回票显文，预注册不凭直觉照 0.1.130 段 L 教训）——closeAll
  挂超预算仍硬退，**进程必退**为不变量。**timer 仅罩 MCP 终结段**：
  closeAll settle 后 `clearTimeout`（try/finally 形），不得溢出到
  teammate-drain 尾面（:2161-2164，2s grace + `process.exit(exitCode ??
  0)`）——无条件臂 timer 会以 t0+2000ms 的 `forceExit(0)` 抢先 grace 定
  时 → **exit code 掩蔽（错误运行显示 0 = W-D-A RED #3 不变量回归，
  定谳禁面）**；空面（N=0 或零 child）不臂 timer。

**格 2（pending 态 closeAll 补漏——机制重钉，审计必改 1 采候选 A）**：
§0-5 勘出漏杀面后**机制勘定**：`connections` Map 实存 connected/failed
**两态**（set 点 :238 fail / :257 markBlocked / :336 drop-failed /
:419 connected；`pending` Set 仅存名字 :495/:508、`pendingConnects` 仅
promise 去重键）——**in-flight child 引用无处可达**，初稿「closeConnection
非 connected 态终结 child」不可实现（failed 记录构造零 child；catch 面
`void terminateChild` 与 drop 面 closeOnDrop 已成终结）。修形 =
**新增 `pendingChildren: Map<string, ChildProcess>` 旁账**：
connectStdio spawn（:277）后 set、connectOnce finally 清（成功转
connected 或失败都清）；closeAll 遍历 `connections ∪ pendingChildren`
（pendingChildren 直处理：逐 child terminateChild；单机 close 面同步扩
或 closeAll 直处理，落码取舍显文）；与既有 `void terminateChild` 幂等
共存（kill ESRCH 吞错、settle 清账去重零变）。**连带勘正**：manager
头注（:18-19）「connections Map（4 态）」与实况不符——勘正为
「connected/failed 两态 + pending/pendingChildren 旁账」，系本 gap
根源，归落码顺手修。non-blocking 支 run 完成时未完成连接的 child 由
格 1 出口经旁账统一回收。

**格 3（TUI gracefulShutdown 接入）**：`gracefulShutdown.ts` cleanup 序
加入 `await getMcpConnectionManager().closeAll()`——位置判据：session
flush 之后、SessionEnd hooks 启动之前（hooks 预算不被 MCP 挤占；既有
failsafe 兜底覆盖挂起形）。TUI 面孤儿化 + 5s 延迟病形消解。

**不采项**：child.unref() 全局形不采（孤儿化 + in-flight 请求截断险，
优雅终结优先——terminateChild 链在场即正确工具）；SIGINT 链时序不动；
client.close() 语义不动（格 2 只扩 closeConnection 分支）。

## §2 判据（gate legs + Δ 预注册）

- **RED（修形前 @0.1.138 制品）**：R7c 探针形复刻（健康最小 stdio
  server 真 initialize+tools/list 握手 + headless `-p` run 完成 pong
  印出）→ 进程不退，timeout 击杀 exit=124（r-20261130-wissc-c2-gate.md
  §4-2 基座）。
- **GREEN**：同探针修形后 run 完成 → **自退 exit 0**（wall 实测值记录，
  显著 < gate timeout）+ result 逐字不变 + **child 回收直证**（server
  pid 零残留：ps/退出前后对照）+ 格 2 腿（**慢 initialize 变体钉假绿，
  审计必改 3 采**：healthy_mcp.py 加 env 延迟参数——延迟 ≥ run 时长
  （3000–10000ms；MCP_TIMEOUT 默认 30s 保 RED 挂窗）直证「出口时
  pending 真态」。健康 server 握手毫秒级 + run（pong）秒级 → 出口时
  连接早已 connected，非延迟变体的 NONBLOCKING=1 腿退化为格 1
  connected 面复用 = **假绿禁形**（格 2 不修此腿也会绿）；探针文件位
  置照 lane `$J/wissc/red/healthy_mcp.py` 先例；RED（修前出口挂
  exit=124）/ GREEN（修后经 pendingChildren 旁账 child 回收自退
  exit 0）双腿显文）+ 格 3 腿
  （TUI 有 MCP 配置启动即退 → child 回收 + 退出 wall ≤ 既有 failsafe
  预算）。
- **负对照**：零 MCP 配置 headless run 照常（exit 0 时长不回归）；
  `atlas mcp` 子命令出口（handlers/mcp.ts :297/:374）行为零变。
- **Δ 预注册**：cli.js 变（print.ts + gracefulShutdown.ts +
  mcpConnectionManager.ts 均 cli 图）；**三 web bundles 恒等预期**（mcp
  面不入 web bundle 图——落码后枚计直证零触）；fileCount 恒等；枚计表
  口径（工单 §2-3 审计建议 2 先例）：closeAll 调用点 2→4 = **产品调用
  点计**（handlers/mcp.ts ×2 + print.ts 出口 + gracefulShutdown；排除
  interface decl :200 / impl :523 / 测试 reset :545——grep 全文本现值
  5 处，gate 复算附表防 `-rc` 误判；审计建议 2 采 + 判词随件②同口径）+
  pendingChildren 旁账新形（spawn 后 set / connectOnce finally 清 /
  closeAll 遍历 connections ∪ pendingChildren）+ failsafe timer 形
  （含 settle 后 clearTimeout 清除句）；**carry-over 账分列（审计建议 3
  采，照 SRI v0.1.138 §4 原形两块）**：① 预注册三 pattern 恒等 8=8
  （claimKernelInjectionSlot ×4 / 二次注入 ×1 / getKernelBootstrapNoopSeam
  ×3）② carry-over 锚组 7 组维持——两块分列，合并表述易被 gate 误读为
  8 组锚。

## §3 波序

双门（Atlas-reveiw 审计 + Atlasweb-F4 判词 §8）→ 双信号 → Main 落码
→ f4 全量核验 → gate（RED/GREEN/负对照/Δ）→ **0.1.139 段 L（带 2 末版
——0.1.139 后任何新版载体需新鲜亲署；带仅授发布步不授波内容；若届时
无亲署，波停 gate 后待授权）** → lane 自洽腿 + T6 → 收口（⑮ 销）。

## §4 用户面

- **修复前（现装 ≤0.1.138）**：配置了健康 stdio MCP server 的用户跑
  headless `-p` → run 完成后进程挂起直至外部 timeout（CI 管道超时面/
  脚本误判失败面）；TUI 退出延迟吃满 failsafe（≥5s）+ MCP server 进程
  孤儿残留。
- **修复后（0.1.139）**：run 完成 → MCP server 优雅终结（SIGINT 链）
  → 进程自退 exit 0；TUI 退出不再孤儿化 child；CI/脚本超时误判面根除。
- 零配置用户零感知（负对照腿钉）。

## §5 审视记录（f4 十自决，审计/判词门可驳）

1. **波域**：headless + TUI 两面同波（同根 MCP 生命周期出口清理；异形
   各格，格 3 连带不拆波——拆波则 TUI 孤儿面滞留池中无独立载体价值）。
2. **格 2 并波**：pending 漏杀面系 §0 新勘，与格 1 同函数族同修形面，
   并格 2 不扩波域。
3. **不采 unref 全局形**：见 §1；若审计提出 unref+kill 组合替代，评审
   点 = 孤儿化语义与优雅终结取舍。
4. **failsafe 预算形**：`max(2000, 750×N)+timer` 落码据 RED 实测校准
   回票；兜底 timer `.unref()` 防 timer 自身钉循环。
5. **RED 基座**：复用 R7c/G7c 探针（现成），不新构探针形。
6. **版号**：三文件产品码 → cli bundle 确定变面 → 0.1.139 候；带 2 末
   版显文（§3）。
7. **web bundles 恒等预期**：§2 Δ 预注册含零触直证义务（落码后枚计，
   若非恒等即改道呈裁——照 h8 RED 改道呈裁先例形）。
8. **格 3 插入点**：session flush 后 hooks 前（判据形）；精确行位落码
   时据 gracefulShutdown 现序定，回票显文。
9. **terminateChild 逐台 500ms 串行预算**：多台场景 closeAll 总预算 =
   线性叠加，N 大时受 failsafe 兜底封顶——语义 = 超预算硬退优于无限
   优雅（fail-closed 纪律），显文不掩。
10. **issue 面**：本波无绑定 issue（⑮ 系 gate 判定单独立枚落池），
    无回帖义务。

相关：[[wstub1-stub-wave]]（⑮ 出处 + W-CRASH-1 先例）、
[[release-governance]]、[[l4-auth-0130-0134]]（带 2 末版账）。

## §8 判词侧审视（Atlasweb-F4 §8 落盘，2026-11-30）

对象 = **@08d9586b**（出稿版；落位三验 = 双远端 master 同指 + 工作树 diff 0
+ W-CRASH-1 收口链 bdaff154 在档 = §0 活码重核基线 @bdaff154 成立）。
方法 = §0 五点逐站源级实勘（含 closeAll 模块名全形扫 + gracefulShutdown
MCP 面全文件扫）+ §1 三格 spec 可行性核 + §2 判据/Δ 复核（制品级）+
§5 十自决 + 带账核。

- **锚① 站 1 handle 本体**：`spawnMcpStdioClient` 定义恰 :303；spawn 语句
  实址 **:312-315**（工单 :310-313 差 2 行，非阻随件①）`stdio:
  ['pipe','pipe','pipe']` 恰 :314 + **spawn 块零 unref**（全块唯
  error/close 两 handler）+ client 绑 :316 恰引——child 存活 + 三 pipe
  钉事件循环机制成立。
- **锚② 站 2 cleanup 全形**：connection.cleanup :413-417 三步逐字
  （stderr.off + client.close() + await terminateChild）；
  terminateChild = SIGINT→sleep(100)→SIGTERM→sleep(400)→SIGKILL 链逐字 +
  isPidAlive `process.kill(pid, 0)` 探测（:128-133）——closeAll 对
  connected 态充分 ✓。
- **锚③ 站 3 根因（出口缺调用）**：closeAll **模块名全形扫**——产品调用
  恰二（handlers/mcp.ts :297/:374，两 finally「spawned stdio 子进程清理，
  防孤儿」）+ resetMcpConnectionManager :545（测试面，工单 :537-546 ✓）；
  ide.ts:1265 closeAllDiffTabs 异名排除。print.ts **:1413-1414** 自然退出
  注记恰引（「runHeadless 返回 → 进程自然退出」）——headless 正常完成
  出口零 MCP teardown = 病根成立；non-blocking ⑤ 支 `void connectAll()`
  :494-502 恰引；#13（2aa59ab2 格 4）异 handle 定谳采认（stdin 用户输入
  面 vs MCP child 句柄面，同族异 handle 复证成立）。
- **锚④ 站 4 TUI 异形**：gracefulShutdown failsafe :408-424（
  `Math.max(5000, sessionEndTimeoutMs + 3500)` + 注释自证「cleanup hangs
  (e.g., MCP connections)」恰 :408）+ **gracefulShutdown 全文件 MCP 面
  恰 1 行 = :408 注释行**（cleanup 清单零 MCP closeAll 直证）——TUI 病形
  = 孤儿化 + 退出延迟吃满 failsafe 预算成立，两面同根异形 ✓。
- **锚⑤ 站 5 pending 漏杀（新勘复核）**：closeConnection **:509-516
  逐字**（`if (!current) return` + `type === 'connected'` 才 cleanup +
  否则仅 `connections.delete`）+ spawn 发生点恰 :277——pending/连接中态
  child 在飞而 cleanup 不走，closeAll 漏杀机制成立，格 2 必要 ✓。
- **锚⑥ §1 三格 spec 可行性**：格 1 出口 teardown 位置判据（result 后、
  analytics flush 不前移）+ failsafe 兜底 timer（budget 落码据 RED 实测
  校准回票显文 = 预注册纪律 ✓ + `.unref()` 防 timer 自钉）；格 2 非
  connected 态 child 在飞 → terminateChild + connected 判据语义不改
  （failed/disabled 登记 zero-child 不触）自洽；格 3 插入窗**现序直证**：
  :445 `runCleanupFunctions()` → :471 `executeSessionEndHooks` 之间在场
  （§5-8 落码定形回票显文判据可行）；**不采 unref 全局形**自决成立
  （孤儿化 + in-flight 截断险 vs 优雅终结，terminateChild 链在场即正确
  工具）。
- **锚⑦ §2 判据面**：RED = R7c 探针复刻 @0.1.138 制品（r-20261130-wissc-c2-gate.md
  §4-2 现成基座引用合——判词门 C2 gate 轮已核该分账）；GREEN 五腿完整
  （自退 exit 0 + wall 实测记录 + child 回收 ps 退出前后对照 + 格 2
  NONBLOCKING=1 腿 + 格 3 TUI 启动即退腿）；负对照双腿（零 MCP 照常 +
  `atlas mcp` 子命令出口零变）；判据面完整可判。
- **锚⑧ §2-Δ 预注册复核**：cli.js 变（三文件皆 cli 图）✓；**三 web
  bundles 恒等预期——判词侧制品级直证：现役 0.1.138 三 bundles
  （web-contract / web-session-runtime / web-session-runtime-execution）
  mcpConnectionManager / spawnMcpStdioClient / MCP_CONNECTION_NONBLOCKING
  三 pattern 枚计全 0/0/0 ×3**（mcp 面不入 web 图源面成立，格 3
  gracefulShutdown 亦 tui 面）；fileCount 恒等；**closeAll 2→4 枚计**
  （+print.ts 格 1 + gracefulShutdown 格 3）自洽（现 gracefulShutdown
  closeAll 零命中直证 = 格 3 纯新增）；carry-over 锚组照 0.1.138 §4 维持
  ——预注册完整可判。
- **锚⑨ §5 十自决复核成立**：两面同波（同根异形，格 3 拆波即孤儿面滞留）
  / 格 2 并波（同函数族）/ unref 不采 / 预算校准预注册 / R7c 基座复用 /
  **版号 0.1.139 = 带 2 末版**（0.1.139 后新鲜亲署 + 「无亲署波停 gate 后
  待授权」fail-closed 排程 ✓——[[l4-auth-0130-0134]] 对表：带 2 余
  0.1.139 一版）/ web 恒等非恒等改道呈裁义务 / 格 3 插入点落码定形 /
  terminateChild 串行预算 failsafe 封顶显文 / 无 issue 回帖义务——十条
  全闭环。
- **随件三则（零阻塞）**：
  1. **spawn 行号勘正**：spawn 语句实址 :312-315（工单 §0-1 :310-313 差
     2 行）+ client 绑 :316 ✓——Main 落码引用时勘正（机制零影响）。
  2. **closeAll 2→4 枚计口径显文**：产品调用点计（handlers/mcp.ts
     :297/:374 → +print.ts +gracefulShutdown = 4）；resetMcpConnectionManager
     :545 测试面不计——gate/T6 复算按此口径防口径混淆。
  3. **格 3 落位基点**：现序直证 :445（runCleanupFunctions）→ :471
     （executeSessionEndHooks）插入窗在场——回票显文参照此基点。
- **报裁项：无**。

**Verdict：PASS**（§0 五点独立实勘全合〔根因出口缺调用 + pending 漏杀
新勘 + TUI 异形均源级直证〕+ 三格 spec 可行性核毕〔插入窗现序直证〕+
判据面完整含负对照 + Δ 预注册制品级直证〔三 bundles 0/0/0 ×3〕+ 十自决
成立 + 带账带 2 末版 fail-closed 排程核毕）。§3 波序照常——双门齐 →
双信号 → Main 落码 → f4 全量核验 → gate → 0.1.139 段 L（带 2 末版；
若届时无新鲜亲署，波停 gate 后待授权）→ T6 → 收口（⑮ 销）。

## §8-R 折入版复核记（Atlasweb-F4 §8 复核轮，2026-11-30）

对象 = **折入版 @113640e3**（出稿 08d9586b + Atlas-reveiw 必改 3 全采折入 +
原 §8 追加；落位核 = 三源同值 113640e3×3〔master/origin/gitcode〕+ 工单
工作树 diff 0 + 原 §8 段逐字保持〔段级核对：锚①-⑨ + 随件三则 + verdict
文本与判词门落盘版吻合〕）。方法 = 折入三点微核（Main 请求「轻量微核非
重判」）+ 格 2 重钉机制独立实勘（非背书：不采信审计结论，源级重验）+
判词门自缴勘销。

- **复核① 格 2 机制重钉（审计必改 1）——成立，判词门独立实勘确认**：
  connections Map set 点恰四 = :238（fail）/ :257（markBlocked）/
  :336（closeOnDrop failed）/ :419（connected）——零 pending/connecting
  态条目；pending Set 仅存名字（add :492 / delete :505 finally /
  读 :528）；pendingConnects :220 = Promise 去重键零 child；child 引用 =
  connectStdio（:261 起）闭包局部（spawn destructure :277，仅 closeOnDrop
  :343 与 catch 面 :427 两 `void terminateChild` closure 捕获）——**不落
  任何 name-keyed 结构 → closeConnection :509-516 `if (!current) return`
  对 pending 态直返、closeAll :523-527 仅遍历 connections.keys()，
  in-flight child 不可达直证**。初稿「closeConnection 非 connected 态终结
  child」不可实现定谳 ✓；重钉 spec（pendingChildren: Map<string,
  ChildProcess> 旁账；connectStdio spawn 后 set / **connectOnce** finally
  清〔:466 起，pending.add :492 / finally :505 在场〕/ closeAll 遍历
  connections ∪ pendingChildren）可行性成立：成功转 connected 序（:419
  set → 返回 → finally 清）零双处理，且 terminateChild kill 链全
  catch-and-return（:151-153/:161-163/:172-174）+ isPidAlive 探测 = ESRCH
  吞错，与既有 `void terminateChild` 幂等共存 ✓。头注勘正义务
  （「connections Map（4 态）」实况两态，注释实址 :23-24）采认。
- **判词门自缴（诚实账）**：原 §8 锚⑥「格 2 非 connected 态 child 在飞 →
  terminateChild + connected 判据语义不改自洽」**可行性面勘销**——判词门
  核了分支语义（connected-only cleanup + failed/disabled zero-child 登记
  不触）但未验 child 引用可达性；锚⑤漏杀必要性维持成立，可行性判断被
  审计必改 1 勘正，重钉采纳。教训同族 = 陷阱 5：「可行性」断言须验引用链
  全形，非仅分支判据。
- **复核② 格 1 timer clearTimeout + 插入锚（审计必改 2）——成立**：
  公共尾实勘 = 错误支 :2144-2145（`process.exitCode = 1`）→
  flushDebugSink **:2154** → teammate 强退块 :2159-2164
  （`teammateDrainRequested > 0` → 2s grace + `process.exit(process.exitCode
  ?? 0)`）——折入版 :2146-2154 汇流区 / :2159-2164 / :2154 引用全合 ✓。
  掩蔽机制成立：无条件臂 timer（t0+2000 forceExit(0)）抢占 :2162-2163
  grace 定时 → 错误运行 exit 1 被掩为 0 = W-D-A RED #3 不变量回归；
  「settle 后 clearTimeout（try/finally）+ timer 仅罩 MCP 终结段 + 空面
  不臂」正解 ✓。print.ts 已持同单例 mcpManager **:1279** 恰引 ✓（复用 vs
  `getMcpConnectionManager()` 等价，落码取舍显文义务在案）。原 §8 锚⑥
  failsafe 面不扰维持 ✓。
- **复核③ G-2 慢 initialize 变体（审计必改 3）——成立（判据面更新非
  反转）**：假绿机制认可（健康握手毫秒级 + run 秒级 → 出口时已 connected
  → NONBLOCKING=1 腿退化格 1 面复用 = 假绿禁形）；变体腿（env 延迟
  3000–10000ms ≥ run 时长）钉「出口时 pending 真态」→ 真证 pendingChildren
  旁账回收 ✓；MCP_TIMEOUT 30s 面（mcpBridge.ts:47 注释「连接超时
  MCP_TIMEOUT 30s 面逐字保留」）→ 延迟 < 30s 保 RED 挂窗自洽 ✓。原 §8
  锚⑦ GREEN 五腿语义维持，增变体腿 = 更新 ✓。
- **建议 3 采认核**：插入锚公共尾显文（格 1 内）+ Δ 枚计口径（产品调用点
  计 2→4；grep 全文本**代码行**现值 5 处 = interface :200 + impl :523 +
  测试 reset :545 + handlers/mcp.ts :297/:374——注释 2 处与 ide.ts:1265
  closeAllDiffTabs 异名正确排除；gate 复算附表义务在案）+ carry-over 两块
  分列（三 pattern 8=8 ∥ 锚组 7 组）——三项折入文本核对成立 ✓。
- **随件行号 nit 二则（非阻，落码引用时勘正）**：① pending Set
  add/delete 实址 :492/:505（折入版 §1 格 2 写 :495/:508，差 3 行）；
  ② manager 头注「4 态」注释行实址 :23-24（折入版写 :18-19）——机制零
  影响，头注勘正义务本身采认。
- **报裁项：无。**

**Verdict（折入版 @113640e3）：PASS 维持**——三点微核全成立 + 格 2 重钉
独立实勘确认 + 原 §8 锚面除格 2 可行性自缴勘销外全部维持 + 建议 3 采认
核毕。**双门齐**（Atlas-reveiw 审计折入 + 判词出稿版 §8 + 本折入版复核
记）→ 候双信号（Main 落码 + e2e gate）→ 0.1.139 段 L（带 2 末版；无新鲜
亲署则波停 gate 后待授权）→ T6 → 收口（⑮ 销）。

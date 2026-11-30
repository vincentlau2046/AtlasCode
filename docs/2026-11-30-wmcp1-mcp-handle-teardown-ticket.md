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
   `spawn(cmd, args, { stdio: ['pipe','pipe','pipe'] })`（:310-313）**零
   unref**，child 存活 + 三 pipe 开 = 事件循环 handle 钉住。client 绑
   stdout/stdin（:316）。
2. **cleanup 全形在场**：`src/mcp/mcpConnectionManager.ts:413-416`
   connection.cleanup = `stderr.off('data') + client.close() +
   await terminateChild(name, child)`；`terminateChild`（:141-172）=
   SIGINT→100ms→SIGTERM→400ms→SIGKILL 链（`process.kill(pid)`，pid 存活
   探测 :126-131）。**closeAll 语义对 connected 态充分**。
3. **根因 = 出口缺调用，非 closeAll 语义**：产品路径 closeAll 调用点
   枚举恰二——`src/cli/handlers/mcp.ts:297/:374`（`atlas mcp` 子命令
   serve/call 出口）+ `resetMcpConnectionManager`（:537-546，测试面）。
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
   态漏杀 → non-blocking 支（print.ts:486-508 ⑤
   MCP_CONNECTION_NONBLOCKING）run 早于连接完成时，出口 closeAll 仍不退。
   修形必须覆盖（fail-closed 纪律）。

## §1 修形 spec（三格）

**格 1（headless 出口 teardown，主格）**：`src/cli/print.ts` headless
主流程 run 完成、result 输出毕、函数 return 前，插入 MCP 终结序：

- `await getMcpConnectionManager().closeAll()`（connected 态逐台走既有
  cleanup → terminateChild 链，单台预算 ≤~500ms）。
- **fail-closed 兜底**（TUI gracefulShutdown failsafe 先例形）：
  closeAll 外层 failsafe timer（`setTimeout(forceExit(0), budget).unref()`，
  budget = `Math.max(2000, 750×N台)`，N = 起连台数；落码时据 RED 实测
  wall 校准并回票显文，预注册不凭直觉照 0.1.130 段 L 教训）——closeAll
  挂超预算仍硬退，**进程必退**为不变量。
- 位置判据：result 印出之后、analytics/telemetry flush 序不前移；
  closeAll 完成于进程自然退出前。

**格 2（pending 态 closeAll 补漏）**：`mcpConnectionManager.ts
closeConnection`——非 connected 态若 child 在飞（pending/连接中 spawn
已发生），cleanup 同样终结 child（terminateChild）；connected 判据不改
语义（登记面 failed/disabled 零 child 不触）。non-blocking 支 run 完成
时未完成连接的 child 由格 1 出口统一回收。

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
  pid 零残留：ps/退出前后对照）+ 格 2 腿（MCP_CONNECTION_NONBLOCKING=1
  同探针 run 完成 → pending/connected 全部 child 回收自退）+ 格 3 腿
  （TUI 有 MCP 配置启动即退 → child 回收 + 退出 wall ≤ 既有 failsafe
  预算）。
- **负对照**：零 MCP 配置 headless run 照常（exit 0 时长不回归）；
  `atlas mcp` 子命令出口（handlers/mcp.ts :297/:374）行为零变。
- **Δ 预注册**：cli.js 变（print.ts + gracefulShutdown.ts +
  mcpConnectionManager.ts 均 cli 图）；**三 web bundles 恒等预期**（mcp
  面不入 web bundle 图——落码后枚计直证零触）；fileCount 恒等；枚计表
  口径（工单 §2-3 审计建议 2 先例）：closeAll 调用点 2→4（+print.ts
  出口 + gracefulShutdown）+ closeConnection pending 分支新形 + 兜底
  timer 形；carry-over 锚组照 0.1.138 §4（claim 4/二次注入 1/NoopSeam 3
  8=8 等逐字维持）。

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

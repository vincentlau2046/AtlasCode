# W-MCPPANEL-1 工单 · AtlasWeb MCP 面板 CLI 面（inventory + probe）@ 0.1.151

- 出单：atlas-mainline-f4 · 2026-12-17 · 状态：v1.2（审计链闭 v1.1 PASS 零必改；本版折入实施面勘察落定 §6a-2/§6a-3 定谳形 + K02 bun 运行时注记，源自 Main W0+W1 回报）
- 需求锚：PR #43 `codex/mcp-web-inventory` @26b20538（草稿，MERGEABLE，2 commits 纯契约文档零产品码）
- 设计锚：SDD 交接版 1.0（PR #43 评论 2026-12-17T15:03:34Z）+ 验收矩阵 31 项（C01–B03）+ CSV 记录表（评论 15:03:48Z / 15:07:55Z）
- 基线：master == origin/master @ 3d5da079（0/0 对齐）；AtlasWeb 对端 0.1.34 候选

## §0 需求与 f4 活码重核（实证闭合）

SDD §2「现有代码和改动位置」全表 11 项对现树 3d5da079 逐一核实（行号语义 = 定位锚，非文件长度）：

| SDD 主张 | 现树实证 | 判 |
|---|---|---|
| `src/atlascode/cli.ts` 约 80 行 models resolve 早分发先于全局装配与 TUI | cli.ts:90-100 `models resolve` 窄分发块，先于 :102 `isTuiInvocation` 判定 | ✅ |
| `src/cli/handlers/modelsResolve.ts` | 存在（101 行） | ✅ |
| `src/cli/print.ts` 约 1420 行 settings.mcpServers 与 cwd/.mcp.json 合并 | print.ts:1419-1421 discoveryInput / getMcpDiscoveryInput + settings.mcpServers + cwd/.mcp.json | ✅ |
| `src/mcp/mcpConfig.ts` buildMcpServerConfigs | mcpConfig.ts:103 | ✅ |
| `src/mcp/mcpPolicy.ts` 约 231 行 checkMcpServerPolicy（deny 优先、空 allowlist 全拒） | mcpPolicy.ts:231 恰函数定义位 | ✅ |
| `src/mcp/mcpConnectionManager.ts` 约 280、510 行 | :280-281 `ATLAS_SHELL_PREFIX` finalCommand/finalArgs 临启动重读；:511-513 sse/http/ws → fail(FORWARD_SEAM) | ✅ |
| `src/mcp/mcpJsonRpc.ts` 约 312 行 spawn 未显式传 cwd | :312-315 `spawn(opts.command, opts.args, { env, stdio: 3 pipe })` 确无 cwd 字段 | ✅ |
| `src/mcp/mcpFetch.ts` 约 226 行工具缓存按名复用、部分错误转空数组 | :216-217 `toolsCache.get(connection.name)`；:220-235 `if (!result?.tools) return []` 吞错面 | ✅ |
| `disabledMcpServers` 仅 TUI 面 | mcpConfig.ts:27 仅裁登记注释零代码消费；持有面 = src/tui/utils/config.ts:111 | ✅ |
| ConfigScope 多值枚举 | src/kernel/types/configScope.ts:23 | ✅ |
| `src/mcp/index.ts` 公共出口 | 存在（107 行） | ✅ |

结论：**SDD §2 现状表全部成立，无幽灵锚**。SDD 的实施动作面（共享输入构造、早分发仿形、快照只读、显式 cwd、严格列举、绕开缓存吞错）与现树缺口一一对应。

## §1 契约要点（docs/atlasweb-mcp-inventory-contract.md @26b20538）

1. 双独立命令：`atlas mcp inventory --json --schema-version 1`（纯配置面枚举：不连接/spawn/枚活工具/触发 hook/写配置）+ `atlas mcp probe --server-id <id> --revision <rev> --json --schema-version 1`（单服务器显式探活）。
2. 退出码三分：0 合法协议响应 / 2 参数或版本错 / 1 内部失败；非零退出 stdout 恒空。
3. wire 枚举封闭：scope = user/project/local/policy/plugin（local/policy/plugin 保留位，现产出仅 user/project）；transport = stdio/http/sse/other；status 六值 connected/failed/timeout/auth_required/stale/denied。
4. probe 判定序（契约表序）：denied（未知 ID/禁用/策略拒绝/信任拒绝）→ stale（revision 不符）→ auth_required → timeout → failed → connected；四前置拒绝零进程零连接；denied 优先于 stale。（注：auth_required/timeout 系互斥失败模式非优先序，按契约表序书写的齐。）
5. revision = 带密钥摘要（HMAC），密钥由 AtlasWeb 宿主启动时生成经专用管道（fd 3）供给两次调用；ID 绑定 K 外独立哈希使宿主重启后旧目标 stale 而非 unknown（「K」系 SDD §5.3 推荐形词汇，契约原文仅字符集正则 + opaque keyed digest 语义，非契约文本）。
6. 红线：inventory/probe 均禁输出 endpoint/command/args/headers/env/凭据/原始配置/错误栈/工具描述；禁批量探测；禁 tools/call；不导入 TUI disabledMcpServers。

## §2 f4 采认裁定

1. **契约采认**：PR #43 评论链四轮评审（AtlasWeb 侧 4 点澄清 → 双向回应 → 三项硬性发布要求确认）已闭环；需求方确认在案（评论 14:41:05Z）。契约作为 v1 实现依据。
2. **SDD 采认**：交接版 1.0 作为实施设计依据；§0 活码重核全锚点命中（见上表）。SDD 中标注「建议」项（FD 3、32 字节密钥、摘要编码、超时预算 3s/15s/2s、模块名、超限处理、远程技术路线）为设计推荐值，两端调整须同步夹具，不构成契约违反。
3. **三项硬性发布要求**（评论 14:41:05Z，正式发布包验收）：
   a. 密钥来源与生命周期：优先已有可只读复用专用密钥；否则宿主随机密钥专用管道复用；独立 CLI 缺钥 exit 1 stdout 空；密钥不进命令参数/日志/响应/MCP 子进程环境，传钥 fd 不被子进程继承；宿主重启后旧 revision 失效，刷新清单即可（= §1-5 重启后 stale 形，两处同源）。
   b. 同一连接快照：probe 解析最终命令/参数/cwd/子进程环境与远程地址/请求头/认证输入为一份快照，策略检查 + revision 比对 + 连接共同消费；校验后不重读可变输入；原 mcp list/get 行为不变。
   c. 拒绝优先级与实物测试：npm 安装包双独立 CLI 进程验收；等价配置 revision 复用；凭据变化仍允许 → stale；策略拒绝 → denied 优先；两拒绝均零启动零连接；校验与连接之间改变环境实际启动参数仍来自快照；子进程拿不到摘要密钥。
4. **版本指派**：本波 = **0.1.151**（SDD 授权发布方定版；f4 段 L 单点指派）。
5. **波界**：仅收紧新命令面；`mcp list/get` 语义保持不变（契约显文）；TUI 零变；禁新增 CLI 参数或 wire 枚举（SDD 显文）。

## §3 实施段位（SDD §8 W0–W6，TDD：每步先写复现测试）

| 段 | 交付 | 验收 | 对应矩阵 |
|---|---|---|---|
| W0 基线 | 对照附录/分支/Web 候选，记录 lint/测试/远程依赖现状；管道双方负责人+传输方案定案 | CI 三处既有 boundaries 报错按实际重跑为准 | B01 |
| W1 宿主与入口 | 小型收发夹具验证专用管道 → 早分发 + 严格参数解析（仿 models resolve 形） | K01–K04、C01 | |
| W2 清单 | 纯发现/覆盖/规范化/策略投影/revision/输出上限 | I01–I04、S01 | |
| W3 拒绝 | 会主动报错的连接工厂验证绝不被调用 + 实测计数 | P01–P05 | |
| W4 stdio | 只消费快照的连接/严格列举/清理/隔离（mcpJsonRpc spawn 显式 cwd；绕开 mcpFetch 缓存与吞错路径） | K05、S02、T01–T03 | |
| W5 远程 | 真实 HTTP + SSE（Streamable HTTP / 传统 SSE / other → failed） | S03、R01–R04 | |
| W6 双端交付 | 干净安装/回归/真实面板/双平台复验 | W01–W03、B01–B03 + 三硬性要求留证 | |

实施纪律（SDD 显文 + 项目制度叠加）：
- 开工前 `git fetch --prune` / `git status -sb` / `rev-list --left-right --count` / `branch -r --no-merged` 重核（本单 §0 基线已预核：master 与 origin 对齐，无并行未合并工作）。
- Mac 端（homemac）按双端单主线裁定同步实施；W6/B03 双平台复验须 Mac 侧参与。
- 回报格式按 SDD §8 末段：基线 SHA、已完成段、变更文件、命令、通过/失败编号、实际计数、未覆盖项、下一步。
- npm 操作一律 `--registry https://registry.npmjs.org`；npm publish 走 cd-in-dir 形；共享 checkout commit 路径限定。

## §4 版本与发布授权

- **段 L 预授权**：用户本人于本 session 亲键（2026-12-17）：「另外版本的发布授权提前给。」——记档为本波（PR #43 实施链，0.1.151 起）各版本段 L 预授权。
- **授权非跳门**：gate（bun 全仓账）、双门、发布件直验三层形（tip 现建 cmp + 特征字面 + 公开面实跑）、SRI 留档、双 org deprecate 纪律照旧全跑；预授权仅免除逐版再请签。
- 超本波范围的版本（无关本契约的插入波）仍需用户新鲜亲署。
- 发布面：@atlasharness 主 + @atlaswork 镜像同 tgz；对外文档统一 @atlaswork。

## §5 角色分工与信号面

| 方 | 职责 |
|---|---|
| atlas-mainline-f4（本 session） | 工单/活码重核/审计对接/gate runner 协同/段 L 执行/实物核/PR #43 关闭 |
| AtlasCode 架构实施Main | W0–W6 落码（TDD）+ W1 宿主侧管道改造属 AtlasWeb 仓部分按跨仓协同（双向通知 atlasweb-main） |
| Atlas-reveiw | 本工单 + 契约 + SDD 一致性复核审计（comm-matrix 泛化要求） |
| atlas-user-e2e | W01–W03 真实面板端到端（经既有委托关系；AtlasWeb 侧执行为主） |

双信号：工单落盘 push 后同时发 Atlas-reveiw（审计）与 Main（实施派发）。

## §6 门禁面（不豁免）

- gate 判定单落盘（user-e2e/reports/r-YYYYMMDD-wmcppanel1-gate.md）+ 双 counter 前置发布。
- 发布件直验三层形为本波 P0 必腿（0.1.148 陈旧 dist 教训入制）。
- help 快照对照物 = 同代最近发布件（0.1.150）。
- SRI 留档 docs/sri/v0.1.151.md 四值。
- CHANGELOG 破坏面显文（新命令 additive；红线条目按契约 §redaction 述）。

### §6a 预注册形（Atlas-reveiw 必改 1 折入，gate 偏差照此披露）

1. **bun 确定账**：开工 tip（cfaf16f0+）基线全绿 ±0 记账；此后有向 delta 逐条列名（W0–W6 TDD 新测试件为预期主体），gate 判定单对账。
2. **help/canon/载体 Δ 预注册**（v1.2 实施面勘察定谳形）：本波 inventory/probe 走 bin 壳早分发（models resolve 同形），**parse.ts/main.tsx 注册面零触碰 → 主 help Δ=0、`atlas mcp` 子 help Δ=0**（inventory/probe 为纯早分发缝位，不出现在任何 help 面——暂拟「新 mcp 命令行」非零 Δ 形作废记档）；canon 105@15 零变预期维持；载体 Δ（cli.js sha 等）gate 时实测预注册 + SRI 对账（W-MODELCFG-1 §3-3 形）。
3. **双 parser 一致性腿**（W-MODELCFG-1 §3-4 先例）：**v1.2 落钉定谳 = headless-only 注册形**（Main W0+W1 实测 diff 仅 bin 壳 cli.ts + 新增 2 源文件 + 2 测试件，main.tsx/parse.ts 零触碰）→ 本腿按预注册备选改判「**headless-only 注册 + TUI mcp 族零变对拍**」。
4. **AtlasWeb 对端联动**：W1 宿主侧管道改造属 AtlasWeb 仓（§5 路由已定，双向通知 atlasweb-main）；AtlasWeb 0.1.34 候选联动注意 carrier pin 版本面。
5. **K02 bun 运行时注记**（v1.2 折入，两端夹具同步）：bun 下 `close(fd)` 不解阻塞线程池挂起 read——CLI 读端 deadline = Promise.race 提前结算 + close 真取消（fd 关闭为取消本体；SDD §6.3 禁「单 Promise.race 留后台工作」已规避）；`fs.promises.read` 对管道 fd 在 bun 返回 `bytesRead=undefined` → 定形 callback `fs.read` promisify。宿主侧仅写端不受影响。

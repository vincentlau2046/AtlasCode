# 挂账池排程单——六件 → W-FC 系四波（f4 排程，2026-11-28）

> 出处：F6-PAGE UI 消费工单 §9 收口裁定「挂账池维持（未排程）」六件 + 用户
> 2026-11-28 排程指令「那你现在排一下吧」。本单 = 波划分 + 载体映射 + 波序；
> 各波仍走既定制度（波前 §0 活码重核 + §5 审视记录 → 工单双门 → 双信号）。
> 排程依据 @ master `1c590aef`（0.1.130 发布链终态）。

## §1 波划分（六件 → 四波）

| 波 | 内容（挂账池原编号） | 版号候 | 域 |
|---|---|---|---|
| **W-FC-1** | ④ ledger 行为修（issue 前置拒绝 oversized 单 payload）+ ⑤ onActiveEvict 悬空接线 | **0.1.131** 候 | AtlasCode web-session-runtime（同文件族：cursorLedger.ts + follow.ts + readonlyRuntime.ts） |
| **W-FC-2** | ① follow 200 流内错形 UI 区分度 + ② `--workspace` 目录缺席静默接受加固（fail-closed 家族并池，§8-1 判词侧建议） | **零 AtlasCode 版号**（AtlasWeb 0.1.4 候走 AtlasWeb 发布链） | **域勘正（W-FC-1 收口后波前活码重核定谳，2026-11-28）**：①② 均 AtlasWeb 全域——① web-code 消费侧（controller 单一泛 error 面 + follow 订阅零区分消费）+ ② web-host `launchCli.ts:63-67`（`--workspace` 实址在 AtlasWeb 非 AtlasCode；对照 `--static` httpHost.ts:223 校验先例）；AtlasCode 侧零触碰 → L4 带不消耗 |
| **W-FC-3** | ⑥ g1 `toHaveCount` RED-face artifact 第三例（判别件口径修正——判别专用断言改 scrollUnion 权威口径落件） | **零版号** | AtlasWeb e2e 判别件（语义面——判别对象系 AtlasWeb e2e gate 资产）；落件实址 = AtlasCode `user-e2e/atlasweb-g-legs/`（域述勘正随收口，工单注记②） |
| **W-FC-4** | **⑦ carrier json 构建面再生核**（域勘正拆波：⑦ 由 ③ 波前检查项升独立波先行——波前已根因复现直证：`npm pack` 不跑 `prepublishOnly`，段 L pack→publish tgz 路径静默跳过 emitter，registry 0.1.131 制品 bundles 新鲜+json 陈旧同体制品分裂） | **0.1.132 候**（package.json scripts 变 = 打包面） | AtlasCode 构建面（工单 `docs/2026-11-29-wfc4-carrier-regen-ticket.md`；修形 = prepack 接线 emitter，src/packages 零触） |
| **W-FC-5** | ③ tsc 清零（**AtlasWeb 2080 件**——域勘正第二例：2072 出处 = viewport 根修工单 §6-4 AtlasWeb 预验 @020f3cb，排程原划「AtlasCode 全仓」系转写勘误；AtlasCode 本仓 typecheck 现值 0 错直证 @19538207） | **零 AtlasCode 版号**；候 AtlasWeb 0.1.5（若触 bundle 面；type-only 预期零字节变则零版号收口） | AtlasWeb 全仓类型硬化（独立波；判据形 = 版本钉 `bunx -p typescript@5.9.3 tsc --noEmit -p tsconfig.json`；现值 2080 @3391e6b，类型分布 TS7026×778/TS5097×396/TS2307×235/…） |

并池依据：④⑤ 同文件族（cursorLedger.ts 一处收口）+ ①② 审视期已裁定同族
记账（fail-closed 张力面）；⑥ 独立于产品码（纯判别件）；③ 体量大且独立。

## §2 载体账与带内约束（L4 带状授权）

- L4 带状授权（用户 2026-11-28 亲署）= 0.1.130–134 五版发布步预授权；
  0.1.130/0.1.131 已执行闭环（W-FC-1），**带内余量 = 0.1.132–134 三版**。
- 本排程 AtlasCode 载体版需求（W-FC-4 拆波勘正后）= 仅 W-FC-4（**确定
  打包面**，package.json scripts 变，0.1.132）→ 带内覆盖充裕；**0.1.134
  之后若仍有新版需求需新鲜亲署**（带不外溢）。
  W-FC-2 走 AtlasWeb 发布链（AtlasWeb 0.1.4 候，段 L 形 + 镜像纪律），不消耗
  AtlasCode 带。
- W-FC-3 test-side-only 零打包面 → 锚不重出、不占版号（viewport 根修
  @9b28206 先例：重建核验字节恒等即直证）。
- 各版仍各自 gate PASS + 双门 + 常规段 L 链（授权非跳门）。

## §3 波序与并行面

- **串行/并行面（W-FC-4 拆波后修订）**：AtlasCode 载体链内串行（每版一 gate 一发布
  链，0.1.130 段 L 时序教训）；W-FC-4（AtlasCode 打包面）与 W-FC-5
  （AtlasWeb 域）跨仓无载体互斥，可并行推进（各自工单/双门/发布链独立）。
- **并行面**：W-FC-3（零版号）可随时插入，不阻串行链。
- **既定版本自动推进**（用户 2026-10-23 裁定）：各波收口后 f4 直接起下波，
  不逐波要触发；每波开工前波前方案环节照旧（§0 活码重核 @ 届时 master +
  §5 审视记录，默认自决闭环）。
- **S3b/W-D 阻塞/已裁项**维持登记不排（原口径不变）。

## §4 预注记（开工波前重核项）

- **W-FC-2**（域勘正版随件改写）：② 触 AtlasWeb web-host launchCli →
  **AtlasWeb server bundle 变**（非 AtlasCode cli.js——cli 恒等三连面不受扰）；
  ① 触 web-code 消费/呈现面 → AtlasWeb client bundle 变 → 两修形均入
  AtlasWeb 0.1.4 候载体 → **锚 #5 重出链**（确定性重建 + f4 实勘，工单
  `AtlasWeb/docs/2026-11-28-wfc2-failclosed-ticket.md` §2 格 8）；原 CLI 侧
  预注记（gateTruthTable 重锚链）随域勘正作废。
- **W-FC-1** 预期 runtime/execution sha 变 + cli.js 恒等（三连）；execution
  链教训在案（readonlyRuntime/limits 依赖链入 126-module 超集，Δ 账预注册
  不得凭直觉，按 0.1.130 段 L 实测法）。
- **W-FC-4**（⑦ 修形）package.json scripts 变 = **确定打包面**，0.1.132；
  bundles 零触 → cli/runtime/execution sha 恒等预期（格 4 五面 Δ 账预注册，
  工单 §1）。**W-FC-5**（③）type-only 修复预期零字节变，若触面据实占
  AtlasWeb 版号并走对应重锚链。
- **W-FC-2 判词侧 §8-4 登记（2026-11-28）**：AtlasCode `server --workspace`
  （main.tsx:2872）现挂一行 stub（server.ts:1）零消费——server lane 实装时
  波前须补目录校验定性（归本预注记池，非 W-FC-2 本波）。

## §5 工单状态

| 波 | 工单 | 状态 |
|---|---|---|
| W-FC-1 | `docs/2026-11-28-wfc1-ledger-evict-ticket.md` | ✅ **收口** @2026-11-28（全链终态：双门齐→a4552457→gate GATE-PASS→0.1.131 段 L→pin bump 9e2b0aa→锚 #4 实勘 PASS→T6+carrier 复判 GATE-PASS；收口文书 `docs/2026-11-28-wfc1-closure.md`；挂账 ④⑤ 销） |
| W-FC-2 | `AtlasWeb/docs/2026-11-28-wfc2-failclosed-ticket.md` @4b5d65e（终版=折入版+审计 §7+判词 §8；⑦ 已改归 W-FC-4 波前） | ✅ **收口** @2026-11-29（全链终态：双门齐→落码 a714dfd→gate GATE-PASS `r-20261129-wfc2-gate.md`（判词侧采认 6b999109）→0.1.4 段 L（双 org 直发 + SRI c9f6489 + pin micro 3391e6b）→锚 #5 实勘 PASS→格 8 载体对账 GATE-PASS `r-20261129-wfc2-carrier-014.md`（pw 8/8 artifact 级）；收口文书 `docs/2026-11-29-wfc2-closure.md`；挂账 ①② 销） |
| W-FC-3 | `docs/2026-11-29-wfc3-g1-discriminator-ticket.md` @4438e18f（折入版+判词 §8 @0b7ca471） | ✅ **收口** @2026-11-29（双门齐→lane 落盘三件 sha256 回执→Main 代 path-limited 19538207 双远端→四钉独立终判全 PASS（f4+判词侧双源合流）；落件 `user-e2e/atlasweb-g-legs/`；收口文书 `docs/2026-11-29-wfc3-closure.md`；挂账 ⑥ 销） |
| W-FC-4 | `docs/2026-11-29-wfc4-carrier-regen-ticket.md` @28ab3f32（折入版 + 审计点核 PASS + 判词 §8 PASS） | ✅ **收口** @2026-11-29（全链终态：双门齐→落码 7e27e188→gate GATE-PASS `r-20261129-wfc4-gate.md`（判词侧采认 @041fe3be）→0.1.132 段 L（bump e638029e + tag 双远端 + 双 org 直发 68497cfe/17cbdff9 + round-trip 双 MATCH + SRI e51a7fca）→锚实勘全绿（重建 tgz 全件字节恒等最强形）→T6 GATE-PASS `r-20261129-wfc4-t6-carrier-015.md`（格 3 自洽腿首跑 TRUE + 基线 FALSE 对照）；收口文书 `docs/2026-11-29-wfc4-closure.md`；挂账 ⑦ 销） |
| W-FC-5 | AtlasWeb `docs/2026-11-29-wfc5-tsc-zero-ticket.md` @ac9e79d（折入版：双门回票全折——vendor 三难**双门合流裁定 @ts-nocheck 18 文件 pragma 采**〔V1/V2/V3 弃；f4 判别实证钉 5.9.3 对 .ts 实效：带 pragma exit 0/去 pragma TS7006 exit 2〕+ 类分勘正 1676/84/320 + 复合归账 GREEN + @types 指名钉 + 发布面直证 build-npm-package.ts 形 + Δ 账五面；判词 §8 @c09325af 留档） | ✅ **收口** @2026-11-29（全链终态含翻案弧：双门齐→双信号→落码 349ffee→**锚实勘双源翻案**〔build(ac9e79d)≠build(349ffee)：js +14B = 两处 const 提取运行时语句存活；e2e G3 首跑基线污染更正 GATE-FAIL；基线陈旧性定谳撤销〕→f4 裁定**候选 A 采**〔内联 cast 形，双树机械实证：类型充分 ∧ 字节中性〕→修形 **2c088a0**〔amend 单 commit 票面〕→**四源四值合流复验**〔字节中性终局，0.1.5 不触发〕→gate 终态 **GATE-PASS**（§9 复验轮三节形）→**零版号收口**；收口文书 `docs/2026-11-29-wfc5-closure.md`；挂账 ③ 销） |

挂账池滚动（W-FC 系五波全收口后）：①② 销（W-FC-2）；④⑤ 销（W-FC-1）；
⑥ 销（W-FC-3）；⑦ 销（W-FC-4：prepack 接线 + pack 路径 fail-closed 化 +
registry 自洽腿常态化，0.1.132 段 L 闭环）；**③ 销**（W-FC-5 全链终态
@2026-11-29：落码 2c088a0 内联 cast 修形 + 四源四值合流字节恒等 + 钉版
tsc exit 0，零版号收口——含 G3 翻案→修正→复验弧，收口文书三节登记面）；
**⑧**（适配器终态自动重连候选，S1 三态语义变更险面，W-FC-2 审计建议 3
落面）——待独立波另议不排程。带内余量 **0.1.133–134 两版**（W-FC-5 零版
号零耗）。**排程单六件使命完成（W-FC-1..5 全闭环）。**

**滚动新增（2026-11-29，W-ISS-A gate 分账① 落面）**：

- **⑨ bootstrapState.ts 双 stub 违 cache 契约（双 stub 同修面，判词侧
  源级复证 + f4 在盘直证 2026-11-29）**：`getApiKeyFromFd`（:260）+
  `getOauthTokenFromFd`（:261）同 `(() => ({})) as any` 形——返 `{}`
  非 `undefined` → 恒 cache 命中 → resolver 返垃圾对象 → **auth status
  恒谎报 loggedIn:true**，env -i + 空 HOME 亦然；**修形须双 stub 同改**
  （return null = #279 wave-C :247–253 在场先例），单修 api-key 留 oauth
  半病（oauth wiring 消费点 authFileDescriptor.ts:180）。三证据链：env -i node 复现 +
  strace 31 路径零凭据读 + bun 活源 debug（fdChannel KEY len=undefined）。
  **影响面两处（Atlas-reveiw 收口采认 2026-11-29 独立旁证补记）**：auth
  status 谎报 loggedIn:true + setup-token 引导误报（同 env -i 条件输出
  「Warning: You already have authentication configured via environment
  variable or API key helper.」= 同 stub 假命中第二显形）。
  同族 = engine-gate classifier unreachable + #279 wave-C 两修（同文件
  :247–253）漏网第三枚。独立 bug 波候选，非阻 W-ISS-A。
- **⑩ cosmetic**：W-ISS-A 修形 commit 684a44db 注释「四面注册」与
  五族清单列举差一（措辞面零行为）；随次触文件顺修或独立小波，不排。
- **⑪ print result 与 SDK schema 整体对齐**（W-ISS-B 审计注记 4 落面
  2026-11-29）：headless result 面 vs SDK schema 整体偏差——
  duration_ms/duration_api_ms/stop_reason/modelUsage 等字段缺席 +
  `as SDKMessage` cast 绕过校验；W-ISS-B 只补 permission_denials 最小
  additive，整体对齐独立候选（契约面对齐面，非阻）。
  **家族并记第二 producer**（W-ISS-B 收口采认审计注记 1，2026-11-30）：
  print.ts:1924–1937 inline 致命错误 result（旧仓错误 result 逐字面，
  error_during_execution；无模型等初始化致命形）不走 buildResultMessage，
  permission_denials 字段缺席——发布 0.1.134 env -i 实跑 JSON 直证。即
  「result messages always carry permission_denials」断言仅覆盖
  completed-turn / permission-blocked 的 loop 结果面；致命错误 producer
  零版号归 ⑪ 家族，回帖措辞已随之收窄（收口文书 §2-2）。
- **⑫ NPM_DEPRECATION_MESSAGE 组织字面（W-ISS-B f4 落码核验新发现
  2026-11-29，同 #7① 病族第三处——消息面非行动通道）**：
  `src/tui/hooks/notifs/useNpmDeprecationNotification.tsx:10`
  `NPM_DEPRECATION_MESSAGE = 'AtlasCode is installed via npm (npm install
  -g @atlasharness/atlascode; …)'` 硬编码主面名——@atlaswork npm 安装的
  TUI 启动提示指错 org（REPL.tsx:754 活消费，0.1.133 制品在位直证 = cli.js
  byte 17320222）。**工单 §0-1 清单外**（清单口径 = MACRO.PACKAGE_URL
  消费面 + UPDATE_PKG_SPEC，本字面系独立消息串）；同波裁定零扩格（消息
  面纯提示、无行动通道，GREEN 主钉 strace argv 不受扰；中波扩格须重双门
  不值）。修形候 = 模板化 `npm install -g ${UPDATE_PKG_SPEC}`（主面渲染
  逐字不变，镜像面自正）——W-ISS-C 波前复核候选 / 独立小波候选。**连带
  更正**：工单 §0-1 与 e2e 预注册「制品字面 3 处 = spec+polyfill+identity、
  修后降 1」归属错——f4 制品级上下文直证（0.1.133 cli.js 恰 3 处 =
  ①UPDATE_PKG_SPEC 定义 ②NPM_DEPRECATION_MESSAGE ③MACRO polyfill；
  identity PACKAGE_NAME 在 cli.js **零出现**〔buildUserAgent 不经
  PACKAGE_NAME，cli bundle 无消费者 → tree-shaken〕）；修后预期 = **2 处**
  （deprecation 消息 + identity 经 updateCheck 回落新活），非 1——e2e
  辅判别已发更正单（2026-11-29）。
- **⑬ inlinePlugins 契约违约（--plugin-dir 接线死面 + --bare 短路失效）
  —— 2026-11-30 审计勘正 + f4 独立复核合流改判；原判词门锚⑧ TypeError
  可达链不成立作废（⑨ 家族同谱系第五枚）**：`src/tui/bootstrapState.ts:133`
  `getInlinePlugins = (() => ({})) as any` + **:202 `setInlinePlugins`
  同为 `(() => ({})) as any`（no-op setter，stub 对）**——契约 = 数组而
  getter 返 `{}`。**勘正一（原可达链作废）**：TypeError 腿所属
  `src/tui/utils/swarm/spawnUtils.ts`（:66-67 `for...of`）**全仓零
  importer**（绝对/相对双 grep 穷举零命中）= 死代码不可达；活
  buildInheritedCliFlags = `src/swarm/spawnUtils.ts:63`（:18 明言
  getInlinePlugins 裁除不消费），PaneBackendExecutor 实址
  backends/PaneBackendExecutor.ts:33 导入的即此活件——原
  「buildInheritedCliFlags → PaneBackendExecutor」TypeError 链不经过
  stub 消费面。**勘正二（真缺陷面改判）**：活消费者三处——
  pluginLoader.ts:3188-3191 `{}.length > 0` 恒 false（inline 支永不
  加载，侥幸良性）；**loadPluginCommands.ts:438/:874
  `isBareMode() && getInlinePlugins().length === 0` 恒 false →
  --bare 模式短路失效（marketplace 自动加载不跳过，与码注文档语义
  偏差，非崩）**；setInlinePlugins = **调用在、效果零**（main.tsx:172 import +
  :886 preAction 守卫支 `setInlinePlugins(pluginDir)` + :887
  clearPluginCache 同支 → 均落 no-op stub，pluginDir 值不入状态；
  初稿「全仓零调用方」系 f4 grep `--include="*.ts"` 排除 .tsx 盲区，
  审计活码反证 :886 在场成立）→ --plugin-dir inline 面 = parse.ts:32
  裁登记明文的**有意死面**（「--plugin-dir 选项保留为惰性数据」）+
  残留调用挂 no-op（调用点去留随死面清理候选）。同文件 :146–150
  getIsRemoteMode 先例码注仍在档（:146–148 码注 + :150 export；判词门
  :136–139 引系未核转录，审计末轮点出微差）。**修形候**：getter 返 `[]`
  （合同形中性；行为变更显文 = --bare 短路恢复文档语义）；setter
  实写入 = 面激活决策（裁登记在案）超出 stub 修复、独立裁不入本条；
  死文件 tui/utils/swarm/spawnUtils.ts 清理候选。非阻 W-ISS-C
  （七格面零触）；bug 波候选。
- **⑭ getIsScrollDraining truthy stub（bootstrapState 同族第六枚，
  2026-11-30 f4 ⑬ 复核顺查新枚，未入判词门/审计面）**：
  `src/tui/bootstrapState.ts:151` `getIsScrollDraining = (() => ({}))
  as any`——**truthy stub**，恰触 :146–148 getIsRemoteMode 码注自警形
  （「a truthy stub (e.g. `() => ({})`) makes every `if (…)` return
  guard misfire」——码注在上一行，违例在下一行）。**活守卫三处恒
  触发（misfire 直证）**：gracefulShutdown.ts:278（orphan-check 30s
  interval 早退恒返 → **孤儿进程检测死面**，TTY 门内 TUI 面）∥
  ide.ts:637（IDE 探测循环恒 sleep(1000)+continue 至 30s 窗尽 →
  **自动 /ide 探测死面**）∥ useLspInitializationNotification.tsx:85
  （LSP init 轮询恒 return → **初始化状态/错误面不浮出**）。同文件
  :152 getLastAPIRequest 同 `(() => ({}))` 形（Feedback.tsx:212 报告面
  lastApiRequest 空 {}，良性候低险并记）。三消费全 TUI 面 →
  **headless 零涉（C1/C2 gate 面零触）**；修形候 = `() => false`
  （getIsRemoteMode :150 `() => _isRemoteMode` 同文件在场形）；真实
  scroll-drain 状态接线 = 面激活决策独立裁。bug 波候选（⑨ 家族）。
- **⑮ MCP transport 子进程句柄挂起（exit 门被非 stdin 句柄钉住——2026-11-30
  W-ISS-C C2 gate 分账 2 判词门独立枚落池）**：健康 MCP server 形
  （最小 stdio server 真 initialize+tools/list 握手）headless run 完成后
  **exit=124（timeout 击杀）**，R7c/G7c 双码同形——#13（stdin EOF 停流，
  0.1.136 已修）同族病异 handle 型：exit 门被 MCP transport 子进程句柄/
  事件循环引用钉住，非 stdin 面。gate 判定单登记「既有行为非 C2 回归」
  （四格范围外）。**池候 bug 波**：生产形先勘纪律（production teardown
  路径 vs gate 探针形差异——⑬ 孪生文件教训，可达性先证再定性）；
  修形候 = run 完成后 MCP manager teardown/子进程句柄释放面。判定单
  `user-e2e/reports/r-20261130-wissc-c2-gate.md` §4-2。

## 滚动销账（2026-11-30，W-STUB-1 全链终态 @0.1.137）

**⑨⑬⑭⑯⑫ 五枚销**（W-STUB-1 stub 契约家族七格；落码 Main 194a1871
→ f4 全量核验 PASS → gate **GATE-PASS** `r-20261130-wstub1-gate.md`
（对象 194a1871；格 2/3/6/7 TUI 行为腿降级登记充判，见 ⑰）→ 0.1.137
段 L 双 org `9d45a35a`/`b9547ef7` round-trip 三向 MATCH 139/139 →
T6 **GATE-PASS** `r-20261130-wstub1-t6-carrier-0137.md`（registry 实拉；
lane 零尾项）→ SRI `docs/sri/v0.1.137.md` @3294cc1d）：

- **⑨ 销** → 格 1（:260/:261 双 fd getter → `null` 诚实命中；连带
  测试面 3 func 文件显式 `ATLAS_OAUTH_TOKEN` 凭据 env = 诚实化非
  mock，偏差③全采不拆 commit）。
- **⑬ 销** → 格 2（:133 → `[]`，--bare 短路恢复；setInlinePlugins
  :202 不动 = 面激活界）。
- **⑭ 销** → 格 3（:151 → `false`，三守卫复活）+ 格 4 伴（:152
  getLastAPIRequest → `null`，Feedback payload 诚实化）。
- **⑯ 销** → 格 5（:114/:115/:162 counter 三枚 → `null`，
  throw-face → 意图中立 no-op；getPrCounter :206/:231/:247 三分支
  同根同修）。
- **⑫ 销** → 格 6（NPM_DEPRECATION_MESSAGE 模板化
  `${UPDATE_PKG_SPEC}`；制品级 @atlasharness 字面账 **2→1** 兑现 +
  全串倒锚 1→0 + 主面渲染逐字不变）。

格 7 普查勘正三枚（getSessionCronTasks→[] / getPromptId→null /
getScheduledTasksEnabled→false）随波同修（census 误判勘正折入，非
独立池枚）。

**action-stub 族单列账**（审计注记 1；`(() => ({}))` 非 getter 型
有活 TUI 消费全 no-op，按 setters 面激活口径不入波）：regenerate
SessionId / markPostCompaction ×3 / handlePlanModeTransition ×4 /
clearBetaHeaderLatches / setStatsStore / setUseCoworkPlugins ×4 /
resetSdkInitState / handleAutoModeTransition / clearInvokedSkills /
markScrollActivity / clearRegisteredPluginHooks ×2。后续 census 须含
action-stub 型活消费穷举（⑬ 孪生教训泛化）。

- **⑰ 新枚落池（P0 级，已排程 0.1.138 候 = 带 2 第四版）——TUI REPL
  boot 崩面（set-once 守卫二次注入硬错）**：
  - **形**：TUI boot 硬错崩（claim#1 = cli.ts:100 compose 前置 wire ∥
    claim#2 = REPL render 期 sandboxCompat.ts:34 → tui/factory
    .getCoreDependencies → kernel/state/injection.ts ledger 二次注入
    = 硬错）；headless 车道零涉。
  - **三组件归因（判词门考古定谳）**：S3b 5382d0d3（11-13，
    bootstrapState kernel 缝化+双组合根注入 = 缝本体）× S1 f92aea7e
    （11-21，B0 合同 §7 set-once 硬错守卫，0.1.127 入版）× P0-1
    d3259e2e（10-02，cli.ts:100 TUI 支前置 wire）——gate 报告原
    「S3b 守卫」单归因已勘正。
  - **证据五点**：0.1.133/134/135/136 解包域 + GREEN 194a1871 同崩
    双码对照（非本波引入不加重）；实机 13 存活实例 etime ≥2d7h
    （≤0.1.131 面启动）不构成 boot 正常证据。
  - **波前 §0 两补勘预注记**：(a) **0.1.127–0.1.132 引入窗补勘**
    （S1 守卫 0.1.127 入版 vs 首崩实录 0.1.133 之间的空白窗——
    sandboxCompat.ts:34 claim#2 入版点位考古 + 各版 TUI boot 实测）；
    (b) **触发条件分异变量勘定**（clean seeded HOME 五点全崩 vs 实机
    实例存活——sandboxCompat 触达条件 ∥ 实机 HOME/config 车道 ∥
    实例运行形）。P0 §0 补勘两预注记同源。
  - **用户面**：现役 TUI 会话（≤0.1.131 面启动 ×13）不受扰；**修复
    落地前勿重启现役 TUI 会话**（f4 巡检 etime 证据，2026-11-30）。
  - 判定单 `r-20261130-wstub1-gate.md` §4-2 + SRI v0.1.137 §5。
  - **波前补勘定谳（2026-11-30 两轮；工单
    `docs/2026-11-30-p0-tui-boot-crash-ticket.md` §0 全档，本条为指针
    amendment，原预注记文字保留存档）**：(a) **引入窗勘正 = 0.1.126 起**
    （f92aea7e `git tag --contains` 首入 v0.1.126——上「0.1.127 入版」
    勘正一格；版本变量死：0.1.131–133 崩链面零 diff，恰 cli.ts W-ISS-A
    面非崩链）；(b) **「实机 ×13 存活实例」勘销 = e2e 探针遗存**（/proc
    cwd `/tmp/atlasweb-e2e-*` + ATLAS_CONFIG_DIR 重定向空 cfg 直证，非
    用户实机）；**判别变量 = boot 是否达 REPL transcript 渲染**（h3
    onboarding-completed seeded 形 = 必崩〔lane §4-7 显文已兑现〕/ h8
    空 cfg 停留形 = 存活假说负对照待验）；**机制五站源码直证**（cli:100
    compose arm+inject claim#1 → Messages.tsx:548 !hideLogo 默认渲染 →
    LogoV2.tsx:55 memo-sentinel 首渲染无条件 → sandboxCompat:34 factory
    首建 :270-271 两 kernel 槽二次注入 → injection.ts:44 armed+consumed
    硬错）；**用户面实然级**：现装 0.1.133（11-29 22:31 直证）⇒ TUI
    重启必崩、headless -p 免疫、修复落地前勿重启。**修形 = B'（采）**：
    factory.ts 卸两 kernel 槽 set 调用单文件改形，fail-closed 由既有
    read 门（getKernelBootstrapState fail-fast / noopSeam 缺省合法）
    承担，injection.ts/compose.ts/cli.ts 零触；C' 不采（compose/factory
    装配面实质不相交，回归面不可控）；C'' 深归一 = 架构波候新枚。工单
    已出稿，双门（Atlas-reveiw 审计 + Atlasweb-F4 判词 §8）流程中。
- **census 候选编号顺延**：工单 §0 普查新枚原记「⑰+ 候」→ **⑰ 由
  崩面占用，census 候选自 ⑱+ 起**（落池时逐枚编号）。

## 滚动销账（2026-11-30，W-CRASH-1 全链终态 @0.1.138）

**⑰ 销**（P0 崩面修形全链闭环；工单
`docs/2026-11-30-p0-tui-boot-crash-ticket.md` 三段链 ecbb23e5 → 审计折入
a671da0d → 判词 §8 折入 66656110〔双门齐，sha fdb5dd29 逐字保持〕→ 落码
Main **90341d69**〔B'：factory.ts 卸两 kernel 槽 set 调用 + 四失引用
imports，arm 保留，read 门 fail-closed 承担；injection/compose/cli 零触〕
→ f4 全量核验 PASS〔diff 逐字 + 判别四件独立进程全绿 + tsc 0 + 全量
6360/0 EXIT=0〕→ gate **GATE-PASS** `r-20261130-wcrash1-gate.md`（R1
h3 seeded 形 PTY 崩复刻 × 版本矩阵 0.1.126/0.1.131/0.1.137 三版同形 +
五站 stack 制品级逐字 + h8 全空 HOME 负对照**不崩**〔存活假说加强〕+
G1 载体成活五站断点 + G4 单点翻绿 + Δ 枚计表全组）→ 0.1.138 段 L
（bump ba009780 + tag v0.1.138 双远端 + 双 org 直发 `b46d761b`/`cdcbc9c5`
镜像 name-only 恰 1 + round-trip 三向 MATCH 139/139 + **cli 945a2feb
三源同值** Δ−201B + 三 bundles 恒等 + 全树恰 3 两段式）→ SRI
`docs/sri/v0.1.138.md` @6d92cbb7（§5 崩面修复兑现账：**≤0.1.137 用户升
0.1.138 即恢复 TUI 可重启，「勿重启」警告解除**）→ T6 载体对账
**GATE-PASS** `r-20261130-wcrash1-t6-carrier-0138.md`（registry 实拉双
org：枚计表全组制品级 == gate 载体逐字 + 镜像 name-only + npm view 双
org 直证 + SRI §1–§5 对表全合；lane 零尾项））：

- **用户面终态**：TUI REPL boot 崩面（0.1.126 起）根除；现装 ≤0.1.137
  用户升级 0.1.138 即恢复；headless `-p` 各版本本免疫维持。
- **判词随件三则随收口归档**：① d3259e2e 首入 = **v0.1.8**（判词门 tag
  反证定谳，落码/收口文书引用以 v0.1.8 为准）② 路径补全（LogoV2 =
  components/LogoV2/、gitFilesystem = kernel/utils/git/）③ seam ④ 实
  标题落码措辞以其为准。

**⑱ 新枚落池（census 顺延首枚；架构波候，不排程）——kernel 组合根深
归一（C''）**：W-CRASH-1 工单 §5-3 裁定随收口落池——B' 修形 = 覆盖向量
消灭（factory 卸二次注入，read 门 fail-closed 兜底），但 compose/factory
**双组合根装配面并存**的结构面维持（S3b lane② 原设计「全仓唯一装配点」
靠纪律非靠结构保证；injection-setonce 静态守卫 + 判别单测两腿为回归网）。
C'' = claim 归一深修（双组合根 → 单装配源结构化，B0 §7 精神禁静默跳注
的架构级兑现）。险面：compose/factory 装配面实质不相交（C' 不采依据在
案），归一须先勘装配面交集图谱 + 回归面预注册；架构波候选，与挂账
⑩⑪⑮ 互斥独立，不排程待另议。

## 滚动销账（2026-11-30，W-MCP-1 全链终态 @0.1.139）

**⑮ 销**（MCP transport 子进程句柄挂起根修全链闭环；工单
`docs/2026-11-30-wmcp1-mcp-handle-teardown-ticket.md` 三段链：出稿
08d9586b → 审计折入 113640e3〔必改 3 全采：格 2 pendingChildren 旁账
机制重钉〔connections 两态/in-flight child 不可达，初稿不可实现形
勘定〕/ 格 1 failsafe timer settle 后 clearTimeout 防 exit-code 掩蔽
〔W-D-A RED #3 不变量〕/ G-2 慢 initialize 变体钉假绿〕→ 判词 §8 +
§8-R 复核附录 @304b1abe 双门齐〔双 sha 账：spec 113640e3 + 附录
304b1abe；判词门自缴原锚⑥可行性面勘销〕→ 落码 Main **905c5c8a**
（5 files +264/−4 = 三格 + eslint tui allow 边 + 判别 15 tests 4
describe；f4 全量核验 PASS 七项 + 落码取舍六项全采〔含 boundaries
工单外采：门面 '../../mcp' 出口 + allow 登记，零 bundle 面〕）→ gate
**GATE-PASS** `r-20261130-wmcp1-gate.md`（R1-std/R2-slow RED rc=124
@0.1.138 制品 945a2feb + G1 自退 exit 0 wall 6,852ms + result 逐字 +
child 回收零残留 + G3 慢 initialize 变体 exit 0 + slow.log
initialize-sent 缺席 = **pendingChildren 旁账机制级直证** + G4 TUI
0.06s ≤ failsafe + N1 零 MCP 零回归 + N2 `atlas mcp` 双 build
IDENTICAL + Δ 全组 + budget 校准账〔teardown 实测增量 ≈0s，
max(2000,750×N) 充裕〕）→ **0.1.139 段 L（带 2 末版）**（bump
80a4b76b + tag v0.1.139 双远端 + cli **ce006b03** 三源同值 Δ+960B +
双 org 直发 `6cdf1a45`/`a1ee8f7d`（镜像 name-only 恰 1）+ round-trip
**tgz 字节级双 MATCH** + member 级 IDENTICAL 139（after_try=4）+
npm view 139/19,400,543（+960 恰 cli 单件，镜像 −3B name 自洽）+ 全树
恰 3 两段式）→ SRI `docs/sri/v0.1.139.md` @**3a0698e8** → T6
**GATE-PASS** `r-20261130-wmcp1-t6-carrier-0139.md`（registry 实拉
独立复证，段 L 申报逐字零偏差；lane 零尾项））：

- **用户面终态**：配置 stdio MCP server 的 headless run 完成即
  **自退 exit 0**（SIGINT 优雅终结链）——CI/脚本超时误判面根除；TUI
  退出不再孤儿化 MCP server 进程；零 MCP 配置用户零感知（N1 钉）。
- **无绑定 issue**（⑮ 系 gate 判定单独立枚落池），无回帖义务。
- **lane 分账四件随收口归档（f4 裁处）**：a) **TUI boot 零 MCP spawn
  面——不落池**（形态注记非缺陷：connectMcpStartup headless 专属 +
  TUI MCP 走工具按需连接，格 3 判据以空面零扰对形 + :475 源级直证
  闭环；若未来 TUI MCP 装配波启动，波前 §0 再勘）；b) TUI 病形修正
  （「退出延迟吃满 failsafe」未复现，实测快退——failsafe 兜底非必
  经，判据不受扰）；c) pgrep/grep cmdline 自匹配伪影（count_srv2.sh
  bracketed 脚本形为终仪器——**仪器教训入 verification-instrument-traps
  档**）；d) budget 校准账闭环（lane GREEN wall 值 = 校准对照输入，
  SRI §5 显文）。

**现役池余**：⑩（cosmetic cli.ts 注释差一）/ ⑪（print result 与 SDK
schema 整体偏差）+ **⑱（C'' 深归一，架构波候不排程）**。⑮⑰ 销。
**带 2 全耗讫（0.1.135–139 五版，0.1.139 = 末版）；0.1.139 后任何
新版载体需新鲜亲署**（fail-closed：无新鲜亲署则波停 gate 后待授权；
带仅授发布步不授波内容）。census 候选 ⑲+。

## 滚动销账（2026-11-30，W-PRT-1 全链终态 @0.1.140）

**⑪ + ⑩ 双销**（headless result 消息 vs SDK 权威 schema 整体对齐 +
⑩ cosmetic 六族措辞搭车；工单
`docs/2026-11-30-wprt1-result-schema-alignment-ticket.md` 全链：出稿
d097b22c → 审计折入 40b3a72d → 判词 §8 @4b46c57b 双门齐 → **判据面
勘正 71b940a1**（e2e RED 呈报 + §5-10 f4 裁定 A 采：inline 致命支缺 3
非 2〔zod ^4.5.4 z.unknown() missing=FAIL + wire stringify 丢 undefined
→ usage 键不可补〕；§2 error 形判据修正「FAIL 但 issue 集恰 = usage
单路径」）→ 审计/判词双侧点核补记 c36de8dc/89a6944d → §8-R-lite 判词
附录 @30c33987〔Verdict 维持 PASS〕→ 落码 Main **51ec12ef**（四格 +
判别格；f4 全量核验 formal PASS 七项全绿，恰合账 6389 = 6375 + 14
`./` 净形）→ gate **GATE-PASS** `r-20261130-wprt1-gate.md`（RED 四腿
@0.1.139 制品 ce006b03 + GREEN 五腿 cli 6e39c53a + 负对照双腿〔mcp
list IDENTICAL + stream-json 三段定谳 = **网关 reasoning_content 发射
方差非 build 归因**〕+ Δ 账全组）→ **0.1.140 段 L**（0.1.140 单版
亲署耗讫；bump 26f827ef + tag v0.1.140 双远端 + cli **6e39c53a** 三源
同值〔本建==gate 绿建==registry 实拉〕+ 双 org 直发 b84984ea/3d846c8b
round-trip 字节级双 MATCH + 全树 diff 恰 3 两段式 + 枚计表全组==gate
§⑤ + SRI `docs/sri/v0.1.140.md` @**b361e0c0**〔**§2-R 镜像面结构偏差
诚实账**：tar czf 22 目录条目→fileCount 161≠139，内容面四纪律合规，
unpublish 政策阻留档不修形 + 防再发两验项入
atlaswork-mirror-publishing §8 @0aede439〕）→ lane 自洽腿 + T6
**GATE-PASS** `r-20261130-wprt1-t6-carrier-0140.md`（registry 实拉双
org sha256 逐字 + **测的=发字节闭环**〔cli 三源同值〕+ 镜像 member 级
name-only 138/139 + 枚计全组制品级逐字 + UA 翻转兑现））：

- **⑪ 销** → 四格落码（格 1 buildResultMessage 四键
  duration_ms/duration_api_ms:0 显文/stop_reason helper/modelUsage 桶形
  + headlessStartedAt 锚 / 格 2 inline 致命支补 modelUsage:{}
  + permission_denials 变量引用 / 格 3 deferred 四键 + schema union
  不扩 / 判别格 tests/unit/wprt1-result-schema.test.ts 14 tests =
  SDKResultMessageSchema safeParse **首用回归锚**）。error_during_
  execution 形 usage 键缺席系既有 wire 形零变（§5-10 裁定 A：伪空
  对象违「0=未测」诚实显文精神）。
- **⑩ 销** → 格 4 双处勘正（cli.ts :62-63 清单标签 + :65「实有此四面
  注册」统一「六族」；判别格 4 旧词双形俱禁）。**本条原句「与五族清单
  差一」承袭同误随勘**——族数实为 6（Set 7 词 − plugins 别名）。
- **lane 分账四件随收口归档（f4 裁处）**：a) 网关 reasoning_content
  发射方差定谳 → **verification-instrument-traps ⑩ 入档**（判据纪律：
  gate 判据禁 assert thinking 在场/缺席；reqproxy.py 请求级逐字节捕
  仪器）；b) bun test 默认单进程共享 registry 污染族 + 正仪器
  `./tests --parallel` + archive 配对差分 → **bun-test-substring-filter
  ⑨⑩⑪ 已增补**；c) UA 翻转注记 T6 探针兑现闭环（双 org --version=
  0.1.140，版本零嵌入互证）；d) ⑩ 字面账**层级勘定** = 源级仪器
  （bun build 剥注释——bundle 级字面账不适用，G4 单测 + 源级 grep 为
  判别格 4 正仪器）。

**现役池余**：**⑱（C'' kernel 组合根深归一，架构波候不排程）**。⑩⑪
销。census 候选 ⑲+。**带账**：0.1.140 单版亲署耗讫（W-PRT-1 载体）；
**0.1.141 起任何新版载体需新鲜亲署**（fail-closed：无新鲜亲署则波停
gate 后待授权；带仅授发布步不授波内容）。

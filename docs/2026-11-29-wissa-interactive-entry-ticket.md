# W-ISS-A 工单——#10 交互入口收缝（五子命令 bin 壳前向，0.1.133 候）

> 出处：排程单 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-A = GitHub
> issue #10（外部实验室 2026-11-28 报告；交互子命令五族全灭）。波前 §0 含
> **发布制品 RED 行为探针直证**（§0-3）。落码归 Main；e2e 判据；双门 =
> Atlasweb-F4 审视 + Atlas-reveiw 审计。

## §0 活码重核（2026-11-29 @ AtlasCode `9af1feb1` clean + 发布制品 0.1.132 dist）

| # | 面点 | 实勘 |
|---|---|---|
| 1 | 缺陷机制（静态） | bin 壳 `src/atlascode/cli.ts` 路由：dev flag → runDevCli；无参 / `code` 子命令 / leading-flag 非打印形 → TUI（G-1 + R4 前向）；**其余 word-leading 形（含五族）→ cli 公共域 main() → parse.ts**。parse.ts 子命令注册面 = update（:955）/ mcp 族（:967–1072）/ auto-mode 族（:1098–1121）——**五族未注册** → positional prompt 落默认 action → 非 print 支 `parse.ts:445` 接缝文案 `atlascode 交互入口 = 壳波 #152 前向接缝（launchRepl 未落盘）` + `process.exit(1)` |
| 2 | 缺陷机制（cmderror 形） | `auth status`/`plugin list` 双 token 形：commander 未注册 → 视作 2 个 positional → 默认 action `too many arguments. Expected 1 argument but got 2` |
| 3 | **RED 行为探针（发布制品级，隔离 HOME 零触实盘）** | `HOME=<job tmp> node dist/cli.js {doctor,agents,install}` → 接缝黑话 + exit 1；`{auth status, plugin list}` → commander 参数错 + exit 1——五族全病理，与 issue #10 报告逐字合（0.1.132 制品 = 用户实装面） |
| 4 | TUI 面五族真实注册 | `src/tui/main.tsx`（旧仓全 commander 面，cli 公共域超集）：auth login/status/logout（:2984–3031）/ plugin + plugins alias 全族 validate/list/marketplace 六子/install/uninstall/enable/disable/update/skills（:3032–3184）/ agents（:3196）/ doctor（:3236）/ install [target]（:3260）/ setup-token（:3185）——注册无条件门（仅 auto-mode 族挂 `feature('TRANSCRIPT_CLASSIFIER')`，非本波面） |
| 5 | handler 模块在树（旧仓编译形） | `src/tui/cli/handlers/`：agents.ts / auth.ts / plugins.ts / util.tsx（doctorHandler + installHandler + setupTokenHandler）/ mcp.tsx / autoMode.ts + `src/tui/ink.ts`（createRoot）——全数存在且入制品（TUI 车道活面；**编译形在树 = 带内联 sourcemap + sourcesContent 原始 TSX**，provenance/re-sync 面随件登记——审计注记 2）；子命令支不调 setup()（main.tsx :860 注记，旧仓同形） |
| 6 | bare `atlascode` 与 flag 形不受扰 | 无参 → TUI（G-1）；leading-flag 交互形 → TUI（R4 前向）；`-p` headless → cli 域——**本波触面仅 word-leading 五族 + setup-token**。行为面登记（审计注记 1）：`<清单词> -p` 组合形前向 TUI 支（TUI main 自含 -p headless 支）；非清单词 + `-p` 仍落 cli 接缝留存面——现状维持，非阻 |
| 7 | install/doctor 语义定性 | installHandler = 旧仓 native-install 语义直通（setup + commands/install）；doctorHandler = auto-updater 健康检查（Ink 渲染）——npm 发行形态下输出语义为旧仓形，登记为已知限制（§1 格 3 判据面不判语义忠实度）；**文本面扩登记（审计建议 2）**：旧仓 brand/UX 字串残留（`plugin list` 输出 "Use \`claude plugin install\`"、setup-token "Claude account/subscription" 文案）——同池登记（W-ISS-C 候/品牌债务），不阻本波判据 |
| 8 | 审计双环境实证（TUI 支同路预演） | Atlas-reveiw 以 `code` 形（= 候选 A 同路 TUI 支）双环境（PTY + non-TTY）实证六命令：agents exit 0 真输出（"1 active agents / Built-in agents: general-purpose · inherit"）/ auth status exit 0（JSON loggedIn 面）/ plugin list exit 0（"No plugins installed…"）/ install exit 1 真输出（"Checking installation status... ✘ Installation failed"）/ **doctor exit 124**（40s 未达 onDone——健康检查长延迟面；non-TTY 另见 Ink "Raw mode is not supported" 后驻留）/ **setup-token exit 124**（ConsoleOAuthFlow 输入等待，设计不自终止）→ **候选 A 可执行面成立 + 格 3 判据须分两类**（必改 1，折入 §1 格 3） |

## §1 格与范围

- **格 1（修形，bin 壳前向清单窄形）**：`src/atlascode/cli.ts` `isTuiInvocation`
  谓词增补 word-leading 前向清单 **`{agents, doctor, auth, plugin, plugins,
  install, setup-token}`**（`plugins` = TUI 面 alias 随件；`setup-token` 同缝
  同修随件显文）——命中即走 TUI 支同形路径（`getCoreDependencies()` +
  懒 import ui/main，argv 原样透传不重写；`code` 剥 token 逻辑不适用）。
  **未命中清单的 word-leading 形维持现状**（接缝留存面 = 壳波 #152 scope，
  见格 4）。
- **格 2（零回归面预注册）**：`-p`/`--print` headless 车道、`update`/`mcp`
  族/`auto-mode` 族三注册子命令、无参 TUI、leading-flag 交互形、dev flag
  面——六面行为零变预期。
- **格 3（判据，审计必改 1 折入 = 两类分形）**：修形后发布制品 + 隔离
  HOME 探针，六命令分两类预注册：
  - **① 自终止类（agents / auth status / plugin list / install）**：
    **exit ∈ {0,1} ∧ 输出含预注册正向执行痕锚**（§2-2 逐字表）∧ 非 seam
    黑话 ∧ 非 commander 参数错——正向锚防「exit 1 + 任意 stderr」假绿；
  - **② 交互/长延迟类（doctor / setup-token）**：探针窗内输出达**预注册
    执行痕锚**（doctor：健康检查输出形 / setup-token：Welcome/Auth 首屏
    形）∧ 非 seam ∧ 非 commander 参数错；退出形显文登记「交互驻留（期望
    形）/ 探针杀（exit 124）」为 **PASS 面**（两命令设计不自终止，exit
    124 系探针窗正常终结——审计双环境实证在案）；timeout 窗按 e2e 实测
    预注册（doctor 建议值 ≥60s 或网络隔离形）；**判据环境形（PTY/non-TTY）
    判定单预注册**（e2e 择一并显文）。
  - 共同面：探针 env 钉凭据族 unset（审计建议 1：宿主 OPENAI_API_KEY 致
    auth status loggedIn:true——锚须凭据无关或钉 env 保确定性）；格 2
    六面回归探针逐面 PASS；**逐命令非 TTY 期望面预注册表**（判词随件②
    折入——OAuth/prompt 流非 TTY 合法阻塞面，timeout-kill 判读须预注册
    方机械）：

    | 命令 | 非 TTY 期望面 |
    |---|---|
    | agents / auth status / plugin list | 自终止 exit ∈ {0,1} |
    | install | 自终止；诚实失败码若 ∉{0,1}，以正向执行痕锚判真执行（退出值登记不阻） |
    | doctor | 长延迟健康检查：探针窗内锚在场即 PASS；timeout 杀（124）= 期望面显文 |
    | setup-token | OAuth/prompt 流非 TTY 合法阻塞：窗内 Welcome/Auth 首屏锚即 PASS；timeout 杀（124）= 期望面显文 |
- **格 4（非目标，防扩格；判词随件① 枚举订正折入）**：launchRepl 落盘 /
  全 word-leading 谓词形前向——**未前向 word-leading 全枚举（判词侧锚④
  订正）= server / ssh / open（三族落 cli 接缝留存面，→ remote 族波/壳波
  #152 scope 收窄至此）+ mcp(7 形)/update(upgrade)/auto-mode(3 形，gated)
  （已在 cli 域注册面，非 seam）≈ 6 族 ~14 形**；skill/task/config 系
  REPL slash 面非 bin 子命令，不在 seam 面（出稿版 "~46 子命令" 系误计，
  含此三词勘正）；install/doctor npm 形态语义修正（产品语义变更独立面，
  W-ISS-C 候）；接缝文案本身措辞改（未列清单面维持原文案）。

## §2 判据格（RED 先行）

1. **RED**：§0-3 发布制品探针（e2e 独立复跑：同法隔离 HOME + 0.1.132
   registry 制品或同版 build，五族全病理）。
2. **GREEN**：格 3 两类谓词全真（六命令）+ 格 2 六面回归探针全 PASS。
   **正向执行痕锚预注册表**（审计建议 1 折入；e2e 判定单逐字对表；探针
   env 凭据族 unset 钉形）：

   | 命令 | 类 | 锚字串（审计双环境实证同源） | 退出形 |
   |---|---|---|---|
   | agents | ① | `active agents`（内置 agents 列举形） | exit ∈ {0,1} |
   | auth status | ① | 凭据无关 JSON 键（如 `loggedIn` 键在场形；值不判——凭据族 unset 后 false/true 均真执行） | exit ∈ {0,1} |
   | plugin list | ① | `No plugins installed`（空装形逐字钉——审计微注记 1；有装形时锚 = plugin 列举字串，判定单登记） | exit ∈ {0,1} |
   | install | ① | `Checking installation status` | exit ∈ {0,1}（npm 形安装失败 exit 1 = 真执行痕，审计实证） |
   | doctor | ② | 健康检查输出形（Checking/检查族首屏） | 探针窗内锚在场即 PASS；退出 = 驻留/探针杀显文 |
   | setup-token | ② | Welcome/Auth 首屏形 | 同上 |
3. **Δ 账预注册**：`src/atlascode/cli.ts` 单文件修形 → dist/cli.js 字节变
   （SRI cli 值变 = 预期变，首差面登记）；runtime/execution sha 恒等预期；
   carrier json 随 prepack 自洽（W-FC-4 链）；manifest 恰 version 行 +
   Δ 文件清单。
4. **段 L 自洽腿**：registry 直拉 0.1.133 tgz 自洽（W-FC-4 常态化腿）。

## §3 修形定形（落码归 Main）

- **候选 A（采）**：格 1 前向清单窄形——R4 前向先例同形（leading-flag 交互
  形前向 TUI 在案），五族 handler 在树在制品，diff 最小面（bin 壳单文件）；
  接缝留存面（非清单 word-leading 形）显文归 #152。
- **候选 B（弃）**：cli 公共域 parse.ts 重新注册五族 + 结构化降级文案——
  功能不恢复（issue 主诉 = 命令应工作），且 cli 域注册面膨胀（五族全 option
  面重刻 = 大 diff）；弃。
- **候选 C（弃）**：全 word-leading 谓词形前向——五族外残余 word-leading
  形（判词侧锚④ 订正枚举 ≈6 族 ~14 形：server/ssh/open 落 seam 留存面 +
  mcp/update/auto-mode 已注册面）活码未全核（handler 模块或有裁面缺件 →
  module-not-found 崩形），险面未证；弃形理由 a fortiori 增强（残余面较
  出稿版估计更小更具体）；接缝留存面收窄后归壳波 #152 scope 显文；弃。

## §4 信号面

双门齐 → 双信号（Main 落码格 1 / e2e 判据 §2 四格）→ gate → **0.1.133
段 L**（bin 壳 = cli.js 打包面；带 1 余量第 1 版，授权非跳门）→ 锚实勘
（f4，cli.js Δ 面 + 六面回归）→ T6 载体对账 → 收口（排程 §5 翻转）。

## §5 审视记录（f4 逐点，2026-11-29）

- **自决 1（修形选型）**：候选 A 窄形（§3 三候选对表）；`plugins` alias 与
  `setup-token` 随件入清单（同缝同修；TUI 面注册别名直证）。
- **自决 2（范围红线）**：全谓词形前向不折本波（候选 C 弃形理由）——五族
  外子命令活码未核，宁窄勿崩；显文登记接缝留存面归 #152/后波。
- **自决 3（判据形）**：发布制品探针（非源码级单测面）——issue 主诉即制品
  行为；非 TTY timeout 守卫面显文（Ink 渲染挂起险）。
- **自决 4（语义限制登记）**：install/doctor 旧仓 native-install 语义 = 已知
  限制不阻格；npm 形态语义修正归 W-ISS-C 候（产品语义变更独立判据面）。
- **自决 5（版号面）**：bin 壳变 = cli.js 字节变 = 打包面 → 0.1.133 候
  （带 1 余量；授权非跳门）。
- **自决 6（双门）**：照走双门（泛化纪律）。
- **自决 7（审计必改 1 采认，折入版定谳）**：格 3 判据两类分形采——f4 出
  稿版 `exit∈{0,1}` 单谓词对交互/长延迟命令结构性不可满足（审计 TUI 支
  同路双环境实证 doctor/setup-token exit 124 在案）；两类分形 + 正向执行
  痕锚 + 探针 env 钉 + 判据环境形预注册全折（§1 格 3 + §2-2）。审计实证
  同时 = 候选 A 可执行面预证（TUI 支同路六命令真输出在案）。
- **自决 8（判词随件①② + 审计微注记 1 采认，双门齐版定谳）**：① 格 4/
  §3 候选 C 枚举订正（skill/task/config 系 REPL slash 面非 bin 子命令；
  残余 ≈6 族 ~14 形非 ~46——判词侧制品级直证 + 注册面全列；#152 scope
  收窄具体化）；② 格 3 逐命令非 TTY 期望面预注册表（OAuth/prompt 流合法
  阻塞面 timeout 判读机械化）；③ plugin list 锚钉 `No plugins installed`
  逐字。判词侧 §8 九锚 + sha256 回执（780eeb7d…）@74a91a3d 版实勘，§8
  原文留档不改（W-FC-3 lane 落盘回执链同形）。
- **报裁项：无**（八项全自决闭环）。

## §6 验收件

RED 确认 + GREEN 判定单（e2e，四格）+ 0.1.133 段 L 全链（bump/tag/双远端/
双 org 直发/round-trip/SRI）+ 锚实勘（f4）+ T6 载体对账 + 排程单 §5 翻转 +
issue #10 回帖候选（回帖文本 f4 拟，Main/用户过目后发——审计注记 3 门形
恰当维持）。

## §7 审计采记（Atlas-reveiw 回票 @74a91a3d，2026-11-29 折入）

- **总判**：方向 PASS + 必改 1 + 建议 2 + 注记 3；活码复证全过（HEAD/
  双远端对齐；§0-1 静态逐字；RED 独立复跑六命令全病理逐字——隔离 HOME +
  dist 0.1.132 sha `62bbc6cf` = SRI 四连值；main.tsx 注册行逐行合 +
  **dist/cli.js 单文件 18.2MB 含五族描述串 = 入制品直证**；前向清单七词
  与 cli 域注册词零交叠；带状账两带原话留档核过）。
- **必改 1（已折 §1 格 3 + §2-2 + §5 自决 7）**：格 3 判据环境形/退出语义
  ——审计以 `code` 形（候选 A 同路 TUI 支）双环境（PTY+non-TTY）实证六
  命令：四命令自终止（agents/auth status/plugin list exit 0 + install
  exit 1 真输出）+ **doctor/setup-token exit 124**（长延迟健康检查 /
  ConsoleOAuthFlow 输入等待，设计不自终止）→ 单谓词 `exit∈{0,1}` 结构性
  不可满足 → 两类分形（①自终止类 = exit∈{0,1} + 正向锚；②交互/长延迟类
  = 探针窗锚 + 驻留/探针杀显文 PASS）+ timeout 窗实测 + 判据环境形判定
  单预注册。
- **建议 1（已折 §2-2 锚表）**：逐命令正向执行痕锚预注册 + 探针 env 凭据
  族 unset（宿主 OPENAI_API_KEY 污染 auth status loggedIn 实证在案）。
- **建议 2（已折 §0-7）**：旧仓 brand/UX 文本面残留（"claude plugin
  install" / "Claude account" 字串）扩登记——W-ISS-C 同池/品牌债务，不阻
  本波。
- **注记 1（已折 §0-6）**：`<清单词> -p` 前向 TUI 支（TUI main 自含 -p
  headless）；非清单词 + `-p` 维持 cli 接缝留存面——行为面登记非阻。
- **注记 2（已折 §0-5）**：TUI handlers = 旧仓**编译形**在树（内联
  sourcemap + sourcesContent）——provenance/re-sync 面随件登记。
- **注记 3（§6 维持）**：issue 回帖外部行动不自动发，门形恰当。
- 处置留痕毕 → 审计点核候；判词门在途，双门齐才双信号。

## §8 判词侧审视（Atlasweb-F4，2026-11-29 @ `74a91a3d` 独立实勘）

> 实勘基面：工作树 = `74a91a3d`（=origin/master；tracked 面零本地修改）；
> 代码面核读 `src/atlascode/cli.ts` / `src/tui/main.tsx` / `src/tui/cli/handlers/`；
> 制品面核读 registry 0.1.131 tgz 冻结副本（仓内在盘）。

- **锚①（五族 TUI 注册无条件门）证实**：main.tsx 注册位点逐条在案
  （auth :2984–3031 / plugin+plugins alias :3032–3184 全族 / setup-token
  :3185 / agents :3196 / doctor :3236 / install [target] :3260）；
  `feature()` 门面全列（COORDINATOR_MODE / TRANSCRIPT_CLASSIFIER /
  DIRECT_CONNECT / SSH_REMOTE / LODESTONE / BG_SESSIONS / CHICAGO_MCP /
  UDS_INBOX / AGENT_MEMORY_SNAPSHOT）——**无一挂五族注册**；auto-mode 族
  :3207 缩进于 `TRANSCRIPT_CLASSIFIER` 块 = Main 勘「仅 auto-mode 挂门」合。
- **锚②（handler 在树 + 在制品）证实 + 制品级直证**：`handlers/` 8 文件
  在树；main.tsx 动态 import 位点逐条（agents :3199 / util :3190·:3241·
  :3265 / auth :2998·:3012·:3018 / plugins :3038+ / autoMode :3211–3225）；
  util.tsx 导出 setupTokenHandler :19 / doctorHandler :70 / installHandler
  :87。**在制品独立直证：registry 0.1.131 tgz `dist/cli.js` 单 bundle 内
  五族注册字符串逐字 grep 命中（setup-token / doctor 描述文）→ 前向清单面
  module-not-found 险制品级排除。**
- **锚③（候选 A 接线对齐 = 焦点⑤）证实**：cli.ts 现形逐行核——
  `isTuiInvocation` 三支（无参 / `code` / leading-flag 非 print）；TUI 支
  `getCoreDependencies()` 前置于懒 import `ui/main`（P0-1 hooks bootstrap
  注记在场，8 域装配含 ⑤）；word-leading 形 `argv[0] !== 'code'` → 剥
  token 不适用、argv 原样透传 = 格 1 描述逐字合；R4 leading-flag 前向
  同支生产活面。
- **锚④（候选 C 弃形裁定）维持 + 枚举面订正（随件折入①）**：弃形结论
  维持；但工单 §3/§4 枚举「skill/task/config/open/ssh/server 等 ~46 子
  命令」须订正——**skill/task/config 非 TUI main.tsx CLI 注册**（REPL
  slash-command 面，非 bin 子命令）；main.tsx 顶层 word-leading 未前向族
  全枚举 = mcp(7 子) / server / ssh / open / update(upgrade alias) /
  auto-mode(3 子，gated) ≈ **6 族 ~14 形**。弃形理由 a fortiori 增强
  （未核面更小且可枚举）；壳波 #152 留存面 scope 随之收窄具体化。
- **锚⑤（格 3 判据面补钉②，随件折入）**：非 TTY timeout 守卫须**逐命令
  预注册期望面表**后再跑 GREEN——auth login / setup-token 属 OAuth/prompt
  流，非 TTY 合法面可能是「输出 URL/提示后阻塞」→ timeout-kill 判
  PASS/FAIL 未定义 = GREEN 判定在该两命令非机械；表内逐命令预注册
  （exit 码集 + 输出谓词 + timeout-kill 判读）。伴生：`exit ∈ {0,1}`
  对 install 诚实失败码（可能 ∉ {0,1}）同表预注册。
- **锚⑥（带状账）**：0.1.133 落带 1 余量（L4 0.1.130–134，130–132 已耗）
  → 本波授权面独立核立，不依赖带 2。带 2（0.1.135–139）系排程单转述
  用户 2026-11-29 亲署——判词侧按转述登记，W-ISS-C 波前再核。
- **锚⑦（范围红线 + 波前审视闭环）**：格 4 四非目标显文 = 扩格险面闭合；
  §5 六自决零报裁 = 波前审视闭环核。
- **锚⑧（RED 制品级探针）**：§0-3 隔离 HOME + 0.1.132 制品五族全病理
  ——判词侧本次未独立复跑（归 e2e 格 2 RED 独立复现，工单已预注册）；
  方法面（制品级 + 隔离 HOME 零触实盘）与 issue #10 主诉对表成立。
- **锚⑨（判定）**：**审视 PASS——零阻格项**；两随件候 Main 折入后再发
  双信号：① 锚④ 枚举订正（skill/task/config 移出示例 + 计数 ~14 形 +
  #152 scope 收窄注记）；② 锚⑤ 格 3 补钉（逐命令非 TTY 期望面预注册
  表）。双门另一侧 = Atlas-reveiw 审计（照走）。

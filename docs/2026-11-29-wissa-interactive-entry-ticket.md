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
| 5 | handler 模块在树 | `src/tui/cli/handlers/`：agents.ts / auth.ts / plugins.ts / util.tsx（doctorHandler + installHandler + setupTokenHandler）/ mcp.tsx / autoMode.ts + `src/tui/ink.ts`（createRoot）——全数存在且入制品（TUI 车道活面）；子命令支不调 setup()（main.tsx :860 注记，旧仓同形） |
| 6 | bare `atlascode` 与 flag 形不受扰 | 无参 → TUI（G-1）；leading-flag 交互形 → TUI（R4 前向）；`-p` headless → cli 域——**本波触面仅 word-leading 五族 + setup-token** |
| 7 | install/doctor 语义定性 | installHandler = 旧仓 native-install 语义直通（setup + commands/install）；doctorHandler = auto-updater 健康检查（Ink 渲染）——npm 发行形态下输出语义为旧仓形，登记为已知限制（§1 格 3 判据面不判语义忠实度） |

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
- **格 3（判据）**：修形后发布制品 + 隔离 HOME 探针：五族 + setup-token
  逐命令 **exit ∈ {0,1} ∧ 输出 ≠ 接缝黑话 ∧ 非 commander 参数错**（真执行
  面）；非 TTY 环境以 timeout 守卫（防 Ink 渲染挂起面）；格 2 六面回归
  探针逐面 PASS。
- **格 4（非目标，防扩格）**：launchRepl 落盘 / 全 word-leading 谓词形前向
  （skill/task/config/open/ssh/server 等 TUI 面其余 ~46 子命令——活码核实
  未做，后波候 + 壳波 #152 面）；install/doctor npm 形态语义修正（产品语
  义变更独立面，W-ISS-C 候）；接缝文案本身措辞改（未列清单面维持原文案）。

## §2 判据格（RED 先行）

1. **RED**：§0-3 发布制品探针（e2e 独立复跑：同法隔离 HOME + 0.1.132
   registry 制品或同版 build，五族全病理）。
2. **GREEN**：格 3 谓词全真（六命令）+ 格 2 六面回归探针全 PASS。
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
- **候选 C（弃）**：全 word-leading 谓词形前向——五族外 ~46 子命令活码未
  核（handler 模块或有裁面缺件 → module-not-found 崩形），险面未证；登记
  后波（逐件活码核实后或随壳波 #152）；弃。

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
- **报裁项：无**（六项全自决闭环）。

## §6 验收件

RED 确认 + GREEN 判定单（e2e，四格）+ 0.1.133 段 L 全链（bump/tag/双远端/
双 org 直发/round-trip/SRI）+ 锚实勘（f4）+ T6 载体对账 + 排程单 §5 翻转 +
issue #10 回帖候选（回帖文本 f4 拟，Main/用户过目后发）。

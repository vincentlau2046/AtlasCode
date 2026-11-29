# W-ISS-A 收口文书——issue #10 交互入口收缝（0.1.133 全链终态）

> 工单 `docs/2026-11-29-wissa-interactive-entry-ticket.md`（双门齐版
> @b38c52f6）；排程 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-A。
> 收口日 2026-11-29。带 1 余量第 1 版（授权非跳门，gate/双门/段 L 照走）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前+双门 | 排程单 §1 → 工单双门齐版 @b38c52f6（审计 = 方向 PASS + 必改 1 折（判据两类分形）+ 建议 2 折（锚表 + env 钉）+ 注记 3 折；判词 = PASS 零阻格九锚 + 随件①②折（枚举订正 ≈6 族 ~14 形 + 非 TTY 期望面预注册表）；§8 九锚 sha256 780eeb7d 留档）→ 双信号 |
| 落码 | Main **684a44db**（`src/atlascode/cli.ts` 单文件 +22/−3：`tuiWordLeadingCommands` Set 七词 + 谓词延展 `|| tuiWordLeadingCommands.has(argv[0])`；argv 原样透传）；f4 全量 diff 独立核验 PASS |
| gate | **GATE-PASS** `user-e2e/reports/r-20261129-wissa-gate.md`：RED（0.1.132 registry 制品隔离 HOME 五族全病理，cli.js 62bbc6cf）+ GREEN（pinned-sha 684a44db git-archive 提取 → frozen-lockfile 397 pkgs → 绿建 cli.js aae53238）+ 格 3 两类判据六命令全过（① 自终止四命令 exit∈{0,1} + 正向锚；② PTY 探针窗锚 + 驻留期望形）+ 格 2 六面 + dev flag 跨版 parity + Δ 账五项 |
| 段 L | bump **cecda6ae**（恰 version 行）→ tag v0.1.133 双远端（origin + gitcode）→ 五步构建链手跑（cli.js aae53238 = e2e 绿建确定性锚恒等；runtime 9bbb766a / execution b14e2ea5 恒等预期双合）→ npm pack（prepack 再生 carrier 谓词 TRUE，fileCount 134）→ 双 org 直发（@atlasharness `8e94f11d` 先发 / @atlaswork `2acb6051` 镜像后发；直发 tgz 形 + 临时 .npmrc chmod 600 用后即清 ×2；镜像 = member-wise 134 entries 零目录项 + name 行手术替换 count==1 断言 + 全 member 对账恰 1 差直证）→ round-trip **双 MATCH**（registry 回拉逐字节）→ SRI `docs/sri/v0.1.133.md` @54067df0 |
| 锚实勘（f4） | ① **Δ 面单窗 +190B**（公共前缀 18,243,549 + 公共后缀 567 全账），恰 = 修形编译形（Set 七词 + 谓词延展），窗外全文件零差；② 制品级行为探针 **12/12 实质 PASS**（registry 制品 + 隔离 HOME env -i：agents exit 0 `active agents`／auth status JSON 键面／plugin list `No plugins installed` 逐字／plugins alias 同／install 锚词三枚全在场（Ink 词间 = 游标码 `\x1b[1C` 剥码连排）+ `✘ Installation failed` 诚实 exit 1 + npm 形无原生发行语义 = §0-7 已登记限制面／doctor + setup-token 探针窗锚在场 + 驻留期望形／seam 留存 `server`+`bogus` 不变（exit 1 接缝文案逐字）／`-p` 无参 cli parse 域面／`update --help` 注册面／dev flag 面不变）；③ 确定性三源同值（本建 == e2e 绿建 == registry 制品 = 测的=发直证） |
| T6 载体对账 | **GATE-PASS** `user-e2e/reports/r-20261129-wissa-t6-carrier-0133.md`：§2-4 段 L 自洽腿 registry 谓词 TRUE（W-FC-4 常态化维持）+ SRI 四值对表（cli 三源同值）+ T6 五面 Δ（manifest 恰 version 行／carrier json 恰 version 单行〔bundles 恒等 → W-FC-4 三值形特例=单值〕／fileCount 134=134／exports 4 subpath 名集恒等／unpackedSize **+190B** = 锚实勘同值逐字合）+ 零他变全树恰三件 + D1 冻结 3 件判后复查全同（ac132 `68497cfe` = W-FC-4 冻结值跨波合） |

## §2 issue #10 回帖候选（f4 拟，Main/用户过目后发——审计注记 3 门形）

> 发帖形：GitHub issue #10 回帖（外部实验室报告者）；未经 Main/用户过目
> 不发。以下为候选全文：

---

Fixed in **0.1.133** (`@atlasharness/atlascode@0.1.133` / `@atlaswork/atlascode@0.1.133`).

The interactive-entry subcommands now route to the product's real command surface instead of the internal seam stub:

- `atlascode agents` / `auth status` / `plugin list` (`plugins` alias) / `install` / `setup-token` / `doctor` all execute for real now (verified against the published 0.1.133 artifact with an isolated `HOME`): `agents` lists active agents, `auth status` prints its JSON status face, `plugin list` prints the plugin inventory, `install` performs the installation check (on npm-channel installs it honestly reports that no native distribution form exists and exits 1), and `doctor` / `setup-token` render their interactive health-check / auth flows.
- The jargon line (`atlascode 交互入口 = 壳波 #152 前向接缝…`) and its unconditional `exit 1` are gone for these commands. Unregistered word-leading subcommands (e.g. `server` / `ssh` / `open`) still print the seam notice — those remain reserved for the shell wave (tracked as #152).
- Known limitation registered, not part of this fix: on npm-channel installs, `doctor` / `install` output carries the legacy native-install semantics; npm-form-specific wording is tracked separately. Also tracked separately: an unrelated `auth status` accuracy defect (a stub violates a cache contract and can misreport `loggedIn`) — filed internally, not caused by this fix.

Thanks for the detailed report — the exit-1-with-jargon face on the product's own troubleshooting entry point is exactly what this fix removes.

---

## §3 分账与挂账（非阻项落面）

- **分账① → 挂账池 ⑨**：`src/tui/bootstrapState.ts:260` stub `getApiKeyFromFd = (() => ({})) as any` 违 cache 契约（`{}` ≠ `undefined` → 恒 cache 命中 → resolver 返垃圾对象 → **auth status 恒谎报 loggedIn:true**，env -i + 空 HOME 亦然）。三证据链：env -i node 复现 + strace 31 路径零凭据读 + bun 活源 debug。同族第三枚（engine-gate classifier + #279 wave-C 两修同文件 :247–253 漏网）。已登记 `docs/2026-11-28-debt-pool-schedule.md` 滚动新增。
- **分账② env -i 判据升级**：e2e 采认（审计建议 1 折入后 lane 实施升级形）。
- **分账③ 判据环境形 PTY 择形**：非 TTY Ink 拒渲染第三面定谳后择 PTY（预注册）。
- **cosmetic → 挂账池 ⑩**：684a44db 注释「四面注册」vs 五族列举差一（零行为）。

## §4 带账与后链

- **带账**：0.1.133 已耗 → 带 1 余量 **0.1.134 一版**（W-ISS-B 候）；带 2 = 0.1.135–139（W-ISS-C 候）。0.1.139 后需新鲜亲署。
- **后链**：issue #10 回帖候选待 Main/用户过目后发（§2）；**W-ISS-B 波前已起**（§0 活码重核 @ 54067df0 进行中，工单出稿 → 双门 → 双信号，0.1.134 候）；patrol 照旧。
- 排程单 §5 W-ISS-A 行随本文书翻转（同 commit）。

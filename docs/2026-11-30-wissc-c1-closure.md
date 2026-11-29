# W-ISS-C C1 收口文书——#8 模型 fail-fast + #8②/#12 defaultRole + #11 404 定向（0.1.135 全链终态）

> 工单 `docs/2026-11-30-wissc-ticket.md`（双门齐版 @f31a87f6：出稿 6af1d3ca
> → 审计折 329add7a → 判词 §8 PASS → §8+⑬ 折入 + post-双门注记 B 折入）；
> 排程 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-C（C1 段）。收口日
> 2026-11-30。**带 2 首版**（0.1.135–139 现役；授权非跳门）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前+双门 | §0 活码重核 @18d22791（七件 + **域勘正三处**：#8② override 非丢弃 = role 未咨询同 #12 根 / #12 非迭代序 = 单点硬编码 / #14 = TUI 在场 headless 缺接线）→ 出稿 @6af1d3ca → 审计折 @329add7a（**必改 2**：格 5 三处触面 / 格 1 别名合法集）→ 判词 §8 **PASS**（sha 23f96287，九锚+④b 四复核+随件三则）→ §8+⑬ 折入 @f31a87f6 → 双信号 |
| 落码 | Main **2164342f**（6 文件 +285/−13：roles.ts `resolveModelRefStrict` 四态判别 union + `normalizeModelRefWithProviders` 单源抽取 / print.ts 组装前 fail-fast + 格 2 读面 + sessionModel 别名 unpin〔裁定①〕/ modelprovider.ts 404 定向句 / index.ts barrel / README doc-face / 判别单测 18 件）；f4 全量核验 **PASS**（四格逐面 + 18/18 独立复跑 + tsc 0 + 活探针四形直证）+ 审计点核 PASS + 判词抽核 PASS |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wissc-c1-gate.md`：RED 四腿（无模型 unknown 落池池头 / seeded **fail-open 静默成功** / defaultRole 被无视→premium 空池致命 / 404 现 credentials 文案）→ GREEN 十三腿（fail-fast 双形 + 别名未配定向 + 零回归五形 + defaultRole 生效双腿〔正常 pong + 坏 baseURL 显形〕+ 零回归双锚 + /v1 句逐字 + 修法对照 pong-from-dummy + quota 二态不扰）；Δ：cli `c0c34adc`→`c66af895` **+1,560B** / 三 bundles 恒等 / fileCount **139** / **+1,807B** / .d.ts 零伴随自洽 |
| 段 L | bump **cb318e6b**（恰 version 行）→ tag v0.1.135 双远端 → 五步链（cli **c66af895** 三源同值 / 三 bundles 恒等 26ddb7d4/9bbb766a/b14e2ea5 / carrier 恰 version 单行）→ npm pack（fileCount 139）→ 双 org 直发（@atlasharness `01003fdc` 先发 / @atlaswork `dc69a4fd` 镜像后发，member 手术替换恰 1 + 恰 1 差异 member）→ round-trip **双 MATCH**（139/139 × 2 org）→ SRI `docs/sri/v0.1.135.md` @**9824bd43** |
| 锚实勘（f4） | 语义锚三句（`unknown model ref` / `is not configured (modelRoles.` / `api_error_404 often means`）0.1.135 cli.js 各恰 1 ∥ **0.1.134 registry 基线计 0**（制品级 RED-face 对照）；版本零嵌入（grep 0）；@atlasharness 字面账 2 维持；Δ 非单窗形（首差 1,051,245，窗口法失效转语义锚先例延续）；registry 0.1.134 拉件 cli = c0c34adc 恒等复核 |
| T6 三腿 | **GATE-PASS** `user-e2e/reports/r-20261130-wissc-c1-t6-carrier-0135.md`：自洽腿谓词 TRUE 双 org + SRI cli 三源同值 + T6 五面 Δ 逐字（manifest/carrier 恰 `:3` version 单行 / fileCount 139 / exports 4 subpath 恒等 / +1,807B = 19,395,038→19,396,845）+ 零他变全树 diff 恰 4 项全在预注册族 + 镜像 name-only 恰 `:2` + **对称腿不设采认**（C1 修形 org 无关；W-ISS-B 判据腿先例不外溢） |

## §2 issue 回帖候选（f4 拟，Main/用户过目后发——三门形）

### §2-1 issue #8（unknown ref fail-open + role 不咨询，同根两修）

---

Fixed in **0.1.135** (`@atlasharness/atlascode@0.1.135` / `@atlaswork/atlascode@0.1.135`).

Two faces here — an unknown `--model` ref failing open, and role selection ignoring configuration — share one root, so they closed together in 0.1.135:

- **Unknown refs now fail fast.** `--model <ref>` is resolved strictly before the agent loop starts. A provider reference must match an entry in the `settings.json` `providers` table; the three documented role aliases (`premium` / `fast` / `small`) are legal when that role has models configured. Anything else exits non-zero with `Error: unknown model ref '<ref>' (no provider entry in settings.json providers table)` — no silent fallback into the settings pool. A role alias whose role is not configured gets a targeted error (`role '<alias>' is not configured (modelRoles.<role>)`) rather than the generic unknown-ref shape.
- **The main loop now consults configuration.** One precision on the report's override premise: a `--settings` override of `modelRoles.small` was in fact already being applied to the small pool — what was broken is that the main-loop role selection never consulted it (it was a single hardcoded `premium` default at the composition root, not an ordering issue). That consultation is what's new: with `--model` unset, the headless loop now reads `defaultRole` from settings, so `defaultRole: "small"` with only a small pool configured actually runs on the small pool. Unset (or invalid) `defaultRole` still defaults to `premium` — existing setups are unchanged.
- Scope note: the strict `--model` resolution is wired on the headless lane in this release; the TUI lane keeps its previous model→role mapping for aliases (same root, tracked separately).

Verified at artifact level: on 0.1.134 an unknown ref silently succeeded through the settings pool (fail-open reproduced, exit 0); on 0.1.135 the same input exits 1 with the message above and zero stdout.

---

### §2-2 issue #11（404 → /v1 定向提示）

---

Fixed in **0.1.135** (`@atlasharness/atlascode@0.1.135` / `@atlaswork/atlascode@0.1.135`).

When every model in a pool fails with `api_error_404`, the pool-exhausted error now appends a targeted hint instead of leaving the misleading credentials wording alone: `api_error_404 often means the URL path is wrong — if the gateway serves an OpenAI-compatible API under /v1, append /v1 to the provider baseURL (settings.json providers.<name>.baseURL)`. Verified against a local OpenAI-compatible dummy server: without `/v1` the exhausted-pool message carries the hint, and appending `/v1` to the baseURL turns the same config into a working round-trip (the report's reproduction). Quota-exhaustion and credentials messages are unchanged — the hint attaches only to 404-class failures.

---

### §2-3 issue #12（defaultRole 尊重 + README 偏差登记）

---

Fixed in **0.1.135** (`@atlasharness/atlascode@0.1.135` / `@atlaswork/atlascode@0.1.135`).

The headless main-loop role selection was a single hardcoded `premium` default at the composition root — nothing iterated, so the report's "iteration order" reading doesn't match the mechanism; the effect was as described though: a minimal first-run config with `defaultRole: "small"` and only a small pool died with `No models configured for role 'premium'`. Selection now reads `defaultRole` from settings (validated against `premium`/`fast`/`small`; unset or invalid keeps `premium`, so existing configurations are unchanged), and the small-pool-only config now runs on the small pool. The fix is verified two ways: the normal path returns through the small pool, and a deliberately broken small-pool baseURL makes the run fail on the small pool — proving which pool was consulted.

Two registration notes: the README previously advertised `small` as the default role — that doc line is corrected in this release (the shipped default has been `premium` all along; the TUI bootstrap display face is separate). And the TUI lane's `--model` alias handling is unchanged in this release (same root family, tracked separately — see also the scope note on #8).

---

## §3 分账与登记

- **e2e gate 分账 4 件非阻**（判定单 §4）：②b 坏池腿首跑探针构造失误自勘（坏池腿 model ref 前缀须指坏 provider 本体——iff 前缀命中好 provider 假通过，zbad 改正）；TUI 引导面缺省 small 显文（README 明示车道语义）；环境勘注 2 则。
- **残余面（工单 §5-10 偏差登记延续）**：TUI 车道 `--model` 别名 fail-fast 未同步（`src/tui/agentLoopDeps.ts:135` modelToRole 同根，Main 显文②）——候后续波；#8/#12 回帖已带 scope note。
- **段 L 瞬态**：主面回拉首试 ETARGET（packument CDN 传播窗 ~5min，发布受理成功后元数据未及；0.1.133/134 同族）复试 MATCH。
- **挂账池不涉**：⑬/⑭ 等池面零触；带 2 首版耗讫（余 0.1.136–139 四版）。

## §4 后链

- issue #8/#11/#12 回帖候选过目后由 Main 发（§2 三件）；C2 = 格 4-7（#13/#14/#15/#16 → 0.1.136 候，带 2 第二版）双信号即起；W-ISS-C 全波终态收口（含 C2）候 C2 链闭环，届时本册与 C2 链合并为全波终态记录。
- 排程单 §5 W-ISS-C 行随本册翻转（同 commit）。

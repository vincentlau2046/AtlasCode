# W-ISS-B 收口文书——#7 updater 面单源化+缓存回写 / #9 permission_denials / #17 CHANGELOG（0.1.134 全链终态）

> 工单 `docs/2026-11-30-wissb-updater-result-ticket.md`（双门齐版 @ca0e63e0）；
> 排程 `docs/2026-11-29-iss-wave-schedule.md` §1 W-ISS-B。收口日 2026-11-30。
> **带 1 末版**（0.1.130–134 全耗讫；授权非跳门，gate/双门/段 L 照走）。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前+双门 | §0 活码重核 @15cea8f1（#7 勘正第三例：bin 面 v0.1.0 起自识别）→ 出稿 @07a9ddbc → 审计折 @a9171e70（必改 1 = 格 3 改在树权威形）→ 点核顺修 @d89d83cd → 判词 §8 PASS 九锚（sha 94e9fe34）→ 双门齐 @ca0e63e0 → 双信号 |
| 落码 | Main **64362965**（9 文件 +552/−113：installRoot.ts 新单源 walk / shared/updateCache 提升+re-export 保面 / updateHandler 注入 seam 四件+回写四支 / print.ts routePermissionVerdict 原体+wrapper 三参记账+permission_denials 恒在 / files 行 / 13 件判别单测）；f4 全量 diff 核验 PASS（格 1–4 逐面 + 13/13 单测独立复跑 + tsc 5.9.3 exit 0 独立复核） |
| gate | **GATE-PASS** `user-e2e/reports/r-20261130-wissb-gate.md`：RED 四腿全病理（双面字面+**行为级遮蔽直证** strace stat @atlasharness×2 ∥ @atlaswork 零命中 / 无回写双形 / 真引擎三信号逐字〔glm-5+8999 seeded：auto-deny 真发生但 success+exit0+字段缺席〕/ CHANGELOG 双缺）+ GREEN 四腿全兑现（对称主钉四探针矩阵 stat 分叉零特判 / live 回写 pre0→post1 / 拒绝腿 2 元素 Bash+Write 同轮双拒+**zod 子校验 PASS+reason strip 直证**+零拒绝腿 `[]` 恒在 / CHANGELOG 在根）+ Δ 账（fileCount 勘正 139、unpackedSize 勘正 +297,679B） |
| 段 L | bump **e06fa058**（恰 version 行）→ tag v0.1.134 双远端 → 五步构建链（cli **c0c34adc** 三源同值 / web-contract 26ddb7d4 / runtime 9bbb766a / execution b14e2ea5 恒等三件）→ npm pack（fileCount **139** = CHANGELOG + 4×新 shared .d.ts）→ 双 org 直发（@atlasharness `df39d1a5` 先发 / @atlaswork `bae8c75a` 镜像后发；member-wise 139 members + name 行手术替换 count==1 + 恰 1 差异 member 直证）→ round-trip **双 MATCH**（member 级 139 reg files IDENTICAL 双复核）→ SRI `docs/sri/v0.1.134.md` @16dab4fe |
| 锚实勘（f4） | ① Δ 面 **+1,902B 非单窗形**（新模块插入 bundle 重排，窗口法失效转语义锚——正常性登记）+ 语义锚四组全合（spec 字面蒸发/resolveInstallRootPackage 活体/字面账恰 2 = f4 更正单预注册逐字合/格 3·格 2 编译形在场）；② registry 实发制品探针：主面 update --check 回写 pre0→post1 自洽 + **镜像面 bin 面派生 @atlaswork 直证**；③ version 不嵌入 cli.js 先例维持（grep 0） |
| T6 三腿 | **GATE-PASS** `user-e2e/reports/r-20261130-wissb-t6-carrier-0134.md`：D1 registry 直拉双 org = 申报逐字合 + ah133 基线跨波合；自洽腿谓词 TRUE；SRI 四值对表（cli 三源同值）；T6 五面勘正口径逐字（manifest 恰两行 / carrier 恰 version 单行 / 134→139 / exports 恒等 / **+297,679B** 19097359→19395038）；零他变恰 9 项（预注册族 7 + shared/index.d.ts ×2 内容变 = 修形声明面 1:1 伴随）；镜像 name-only 恰 :2 行；**对称腿 registry 复判：实发 @atlaswork doctor PTY+strace → stat @atlaswork×2** ∥ 主面 @atlasharness×2 = bin+TUI 双车道全对称四点全档 |

## §2 issue 回帖候选（f4 拟，Main/用户过目后发——审计注记 3 门形）

### §2-1 issue #7（updater；含 §0-2 勘正显文）

---

Fixed in **0.1.134** (`@atlasharness/atlascode@0.1.134` / `@atlaswork/atlascode@0.1.134`).

First, a correction to the report's premise, verified against the commit history: the **CLI** `update` / `update --check` path has actually been self-identifying since v0.1.0 — it derives the package name from the nearest `package.json` walking up from the running binary, with no hardcoded org (commits 26faa1c0/31f75bd4), and the two registries have published in lockstep since the dual-org mirror discipline landed (2026-11-20). So the "dead channel frozen at 0.1.126" prediction doesn't hold for the bin face, and `@atlaswork` installs were never overwritten with `@atlasharness` by `update`.

The report's static grep did surface a **real gap in the TUI face**: the TUI-side update/auto-update/doctor/install flows hardcoded `@atlasharness/atlascode` (`UPDATE_PKG_SPEC` + the `MACRO.PACKAGE_URL` polyfill), so on a `@atlaswork` install those flows pointed at the main org. In 0.1.134:

- Both TUI constants now derive from the same install-root walk as the CLI (fallback to the brand constant only when no package root resolves). Verified at artifact level against the **published** 0.1.134 artifacts: a tree installed from the registry `@atlaswork` tarball now targets `@atlaswork/atlascode` (strace'd stat paths + update-check first line), while the main-face tree targets `@atlasharness/atlascode` — no special-casing.
- `update --check` (and successful npm-channel updates) now **write the update-check cache** the statusline nudge reads — previously the manual path never wrote it, which matches your evidence 2 (stale 2026-11-20 value persisting). Write-back verified on the published artifact (`{"latest":"0.1.134",…}` with fresh timestamp); failure paths don't write.

Registered, not fixed in this wave: one informational startup message (the npm-install notice) still names the main org on mirror installs — same disease, message-only face, tracked internally.

---

### §2-2 issue #9（headless permission_denials）

---

Fixed in **0.1.134** (`@atlasharness/atlascode@0.1.134` / `@atlaswork/atlascode@0.1.134`).

Result messages from the headless agent loop — the completed-turn and permission-blocked faces — now always carry a `permission_denials` array (zero denials = `[]`, never absent), so a permission-blocked headless run is machine-readable instead of indistinguishable from success. One scope note: a fatal initialization error (e.g. no usable model) is emitted by a separate, pre-existing error-result producer that does not include this field; that producer is tracked separately. Shape:

- Elements follow the in-tree SDK contract `SDKPermissionDenialSchema`: `{tool_name, tool_use_id, tool_input}` (snake_case triple), plus a `reason` key on the raw/JSON output face. Note: a schema-strict parse of an element strips `reason` (zod default) — the triple itself is the authoritative contract; `reason` is a debugging-face addition.
- Collection happens at the permission-gate wrapper layer, so every deny path is accounted — verified with a real-engine run (local gateway): two different tools denied in the same turn both appear as elements with real `tool_use_id`s, and the elements pass `SDKPermissionDenialSchema.array().parse()`.
- Deliberately **additive-only**: `subtype`/`is_error`/exit-code semantics are unchanged (a denied `-p` run still exits 0 with `subtype: success`); the denials array is the signal. If a hard error signal is ever wanted, that's a contract change we'd treat separately.

---

### §2-3 issue #17（CHANGELOG.md 随件）

---

Fixed in **0.1.134** (`@atlasharness/atlascode@0.1.134` / `@atlaswork/atlascode@0.1.134`): `package.json` `files` now includes `CHANGELOG.md`, and the published tarball carries it at the package root (verified against the registry artifact; file count 134→139 — the 4 extras are `.d.ts` declarations for new source files from the same release, not CHANGELOG-related).

Registered, not fixed in this wave (both noted in the report): the GitHub Releases page still stops at 0.1.122 (release-notes publishing is a separate chain we're tracking), and `--approval-channel` help visibility remains opt-in by design.

---

## §3 分账与登记

- **fileCount/unpackedSize 勘正**（gate §3，非缺陷）：工单预注册 135 → 实测 **139**（Δ = CHANGELOG + 4×新 shared .d.ts 自然伴随）；unpackedSize Δ **+297,679B**（= 291,807 + 5,872）。工单估算疏漏显文；T6 已按勘正口径判。
- **制品字面归属更正**（f4 落码核验发现，三源合流）：0.1.133 cli.js 3 处 @atlasharness 字面 = spec + **NPM_DEPRECATION_MESSAGE** + polyfill（非 spec+polyfill+identity；identity 在 cli.js 零出现 tree-shaken）；修后 = 2 处。e2e 辅判别 3→2 更正采认。
- **⑫ 挂账落面**：NPM_DEPRECATION_MESSAGE 组织字面（useNpmDeprecationNotification.tsx:10，消息面无行动通道，零扩格裁定）→ `docs/2026-11-28-debt-pool-schedule.md` ⑫ @bc47e824；修形候 = 模板化 `${UPDATE_PKG_SPEC}`，W-ISS-C 波前候选。
- **瞬态观察项**（非波面）：gate 期 RED② npm 冷启动首跑查询失败（同 env 复跑成功）；镜像传播窗 try 3 ~40s。
- **探针勘注**：只读命令走白名单不触发 ask → 需批判据探针须写操作形（判定单 §4-5 显文备查）。
- **收口采认注记 1（审计侧，非阻，改词即关）**：致命初始化错误 result（print.ts:1924–1937 inline producer，`error_during_execution`，不走 buildResultMessage）不含 permission_denials（发布制品 env -i 实跑直证）→ §2-2 回帖措辞收窄为 loop 结果面（completed-turn/permission-blocked）+ 独立 producer 显文；该 producer 零版号并入挂账 ⑪ 家族第二枚（debt-pool 同步修订）。

## §4 带账与后链

- **带账**：**带 1（0.1.130–134）全耗讫**。带 2 = 0.1.135–139（用户 2026-11-29 亲署「未来5个版本也直接授权发布」转述在案，W-ISS-C 波前开工再核）；0.1.139 后需新鲜亲署（带不外溢）；带仅授发布步不授波内容。
- **后链**：issue #7/#9/#17 回帖候选待 Main/用户过目后发（§2 三件）；**W-ISS-C 波前即起**（逐件活码复核 #8/#13/#14/#15/#16/#11/#12 先行，域勘正风险在案——W-FC-2/3 先例两例 + 本波 #7 勘正第三例）。
- 排程单 §5 W-ISS-B 行随本文书翻转（同 commit）。

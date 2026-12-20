# W-APPROVALRULES-1 gate 判定单（0.1.156 候，2026-12-20）

工单 v1.2 @5a9d3d56（双远端）+ SDD PR #47；冻结契约 docs/contracts/atlasweb-permission-modes-rules.md（§1–§9，含落钉 A/B/C + §8 W4 追加）。
实施提交链（worktree wapprovalrules1，base d20b2f59）：
c454dcbf(W0 契约) → 7286e9f1(W1a) → b59ed58a(W1b-i) → f9bb06e8(W1b-ii) → 77450b70(W2) → 60a696e1(W3) → bc5fb850(W3 安全审查 3 findings) → b9972d49(W4) → 6821f35b(W5) → b0d209e1(收尾：字面回表+钉路径修)。

## 1. 四件套

| 件 | 结果 |
|---|---|
| `npx tsc --noEmit` | 0 错 |
| `npx eslint`（触碰面全量） | 0 错 0 告 |
| `bun test --isolate tests/unit`（canon） | head 5875 pass / 5 fail vs base 5787 pass / 4 fail；差集判定见 §3 |
| `bun run build` | cli.js 18,432,427B（正式包；SRI 四值留档归段 L 实发对账） |

## 2. 协议回归 P0 五族（工单 §6a-4）

approval wire v2 + 0.1.155 收口形（cli-approval-channel 71 腿含 W4 新增 6）/ settings 三命令（providerSettingsCli）/ tasks snapshot D6 形（task-snapshot + task-snapshot-events）/ allowlist 门（modelPolicyGate）/ mcp 面（mcpPanelArgv/mcpPanelKey/mcpProbe）——**211 pass / 1 fail**；唯一红 = 字面清单 envPrefixLiteral（base 同形红，见 §3-②）。

## 3. 与 base 差集定性（base = d20b2f59 临时 worktree 同口径对照）

- **① 本波引入且已处置**：`literal-inventory configDirLiteral` 新漂移 `cli/permissionsCapabilitiesCore.ts` +1（W1b-ii trust mirror 的 legacy `.atlas.json` 字面）→ 按 fail-visible 回表先例登记 allowlist + _meta 重锚（b0d209e1），登记后单测绿。
- **② base 预存红（非本波）**：`envPrefixLiteral`（src/kernel/utils/settings/writeTransaction.ts + cli/handlers/taskSnapshot.ts ATLAS_ env 字面命中超清单——base 恒红同形）；`D4 裸色名 ×3`（FORCE_COLOR 环境敏感族，memory 先例在案）。head 与 base 两侧同红，零处置义务归字面清单维护波。
- **③ 顺序型隔离伪影（非波代码回归，#294 族新碰撞）**：`engine-config-settings「本地写回文件缺失+无现有缓存」`head 全量套恒红、base 全量套绿。根因勘定：全量 --isolate 语境下先序测试文件 mock 泄漏 → 该 victim 写路径分叉落真实 fs（残留 `.atlas/settings.local.json` mode 000 = Math.min(preMode=0, 0600)，载荷 = victim 自身写入）。证据链：单文件 head 33/33 恒绿（清洁后）+ base 33/33 ×2 绿；半分割（225/224 文件）两半全绿零 .atlas 生成；6 个 fs-mock 嫌疑文件 pairwise 全绿；波 src diff 零触碰 settings/kernel/shared。定谳 = **伪回归**（隔离缺陷由 +6 文件顺序移位显形），登记 #294 族处置；残留文件已清洁且不入库（.gitignore 在案）。**f4 旁证**：f4 侧独立全量复跑 5876P·4F，fail 恰 = base 预存集（3 SGR + envPrefixLiteral），engine-config 伪影未复现——与定谳吻合。

## 4. A04 实跑腿（dist 正式包，ATLAS_CONFIG_DIR 隔离）

| 腿 | 证据 |
|---|---|
| 回执帧先行 + 零工具轮也发 | stream-json 首帧即 permission_mode（v:1/workspace_id/session_id/requested/effective） |
| workspace_id 跨进程稳定 | 双跑同为 w-e6b4d734889c6a84；新进程每轮新 session_id |
| resume 读最终 session_id | resume 后回执 session_id == 原值 |
| fork 新 ID 同 workspace | --fork-session 新 session_id + 同 workspace_id |
| 连续两轮 default | 两轮回执 effective=default |
| Bypass 车道 | --dangerously-skip-permissions → requested=default / effective=bypassPermissions |
| **Bypass 后 resume default（历史不覆盖）** | 同 session resume → requested=default / effective=default |
| Auto fail-closed（不可信工作区） | permission_mode_failed 事件（reason=workspace_untrusted）+ 非零退出 + 零推理 |
| rules 管理命令三形 | list rc0 单行 JSON / argv 错 rc2 stdout 空 / result 未知 op → rc0 `{"v":1,"error":"expired"}` |

## 5. §6a 预注册核验

1. **bun 确定账 ±0**：`git diff d20b2f59..HEAD -- package.json bun.lock` 空（proper-lockfile 已在案 dependencies，W4 打包验证证据面）。
2. **help/canon/载体 Δ**：permissions 命令族走 bin 壳早拦截（capabilities + rules 双命令四子形），parse.ts 零注册 → **主 help Δ=0；print help 一行 Δ**（`--permission-mode` choices 行新增 "auto"，同 SDD §1 预告、§6a "实施勘察后落定形" 白名单可容，记档非漏报——f4 复核折入）；canon（字面清单）净变 1 处已回表登记（§3-①）；载体 Δ = dist 重建 18,432,427B（含本波新码），SRI 对账归段 L 实发。
3. **双 parser 腿**：permissions 命令族（capabilities/rules）单解析点（bin 壳独占；parse.ts 零注册）——无双解析冲突面。**勘误（f4 复核折入，0.1.151 lint-fixup 先例）**：parse.ts 并非零触碰——`--permission-mode` choices 扩展 `[...PERMISSION_MODES, 'auto']` 一处 hunk（~720-724，带 W2 注释），系 SDD §1 预告面、合法落码；main.tsx 零触碰属实。
4. **既有协议回归 P0 五族**：§2 全绿（envPrefix base 预存红披露）。
5. gate 偏差披露：§3-①（回表处置）/§3-③（隔离伪影定谳）两笔，均非行为回归。

## 6. W4/W5 Rulings（台账摘录）

- revoke `not_found` = 管理命令面扩展码（八枚举外独立态）——rc0 + `{"v":1,"error":"not_found"}`。
- `result` 未知 operation → `expired`（落钉 C 同族）；result 面 = 本进程内存 lastResults（跨进程持久查询 v2 候）。
- TTL 过期腿经测试缝注入（Date.now 不可注入；真实时钟腿 = 实跑面）。
- W3 安全审查 3 findings（transcript 投影/全格式 fail-closed/策略 REPLACE）已修 @bc5fb850。

## 7. 遗留与移交

- W01 面板端到端（AtlasWeb 侧消费 rule_offer/decide_and_save/回执 v1）= AtlasWeb lane 单信号移交（本波交付 wire 契约 + 单测 + 实跑证据齐）。
- headless 分类器 delta（单动作块投影 v1 形）+ trust/config mirror 单源收敛（permissionsCapabilitiesCore 内联 getAtlasConfigHomeDir）→ W6 复核单已记，候下波 load.ts 工单。
- 段 L：版本 0.1.156 候，SRI/CHANGELOG/双 org 发布照段 L 常规（预授权在档）。

## 8. f4 gate 复核采认（2026-12-20，atlas-mainline-f4）

复核对象：origin/wapprovalrules1 @519d82b5（W0–W6 十二 commits + fixup 一笔）；工作树 0 改动 → 本地实跑即提交态（仪器教训㉖ 对拍形）。

**终验（f4 独立实跑）**：
- typecheck（tsc --noEmit）：0 错 ✔
- lint（eslint src/）：3 错 = 恰 base 基线（replayPaging.ts ×2 + session/types.ts ×1）；fixup 前第 4 错（permissionsCapabilitiesCore.ts:41 未用 import）已由 Main fixup @519d82b5 折入 ✔
- 单测（bun run test --isolate tests/）：f4 侧 5876P·4F，fail 集恰 = base 预存集（3×SGR + envPrefixLiteral）→ **0 新红**；§3-③ engine-config 伪影未复现，与「伪回归」定谳吻合 ✔
- build（bun run build）：rc 0 ✔
- diff shape（master...HEAD）：28 文件 +3743 −33（fixup 后）✔

**面形核对（提交树直证）**：parse.ts 触碰 1 hunk（choices 扩 'auto'）＝SDD §1 预告面、判定单勘误照实；main.tsx 零触碰 ✔；主 help Δ=0 ✔；print help 1 行 Δ＝§6a 落定形白名单记档 ✔。

**红线抽核（提交树 grep 直证）**：
- fail-closed 通用门：approvalChannel.ts:375 `decision==='approved' && state!=='complete'` 拦截在档 ✔
- 回执双事件：print.ts permission_mode / permission_mode_failed 发射在档（含零工具轮）✔
- wire v2 operation_id：approvalChannel.ts 契约锚在档 ✔
- resolvePermissions 单源：capabilities 核接线在档 ✔

**A04 活腿**：判定单 §4 九腿证据面采认（含 Bypass→resume default 不覆盖、Auto fail-closed rc1 零推理、真实分类器仅 allow 过）。

**结论：采认通过**——gate 闭，段 L 0.1.156 放行（预授权在档：本波各版本含同波安全收口 hotfix；门禁不豁免——发布件直验三层形/SRI/双 org/CHANGELOG 照旧）。

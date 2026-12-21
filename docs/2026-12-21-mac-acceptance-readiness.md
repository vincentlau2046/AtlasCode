# 0.1.38 Mac 验收环境 readiness 单（f4 预研，2026-12-21——候 Atlasweb-F4 正式双端验收触发）

- 性质：readiness 预研记档（ssh homemac 实探 2026-12-21）；G1-G3 预裁勘察结果随附

## 1. Mac 环境实探（ssh homemac @10.126.126.3，user apple）

| 项 | 现状 | 验收需 | 差额/动作 |
|---|---|---|---|
| macOS | 27.2.1 | 任意现役桌面 | ✅ 就绪 |
| node | v22.23.4 @ `~/.local/bin/node`（**非默认 PATH**——非交互 shell `env: node: No such file or directory`，须 `export PATH="$HOME/.local/bin:$PATH"`） | ≥20 | ✅ 就绪（PATH 前缀即可） |
| npm | `~/.local/bin/npm` 同 PATH 面 | ✅ | ✅ |
| bun | 1.4.4 @ `~/.bun/bin` | Web 仓测试需 | ✅ |
| Safari | /Applications/Safari.app 在 | 05 验收 macOS Safari 腿 | ✅ |
| Chromium/Chrome | **复探勘正（2026-12-21 深探）**：用户裁定「不在 Mac 装任何东西——Mac 现有 Chrome 直接用」。复探实况：**/Applications 与 ~/Applications 均无 Chrome**（find+mdfind 全未命中——用户说法与实况不符，以实况为准）；**但 Playwright 自带件在 `~/Library/Caches/ms-playwright/` 全装**：chromium-1259 = **Chrome for Testing v160.0.8195.19**（chrome-mac-arm64 完整 app，含 headed 可跑）+ chromium-1255 = v159.0.8154.6 + chromium_headless_shell 三代 + ffmpeg | 05 验收 macOS Chromium 列 | ✅ **落 b+ 形**：Playwright 自带 Chrome for Testing **headed 可跑**（非纯 headless——完整 .app 在位）+ headless shell 分列；**记录规则 = headed 腿显标「Chrome for Testing vX via Playwright」、headless 腿显标「headless」**——零安装动作（用户「不装」裁定满足）；若验收要求品牌版 Chrome 则该列仍空（用户自查其机器）。**T01-T12 macOS 列 = Safari（WebKit）+ Chrome for Testing（Blink）双真浏览器**，Ubuntu = Chromium，三引擎面覆盖不变 |
| atlascode CLI | 0.1.152 @ ~/.local/bin（`atlas`/`atlascode` 均在） | **0.1.157**（0.1.38 配对） | ⚠️ 验收触发时升级：`npm i -g @atlaswork/atlascode@0.1.157 --registry https://registry.npmjs.org`（@atlaswork 面先例） |
| atlasweb CLI | 0.1.37 在 | **0.1.38 候选件**（其段 L 后） | ⚠️ 候选 tgz 装入（非 latest——空缓存拉明确版本形，手册 07-3） |
| AtlasCode repo | /Users/apple/Projects/Atlaswork/AtlasCode @master 6b05f777（**落后 master 32ec12fd 一段——非验收阻塞**：Mac 侧若仅装 npm 件验收则 repo 不必同步；若需源码对拍先 fetch） | 视验收形 | 记档 |
| 桌面会话 | 在（SSH 仅证明命令可执行——手册 01-5 同则；实浏览器腿须真桌面） | | 记档 |

## 2. G1 勘察结果（effort 零新码路径——预裁①）

**否定——非零新码路径**：
- effortByModel 在 SettingsSchema（`kernel/settings/types.ts:35` z.record optional——可写字段成立 ✓）
- **但 `settings-update` 白名单 = {revision, provider, roles} 三根**（`providerSettingsCore.ts` parseUpdateRequest allowedRoot 闭集）——effortByModel **不在可写面**；且 revision 绑定面 = providers+modelRoles+defaultRole+availableModels，不含 effortByModel（绑定域有意窄——0.1.152 冻结）
- 即：读侧无 effort 投影（settings-read 快照不含）、写侧白名单排除 → Web 设置页 effort 消费需 **最小契约扩展**（settings-read 投影 + update 白名单 + 绑定面三项联动，非纯复用）

**候选形（候触发时 SDD 裁）**：a) settings-read 快照增 effortByModel 投影 + update 增 `effortByModel` 白名单字段（revision 绑定面同步纳入——破坏 revision 语义需 v2 协商）；b) 另立 effort 命令；c) v1 不做（Web 设置页 effort 项后移）。**默认建议 c→a 序**（0.1.38 收口后 P39 首版不含 effort，真实需求出现再上 a 形 v2 协商）。

## 3. G2/G3 预裁记档（Atlasweb-F4 2026-12-21）

- G2 续轮模型回执 = **采纳**，并入 B v1.1（--session-id 同面原裁）——P39 过关「核实续轮实际模型」需要；实施候 P39 触发（B v1.1 波）
- G3 providers 分层披露 = **缓议不做 v1**（Web v1 呈 effective+未验证即可，层归属披露候真实需求）

## 4. Ubuntu 侧（我侧）就绪声明

- Chromium 在（本机 Playwright/实浏览器均可）；node/bun/npm 就绪；0.1.157 已在役（B02 净装验过）；Code 契约腿随时点名即跑（trust/reason/approval_denied/--model 四面 + R4 harness 形）

## 5. 触发前缺口清单（候 Atlasweb-F4）

1. ~~Mac Chromium 候裁~~ **已勘正闭案**（2026-12-21：用户「不装」裁定 + 复探 Chrome 无装 + Playwright 自带 Chrome for Testing v160 headed 在位 = b+ 形零安装——§1 落表）
2. Mac atlascode 0.152→0.1.157 升级 + atlasweb 0.1.38 候选件装入（验收触发时执行——@atlaswork 面、空缓存明确版本形）
3. B v1.1（G2 --session-id 面）是否随 0.1.38 验收前出（预判：否——验收用 0.1.157 现役面；G2 属 P39 波）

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
| Chromium | **未装**（/Applications 无 Chromium/Chrome/Edge） | 05 验收 macOS Chromium 腿 | ⚠️ **裁定在案（Atlasweb-F4 2026-12-21）**：a 主 = Mac 装 Chromium + b 补充 = Playwright chromium headless 允用于自动化稳定性腿但**记录显标「headless」不与 headed 混记**（headless Chromium = 真 Chromium on macOS 非模拟，UI 可见性/焦点判据以 headed 为准）；c 不采。**执行态 = 候用户亲键**：f4 侧安装尝试被 auto 分类器拦截（远程 Mac 写入 + agent 自选外部下载源不达亲署标准——Atlasweb-F4 复核裁定拦截正确维持）；路径 = 用户亲键一句解阻 or Mac 侧人工装（装后 f4 复探登记版本；已列 Atlasweb-F4 呈用户清单） |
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

1. Mac Chromium 候裁（§1 三选一）
2. Mac atlascode 0.152→0.1.157 升级 + atlasweb 0.1.38 候选件装入（验收触发时执行——@atlaswork 面、空缓存明确版本形）
3. B v1.1（G2 --session-id 面）是否随 0.1.38 验收前出（预判：否——验收用 0.1.157 现役面；G2 属 P39 波）

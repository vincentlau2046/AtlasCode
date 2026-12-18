# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目

AtlasCode = 面向国产计算生态的通用 Coding Agent（CLI + TUI，React+Ink 壳）。npm 双组织发布：`@atlasharness/atlascode`（主）+ `@atlaswork/atlascode`（镜像，对外统一呈现）——同 tgz 同源仅改 name 行，禁独立重建（纪律见 `docs/sri/atlaswork-mirror-publishing.md`）。bin 双命令 `atlas` / `atlascode` 同起 TUI。版本线 0.1.x。

## 常用命令

全链 bun，不用 npm 跑仓内脚本：

- 依赖：`bun install`
- 全量测试：`bun run test`（= `bun test --isolate tests/`；约 5–6 分钟，勿按秒判悬挂——判悬挂前先跑负控）
- 单文件/子集：`bun test ./tests/<路径>`。**bun test 位置参数是子串过滤器不是路径**：不带 `./` 前缀时按名字匹配全仓测试文件，指目录必须 `./` 前缀
- 构建：`bun run build`（产物 `dist/cli.js`）
- 类型：`bun run typecheck`（tsc --noEmit）；lint：`bun run lint`（eslint src/）
- 网络命令剥代理：`env -u https_proxy -u HTTPS_PROXY -u http_proxy -u HTTP_PROXY -u all_proxy -u ALL_PROXY gh …`（curl 同理）；跑本地端口的服务/测试另设 `NO_PROXY='127.0.0.1,127.0.0.2,localhost'`（漏 127.0.0.2 会出现 502 假红）

## bunfig 陷阱

`bunfig.toml` 把 `.md` / `.py` / `.txt` 强制 text loader（import 为原始字符串而非默认转译）。技能文件（ascend 知识层 + 运行时 skill）与 auto-mode 分类器提示词（`src/permissions/autoMode/prompts/*.txt`）依赖此行为——这些 import 看着"奇怪"，是刻意的。

## 架构（src/ 域分层）

- 入口与壳：`src/atlascode/cli.ts`（bin 入口）/ `launcher.ts`（dev --watch）/ `compose.ts`（组合根接线）；`src/tui/` = React+Ink 交互壳；`src/cli/` = CLI/headless 面（`-p` 车道、`approvalChannel.ts` 审批摘要、`sessionList.ts`、`mcpPanelKey.ts` MCP 面板密钥管道、`handlers/`）。
- `src/engine/` = agent loop + 工具本体。
- `src/kernel/` = 内核域：`execution/`（执行内核/审批权威）、`protocol/`（`webSessionV0.ts` + `webExecutionV0.ts` = AtlasWeb 会话契约）、`settings/types.ts`（SettingsSchema 单源，`.passthrough()` 透传未知键）、permissions / model / tools / state / tasks 等。
- 域包（port 解耦，只依赖 shared）：`shared`（叶子；HTTP UA 品牌串单源 `src/shared/identity`）、`modelprovider`（三角色模型池 premium/fast/small 路由）、`sandbox` / `memory` / `executor` / `task` / `bootstrap` / `permissions` / `hooks`，另有 `mcp` / `swarm` / `lsp` / `remote` / `cost` 与 `ascend`（NPU 可插拔叠加层）。
- 测试分层：`tests/`（unit / integration / func / smoke / ci）；`user-e2e/` = designated-only 端到端套件与 gate 报告（`user-e2e/reports/`）。

## AtlasWeb 跨仓关系（破坏面）

AtlasWeb（独立仓）以子进程拉起本产品（"carrier"），两端版本对齐靠 carrier pin。本仓导出给 AtlasWeb 的面，改动即跨仓破坏面、须与 AtlasWeb 仓双向知会：

- package exports（见 package.json）：`web-contract`（浏览器侧协议类型，源 `src/kernel/protocol/webSessionV0.ts`）、`web-session-runtime`（宿主侧运行时，源 `src/atlascode/web/runtimeEntry.ts`）、`web-session-runtime/execution`（源 `src/atlascode/web/entry.ts`）
- CLI 契约命令：`atlas models resolve`（模型配置契约 v1 → `docs/model-config-schema-v1.md`）；`atlas mcp inventory` / `atlas mcp probe`（MCP 面板契约 → `docs/atlasweb-mcp-inventory-contract.md`，handler `src/cli/handlers/mcpPanel.ts`）
- 辅助脚本：`bun run atlasweb:boundary-scan`（内核边界纪律检查）、`bun run build:atlasweb-carrier`

## 发布与版本纪律

- 版本契约：默认只升 0.1.x；不自行 publish——发布须用户明示授权（发布治理事实源 `docs/release-governance.md`）。
- npm 写侧操作一律 `--registry https://registry.npmjs.org`（本机默认 npmmirror 只读）。
- **发布件须自 release commit 现建**（`prepublishOnly` 全链重跑，勿复用旧 dist——0.1.148 陈旧 dist P0 教训）；发布后直验三层形：registry 件 vs tip 现建 `cmp` 逐字节 + 特征字面 + 公开面实跑。
- 波档三件分置：工单/波计划 `docs/YYYY-MM-DD-<topic>.md`；gate 判定单 `user-e2e/reports/r-<date>-<topic>.md`；SRI `docs/sri/vX.Y.Z.md`。实施裁定记录 `docs/execution-strategy.md` §8.x；CHANGELOG.md 每版本回填。

## git 约定

- 双远端：`origin`（GitHub）+ `gitcode`（gitcode.com 镜像）——push origin 后同步 push gitcode。
- 共享 checkout：commit 必须路径限定 `git add <path>`，禁 `-a`（避免卷入他人未提交改动）。
- commit message 结尾附 `Co-Authored-By: Claude Code <noreply@anthropic.com>`。

## 协作角色与既有 agent 文档

规划/工单/判据/核验与实施（产品代码）/端到端测试/审计分权在不同 session——本仓 agent 不越界写产品代码；波开工前先出工单并过审视。

- `ATLAS.md` = Atlas 会话仓级指引（本仓工作必读）；`AGENT.md` = 面向代用户安装/配置 AtlasCode 的 agent 操作指导。

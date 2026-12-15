# ATLAS.md

Atlas（AtlasCode）在本仓工作时读这份文件。只记"不看会出错"的事。

## 项目

- AtlasCode = 面向国产计算生态的通用 Coding Agent（CLI + TUI，React+Ink 壳）。
  全链 bun：`bun install` / `bun test` / `bun run build`；不用 npm 跑仓内脚本。
- 发布 npm 包：`@atlaswork/atlascode`（对外统一呈现面；发布走双组织镜像，
  同 tgz 仅改 name 行，禁独立重建——纪律见
  `docs/sri/atlaswork-mirror-publishing.md`）。npm 操作一律
  `--registry https://registry.npmjs.org`（本机默认 npmmirror 为只读镜像）。

## 常用命令

- 全量测试：`bun run test`（= `bun test --isolate tests/`）。bun test 的位置参数
  是**子串过滤器**不是路径——指目录须带 `./` 前缀（如 `bun test ./tests/xxx/`），
  否则按名字匹配全仓测试文件。
- 构建：`bun run build`（产物 `dist/cli.js`）；类型：`bun run typecheck`；
  lint：`bun run lint`。
- 用户配置模板：仓根 `settings.template.json`（`~/.atlas/settings.json` 的起步
  示例；schema 单源 `src/kernel/settings/types.ts`，`.passthrough()` 透传未知键）。

## 环境陷阱

- 网络命令剥代理：`env -u https_proxy -u HTTPS_PROXY -u http_proxy -u HTTP_PROXY
  -u all_proxy -u ALL_PROXY gh ...`（gh / curl 同样处理）。
- 全量测试约 5-6 分钟，勿按秒判悬挂；判定前先跑负控。

## git 约定

- 双远端：`origin`（GitHub）+ `gitcode`（gitcode.com 镜像）——push origin 后
  同步 push gitcode。
- 共享 checkout：commit 必须路径限定（`git add <path>`，不用 `-a`），避免卷入
  他人未提交改动。
- commit message 结尾附：`Co-Authored-By: Claude Code <noreply@anthropic.com>`。
- 版本契约：默认只升 0.1.x（patch 位）；不自行 major/minor，不自行 publish
  （发布须用户授权）。

## 目录速览

- `src/` 八域 + engine + 壳：`shared`（叶子，UA 品牌串单源 `src/shared/identity`）/
  `sandbox` / `memory` / `executor` / `modelprovider`（模型路由与三角色池）/
  `task` / `bootstrap` / `permissions` / `hooks` + `engine`（agent loop + 工具）+
  `cli` / `tui`（React+Ink 壳）/ `atlascode`（组合根）。
- `tests/` 单测；`user-e2e/` 端到端测试与报告（`user-e2e/reports/`）；
  `scripts/` 仓库工具脚本；`worktrees/` 隔离工作树；`dist/` 构建产物。
- 波档三件分置：工单/波计划 `docs/YYYY-MM-DD-<topic>.md`；gate 判定单
  `user-e2e/reports/r-<date>-<topic>.md`；SRI 留档 `docs/sri/vX.Y.Z.md`。
- `docs/release-governance.md` = 发布治理事实源；
  `docs/execution-strategy.md` = 实施裁定记录（§8.x）。

## 协作角色（本仓既定编制）

- 规划 / 工单 / 判据 / 核验 / 发布执行 与 实施（产品代码）/ 端到端测试 / 审计
  分权在不同 session——本仓 agent 不越界写产品代码，波开工前先出工单并过审视。

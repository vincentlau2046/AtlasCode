# AtlasCode

面向国产计算生态的通用 Coding Agent（CLI + TUI）。基座 = 完整 AI 辅助编程能力
（代码生成 / 重构 / 调试 / 测试 / 多智能体编排），差异化 = 国产 LLM 后端深度支持
（OpenAI-protocol 静态键车道，任意 OpenAI-compatible 端点）与国产平台工具链预留
（Ascend NPU 域包为可插拔叠加层，W6 起接入）。

> 项目主页：<https://www.atlaswork.cn/>（Atlas 全栈 AI 工作站）

> 版本现状：v0.1.x 持续发布（当前 0.1.146），npm 双组织镜像
> `@atlasharness/atlascode`（主面）+ `@atlaswork/atlascode`（镜像面，同 tgz 同源，
> 仅 name 行不同）。发布节奏与治理见 `docs/release-governance.md`。

## 安装

两种通道，装好后得双命令：`atlascode`（正名，与包名 / 品牌全名一致）/ `atlas`
（别名，更短）——二者同起 TUI，行为等价（O-3，0.1.34）：

**① npm 一行（推荐，仅需 [node](https://nodejs.org) ≥ 20，无需 bun/源码构建）**

```bash
npm install -g @atlasharness/atlascode
atlascode --help   # 别名 `atlas` 同效
```

**Windows（PowerShell / cmd）**

```powershell
# npm 通道（与 Unix 同款，仅需 Node ≥ 20）
npm install -g @atlasharness/atlascode
atlascode --help   # 别名 `atlas` 同效
```

> - 装完 `atlascode`/`atlas` 不识别 → 重开终端（或把 npm 全局 bin 目录加入 `PATH`）。
> - git 源码通道 `./install.sh` 为 Unix shell 脚本，Windows 不可直接用；Windows 走 npm 通道，
>   或手动 `git clone <repo-url>` + [bun](https://bun.sh)（`bun install && bun run build`）。
> - 镜像 registry（如 npmmirror）超时/403 时切官方源：
>   `npm install -g @atlasharness/atlascode --registry https://registry.npmjs.org`
>   （Windows 多 OS 波 0.1.43 已验 npm 通道安装 + 启动链）。

**② git 源码**（Unix；前置：`git` + [bun](https://bun.sh)（构建）+ `node`（运行））

```bash
./install.sh [repo-url]
# 或 ATLAS_REPO=<url> ./install.sh
```

流程：`git clone → bun install → bun run build → 链接 ~/.atlas/bin/atlas`。
可覆盖 env：`ATLAS_INSTALL_ROOT`（默认 `~/.atlas/atlascode`）/ `ATLAS_BIN_DIR`
（默认 `~/.atlas/bin`）/ `ATLAS_BIN_NAME`（默认 `atlas`）。

> git 通道缺省 REPO = 公开发布仓 `vincentlau2046/AtlasCode`（P-1 已解除）；
> 本地开发可显式传参（本地仓路径或 `ATLAS_REPO`）；npm 通道不依赖 git 远端，
> 发布后即可用。
> 装好后远端升级：git 通道跑 `atlas update`（= `git pull --ff-only` + `bun install`
> + build，原地重建符号链接即刻生效）；npm 通道跑 `npm install -g
> @atlasharness/atlascode@latest`。本地 dev loop 见 `docs/dev-loop.md`。

## 配置

配置目录 `~/.atlas/`，主配置 `~/.atlas/settings.json`（起步模板见仓根
`settings.template.json`）：

- **三角色模型池**（`premium` / `fast` / `small`）：`modelRoles.<role>` =
  `{ provider, model?, models?（池，水平回退序）, baseURL?, apiKey? }`；
  `defaultRole` 选主循环默认角色（合法值 `premium`/`fast`/`small`；未设或非法时
  headless `-p` 车道缺省 `premium`，TUI 引导面缺省 `small`）。
  `--model` 亦接受角色别名 `small`/`premium`/`fast`（等价该角色池；未知 ref
  启动即报错退出，0.1.135 起）。
- **Provider 表**：`providers.<name>` =
  `{ baseURL, apiKey, api, models: [{ id, name?, contextWindow?, maxTokens? }],
  defaultContextWindow?, defaultMaxTokens? }`；模型引用 `"<provider>/<modelId>"`。
  > ℹ️ 池内裸 id（如 `"Qwen38-27B-TXT"` 不带 `provider/` 前缀）会按 providers 表
  > 归一化：命中某 provider 表项的 model id → 自动加 `provider/` 前缀；未知裸 id
  > 原样透传、解析失败（issue #3-1，0.1.123 修形）。仍推荐写**全 ref 形**，语义
  > 显式且不受表项变动影响。
  > ⚠️ `baseURL` 按**原样**使用：OpenAI 兼容网关通常要求 `/v1` 后缀——裸 host
  > `http://host:8999` 会 404，须写 `http://host:8999/v1`（issue #3-2）。
- **鉴权**（OpenAI-protocol 静态键，优先级 env > settings 角色级 > settings 全局）：
  全局 `OPENAI_AUTH_TOKEN` / `OPENAI_API_KEY`；per-role
  `ATLAS_<ROLE>_MODEL` / `_PROVIDER` / `_BASE_URL` / `_API_KEY`
  （`<ROLE>` ∈ `PREMIUM` / `FAST` / `SMALL`）。
  > ⚠️ settings **先经链**（issue #3-3）：settings.json 一旦命中任何 provider 条目，
  > `OPENAI_BASE_URL` 等 env 即被忽略（即使该条目未覆盖当前角色）；env 仅在
  > 字段缺省时生效。headless 排障时 env 不生效先查 settings.json 是否命中。

示例（本地 OpenAI 协议网关；provider 命名空间自取，首启引导 ModelSetup
写 `default`，旧名 `iff` 读取时自动归一）：

```json
{
  "defaultRole": "small",
  "providers": {
    "default": {
      "baseURL": "http://127.0.0.1:8999/v1",
      "apiKey": "<your-key>",
      "api": "openai-completions",
      "models": [{ "id": "Qwen38-27B-TXT" }]
    }
  },
  "modelRoles": {
    "small":   { "provider": "default", "models": ["default/Qwen38-27B-TXT"] },
    "fast":    { "provider": "default", "models": ["default/Qwen38-27B-TXT"] },
    "premium": { "provider": "default", "models": ["default/Qwen38-27B-TXT"] }
  }
}
```

## 使用

```bash
atlas                    # 交互式 TUI（Ink）
atlas --help             # 全量选项
echo "hi" | atlas -p --output-format stream-json --allowedTools "Read"
atlas update             # 远端升级（装好车道后）
```

headless 提示词经 stdin（或置于可变选项之前）；`--allowedTools` / `--tools` /
`--disallowedTools` / `--mcp-config` 为可变选项，会吞掉尾随位置参数——
prompt 放前面。G-α 冒烟清单见 `docs/smoke-checklist.md`。

## 仓库布局

- `src/` 八域 + `engine` + 壳：`shared`（叶子）/ `sandbox` / `memory` /
  `executor` / `modelprovider` / `task` / `bootstrap` / `permissions` /
  `hooks` 八域（port 解耦，只依赖 shared）+ `engine`（agent loop + 工具本体）
  + `cli`（公共域）/ `tui`（React+Ink 壳）/ `atlascode`（组合根壳）+
  `swarm` / `lsp` / `remote` / `mcp` / `ascend`（域包，未挂载）。
- `tests/` 单测（`bun run test`）；`user-e2e/` 端到端测试与报告；
  `scripts/` 仓库工具脚本；`worktrees/` 隔离工作树。
- `ATLAS.md` = agent 会话配置（编码 agent 在本仓工作时的仓级指引，Atlas
  会话自动装载）。
- `AGENT.md` = 面向 AI agent 的 AtlasCode 安装 / 配置 / 使用指导（agent
  代用户执行安装配置时照此操作）。
- `docs/execution-strategy.md` = 实施裁定记录（§8.x，临场裁回设计记录）；
  `docs/roadmap-domestic-and-residuals.md` = 发布路线（W1–W5 + W-opt，
  G-α/G-β 门禁）；`docs/release-governance.md` = 发布治理事实源。

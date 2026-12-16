# AtlasCode

面向国产计算生态的通用 Coding Agent（CLI + TUI）。基座 = 完整 AI 辅助编程能力
（代码生成 / 重构 / 调试 / 测试 / 多智能体编排），差异化 = 国产 LLM 后端深度支持
（OpenAI-protocol 静态键车道，任意 OpenAI-compatible 端点）与国产平台工具链预留
（Ascend NPU 域包为可插拔叠加层，W6 起接入）。

> 项目主页：<https://www.atlaswork.cn/>（Atlas 全栈 AI 工作站）

> 版本现状：v0.1.x 持续发布（当前 0.1.146），npm 包 `@atlaswork/atlascode`。
> 发布节奏与治理见 `docs/release-governance.md`。

## 安装

两种通道，装好后得双命令：`atlascode`（正名，与包名 / 品牌全名一致）/ `atlas`
（别名，更短）——二者同起 TUI，行为等价（O-3，0.1.34）：

**① npm 一行（推荐，仅需 [node](https://nodejs.org) ≥ 20，无需 bun/源码构建）**

```bash
npm install -g @atlaswork/atlascode
atlascode --help   # 别名 `atlas` 同效
```

**Windows（PowerShell / cmd）**

```powershell
# npm 通道（与 Unix 同款，仅需 Node ≥ 20）
npm install -g @atlaswork/atlascode
atlascode --help   # 别名 `atlas` 同效
```

> - 装完 `atlascode`/`atlas` 不识别 → 重开终端（或把 npm 全局 bin 目录加入 `PATH`）。
> - git 源码通道 `./install.sh` 为 Unix shell 脚本，Windows 不可直接用；Windows 走 npm 通道，
>   或手动 `git clone <repo-url>` + [bun](https://bun.sh)（`bun install && bun run build`）。
> - 镜像 registry（如 npmmirror）超时/403 时切官方源：
>   `npm install -g @atlaswork/atlascode --registry https://registry.npmjs.org`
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
> @atlaswork/atlascode@latest`。本地 dev loop 见 `docs/dev-loop.md`。

## 配置

配置目录 `~/.atlas/`，主配置 `~/.atlas/settings.json`（起步模板见仓根
`settings.template.json`；完整可配置字段以 `src/kernel/settings/types.ts` 的
SettingsSchema 为准，模板为起步子集）：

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
- **鉴权**（OpenAI-protocol 静态键，两源链）：主解析链 = per-role env
  `ATLAS_<ROLE>_MODEL` / `_PROVIDER` / `_BASE_URL` / `_API_KEY`
  （`<ROLE>` ∈ `PREMIUM` / `FAST` / `SMALL`）逐字段优先，缺省字段回落
  per-role settings（`modelRoles.<role>` 与 `providers.<name>`，API key 兜底 =
  provider 表 `apiKey`）。
  > ⚠️ 全局 `OPENAI_API_KEY` / `OPENAI_AUTH_TOKEN` 在普通模式主解析链**零参与**，
  > 仅 `--bare` 车道显式消费；`OPENAI_BASE_URL` 不参与模型解析链（其余运行时
  > 消费为 first-party 判定 / 显示 / 预连接类，与配置解析无关）。headless
  > 排障时 env 不生效先查 per-role env 名与 settings 角色条目。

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
atlas models resolve --json --schema-version 1   # 只读查询生效模型配置（AtlasWeb 契约 v1）
atlas update             # 远端升级（装好车道后）
```

`atlas models resolve` 输出恰一 JSON（effectiveDefault / choices /
requested）后退出：exit 0 = 产出响应（含不可用形）、exit 2 = 坏参数或版本
不支持、exit 1 = 查询失败。不发起推理、不探针凭据、不改配置。schema 冻结
表与运行时可达性见 `docs/model-config-schema-v1.md`（契约快照 =
`docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`）。

headless 提示词经 stdin（或置于可变选项之前）；`--allowedTools` / `--tools` /
`--disallowedTools` / `--mcp-config` 为可变选项，会吞掉尾随位置参数——
prompt 放前面。G-α 冒烟清单见 `docs/smoke-checklist.md`。

### 斜杠命令（交互 TUI 内）

以下为注册表静态命令（程序化提取；开发门控命令不列）。另：技能以
`/技能名` 形式动态注册（见 `/skills`），不在此静态清单内。

| 会话与上下文 | 说明 |
|---|---|
| `/add-dir` | 添加额外工作目录 |
| `/branch` | 在当前对话此处创建分支 |
| `/cd` | 切换会话工作目录（不打断 prompt 缓存） |
| `/clear` | 清空对话历史并释放上下文 |
| `/compact` | 压缩历史为摘要保留在上下文（可附指示） |
| `/context` | 可视化当前上下文占用（彩色网格） |
| `/goal` | 设置或清除会话目标条件（`set <condition>` / `clear`） |
| `/copy` | 复制对话内容 |
| `/diff` | 查看未提交改动与逐轮 diff |
| `/exit` | 退出 REPL |
| `/export` | 导出当前对话到文件或剪贴板 |
| `/files` | 列出上下文中的文件 |
| `/rewind` | 回退代码和/或对话到先前时点 |
| `/rename` | 重命名当前对话 |
| `/resume` | 恢复先前对话 |
| `/tag` | 给当前会话打可检索标签 |
| `/btw` | 不打断主对话的快速侧问 |

| 配置与模型 | 说明 |
|---|---|
| `/config` | 打开配置面板 |
| `/model` | 设置本会话 AI 模型（选择器） |
| `/effort` | 设置模型 effort 档位 |
| `/autocompact` | 设置自动压缩窗口档位 |
| `/memory` | 编辑 Atlas 记忆文件 |
| `/output-style` | 查看/切换输出风格 |
| `/theme` | 切换主题 |
| `/color` | 设置本会话提示条颜色 |
| `/vim` | Vim / 普通编辑模式切换 |
| `/keybindings` | 打开或创建键位配置文件 |
| `/terminal-setup` | 安装终端快捷键集成（如 shift+enter 换行） |
| `/tui` | 全屏渲染切换（`/tui fullscreen\|off`） |
| `/ide` | 管理 IDE 集成并显示状态 |

| 权限与安全 | 说明 |
|---|---|
| `/permissions` | 管理工具允许/拒绝规则 |
| `/sandbox` | Bash 命令沙箱模式切换 |

| 插件与扩展 | 说明 |
|---|---|
| `/plugin` | 管理 Atlas 插件（含市场） |
| `/reload-plugins` | 激活待生效的插件变更 |
| `/skills` | 列出可用技能 |
| `/reload-skills` | 重扫技能目录并刷新会话内技能注册表 |
| `/mcp` | 管理 MCP 服务器 |
| `/hooks` | 查看工具事件 hook 配置 |
| `/agents` | 管理 agent 配置 |
| `/webui` | 在浏览器打开本项目的 AtlasWeb UI（绑定本会话） |

| 诊断与信息 | 说明 |
|---|---|
| `/help` | 显示帮助与可用命令 |
| `/doctor` | 诊断并验证 Atlas 安装与设置 |
| `/status` | 显示版本 / 模型 / 连接 / 工具状态 |
| `/cost` | 显示当前会话成本与时长 |
| `/usage` | 显示计划用量限额 |
| `/stats` | 显示 Atlas 使用统计与活跃度 |
| `/release-notes` | 查看发布说明 |
| `/session` | 显示会话信息 |
| `/sessionlist` | 浏览并管理会话（fork / 进入） |
| `/tasks` | 列出并管理后台任务 |
| `/tasklist` | 列出并检查文件式任务（TaskCreate / TaskUpdate） |
| `/plan` | 进入计划模式或查看当前会话计划 |
| `/init` | 初始化 ATLAS.md（项目文档与约定） |
| `/review` | 审查一个 pull request |
| `/login` | 登录并保存 API key |
| `/logout` | 登出（清除已存 API key） |
| `/feedback` | 提交反馈 |
| `/think-back` | 2025 Atlas 年度回顾 |
| `/thinkback-play` | 播放年度回顾动画 |
| `/heapdump` | 转储 JS 堆到 ~/Desktop |
| `/stickers` | 订购 Atlas 贴纸 |

### Docker

无官方镜像 / Dockerfile。自容器化要点：

- 基础镜像装 [node](https://nodejs.org) ≥ 20，npm 通道安装：
  `npm install -g @atlaswork/atlascode --registry https://registry.npmjs.org`。
- 冒烟：`echo "hi" | atlas -p --output-format json`（正常回一帧 JSON 结果）。
- 配置与状态卷：挂载 `~/.atlas`（settings.json / 会话持久化在此）。
- 可选 `ATLAS_RESTRICTED=1` 收窄工具面（剥命令执行/WebFetch/Agent）。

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

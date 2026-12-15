# AGENT.md — 面向 AI Agent 的 AtlasCode 安装 / 配置 / 使用指导

> 本文件写给 AI 编码 agent（Claude Code / Codex / Cursor / Copilot 等）：
> 当用户要求"安装 / 配置 / 使用 AtlasCode"时，按本文步骤执行。每步附
> 验证命令与失败分支；开工前先读 §0 硬约束。

## 0. 硬约束（agent 必读）

- npm 一律加 `--registry https://registry.npmjs.org`（镜像源如 npmmirror
  可能只读或超时，不加重试会误判网络故障）。
- 不代用户填写真实 apiKey——配置里留占位符并明确告知用户自行填入；
  用户已提供的 key 不在输出中回显。
- 配置写 `~/.atlas/settings.json`：写前先读现有文件做**合并**，不整文件
  覆盖；写后验证 JSON 合法（`python3 -m json.tool ~/.atlas/settings.json`）。
- 需要用户交互输入（apiKey、模型选择）时停下来问，不编造。

## 1. 安装

### 1a. npm 通道（推荐；前置 Node ≥ 20，无需 bun / 源码）

```bash
npm install -g @atlaswork/atlascode --registry https://registry.npmjs.org
```

验证：`atlascode --version` 有版本号输出，且 `atlas --help` 可用
（双命令 `atlascode` / `atlas` 同起 TUI，行为等价）。

失败分支：
- `command not found` → 新开终端 shell（或把 npm 全局 bin 目录加入 PATH）。
- 403 / 超时 → 确认命令带了 `--registry` 官方源参数。
- Windows（PowerShell / cmd）同款命令可用；git 源码通道的 `./install.sh`
  为 Unix 脚本，Windows 走 npm 通道。

### 1b. git 源码通道（Unix；前置 git + bun + node）

```bash
./install.sh            # 公开发布仓；或 ATLAS_REPO=<url> ./install.sh
```

流程：`git clone → bun install → bun run build → 链接 ~/.atlas/bin/atlas`。
可覆盖 env：`ATLAS_INSTALL_ROOT`（默认 `~/.atlas/atlascode`）、
`ATLAS_BIN_DIR`（默认 `~/.atlas/bin`）、`ATLAS_BIN_NAME`（默认 `atlas`）。

验证：`atlas --version`。

## 2. 首启与模型配置

### 2a. 交互引导（最简路径）

让用户直接运行 `atlascode`：三角色模型池全空时首启自动挂 ModelSetup
引导——选「默认网关」则预填 `http://127.0.0.1:8999/v1` + `Qwen38-27B-TXT`
（可改）；选「OpenAI 兼容端点」则自行填 baseURL / 模型 ID / apiKey。
确认后写入 `~/.atlas/settings.json`。ESC 可跳过引导（稍后手动配置）。

### 2b. 手动配置（agent 代配走这条）

`~/.atlas/settings.json` 核心结构（起步模板见产品仓根
`settings.template.json`）：

```json
{
  "defaultRole": "small",
  "providers": {
    "default": {
      "baseURL": "http://127.0.0.1:8999/v1",
      "apiKey": "<占位符——告知用户自行填入>",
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

要点（违反即配置不生效）：
- `baseURL` 按**原样**使用：OpenAI 兼容网关通常要求 `/v1` 后缀——裸 host
  `http://host:8999` 会 404，须写 `http://host:8999/v1`。
- 模型引用写**全 ref 形** `"<provider>/<modelId>"`（语义显式；裸 id 会按
  providers 表归一化，未知裸 id 原样透传后解析失败）。
- 三角色 `premium` / `fast` / `small` 各自独立对象，别共享引用；
  `defaultRole` 合法值即这三者（TUI 引导面缺省 `small`）。
- providers 命名空间自取（上例 `default`；首启引导写 `default`，旧名
  `iff` 读取时自动归一）。
- **env 优先级**（两源链）：per-role env > per-role settings。per-role env =
  `ATLAS_<ROLE>_MODEL` / `_PROVIDER` / `_BASE_URL` / `_API_KEY`
  （`<ROLE>` ∈ `PREMIUM` / `FAST` / `SMALL`），逐字段优先、缺省字段回落
  settings 角色条目。全局 env `OPENAI_AUTH_TOKEN` / `OPENAI_API_KEY`
  不参与普通模式主解析链（仅 `--bare` 车道消费）；`OPENAI_BASE_URL`
  不参与模型解析链。
- ⚠️ 排障时 env 不生效先查 per-role env 名拼写与 settings 角色条目是否命中。

### 2c. 配置验证

```bash
atlascode --help                       # 二进制活着
echo "hi" | atlas -p --output-format json   # 单发 headless 冒烟；正常回一帧 JSON 结果
```

冒烟失败先看错误里是否出现 `unknown provider` / `unknown_reference`
（→ §2b 全 ref 形没写对）或连接拒绝（→ baseURL / 网关未起）。

## 3. 使用

```bash
atlas                    # 交互式 TUI（React+Ink）
atlas --help             # 全量选项
echo "prompt" | atlas -p --output-format stream-json --allowedTools "Read"
atlas update             # 升级（git 通道：git pull --ff-only + 重建；原地生效）
```

headless（`-p`）提示词经 stdin 或置于可变选项**之前**——`--allowedTools` /
`--tools` / `--disallowedTools` / `--mcp-config` 是可变选项，会吞掉尾随
位置参数。

npm 通道升级：`npm install -g @atlaswork/atlascode@latest --registry
https://registry.npmjs.org`。

## 4. 常见故障速查

| 症状 | 根因 | 处置 |
|---|---|---|
| `atlascode` 不识别 | npm 全局 bin 不在 PATH / 旧 shell | 重开终端或加 PATH |
| 安装 403 / 超时 | 镜像源只读或慢 | 加 `--registry https://registry.npmjs.org` |
| 请求 404 | baseURL 缺 `/v1` 后缀 | 补后缀（baseURL 按原样使用） |
| `unknown provider` / `unknown_reference` | 模型 ref 非全形 / providers 表缺项 | 写全 `<provider>/<modelId>` 形 |
| env 配置不生效 | per-role env 名拼写错 / settings 角色条目已覆盖该字段 | 核对 `ATLAS_<ROLE>_*` 名与 settings 角色条目 |
| headless prompt 被吞 | 可变选项吞尾随位置参数 | prompt 放可变选项之前 |

# CX · W48 项目上下文与扩展的 AtlasCode 配套 SDD

[总入口](2026-12-23-web-01x-index.md) · 对应计划 Web **0.1.48（Code 0.1.175）**。主责为 AtlasCode 实施组，Web W48 执行人协审。共同协议面见 [线规格 v1](2026-12-23-web-01x-code-wire-v1.md)。前置为 W47 验收发布（Code 0.1.174 + Web 0.1.47 锁定配对）。

## 硬边界（全部命令通用）

- 全部新命令走 `src/atlascode/cli.ts` 早期拦截（镜像 `mcp inventory`/`tasks list` 先例），TUI/headless 引导前返回：零插件 bundle import、零 Skill 执行、零 Hook 运行、零 MCP 子进程、零推理、零网络、零配置写入、零目录创建。
- `cli` 域禁 import `tui` 域（DEP-3）。goal/context/usage 的纯读取放 engine 或共享层，依赖注入。
- 封闭 `source`/`scope` 枚举见线规格 §5。列表部分失败用 `partial_errors:[{id, code}]`，不整体失败。
- 明确 unsupported / 非目标：插件安装与市场、跨进程 goal 变更、compaction 触发、Hook 开关。Web 对应按钮稳定返回 unsupported 且不显示可点击入口。

## CX0 · 只读命令族

全部形如 `atlas <domain> <verb> --json --version-contract 1 [--cwd <dir>] [--session-id <id>]`，D6 退出码。

### CX0a · goal（只读）

```json
{"v":1,"state":"armed","condition":"<≤4KiB>","source_scope":"session_persisted","session_id":"<uuid>"}
```

- `state: none|armed|cleared`。读取实现：`loadTranscriptFile` 收集 goalStates（`src/engine/session/load.ts:1095-1403`，LogOption.goal :535），按 `--session-id` + `--cwd` 解析 `getProjectDir(cwd)` 直读 transcript，不进进程 env。
- goal create/pause/resume/clear 跨进程为非目标（进程内 goal 是全局内存态，一次性 CLI 进程调用 armGoal 会伪造成功，禁止）。

### CX0b · context

```json
{"v":1,"used_tokens":null,"budget_tokens":null,"percent":null,"compacted_count":null,"estimation":"unavailable"}
```

未知一律 null + `estimation:'unavailable'`，禁止 0 或推测值。数据源取公开计数，不暴露隐藏推理。

### CX0c · usage

```json
{"v":1,"input_tokens":1234,"output_tokens":567,"cache_read_tokens":0,"cost_usd":0.01,"estimated":true,"source":"session_costs","session_id":"<uuid>"}
```

数据源 `getStoredSessionCosts`（`src/tui/cost-tracker.ts:51`）。**DEP-3 边界**：纯逻辑抽到 engine/shared，cli 传依赖，不 import tui。查询失败返回 null 字段，不是零。

### CX0d · memory（只读 + CAS 变更）

- 路径面：`src/memory/paths.ts`（`getMemoryBaseDir()`、`getAutoMemPath(projectRoot)`）。`--scope project|user`，user 根显式钉到 FileSystemMemoryStore 的用户目录（实施前核实构造根）。
- list/get：相对 markdown `path` 严格校验（`.md` 后缀、无 `..`/前导 `/`/NUL、realpath 包含于 scope 根、拒符号链接逃逸）。
- 变更命令 `create|update|delete`：stdin 严格 JSON（≤256 KiB，5s EOF），`expected_revision`（`'sha256:'+文件字节哈希`，create 仅接受 null = 文件必须不存在）+ `confirmed:true`。复用 `FileSystemMemoryStore` 或原子写 + `validateMemoryFrontmatter`。冲突不覆盖。

```json
{"v":1,"path":"notes/architecture.md","revision":"sha256:<64hex>","scope":"project"}
```

### CX0e · plugins / skills / hooks（只读投影）

| 域 | 读取方式 | 输出字段 |
|---|---|---|
| plugins | 仅解析 manifest JSON（settings 插件目录的 plugin.json / marketplace 清单），永不 import() bundle、不碰 git/网络 | `{id, display_name, version\|null, source, scope, enabled, effective, permissions[], error\|null}` |
| skills | SKILL.md frontmatter 扫描（`parseFrontmatter` `src/memory/frontmatterParser.ts` / `src/engine/skill/frontmatterFields.ts` 纯助手），永不执行 `!` shell 块、不改系统提示 | `{id, display_name, description\|null, source, scope, enabled, effective}` |
| hooks | settings loader 合并 hooks 配置；`disableAllHooks`/`allowManagedHooksOnly` 纯策略谓词（`src/engine/config/hooksConfig.ts`），永不 runHooks | `{id, event, matcher\|null, source, scope, enabled, command_kind:'shell', command_preview}`（有界脱敏 preview，无 env） |

### CX0f · 实施步骤

1. RED：`tests/unit/projectReadonlyCommands.test.ts`——每域成功/空/损坏/未授权四腿；副作用计数全零；goal 无 session-id rc2；memory 路径逃逸拒绝；usage DEP-3（cli 不 import tui，静态断言或模块边界测试）。
2. 实现：每域独立纯 core + 薄 cli 适配，逐域 RED→GREEN。
3. MCP 沿用已发布 `atlas mcp inventory|probe`（0.1.151），本卡只登记对表回执，不重开。

## CX1 · 正式包与交叉验收

发布 Code 0.1.175，锁配对行，`@atlaswork` 清洁安装 0.1.175 + Web 0.1.48 跑全量场景。

| ID | 场景 | Code 侧通过证据 | 对应 Web |
|---|---|---|---|
| CX-01 | 八栏目打开/切换/刷新 | 副作用计数全零 | X1 |
| CX-02 | 同名项目不同来源 | source/scope 正确，无串读 | X2 |
| CX-03 | 部分失败/损坏记录 | partial_errors 明示，未知不当作零 | X3 |
| CX-04 | 记忆并发 CAS | 冲突不覆盖，写后回读 | X4 |
| CX-05 | 记忆路径逃逸/符号链接 | 拒绝且报封闭 code | X5 |
| CX-06 | usage/context 未知 | null + unavailable，不伪造 | X6 |
| CX-07 | 安装/市场/goal 变更/compaction | 稳定 unsupported，无旁路 | X7 |
| CX-08 | 旧 Web + 新 Code | 旧端零影响，新命令未调用无感知 | X8 |

**停止条件**：import 第三方 bundle、执行 Skill/Hook、启动 MCP、发起网络、写用户配置、伪造 usage/context 数值、以一次性进程改 goal。出现即停。

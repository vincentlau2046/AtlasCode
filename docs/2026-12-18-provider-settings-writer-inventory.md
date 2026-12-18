# W-PROVIDERSETTINGS-1 · W2 写者清点单（冻结交付件）

2026-12-18 · 实施面全量清点 @worktree providersettings（base a980f57b）· 工单 v1.1 @c6d4a69a §3 W2「写者清点单 = 冻结交付件」。

## 0. 清点口径与审计 delta

- 口径：`grep -rln "updateSettingsForSource" src/`（字符串引用面，含 import / 调用 / 再导出）。
- **实测 53 文件 vs 审计账 37**：delta = 16，全部为审计基线（14fdb40c）后的波内合法新增 + 本清点含分类壳文件（见 §2）。0.1.151（mcppanel）+ docs 波新增 4 文件为 mcp 域/文档面非 settings 写者。实施以本清点 53 为冻结账。
- 收口策略：**统一事务收口在 `updateSettingsForSource` 函数本体**（engine 与 TUI 两副本各一处），全部 53 文件经两入口透传受益，不逐文件改写。

## 1. 两个写入入口（SDD §4 锚点）

| 入口 | 位置 | 目标文件 |
|---|---|---|
| engine 侧 | `src/engine/config/settings.ts:405` updateSettingsForSource | getSettingsFilePathForSource(source)——userSettings = `~/.atlas/settings.json` 等 |
| TUI 侧副本 | `src/tui/utils/settings/settings.ts:412` 同名函数 | 同上（独立实现副本） |

## 2. 53 文件分类清点

### 2a. 入口本体与壳（4）
- src/engine/config/settings.ts（engine 入口本体）
- src/tui/utils/settings/settings.ts（TUI 入口本体 + 再导出）
- src/engine/config/index.ts、src/engine/index.ts（barrel 再导出，非调用）

### 2b. engine 域调用（9）
- src/engine/config/constants.ts、src/engine/config/restrictedMode.ts（类型/守卫引用面）
- src/engine/permissions/permissionPersist.ts、permissionRulesLoader.ts、permissionSetup.ts
- src/engine/tools/config/configTool.ts
- src/permissions/permissionUpdate.ts
- src/sandbox/createSandboxManager.ts、src/sandbox/types.ts、src/atlascode/sandboxDeps.ts（sandbox 面）

### 2c. TUI 命令/组件/服务（25）
- 命令：autocompact.tsx、effort.tsx、install.tsx、mcp/xaaIdpCommand.ts、output-style.ts、plugin/ManageMarketplaces.tsx、plugin/ManagePlugins.tsx、plugin/PluginSettings.tsx、tui/tui.ts、voice.ts
- 组件：AutoModeOptInDialog.tsx、BypassPermissionsModeDialog.tsx、MCPServerApprovalDialog.tsx、MCPServerMultiselectDialog.tsx、memory/MemoryFileSelector.tsx、ModelPicker.tsx、Settings/Config.tsx、ThemePicker.tsx
- 状态/服务：contextHostWiring.ts、factory.ts、hooks/useLspPluginRecommendation.tsx、state/onChangeAppState.ts、tools/ConfigTool/ConfigTool.ts、schemas/hooks.ts、sandboxCompat.ts

### 2d. TUI 服务/迁移/权限/插件（12）
- services/plugins/pluginOperations.ts
- migrations/migrateAutoUpdatesToSettings.ts、migrateBypassPermissionsAcceptedToSettings.ts、migrateEnableAllProjectMcpServersToSettings.ts、resetAutoModeOptInForDefaultOffer.ts
- utils/permissions/permissionsLoader.ts、utils/permissions/PermissionUpdate.ts
- utils/plugins/marketplaceManager.ts、mcpbHandler.ts、pluginInstallationHelpers.ts、pluginOptionsStorage.ts、pluginStartupCheck.ts

### 2e. 向导/模型面（2）
- src/tui/utils/modelSetup.ts（初始化向导写入面 = SDD §5.1「至少含 engine、TUI、初始化向导」之向导臂）
- src/cli/mcpConfigWrite.ts（MCP 配置写入面，0.1.151 域）

## 3. 统一事务收口面（W2 落点）

1. 新建 `src/engine/config/settingsWriteTransaction.ts`：跨进程锁（proper-lockfile ^4.1.2 直依赖，package.json:89）+ 锁内绕缓存重读 + 原子替换（同目录独占临时件 0600 → 完整写入 → fsync → rename → 目录 fsync）+ 故障语义（替换前保原件清临时件；替换后已提交禁承诺回滚）。
2. engine `updateSettingsForSource`（:405）整包搬入锁内（现 read-modify-write 体不变，仅包锁 + 原子替换替换 writeFileSync）。
3. TUI 副本 `updateSettingsForSource`（tui/.../settings.ts:412）同形收口（同锁同规范路径）。
4. 锁目标 = **规范目标路径**（realpath 后的 settings 文件 + `.lock` 后缀），不锁被 rename 替换的 inode；读/测试命令零锁零临时件。
5. 锁等待有界、异常释放、陈旧锁恢复；首次无文件与路径别名覆盖。

## 4. 波界注记

- 用户手工编辑文件不经本事务（波界外）；协议面不提供等同直写通道即达标（工单 §2a-4 决策表）。
- Windows rename 非原子 = G02 双平台已知面（实施注记：替换后重读判定，不承诺原子）。

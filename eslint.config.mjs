/**
 * AtlasCode 边界 lint 配置（A 波, charter L8 规则映射；v0.12 八域扩展 + tests 门面收口）
 *
 * 16 element types（L3 v0.12 十二顶层目录 + C 桶 ③ shell·swarm 波 swarm 域 §8.66 R1
 * + §8.67 D 波 S-E2c lsp 域 + §8.68 remote 波 S-E2a remote 域
 * + §8.68 remote 波 S-E2b mcp 域）+ 1 特例（mount
 * 挂载边, DEP-5 白名单）。
 * 规则映射：
 *   DEP-1 单向无环     → element-types: shared 禁一切内部依赖
 *   DEP-2 八域零向上   → element-types: 八域 allow=[shared] only
 *   DEP-3 域依赖洁净   → element-types: 八域不 import utils/services（只 shared）
 *   DEP-4 engine 隔离  → element-types: engine allow=[shared+八域], 不含 ascend/atlascode
 *   DEP-5 挂载边       → element-types: atlascode 不含 ascend; mount 特例 allow ascend
 *   STR-1 门面收口     → entry-point: 外部只许 import index.ts（src 域间 + tests→src）
 *   PRT-2 零副作用     → no-restricted-syntax: 顶层 register* 调用
 *
 * v0.12（2026-09-23）：
 *   - 四域→八域，task/bootstrap/permissions/hooks 经 port 解耦加入（每域 allow=[shared] only）
 *   - tests/ 纳入 STR-1 entry-point（#2 缺口修复：tests import src 必须走域根 index.ts，
 *     不得 reach 内部文件；tests 内部 import fixtures/helpers 不受约束）
 *
 * lint 配置层可演进（charter L847）；eslint 具体选项 A 波定, 后续波次可微调。
 * 全 error 无存量豁免（charter L848）。
 */
import tseslint from "typescript-eslint";
import boundaries from "eslint-plugin-boundaries";
import { customRules, reactHooks, pluginN } from "./eslint-legacy-plugins.mjs";

// ── elements 定义（src/tests 共用单一事实源）──
const ELEMENTS = [
  // mount 必须在 atlascode 之前：file-mode 优先匹配, 避免 mount.ts 落入 atlascode folder-mode
  { type: "mount", pattern: "src/atlascode/mount.ts", mode: "file" },

  { type: "shared", pattern: "src/shared", mode: "folder" },
  { type: "sandbox", pattern: "src/sandbox", mode: "folder" },
  { type: "memory", pattern: "src/memory", mode: "folder" },
  { type: "executor", pattern: "src/executor", mode: "folder" },
  { type: "modelprovider", pattern: "src/modelprovider", mode: "folder" },
  // v0.12 C-Deep 四域（port 解耦顶层域, allow=[shared] only）
  { type: "task", pattern: "src/task", mode: "folder" },
  { type: "bootstrap", pattern: "src/bootstrap", mode: "folder" },
  { type: "permissions", pattern: "src/permissions", mode: "folder" },
  { type: "hooks", pattern: "src/hooks", mode: "folder" },
  { type: "engine", pattern: "src/engine", mode: "folder" },
  { type: "ascend", pattern: "src/ascend", mode: "folder" },
  // C 桶 ③ shell·swarm 波（§8.66 R1）：swarm 新顶层域（旧仓 swarm 树 7217L 可插拔域包）
  { type: "swarm", pattern: "src/swarm", mode: "folder" },
  // §8.67 D 波 S-E2c：lsp 新顶层域（旧仓 services/lsp 9 文件 2464L client 域
  // + 配置注入窗 + manager 单例；engine/tools/lsp LSPTool 本体消费其门面）
  { type: "lsp", pattern: "src/lsp", mode: "folder" },
  // §8.68 remote 波 S-E2a：remote 新顶层域（旧仓 UDS 5 站点族基础设施：门
  // isUdsInboxEnabled + socket 客户端 stub + messaging 启动 + bridge handle +
  // 跨 session 消息 stub + parseAddress 消费窗 re-export；engine/tools/team
  // SendMessageTool 5 站点族消费其门面，L3 engine↛swarm 经本域门面保持）
  { type: "remote", pattern: "src/remote", mode: "folder" },
  // §8.68 remote 波 S-E2b：mcp 新顶层域（旧仓 services/mcp 3209L client.ts
  // 6 文件落域：8 型 config zod union + 本地 JSON-RPC stdio 客户端 + 最小
  // 2 源发现 + 连接生命周期 manager（stdio live / 非 stdio 前向接缝登记）+
  // 3 供应商 LRU 20；LSP 域先例同构，engine 侧反向接线 DEP-4 allow 面）
  { type: "mcp", pattern: "src/mcp", mode: "folder" },
  // §8.71 CLI 公共域波 S-C1：cli 新顶层公共域（跨壳公共层，用户裁定 2026-09-28：
  // CLI 不属于任何壳；壳（atlascode/ + 未来 atlasoffice/）降消费方；不塞
  // shared（叶子域纪律：CLI 面需消费 engine 根门面））
  { type: "cli", pattern: "src/cli", mode: "folder" },
  // §8.72 TUI 壳波 Slice A：tui 新顶层域（旧仓 UI 闭包 C-7 原样搬落位，
  // 镜像旧 UI 布局：components/utils/hooks(React)/services/screens/ink/
  // context/state/keybindings/commands/constants/native-ts；与 new src/hooks
  // 〔域 hooks〕/src/state 〔B13〕命名隔离，勿混）。allow 面 Slice A 仅
  // [shared]（native-ts 纯 TS port 零内部 import）；Slice B/C 跨域重映射
  // （engine/permissions/modelprovider/bootstrap/…）随切片头注扩 allow 登记。
  { type: "tui", pattern: "src/tui", mode: "folder" },
  { type: "atlascode", pattern: "src/atlascode", mode: "folder" },
  // 0.1.103 S3a 归位波（f4 六项终裁 §10）：kernel 新顶层域——tui/utils 非 UI
  // 基础设施 133 文件一次搬（shell/permissions/agenthooks/settings/telemetry/
  // nativeInstaller/git/model + A∪B 基建镜像）。逃逸格 = kernel 树 import 落点
  // ∈ kernel∪shared∪现存顶层域 = 0 逃逸（实测出边仅 shared 1 边；src 内消费方
  // 仅 tui 2404 边，随 tui allow 面登记）。entry-point 豁免见 ENTRY_POINT_RULES
  // （S3a 冻结设计 = 直改全量深路径、无 index 门面）。
  { type: "kernel", pattern: "src/kernel", mode: "folder" },
  // 0.1.120 件 2（L7，工单 §7-3 钉 i）：cost 新顶层域——USD 计费面首建
  // 单文件域（pricing.ts 双价表 + resolvePricing/computeCostUsd 纯函数）。
  // 出边仅 modelprovider（stripProviderPrefix K1-B① 归一单源复用，钉 ii）；
  // 消费方仅 cli（print headless result 装配）。禁入 modelprovider/
  // capabilities 域（modelCost 其余面禁顺手复活）。
  { type: "cost", pattern: "src/cost", mode: "folder" },
];

// ── STR-1 entry-point 规则（src 域间 + tests→src 共用）──
// S0-R2 豁免（lock-face @25cb7454 §3-4，f4 批复工单 §7 @351c74c4）：基座规则 +
// per-importer 附加面。boundaries/entry-point 选项面无 from 过滤（仅 target/
// allow/disallow/importKind/message），故 per-importer 豁免以 files 作用域
// 块表达（见下方两个 S0-R2 桶）——仅被 lint 的 importer 文件生效，语义等价
// from 过滤。
const BASE_ENTRY_POINT_RULES = [
  // folder-mode 元素: 只 index.ts 是公共出口
  { target: "*", allow: "index.ts" },
  // mount (file-mode): 单文件元素, 自身即入口, 允许被 import
  { target: "mount", allow: "mount.ts" },
  // kernel (S3a)：直改全量深路径是冻结设计（f4 §10 批准「零 re-export」），
  // 无 index 门面——深路径 import 豁免 STR-1（src 消费方 tui + tests 同豁免）。
  { target: "kernel", allow: "**" },
  // tui (S3b 0.1.106)：bootstrapStatePort.ts = kernel/state 缝适配器
  // （组合根跨域装配专用薄包装，lock-face 必答④；非门面漂移，头注登记）。
  { target: "tui", allow: ["index.ts", "bootstrapStatePort.ts"] },
];
const scopedEntryPoint = (extraRules) => [
  "error",
  { default: "disallow", rules: [...BASE_ENTRY_POINT_RULES, ...extraRules] },
];
const ENTRY_POINT_RULES = scopedEntryPoint([]);

export default tseslint.config(
  // ── 全局忽略 ──
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "tests/fixtures/**",
      "scripts/**",
      "ascend-official/**",
    ],
  },

  // ── TS 基座（parser + recommended, src + tests 共用）──
  ...tseslint.configs.recommended,

  // ── src 边界规则（DEP + STR-1 + PRT-2）──
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    plugins: {
      boundaries,
      // W4（§8.74.21 全量 lint 复原波）：custom-rules 插件注册上移 src 全域
      // （原仅 tui 桶注册——5 真体规则全域启用后须全域可见；tui 桶重复注册
      // 无害，其 9 枚 no-op 名继续消闭包内联 eslint-disable 的 Definition not found）。
      "custom-rules": customRules,
    },
    settings: {
      "boundaries/elements": ELEMENTS,
      "import/resolver": {
        typescript: { project: "./tsconfig.json" },
      },
    },
    rules: {
      // Claude Code fork 风格：tsconfig noImplicitAny=false, 全仓 SDK option 类型
      // 广用 any（旧仓 879 调用点）。no-explicit-any 与基座风格冲突, 关闭。
      // 边界/门面/副作用规则仍全 error（这些是 AtlasCode 架构核心）。
      "@typescript-eslint/no-explicit-any": "off",
      // _ 前缀 = 故意未用（TS 标准约定，no-op stub / API 兼容保留参数）
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      // ── DEP · 依赖方向（lint 桶, A 波全 error）──
      "boundaries/element-types": [
        "error",
        {
          default: "disallow",
          rules: [
            // DEP-1: shared 是唯一叶子, 不 import 任何内部模块
            {
              from: "shared",
              disallow: [
                "shared", "sandbox", "memory", "executor", "modelprovider",
                "task", "bootstrap", "permissions", "hooks",
                "engine", "ascend", "swarm", "lsp", "remote", "mcp",
                "atlascode", "mount",
              ],
            },
            // DEP-2/3: 八域零向上 — 只依赖 shared（不 import engine/ascend/atlascode/彼此）
            // v0.12: 四域→八域，task/bootstrap/permissions/hooks 经 port 解耦加入
            //        （port 类型/适配器经 compose.ts 注入, 非跨域 import → allow=[shared] only 成立）
            {
              from: ["sandbox", "memory", "executor", "modelprovider", "task", "bootstrap", "permissions", "hooks"],
              allow: ["shared"],
            },
            // DEP-1/4: engine 依赖八域+shared 向下合法; 不依赖 atlascode/ascend（DEP-4）
            // v0.12: 四域→八域（engine 波接线 hooks-runner/permissions-engine/task 消费）
            {
              // 0.1.126候 执行出口波 S1（f4 批复条件⑤接缝形）：engine→kernel
              // 窄边——set-once 注入守卫原语（claimKernelInjectionSlot /
              // isKernelInjectionArmed 两名，kernel/state/injection 单文件收敛
              // 锚定形）在 session/env.ts setSessionEnv 接缝一行消费。kernel =
              // 基座域，方向向下；守卫逻辑不复制不搬（f4 锚 kernel/state/
              // injection.ts 单文件收敛）。
              from: "engine",
              allow: ["shared", "sandbox", "memory", "executor", "modelprovider", "task", "bootstrap", "permissions", "hooks", "lsp", "remote", "mcp", "kernel"],
            },
            // ascend (域包): DIP — 依赖 shared + engine(port 接口) + executor(NpuToolchain 接口)
            {
              from: "ascend",
              allow: ["shared", "engine", "executor"],
            },
            // swarm (C 桶 ③ §8.66 R1): 消费型顶层域 — shared(日志/类型/Message 单一事实源)
            // + bootstrap(cwd 状态, exec no-cwd 变体) + permissions(poller 校验面
            // permissionUpdateSchema) + modelprovider(getRoleModel 窄面) + task(S-E2b
            // 任务状态面) + engine(messaging/mailbox/worktree-exec/runAgent/compaction
            // 门面直连, R7 裁定更新: P-S1/P-S2 不建 port) + memory(S-E2b 落位登记:
            // teamHelpers getAtlasConfigHomeDir teams 目录 + teamMemoryOps
            // getAutoMemPath/isAutoMemoryEnabled team 记忆支);
            // 不依赖 ascend/atlascode/hooks。
            // S-E2b/c 实 import 图若需扩 allow 列表, 随该切片头注登记。
            {
              from: "swarm",
              allow: [
                "shared", "bootstrap", "permissions", "modelprovider",
                "task", "engine", "memory",
              ],
            },
            // cost (0.1.120 件 2 L7): USD 计费面单文件域 — shared + modelprovider
            // （stripProviderPrefix K1-B① 归一单源复用，钉 ii 禁第二归一实现）；
            // 零 services/api 依赖（D1 首建实质理由不破）。消费方 = cli
            // （print aggregateResultUsage），反向边随 cli allow 面登记。
            {
              from: "cost",
              allow: ["shared", "modelprovider"],
            },
            // lsp (§8.67 D 波 S-E2c): LSP client 域 — shared(日志/错误/类型
            // 单一事实源) + bootstrap(cwd 状态, server 工作根面); 不依赖
            // engine/ascend/atlascode/swarm（engine 侧反向接线:
            // engine/tools/lsp LSPTool 本体 → lsp 域门面, DEP-4 allow 面）。
            {
              from: "lsp",
              allow: ["shared", "bootstrap"],
            },
            // remote (§8.68 S-E2a): UDS 5 站点族基础设施 — shared(isEnvTruthy
            // 门 + errorMessage 单一事实源) + swarm(parseAddress 门面
            // re-export 单一事实源, engine↛swarm L3 经 remote 门面保持);
            // 不依赖 engine/ascend/atlascode（engine 侧反向接线:
            // engine/tools/team SendMessage 5 站点族 → remote 门面,
            // DEP-4 allow 面）。
            {
              from: "remote",
              allow: ["shared", "swarm"],
            },
            // mcp (§8.68 S-E2b): MCP client 域 — shared(logForDebugging/
            // logError/lazySchema 单一事实源) + bootstrap(roots/list 反向
            // 请求 getOriginalCwd 面, LSP 域同型); 不依赖 engine/ascend/
            // atlascode/swarm（engine 侧反向接线: engine/tools/mcp
            // createMcpTools 映射侧 → mcp 域门面, DEP-4 allow 面）。
            {
              from: "mcp",
              allow: ["shared", "bootstrap"],
            },
            // cli (§8.71 S-C1/S-C2/S-C3/S-C4): CLI 公共域 — 跨壳公共层（L3 公共域）：
            // shared(feature/env 单一事实源) + bootstrap(CLI 入口状态族) +
            // engine/permissions/remote/mcp/hooks（根门面消费，swarm/mcp/remote
            // 同型先例）+ modelprovider（S-C3 扩 allow 登记：print headless
            // 驱动体消费 ModelProvider 实例 + modelToRole/getRoleModel 角色
            // 映射 + getProviderContextWindow 压缩阈值面；print.ts 头注同
            // 登记）+ swarm（S-C4 commit 3 扩 allow 登记：setup.ts
            // captureTeammateModeSnapshot teammate 快照面，壳 compose.ts 同型
            // 先例；setup.ts 头注同登记）+ executor（0.1.7 user-e2e 收口
            // 扩 allow 登记：cli/hooksWiring.ts headless hooks 三窗口接线
            // 的 HookShellPort 适配器消费 executor 真 Shell〔execShell〕，
            // 壳 atlascode/adapters/hookShellAdapter.ts 同型先例；
            // hooksWiring.ts 头注同登记）；不依赖 atlascode/ascend/atlasoffice
            // （公共层不反向依赖壳）。S-C4 handler 波 allow 面如需扩展随该
            // 切片头注登记。
            {
              from: "cli",
              allow: [
                "shared", "bootstrap", "engine", "permissions",
                "remote", "mcp", "hooks", "modelprovider", "swarm",
                "executor",
                // 0.1.120 件 2：cost 域消费边（print headless result 装配
                // aggregateResultUsage → pricing.ts resolvePricing）
                "cost",
                // W-0138A W0（0.1.157 候）：kernel 单源消费边——键同源收敛
                // （permissionsCapabilitiesCore readPersistedWorkspaceTrust
                // 镜像 getGlobalClaudeFile/normalizePathForConfigKey 镜像换
                // kernel 真 implement；W6 trust/config mirror 单源收敛合并
                // 义务）+ trustCore（W1）写核 configWriteCore 消费。cli 域
                // 扩 allow 先例同型（S-C3 modelprovider / S3a tui→kernel），
                // 消费文件头注同登记。
                "kernel",
                // W48-CX CX0（0.1.176 候）：memory 只读命令族消费边——memoryCore
                // （getMemoryBaseDir/getAutoMemPath scope 根 + validateMemoryFrontmatter
                // create/update 校验）+ skillsCore（parseFrontmatter SKILL.md 解析）
                // 走 memory/index.ts 门面单源消费；零 memdir prompt 面。
                "memory",
              ],
            },
            // tui (§8.72 TUI 壳波 Slice A→B): TUI 域 — 旧仓 UI 闭包 C-7 原样搬
            // （React/Ink 渲染层 + screens + 组件树）。Slice B 跨域重映射落地
            // 后扩 allow 面（grep 实测边，2026-09-29）：
            //   shared（170）：native-ts 纯 TS port 单一事实源
            //   modelprovider（57）：streamAssistant/buildOpenAIParams/常量面
            //     （闭包 callModel 转发 + 压缩/hooks 直调，deps.ts 类型边界头注）
            //   memory（10）：MemoryStore 四实现 + 类型（factory/memdir/
            //     attachments/extractMemories）
            //   sandbox（3）/executor（2）/engine（2）：仅 tui 本地 compat
            //     模块（sandboxCompat/engineCompat）+ factory 组合窗口（executor
            //     三 port 注入 + engine shouldUseSandbox 委托）
            //   cli（1）：main.tsx -p 支委托新 CLI 域 runHeadless（8 参→2 参
            //     适配，main.tsx 头注 H6 前向接缝登记）
            // 壳消费边（atlascode→tui）Slice D 随 launcher/mount 接线扩
            // atlascode allow 面登记。
            {
              from: "tui",
              allow: [
                "shared", "modelprovider", "memory", "sandbox",
                "executor", "engine", "cli",
                // W2-2d（§8.74.3/§8.74.10）：bootstrapState 45 碰撞名切
                // src/bootstrap 单源（session/cwd/cost/interactive/trust 态
                // 单一事实源；142 消费文件 import 边登记；tui 本地
                // bootstrapState.ts 残留守归 2e 删净）
                "bootstrap",
                // 0.1.94 C-3（f4 §13③）：swarm 换道 seam 窗——TUI InProcessBackend
                // 经 requireStartInProcessTeammate 端口消费 src/swarm 单源
                // runner（双副本收敛；cli 域 S-C4 扩 allow 先例同型，头注登记）
                "swarm",
                // S3a（0.1.103）：tui→kernel 2404 边（一次搬直改 specifier，
                // 实测 src 内 kernel 消费方仅 tui；kernel 域出边仅 shared 1 边）
                "kernel",
                // W-MCP-1（0.1.139）格 3：tui→mcp 新消费边——gracefulShutdown
                // cleanup 序接入 getMcpConnectionManager().closeAll()（MCP
                // child 孤儿化消解；门面 import，'../../mcp' index.ts 出口；
                // cli 域 mcp allow 先例同型，gracefulShutdown.ts 头注同登记）
                "mcp",
              ],
            },
            // kernel (S3a 0.1.103): 归位基座域 — 逃逸格口径 = kernel∪shared∪
            // 现存顶层域（f4 §10-1）。实测出边（修正版扫描器，级联退出后终态）：
            // shared（1）+ bootstrap（sdkEventQueue/getSessionId 面）+
            // modelprovider（context/HARD_DEFAULT_CONTEXT_WINDOW 面）+
            // engine（1，BashTool/toolName.ts 的 BASH_TOOL_NAME 单源 re-export
            // 经 'src/engine' tsconfig 别名——boundaries 解析器不追 paths 别名，
            // lint 侧不拦但按逃逸格口径为现存顶层域合法落点，一并登记）+
            // swarm（0.1.106 S3b 切片 2：teammateMailbox.ts BackendType
            // type-only 窄边，随迁文件既有边，逃逸格现存顶层域合法落点）。
            // tui/atlascode 侧反向消费不经 kernel allow 面（方向相反）。
            {
              from: "kernel",
              allow: ["shared", "bootstrap", "modelprovider", "engine", "swarm"],
            },
            // DEP-5: atlascode (壳) 不含 ascend — 仅 mount 白名单可 import ascend
            // v0.12: 壳组合根注入八域（compose.ts setTaskOutputPort/setBootstrapStatePort 等）
            // §8.72 Slice D: 壳消费边扩 tui（ui/main.tsx 真 main() re-export tui 域
            // main 门面；launcher.ts 薄壳经 ui/main 间接消费，同边登记）
            // M3-S5: mount 边接线——atlascode/cli.ts 调 mountDomains() 注册域包
            //（mount.ts 仅导出 mountDomains() 不暴露 ascend 内部符号，安全）
            // S3b（0.1.106）切片 1: compose.ts kernel/state 缝注入（lock-face
            // 必答④ lane ②，与 setBootstrapStatePort 基项同点单源）
            {
              from: "atlascode",
              allow: [
                "shared", "sandbox", "memory", "executor", "modelprovider",
                "task", "bootstrap", "permissions", "hooks", "engine", "swarm",
                "lsp", "mcp", "cli", "tui", "mount", "kernel",
              ],
            },
            // DEP-5 白名单: mount 是唯一可 import ascend 的元素（挂载边）
            // v0.12: mount 注入八域（含四新域 port 适配器）
            {
              from: "mount",
              allow: [
                "shared", "sandbox", "memory", "executor", "modelprovider",
                "task", "bootstrap", "permissions", "hooks",
                "engine", "ascend", "lsp", "mcp",
              ],
            },
          ],
        },
      ],

      // ── STR-1 · 门面收口（外部只许 import index.ts; file-mode 元素自身即入口）──
      "boundaries/entry-point": ENTRY_POINT_RULES,

      // 禁未知元素类型（所有内部 import 必须命中某个 element）
      "boundaries/no-unknown": "error",

      // ── PRT-2 · 零模块级副作用（顶层自注册语句; lazy-init ??= 合规）──
      "no-restricted-syntax": [
        "error",
        {
          // 顶层 ExpressionStatement 里的 register*() 调用 = 模块加载即执行注册 = 违规
          selector:
            "Program > ExpressionStatement > CallExpression[callee.name=/^register/i]",
          message:
            "PRT-2: 顶层禁止模块加载时自注册语句。状态/port 注册经 compose.ts 显式注入（lazy-init `??=` 合规）。",
        },
      ],

      // ── W4（§8.74.21 全量 lint 复原波）：5 高价值 custom-rules 真体全域启用 ──
      // F-S2-3 · D-4b 自研 AST 真体（eslint-legacy-plugins.mjs）自「已注册未启用」
      // 前向接缝转正：旧仓 211 实测口径（W1-1.6 先行，§8.74.5）在 W2 删码后重测
      // 锁定新基线。存量处置纪律（行为零改动）：
      //   - no-sync-fs 存量 = 逐文件 legacy-debt 豁免（头注 owner 注，W-opt 波再议）
      //   - no-process-exit main.tsx 存量 = 逐站点 eslint-disable（CLI 合法进程出口）
      //   - 新代码全 error 无豁免（新域八域+cli 等自落位起即受此 5 规则约束）
      "custom-rules/no-sync-fs": "error",
      "custom-rules/no-process-exit": "error",
      "custom-rules/no-process-env-top-level": "error",
      "custom-rules/no-cross-platform-process-issues": "error",
      "custom-rules/no-lookbehind-regex": "error",
    },
  },

  // ── tui C-7 闭包 lint 豁免桶（§8.72 TUI 壳波 Slice B，H6 头注登记，复审勿重提）──
  // tui 域 = 旧仓 UI 闭包 C-7 原样搬（React Compiler 编译态 .tsx + 旧仓规则史）。
  // 旧仓 lint 管线未整体移植，新仓规则集对新域（八域+cli 等）全 error 的纪律
  // 不适用于逐字搬入的旧代码 → 本桶豁免质量/风格规则，仅保留 boundaries 三规则
  // （element-types 依赖方向 / entry-point 门面收口 / no-unknown 未知元素）=
  // 架构核心不受豁免。旧仓 3 插件族（custom-rules 14 规则 / react-hooks 2 规则 /
  // eslint-plugin-n 2 规则）规则名经本地插件注册（eslint-legacy-plugins.mjs，
  // 消闭包内联 eslint-disable 指令的 "Definition not found" 报错）。
  // W4（§8.74.21）后态：custom-rules 14 枚中 **5 枚高价值真体已 src 全域按 error
  // 启用**（本块上方 src 全域块，旧仓「已注册未启用」前向接缝 W4 闭环核销）；
  // 存量 324 重燃点按行为零改动纪律逐文件/逐行 eslint-disable 带 owner 注登记
  // （豁免注释即登记），新代码全 error 无豁免。其余 9 枚 custom-rules +
  // react-hooks 2 + pluginN 2 仍 no-op（检查体未随迁，逐体恢复归 W-opt /
  // E-wave-end 审计，该文件头注同登记）。豁免清单 = 2026-09-29 lint 实测 1483
  // error 的规则直方图（非预置全关，新出现的规则报错须随切片头注扩登记）。
  {
    files: ["src/tui/**/*.ts", "src/tui/**/*.tsx"],
    plugins: {
      "custom-rules": customRules,
      "react-hooks": reactHooks,
      "eslint-plugin-n": pluginN,
    },
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/naming-convention": "off",
      "@typescript-eslint/switch-exhaustiveness-check": "off",
      "@typescript-eslint/only-throw-error": "off",
      "prefer-const": "off",
      "no-control-regex": "off",
      "no-restricted-syntax": "off",
      "no-constant-condition": "off",
      "no-misleading-character-class": "off",
    },
  },

  // ── kernel 桶（S3a 0.1.103）：tui 存量搬移豁免（W4 豁免纪律镜像）──
  // kernel 133 文件自 tui/utils 原样搬入（行为零改动纪律），携带 tui 桶 legacy
  // 形态：lazy require()（hash/lockfile/semver 4 处，转换即改加载行为）+ 未用
  // 泛型参 T（types 3 处）。仅登记本波 lint 实测直方图触发的规则；其余 tui
  // 桶 off 项若未来触发，随触发切片按 W4 纪律扩登记。
  {
    files: ["src/kernel/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
    },
  },

  // ── S0-R2 载体缝豁免桶（lock-face @25cb7454 §3-4，f4 批复工单 §7 @351c74c4）──
  // boundaries/entry-point 无 from 过滤 → 以 files 作用域表达 per-importer 豁免。
  // ① engine 域内文件直连 shared 四子模块（web 只读载体加载图 shared barrel
  //   窄化——feature/bun:bundle 出图；isEnvTruthy/debug/configDir/sanitizePath
  //   四点，消费面仅 engine 域内）。
  // ② runtimeDefault（atlascode 域）import 只读子门面 src/engine/session/
  //   readonly（S0-R f4 批复 @f1f1099d 专用面；与 arch-reorg-closure gate
  //   STR1_DEEP_IMPORT_EXEMPT 同步登记）。
  {
    files: ["src/engine/**/*.ts", "src/engine/**/*.tsx"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        {
          target: "shared",
          allow: ["index.ts", "env.ts", "debug.ts", "configDir.ts", "path.ts"],
        },
      ]),
    },
  },
  {
    files: ["src/atlascode/web/runtimeDefault.ts", "src/atlascode/web/replayPaging.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["index.ts", "session/readonly.ts"] },
      ]),
    },
  },
  // F6-PAGE declarations use the dependency-free types module so web consumers
  // do not pull the shared barrel and its Node types into their build.
  {
    files: ["src/engine/session/types.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "shared", allow: ["index.ts", "env.ts", "debug.ts", "configDir.ts", "path.ts"] },
        { target: "shared", allow: "types.ts", importKind: "type" },
      ]),
    },
  },
  // W-P39-1 G2（0.1.159 候）：capabilities session 块只读投影——cli 域
  // permissionsCapabilitiesCore 直连 engine session 四子模块（load/paths/
  // env/types；engine barrel 未导出 session/load，窄 spine 不加 re-export；
  // web runtimeDefault scoped 先例同型。消费文件头注同登记）。
  {
    files: ["src/cli/permissionsCapabilitiesCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        {
          target: "engine",
          allow: [
            "index.ts",
            "session/load.ts",
            "session/paths.ts",
            "session/env.ts",
            "session/types.ts",
          ],
        },
      ]),
    },
  },
  // S0-R4 件 A（呈批书 L1/L5，f4 §10 @7ecf0fa4 批复）：readonlyRuntime 搜索
  // 装配 import engine/session/search（搜索文本面真体复用，载体闭包允许面）。
  // follow.ts/readonlyRuntime.ts 的 session/readonly.ts 允许为既有缺漏补登记
  // （grep 实证 HEAD 基线已红 2 处——S0-R2 波 scoped 桶漏列两 importer）。
  {
    files: [
      "src/atlascode/web/readonlyRuntime.ts",
      "src/atlascode/web/follow.ts",
    ],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        {
          target: "engine",
          allow: ["index.ts", "session/readonly.ts", "session/search.ts"],
        },
      ]),
    },
  },

  // W-ATLASWEB036 ④ 切片2（「查询与事件同一投影器」）：tasks snapshot 查询
  // 命令 import engine/tasks/snapshot 投影器单源（纯模块，零 bootstrap 拉
  // 桶——早拦截红线保持）。
  {
    files: ["src/cli/handlers/taskSnapshot.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tasks/snapshot.ts"] },
      ]),
    },
  },

  // W-P40-2 AC-07（tasks 写命令）：CLI 写核 import engine/tasks/tasks 域函数
  //（createTaskWithRevision/updateTaskWithRevision 写核单源——零旁路直写）
  // + hooks/taskHooks（TaskCreated/TaskCompleted hook 语义零变消费面——引擎
  // 工具同源）。纯函数域 + hook runner，零 bootstrap 拉桶（trust-gate 经
  // permissionsTrustCore 同文件单源）。
  {
    files: ["src/cli/handlers/tasksWriteCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tasks/tasks.ts"] },
        { target: "hooks", allow: ["taskHooks.ts"] },
      ]),
    },
  },

  // W-P40-6（tasks 项目列读命令）：CLI 读核 import engine/tasks/listRead
  // 读核单源（判别序+白名单投影——SDD 钉件④ engine 店单源结构性排除）+
  // snapshot bounds 常量（D4 裁定同界复用）。纯函数域，零 bootstrap 拉桶
  //（trust-gate 经 permissionsTrustCore 同文件单源）。
  // 存储键+CT2 卡 2（0.1.180 候，工单 @cbb5d653）扩边：迁移面③读键选择
  // seam import engine/tasks/tasks getTasksDir（目录在场判定）+ kernel git
  // findCanonicalGitRootLexical（gen2 词法键逐字节复现；kernel 域已在 cli
  // 中央 allow）。消费文件头注同登记。
  {
    files: ["src/cli/handlers/tasksListCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        {
          target: "engine",
          allow: ["tasks/listRead.ts", "tasks/snapshot.ts", "tasks/tasks.ts"],
        },
      ]),
    },
  },
  // 存储键+CT2 卡 2（0.1.180 候，工单 @cbb5d653）：memory/paths getAutoMemBase
  // canonical 履行（paths.ts:192 TODO 销项）——直连 engine/worktree/git
  // findCanonicalGitRoot（CT2 realpath 形）。engine barrel 未导出 worktree
  // 子模块，窄 spine 不加 re-export（permissionsCapabilitiesCore scoped 先例
  // 同型）；B 波 git 依赖断开的豁免由本卡工单明令（canonical 履行=冻结面），
  // 消费文件头注同登记。
  {
    files: ["src/memory/paths.ts"],
    rules: {
      "boundaries/element-types": [
        "error",
        { default: "disallow", rules: [{ from: "memory", allow: ["shared", "engine"] }] },
      ],
      "boundaries/entry-point": scopedEntryPoint([
        { target: "shared", allow: ["index.ts", "env.ts", "debug.ts", "configDir.ts", "path.ts"] },
        { target: "engine", allow: ["worktree/git.ts"] },
      ]),
    },
  },
  // W-CE2-1（0.1.170 候）：task_execution 引擎腿查询面/旗标校验核——
  // tasksExecutionsCore 直连 engine execution 记录面（形制钉 (a) 宿主代调
  // 消费单源）；taskExecutionLaunch 直连 uuid 形校验（案 A 钉 fail-closed）。
  {
    files: ["src/cli/handlers/tasksExecutionsCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tasks/execution.ts"] },
      ]),
    },
  },
  {
    files: ["src/cli/handlers/taskExecutionLaunch.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tasks/execution.ts"] },
      ]),
    },
  },

  // W47-CD CD0（0.1.174 候）：file_preview 臂构造器——fileEditUtils 替换
  // 计算单源消费（computeEditReplacement 与 fileEditTool.call 同一实现，
  // 停止条件 2「第二套编辑逻辑」红线的结构性执法）；no-sync-fs = 臂构造在
  // 审批同步窗内执行（哈希/CAS 字节面，async 化会破决策期重哈希语义）。
  {
    files: ["src/cli/filePreviewArm.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tools/files/fileEditUtils.ts"] },
      ]),
      "custom-rules/no-sync-fs": "off",
    },
  },
  // W47-CD CD1b（0.1.174 候）：files checkpoints 三命令核——engine 检查点
  // 核单源消费（禁直读记录文件重推导——形制 (a) 先例同型）。
  {
    files: ["src/cli/handlers/filesCheckpointsCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["files/checkpoints/checkpoints.ts"] },
      ]),
    },
  },
  // W47-CD CD2（0.1.174 候）：changes list 核——engine 检查点核单源读
  //（tool_checkpoint 类证据禁手拼 manifest）。
  {
    files: ["src/cli/handlers/changesListCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["files/checkpoints/checkpoints.ts"] },
      ]),
    },
  },

  // W48-CX CX0（0.1.176 候）：六域只读命令族 cores（goal/context/usage/
  // memory/plugins/skills/hooks）——早拦截一次性 CLI 进程（八零硬边界，
  // projectReadonlyCli 进程出口）。no-sync-fs = 一次性进程短命读/写面：
  // 读面（transcript 收集/清单扫描/settings 读）无并发消费方；memory 变更面
  // CAS + tmp+rename 原子写须在同一同步临界区完成（async 化破原子性语义，
  // filePreviewArm W47 先例同型）。goalCore 深路径 = getProjectDir 会话目录
  // 解析（engine 门面无此窄面，sessionList 同型）。
  {
    files: ["src/cli/handlers/goalCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["session/paths.ts"] },
      ]),
      "custom-rules/no-sync-fs": "off",
    },
  },
  {
    files: [
      "src/cli/handlers/memoryCore.ts",
      "src/cli/handlers/skillsCore.ts",
      "src/cli/handlers/pluginsCore.ts",
      "src/cli/handlers/hooksCore.ts",
      "src/cli/handlers/usageCore.ts",
    ],
    rules: {
      "custom-rules/no-sync-fs": "off",
    },
  },
  // W48-CX 必改①（f4 gate r-20261224-w48cx-gate）：hooksCore enabled 面消费
  // engine/config/hooksConfig.ts 执法侧双纯谓词单源（shouldAllowManagedHooksOnly/
  // shouldDisableAllHooksIncludingManaged——SDD 冻结行点名文件；读路径八零安全
  // f4 已勘）。deep 路径 = 双谓词非 engine 门面导出面。
  {
    files: ["src/cli/handlers/hooksCore.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["config/hooksConfig.ts"] },
      ]),
    },
  },

  // W-P40-3 AC-05（plan 臂）：headless 驱动 import engine/tools/plan 子门面
  //（peekPlanSlug 只读窥视身份面〔禁铸造〕+ getPlansDirectory 供 plan_file
  // 路径解析——plan 臂组装身份源，工单 v1.3 §9；零铸造零写面）。
  {
    files: ["src/cli/print.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "engine", allow: ["tools/plan/index.ts"] },
      ]),
    },
  },

  // W-P40-2 AC-07（tasks 写命令进程出口）：headless hooks bootstrap 注入窗
  //（一次性 CLI 进程组合根——hooks 域信任门按 isNonInteractive 官方语义
  // 跳过钩子，引擎工具面语义零变；仅 bootstrap-env 注入窗口，零 runner 拉桶）。
  {
    files: ["src/cli/handlers/tasksWriteCli.ts"],
    rules: {
      "boundaries/entry-point": scopedEntryPoint([
        { target: "hooks", allow: ["bootstrap-env.ts"] },
      ]),
    },
  },

  // ── tests 门面收口（#2: tests import src 必须走域根 index.ts）──
  // tests/ 不受 DEP/element-types/no-unknown 约束（tests 间 import + fixtures/helpers 不管），
  // 只受 STR-1 entry-point 约束：import src 域时 target 必须是 index.ts（防 reach 内部文件）。
  {
    files: ["tests/**/*.ts"],
    plugins: {
      boundaries,
    },
    settings: {
      "boundaries/elements": ELEMENTS,
      "import/resolver": {
        typescript: { project: "./tsconfig.json" },
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      // tests/ 只受 STR-1 门面收口约束
      "boundaries/entry-point": ENTRY_POINT_RULES,
      // tests/ 元素类型/依赖方向/未知元素不管（tests 非域元素）
      "boundaries/element-types": "off",
      "boundaries/no-unknown": "off",
    },
  },
);

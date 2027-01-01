/* eslint-disable custom-rules/no-sync-fs -- W4 全量 lint 复原（§8.74.21）：legacy-debt 豁免（sync→async 改写违行为零改动纪律，W-opt 波再议） */
/* eslint-disable custom-rules/no-process-exit -- W4 全量 lint 复原（§8.74.21）：CLI/壳合法进程出口点（exit 分发层/关闭工具/对话框退出动作），登记延后（exit 助手收敛 W-opt 波再议） */
/**
 * CLI arg 解析面（S-C2，§8.71.1.4）— 旧仓 main.tsx run() L800-3726 commander 面
 * 逐字随迁 + 裁登记。
 *
 * 随迁：program 构造（option 面 L883-915 + 尾段条件选项 L3067-3105 + print 模式
 * 子命令跳过 L3108-3123 + 入域子命令子集注册〔mcp 族 / auto-mode 族〕）。
 *
 * 裁登记（不随迁 / 不注册，复审勿当遗漏重提）：
 *   域外裁（归属波）：
 *   - --advisor（canUserConfigureAdvisor advisor 面域外）/ --teleport·--remote
 *     （remote 族波）/ --remote-control·--rc（BRIDGE_MODE 桥面 前向缝登记（§8.74.28 ⑭，#200））
 *   - --sdk-url（CCR 域外；W-opt 可信波 S1（C-3，#299）：选项注册 + 消费支 +
 *     HeadlessOptions 字段全裁，裁后 = commander unknown option 拒，拒绝等价零行为变化）
 *   - 子命令域外子集（不注册）：server（remote 族波；旧仓 = cc:// URL 改写
 *     面，无 command('server') 注册）· ssh / open（订正 #27：旧仓 main.tsx
 *     无 command('ssh')/command('open') 注册，仅 L3113 cc:// 注释提及 open，
 *     原登记「ssh/open 子命令」前提不实——无旧命令面可裁）·
 *     plugin·marketplace 全族（新仓无 plugin 域，plugin 域波）· agents
 *     （agent 定义 loader 缺席，残留守）· auth 全族（订阅车道裁 前向缝登记（§8.74.28 ⑭，#200），
 *     新仓 auth 车道 = OpenAI 静态键，无账号面）· doctor / update / install
 *     （版本管理方案波）· setup-token（订阅裁；W-DOC-1 @0.1.147 已裁除 TUI
 *     注册面 + handler + bin 壳前向清单项，ConsoleOAuthFlow 本体留活消费者）·
 *     mcp add-from-claude-desktop
 *     （无 Desktop 面）· mcp xaa-idp（isXaaEnabled XAA 面域外）· bg / up /
 *     rollback（订正 #29：旧仓 src/cli/{bg,up,rollback}.ts 文件在场但无
 *     commander 子命令注册面，未接线；H6 防空洞 = 无可迁命令面，非「de-ANT
 *     no-op 存根命令」）
 *   preAction hook 裁（面未落盘，前向接缝）：
 *   - ensureMdmSettingsLoaded / ensureKeychainPrefetchCompleted（MDM/keychain
 *     面残留守）/ init()（组合根启动 init = S-C3/S-C4）/ initSinks（logEvent
 *     死面，旧仓 879 点清核）/ runMigrations（全局 config store 缺席，配置域
 *     前向接缝）/ setInlinePlugins·clearPluginCache（新仓无 plugin 域，
 *     --plugin-dir 选项保留为惰性数据）/ loadPolicyLimits（远程企业设置域外）/
 *     UPLOAD_USER_SETTINGS（settingsSync 服务缺席；feature 门保留，消费裁）
 *   delta 登记：
 *   - 旧 MACRO.VERSION（构建期注入）→ 本地 CLI_VERSION 占位 → §8.74.25 闭核：
 *     resolveCliVersion 运行时包根自识别（package.json 单一事实源，与 update
 *     通道同一原则；构建期 --define 注入点 = 弃裁，identity 波不排期）。
 *   - 旧 feature('UDS_INBOX') 门 → 新仓 remote 域 isUdsInboxEnabled()（UDS inbox
 *     env opt-in 默认 OFF，语义保真；remote 根门面消费，swarm/mcp/remote 同型先例）。
 *   - --bare 描述句裁：「OAuth and keychain are never read」（新仓无 keychain 面）+
 *     「3P providers (Bedrock/Vertex/Foundry) use their own credentials.」
 *     （新仓 modelprovider = OpenAI 静态键车道，3P 异构已清）。
 *   - auto-mode 注册：旧 getAutoModeEnabledStateIfCached() 缓存态短路支裁（新仓
 *     缺席；feature('TRANSCRIPT_CLASSIFIER') 门保留，ON_BY_DEFAULT 恒开）。
 *   S-C5 修波 delta 登记（双路复审核销，复审勿当遗漏重提）：
 *   - S5 replayUserMessages UDS 自动支：旧 main.tsx L1621-1628 feature
 *     ('UDS_INBOX') 下 !replay ∧ outputFormat=stream-json → effectiveReplay
 *     = !!messagingSocketPath；新仓 --messaging-socket-path 选项已注册
 *     （isUdsInboxEnabled 门，gate 默认 OFF）但 print 支未消费做 auto-replay
 *     ——UDS/remote 波前向接缝（gate 默认 OFF，影响面受限，登记不随迁）。
 *   - S6 verbose 全局配置回落：旧 main.tsx L975 verbose = options.verbose ??
 *     getGlobalConfig().verbose；新仓无全局 config store 面 → 仅 option 值
 *     （buildHeadlessOptions 只透传 option）。分支 delta 登记：全局
 *     verbose=true 用户跑 -p --output-format=stream-json 不带 --verbose，
 *     旧过、新报错（config 域缺席连带，登记不随迁）。
 *   主面 action（H6 防空洞：明示接缝，exit 1，不伪装能力不静默通过）：
 *   - --init-only = S-C4 setup.ts 已落盘（cli/setup.ts runCliSetup，S-C2 前向接缝核销；旧 main.tsx「Run Setup and SessionStart hooks, then exit」语义；hook 执行体 = hooks 波前向接缝〔S3：选项 help 文本逐字保真，runCliSetup 快照 hooks 配置 + 初始化 watcher，不执行 Setup/SessionStart hooks，旧 main.tsx L2156-2165 执行体归 hooks 波〕）/
 *     -p·--print = S-C4 commit 6 落盘 + S-C5 修波补接 setup（buildHeadlessOptions 映射 + dispatch.getInputPrompt stdin 3s peek 面 + 旧 main.tsx L1500-1535 格式兼容校验 3 支〔S4 订正支 1 文案逐字〕+ print.runHeadless S-C3 本体，惰性动态 import）；**S-C5 修波 S2**：-p 支前置 runCliSetup（旧 main.tsx L1599 setup() 全模式前置，恢复 root/sudo 安全门 + cwd/worktree 状态初始化，核销 setup.ts:6 不实声明）/
 *     交互入口 = 壳波 #152 前向接缝（launchRepl/showSetupScreens 归壳波，明示接缝 exit 1）。
 *   - 支消解登记：旧 --no-session-persistence「仅 print 模式可用」错误支
 *     （旧 main.tsx L1533，交互态校验）= 消解（交互入口 = 壳波前向接缝，
 *     非 print 支无落盘面；print 支双面消费：bootstrap ⑥ 族 kill-switch +
 *     HeadlessOptions.disablePersistence transcript 持久化裁支）/
 *     旧 --include-partial-messages 校验支 = 裁（字段不入 HeadlessOptions
 *     契约，选项注册惰性数据）。
 *   - mcp 族 6 接缝（serve/add/remove/list/get/add-json）= S-C4 commit 4 落盘
 *     （cli/handlers/mcp.ts handler 面 + cli/mcpConfigWrite.ts 写回面；本文件
 *     惰性动态 import + type-only 选项面，handler 模块不 eager 加载）/
 *     auto-mode 族 3 接缝（defaults/config/critique）= S-C4 commit 5 落盘
 *     （cli/handlers/autoMode.ts + engine/config getAutoModeConfig；sC4SeamAction
 *     随最后一族核销整删，本文件全 9 接缝 0 残留守）。
 */
import {
  Command as CommanderCommand,
  CommanderError,
  InvalidArgumentError,
  Option,
} from '@commander-js/extra-typings'
import { existsSync, readFileSync, realpathSync } from 'fs'
import { dirname, join, resolve } from 'path'
import { setSessionPersistenceDisabled } from '../bootstrap'
// C9-2（0.1.79 W-C）：--restricted flag fold + bypass 拒门（engine/config
// restrictedMode 叶模块经域根门面，同 setup.ts 先例）
import { restrictedBypassError, setRestrictedMode } from '../engine'
import { PERMISSION_MODES } from '../permissions'
import { feature, isEnvTruthy, type ThinkingConfig } from '../shared'
import { isUdsInboxEnabled } from '../remote'
import type { AutoModeCritiqueOptions } from './handlers/autoMode'
import { countToolActivityOptions, isToolActivityScopeValid, rejectToolActivity } from './toolActivityOptions'
import {
  countTurnActivityHistoryOptions, isTurnActivityHistoryScopeValid, rejectTurnActivityHistory, turnActivityHistoryOption,
} from './turnActivityHistoryOptions'
import { countArgvPromptOptions, isArgvPromptScopeValid, rejectArgvPrompt } from './argvPromptOptions'
import { countWebUserMessageOptions, isWebUserMessageScopeValid, rejectWebUserMessage, webUserMessageOption } from './webUserMessageOptions'
import type {
  McpAddJsonOptions,
  McpAddOptions,
  McpRemoveOptions,
  McpServeOptions,
} from './handlers/mcp'
import type { HeadlessOptions } from './print'
import { runCliSetup } from './setup'

/**
 * 版本自识别（§8.74.25 占位闭核，临场裁回设计记录）：旧 MACRO.VERSION 构建期
 * 注入 seam 退役 —— 版本 = 运行时包根 package.json（单一事实源；npm 发布面
 * 即 package.json version，与 update 通道 resolvePackageRoot 同一自识别原则：
 * dev 态命中 repo 包根 / npm 全局安装命中 node_modules 包根）。startDir 缺省
 * = process.argv[1] realpath dirname（构建产物 dist/cli.js 上两级 = 包根）。
 * 定位失败回落 '0.0.0'（明示未知，不假成功）。buildProgram 注册期求值一次
 * （fs 上行走数步，开销可忽略）。
 */
export function resolveCliVersion(startDir?: string): string {
  let dir: string
  try {
    dir = startDir ?? dirname(realpathSync(process.argv[1] ?? ''))
  } catch {
    return '0.0.0'
  }
  if (!existsSync(dir)) return '0.0.0'
  for (let d = dir; ; d = dirname(d)) {
    const pkgPath = join(d, 'package.json')
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
          version?: string
        }
        if (typeof pkg.version === 'string' && pkg.version.length > 0) {
          return pkg.version
        }
      } catch {
        // 不可解析 package.json —— 继续向上找
      }
    }
    if (d === dirname(d)) break // 到文件系统根
  }
  return '0.0.0'
}

/**
 * 本地逐字（旧仓 run() 内 createSortedHelpConfig L806-817 逐字）：
 * commander 支持 compareOptions 运行时面但 @commander-js/extra-typings 类型缺，
 * Object.assign 补入。
 */
function createSortedHelpConfig(): {
  sortSubcommands: true
  sortOptions: true
} {
  const getOptionSortKey = (opt: Option): string =>
    opt.long?.replace(/^--/, '') ?? opt.short?.replace(/^-/, '') ?? ''
  return Object.assign(
    {
      sortSubcommands: true,
      sortOptions: true,
    } as const,
    {
      compareOptions: (a: Option, b: Option) =>
        getOptionSortKey(a).localeCompare(getOptionSortKey(b)),
    },
  )
}

/**
 * commander options → HeadlessOptions 映射（S-C4 commit 6；print.ts 定契约、
 * dispatch 侧做映射——print.ts L147 头注同裁定）。测试面导出（cli-sc4.test.ts
 * 映射断言）。
 *
 * 字段映射（旧 main.tsx L2405-2436 选项块 → S-C3 HeadlessOptions 契约）：
 *   - tools → baseTools（commander key 'tools' = 基础工具池选项面）
 *   - addDir → addDirs（commander key 'addDir' vs 契约 'addDirs'）
 *   - permissionPromptTool → permissionPromptToolName
 *   - sessionPersistence === false → disablePersistence（headless transcript
 *     持久化裁支；与 bootstrap ⑥ 族 kill-switch 同 flag 双面消费）
 * D-5b（S-4，§8.73.2）headless 5 高频选项 + --effort 真消费回填（Stage 2 映射
 * 面，含 -file 读支）：systemPrompt / appendSystemPrompt（--*-prompt-file 读支
 * readPromptFileInline，旧 main.tsx L1186-1225 语义）/ fallbackModel / jsonSchema
 * （--json-schema 经 parseJsonSchemaOption 解析）/ thinkingConfig（--thinking +
 * --max-thinking-tokens 经 buildHeadlessThinkingConfig，旧 main.tsx L2051-2077
 * 语义，裁登记：headless 无 shouldEnableThinkingByDefault 交互缺省态 → 未设
 * 两 flag = provider 缺省 undefined，MAX_THINKING_TOKENS env 回落面随交互缺省
 * 一并裁）/ effort（--effort，argParser 校验 low/medium/high/xhigh/max 后透传）。
 * 裁登记（选项注册惰性数据、字段不入契约，见头注主面段）：taskBudget /
 * includePartialMessages / enableAuthStatus / betas / workload /
 * file / chrome / settingSources。forkSession / agents 已入契约回填
 *（W-ISS-C C2 格 5/6，0.1.136）。
 */

/**
 * D-5b（S-4）：--*-prompt-file 读支（旧 main.tsx L1186-1225 语义逐字）：
 * 同设 inline + file → stderr + exit 1；file ENOENT → stderr + exit 1；其他
 * 读错 → stderr + exit 1。仅 inline（无 -file）时原样返回 inline。
 */
function readPromptFileInline(
  inline: string | undefined,
  file: string | undefined,
  label: string,
): string | undefined {
  if (!file) return inline
  if (inline) {
    process.stderr.write(
      `Error: Cannot use both the inline prompt and its -file variant for ${label}. Please use only one.\n`,
    )
    process.exit(1)
  }
  try {
    return readFileSync(resolve(file), 'utf8')
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      process.stderr.write(`Error: ${label} file not found: ${resolve(file)}\n`)
    } else {
      process.stderr.write(
        `Error reading ${label} file: ${(error as Error).message}\n`,
      )
    }
    process.exit(1)
  }
}

/**
 * D-5b（S-4）：--json-schema（commander argParser=String 原样 JSON 文本）→ 解析
 * 为 schema 对象；空/非对象/非法 JSON → stderr + exit 1（保 H6 不静默透传坏 schema）。
 */
function parseJsonSchemaOption(
  raw: unknown,
): Record<string, unknown> | undefined {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    process.stderr.write(
      `Error: --json-schema is not valid JSON: ${(error as Error).message}\n`,
    )
    process.exit(1)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    process.stderr.write('Error: --json-schema must be a JSON object.\n')
    process.exit(1)
  }
  return parsed as Record<string, unknown>
}

/**
 * D-5b（S-4）：--thinking / --max-thinking-tokens → ThinkingConfig（旧 main.tsx
 * L2051-2077 语义；裁登记见头注：无交互缺省态，两 flag 均未设 → undefined）。
 */
function buildHeadlessThinkingConfig(
  thinking: 'enabled' | 'adaptive' | 'disabled' | undefined,
  maxThinkingTokens: number | undefined,
): ThinkingConfig | undefined {
  if (thinking === 'adaptive' || thinking === 'enabled') return { type: 'adaptive' }
  if (thinking === 'disabled') return { type: 'disabled' }
  if (maxThinkingTokens !== undefined) {
    if (maxThinkingTokens > 0) return { type: 'enabled', budgetTokens: maxThinkingTokens }
    if (maxThinkingTokens === 0) return { type: 'disabled' }
  }
  return undefined
}
export function buildHeadlessOptions(
  options: Record<string, unknown>,
): HeadlessOptions {
  return {
    continue: options.continue === true ? true : undefined,
    resume: options.resume as HeadlessOptions['resume'],
    resumeSessionAt: options.resumeSessionAt as HeadlessOptions['resumeSessionAt'],
    rewindFiles: options.rewindFiles as HeadlessOptions['rewindFiles'],
    verbose: options.verbose === true ? true : undefined,
    outputFormat: options.outputFormat as HeadlessOptions['outputFormat'],
    webReviewRequest: options.webReviewRequest as HeadlessOptions['webReviewRequest'],
    allowedTools: options.allowedTools as HeadlessOptions['allowedTools'],
    disallowedTools: options.disallowedTools as HeadlessOptions['disallowedTools'],
    baseTools: options.tools as HeadlessOptions['baseTools'],
    // 0.1.59 C9-3 --permission-prompts none（CC 2.1.259）：'none' 折入既有
    // dontAsk mode（ask 全自动 deny，零新决策代码）；显式 --permission-mode
    // 优先（?? 链），flag 缺省 = 零变更。勿混 /less-permission-prompts skill。
    permissionMode: (
      (options.permissionMode as HeadlessOptions['permissionMode']) ??
      (options.permissionPrompts === 'none' ? 'dontAsk' : undefined)
    ),
    permissionPromptToolName: options
      .permissionPromptTool as HeadlessOptions['permissionPromptToolName'],
    approvalChannel: options
      .approvalChannel as HeadlessOptions['approvalChannel'],
    // W-P40-1 首卡 AC-06：--ask-channel 透传（组合校验在 -p action 启动期，
    // approval-channel C1-g 同型 fail-closed）。
    webTurnId: options.webTurnId as string | undefined,
    webRunId: options.webRunId as string | undefined,
    webUserMessageId: options.webUserMessageId as string | undefined,
    askDiagnosticVersion: options.askDiagnosticVersion as string | undefined,
    askEndVersion: options.askEndVersion as string | undefined,
    askConsumedVersion: options.askConsumedVersion as string | undefined,
    turnRecordVersion: options.turnRecordVersion as string | undefined,
    toolActivityVersion: options.toolActivityVersion as string | undefined,
    turnActivityHistoryVersion: options.turnActivityHistoryVersion as string | undefined,
    argvPromptVersion: options.argvPromptVersion as string | undefined,
    turnCancelRecordVersion: options.turnCancelRecordVersion as string | undefined,
    turnSteerVersion: options.turnSteerVersion as string | undefined,
    turnTextDeltaVersion: options.turnTextDeltaVersion as string | undefined,
    directAgentControlVersion: options.directAgentControlVersion as string | undefined,
    agentApprovalPreviewVersion: options.agentApprovalPreviewVersion as string | undefined,
    askChannel: options.askChannel as HeadlessOptions['askChannel'],
    maxTurns: options.maxTurns as HeadlessOptions['maxTurns'],
    model: options.model as HeadlessOptions['model'],
    dangerouslySkipPermissions:
      options.dangerouslySkipPermissions === true ? true : undefined,
    addDirs: options.addDir as HeadlessOptions['addDirs'],
    // W-opt 可信波 S1（C-3，#299）：sdkUrl 透传随 HeadlessOptions 字段裁除离场
    replayUserMessages:
      options.replayUserMessages === true ? true : undefined,
    agent: options.agent as HeadlessOptions['agent'],
    // W-ISS-C C2 格 5（#14）：--fork-session 透传（仅 resume/continue 消费）
    forkSession: options.forkSession === true ? true : undefined,
    // W-D1-RIDER（0.1.158 候）：--session-id 预派 id 透传（fork 形消费面；
    // runCliSetup customSessionId 同源映射）
    customSessionId: options.sessionId as HeadlessOptions['customSessionId'],
    // W-ISS-C C2 格 6（#15）：--agents JSON 原串透传（print.ts 内联解析 fail-loud）
    agents: options.agents as HeadlessOptions['agents'],
    // W-MODELCFG-1（0.1.148 候）：--model-metadata-version 透传（Number 折转；
    // 版本/stream-json 组合校验在 runHeadless 启动期）
    modelMetadataVersion: options.modelMetadataVersion as
      HeadlessOptions['modelMetadataVersion'],
    // W-TASKSNAPSHOT-1（0.1.154 契约）：--task-snapshot-version 透传
    //（版本/stream-json/不安全域组合校验在 runHeadless 启动期）
    taskSnapshotVersion: options.taskSnapshotVersion as
      HeadlessOptions['taskSnapshotVersion'],
    // W-CE2-1：--task-execution-* 五旗标透传（配对/uuid/版本/流形校验在
    // runHeadless 启动期——taskExecutionLaunch 单源）
    taskExecutionVersion: options.taskExecutionVersion as
      HeadlessOptions['taskExecutionVersion'],
    // W46-CR CR0：--run-events-version 透传（版本/流形校验在 runHeadless）
    runEventsVersion: options.runEventsVersion as
      HeadlessOptions['runEventsVersion'],
    taskExecutionId: options.taskExecutionId as
      HeadlessOptions['taskExecutionId'],
    taskExecutionTaskId: options.taskExecutionTaskId as
      HeadlessOptions['taskExecutionTaskId'],
    taskExecutionExpectedRevision: options.taskExecutionExpectedRevision as
      HeadlessOptions['taskExecutionExpectedRevision'],
    taskExecutionTurnId: options.taskExecutionTurnId as
      HeadlessOptions['taskExecutionTurnId'],
    disablePersistence:
      options.sessionPersistence === false ? true : undefined,
    // ── D-5b（S-4，§8.73.2）：headless 5 高频选项 + --effort 真消费映射 ──
    jsonSchema: parseJsonSchemaOption(options.jsonSchema),
    systemPrompt: readPromptFileInline(
      options.systemPrompt as string | undefined,
      options.systemPromptFile as string | undefined,
      'System prompt',
    ),
    appendSystemPrompt: readPromptFileInline(
      options.appendSystemPrompt as string | undefined,
      options.appendSystemPromptFile as string | undefined,
      'Append system prompt',
    ),
    fallbackModel: options.fallbackModel as HeadlessOptions['fallbackModel'],
    // 0.1.59 C 簇（CC 2.1.166）：--fallback-models（variadic string[]）真映射
    // headless 车道（区别于单串 fallbackModel 的 in-request 池末位）；缺省 =
    // undefined（AgentLoopDeps.fallbackModels 缺省 = 零行为变更）。
    fallbackModels: options.fallbackModels as HeadlessOptions['fallbackModels'],
    thinkingConfig: buildHeadlessThinkingConfig(
      options.thinking as 'enabled' | 'adaptive' | 'disabled' | undefined,
      options.maxThinkingTokens as number | undefined,
    ),
    effort: options.effort as HeadlessOptions['effort'],
    // AD-49（0.1.48 A-② MCP）：--mcp-config（variadic string[]）+
    // --strict-mcp-config（bool）真映射 headless 车道（此前 headless 不消费
    // 该 flag，MCP 仅走 settings/.mcp.json 2 源；现接 connectMcpStartup
    // dynamic 源 + 5s 预算）。
    mcpConfig: options.mcpConfig as HeadlessOptions['mcpConfig'],
    strictMcpConfig:
      options.strictMcpConfig === true ? true : undefined,
  }
}

/** 主面 action（裁登记见头注；options 面 = commander 解析后全量）。 */
async function mainActionSeam(
  prompt: string | undefined,
  options: Record<string, unknown>,
): Promise<void> {
  if ((options.turnActivityHistoryVersion !== undefined || countTurnActivityHistoryOptions(process.argv.slice(2)) > 0) && (
    !options.print || options.initOnly || options.worktree !== undefined || options.tmux !== undefined ||
    !isTurnActivityHistoryScopeValid(prompt, options)
  )) {
    rejectTurnActivityHistory()
    return
  }
  if ((options.webUserMessageId !== undefined || countWebUserMessageOptions(process.argv.slice(2)) > 0) && (
    !options.print || options.initOnly || options.worktree !== undefined || options.tmux !== undefined ||
    !isWebUserMessageScopeValid(prompt, options)
  )) {
    rejectWebUserMessage()
    return
  }
  if ((options.argvPromptVersion !== undefined || countArgvPromptOptions(process.argv.slice(2)) > 0) && (
    !options.print || options.initOnly || options.worktree !== undefined || options.tmux !== undefined ||
    !isArgvPromptScopeValid(prompt, options)
  )) {
    rejectArgvPrompt()
    return
  }
  if ((options.toolActivityVersion !== undefined || countToolActivityOptions(process.argv.slice(2)) > 0) && (
    !options.print || options.initOnly || options.worktree !== undefined || options.tmux !== undefined ||
    !isToolActivityScopeValid(prompt, options)
  )) {
    rejectToolActivity()
    return
  }
  // ── C9-2（0.1.79 W-C）：--restricted fold + bypass 拒门（须在 runCliSetup
  //    前——setup 读 settings 级联即受 restricted 剥源约束）。headless 面
  //    dangerouslySkipPermissions 在 options 上而 runCliSetup 只收
  //    allowDangerouslySkipPermissions，故此层直查 options 全量三面
  //    （permissionMode / allow* / dangerously*）。env-only 车道（ATLAS_RESTRICTED）
  //    的 bypass 拒归 setup.ts 双门兜底。──
  if (options.restricted === true) {
    setRestrictedMode(true)
    const bypassErr = restrictedBypassError({
      permissionMode: options.permissionMode as string | undefined,
      allowDangerouslySkipPermissions:
        options.allowDangerouslySkipPermissions === true,
      dangerouslySkipPermissions: options.dangerouslySkipPermissions === true,
    })
    if (bypassErr) {
      process.stderr.write(`Error: ${bypassErr}\n`)
      process.exit(1)
    }
  }
  if (options.webReviewRequest !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined || options.tmux !== undefined
  )) {
    process.stderr.write('Error: --web-review-request requires --print in the existing working directory.\n')
    process.exit(2)
  }
  if (options.resumeSessionAt !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined ||
    options.tmux !== undefined || options.sessionPersistence === false
  )) {
    process.stderr.write('Error: history_node_fork:invalid_options\n')
    process.exit(2)
  }
  if (options.turnSteerVersion !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined ||
    options.tmux !== undefined || options.inputFormat === 'stream-json'
  )) {
    process.stderr.write('Error: invalid_turn_steer_options\n')
    process.exit(2)
  }
  if (options.turnCancelRecordVersion !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined ||
    options.tmux !== undefined || options.inputFormat === 'stream-json'
  )) {
    process.stderr.write('Error: invalid_turn_cancel_options\n')
    process.exit(2)
  }
  if (options.turnTextDeltaVersion !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined ||
    options.tmux !== undefined || options.inputFormat === 'stream-json' ||
    !prompt?.trim()
  )) {
    process.stderr.write('Error: invalid_turn_text_delta_options\n')
    process.exit(2)
  }
  if (options.directAgentControlVersion !== undefined && (
    !options.print || options.initOnly || options.worktree !== undefined ||
    options.tmux !== undefined || options.inputFormat === 'stream-json' ||
    !prompt?.trim()
  )) {
    process.stderr.write('Error: invalid_direct_agent_control_options\n')
    process.exit(2)
  }
  if (options.agentApprovalPreviewVersion !== undefined && (
    options.directAgentControlVersion !== '1' || options.approvalChannel !== 'stream-json'
  )) {
    process.stderr.write('Error: invalid_agent_approval_preview_options\n')
    process.exit(2)
  }
  if (options.initOnly) {
    // --init-only（S-C4 回填，S-C2 前向接缝核销）：跑 setup 面后退出（旧
    // main.tsx「Run Setup and SessionStart hooks, then exit」语义，不进
    // query 环）。options 映射 = setup.ts CliSetupOptions（worktreePRNumber
    // 无选项面恒 undefined，setup.ts 头注登记）。
    await runCliSetup({
      permissionMode: options.permissionMode as string | undefined,
      allowDangerouslySkipPermissions:
        options.allowDangerouslySkipPermissions === true,
      worktreeEnabled: options.worktree !== undefined,
      worktreeName:
        typeof options.worktree === 'string' ? options.worktree : undefined,
      tmuxEnabled: options.tmux !== undefined,
      customSessionId: options.sessionId as string | undefined,
      messagingSocketPath: options.messagingSocketPath as string | undefined,
      bare: options.bare === true,
    })
    return
  } else if (options.print) {
    // S-C5 修波（S2 HIGH 安全门回归核销）：-p 支 setup 接线。旧 main.tsx
    // L1599 setup() 全模式前置（含 -p；L2168 print 支在 setup 之后），新仓
    // commit 6 遗漏此调用 → root/sudo 安全门（bypassPermissions/skip-
    // permissions ∧ root → exit 1）+ cwd/worktree 状态初始化在 -p 面被绕过
    // （安全回归 + setup.ts:6 头注「-p 支 commit 6 接线」不实声明）。本修波
    // 补接 runCliSetup（options 映射同 --init-only 支；旧 setup 前置序）。
    await runCliSetup({
      permissionMode: options.permissionMode as string | undefined,
      allowDangerouslySkipPermissions:
        options.allowDangerouslySkipPermissions === true,
      worktreeEnabled: options.worktree !== undefined,
      worktreeName:
        typeof options.worktree === 'string' ? options.worktree : undefined,
      tmuxEnabled: options.tmux !== undefined,
      customSessionId: options.sessionId as string | undefined,
      messagingSocketPath: options.messagingSocketPath as string | undefined,
      bare: options.bare === true,
    })
    // --no-session-persistence（commander --no- 负位选项：present 时
    // options.sessionPersistence === false，缺省 undefined）→ bootstrap ⑥ 族
    // 持久化 kill-switch（S-C4；旧仓 main.tsx 调用点同语义，--print 面生效；
    // 消费点 = engine/session project.ts shouldSkipPersistence 回填支）。
    if (options.sessionPersistence === false) {
      setSessionPersistenceDisabled(true)
    }
    // S-C4 commit 6：-p/--print → runHeadless 真接线（S-C3 前向接缝核销；
    // 旧 main.tsx L1543 getInputPrompt + L2402 runHeadless import + L2405
    // 选项块 → 新 buildHeadlessOptions 契约映射）
    const inputFormat = (options.inputFormat ?? 'text') as
      | 'text'
      | 'stream-json'
    const outputFormat = options.outputFormat as HeadlessOptions['outputFormat']
    // 旧 main.tsx L1500-1535 格式兼容校验支（S-C4 回填；commander choices
    // 已保值域，仅保留跨字段约束 3 支——旧「非法 input format」支消解于
    // choices 面）
    if (inputFormat === 'stream-json' && outputFormat !== 'stream-json') {
      // S4 订正：旧 main.tsx L1507 逐字「requires output-format=stream-json」
      //（output-format 前无 --；commit 6 误带 --，本修波订正保真）。
      process.stderr.write(
        'Error: --input-format=stream-json requires output-format=stream-json.\n',
      )
      process.exit(1)
    }
    // W-opt 可信波 S1（C-3，#299）：--sdk-url 格式校验支随 flag 裁除（裁前传参必走
    // print.ts 运行支 throw 明示，裁后 commander unknown option 拒，拒绝等价零行为变化）
    if (
      options.replayUserMessages &&
      (inputFormat !== 'stream-json' || outputFormat !== 'stream-json')
    ) {
      process.stderr.write(
        'Error: --replay-user-messages requires both --input-format=stream-json and --output-format=stream-json.\n',
      )
      process.exit(1)
    }
    // 0.1.129 C1-g 补注册（呈批书 §1，先于落码落档 @adb4b497）：--approval-channel
    // 启动期 fail-closed 双校验——① 仅支持 --output-format stream-json 组合
    //（text 输出写 JSON 行污染 stdout）；② 与 --input-format stream-json 互斥
    //（stdin 决策行读取面与 structuredIO.input 持续消费冲突）。
    if (options.approvalChannel) {
      if (outputFormat !== 'stream-json') {
        process.stderr.write(
          'Error: --approval-channel requires --output-format=stream-json.\n',
        )
        process.exit(1)
      }
      if (inputFormat === 'stream-json') {
        process.stderr.write(
          'Error: --approval-channel is mutually exclusive with --input-format=stream-json.\n',
        )
        process.exit(1)
      }
    }
    // W-P40-1 首卡 AC-06：--ask-channel 启动期 fail-closed 校验（C1-g 同型
    // 镜像）——① 仅 stream-json 输出组合；② 与 stream-json 输入互斥（stdin
    // 答案行读取面与 structuredIO.input 持续消费冲突）。
    if (options.askChannel) {
      if (outputFormat !== 'stream-json') {
        process.stderr.write(
          'Error: --ask-channel requires --output-format=stream-json.\n',
        )
        process.exit(1)
      }
      if (inputFormat === 'stream-json') {
        process.stderr.write(
          'Error: --ask-channel is mutually exclusive with --input-format=stream-json.\n',
        )
        process.exit(1)
      }
    }
    // 惰性接线（handler 族同型）：dispatch.getInputPrompt（stdin 3s peek
    // 面）+ print.runHeadless（S-C3 headless 本体；await = 自然退出码面，
    // 旧 void fire-and-forget delta 登记——新仓 main action 返回后自然退出）
    const { getInputPrompt } = await import('./dispatch')
    const { runHeadless } = await import('./print')
    const inputPrompt = options.turnSteerVersion !== undefined || options.turnCancelRecordVersion !== undefined ||
      options.turnTextDeltaVersion !== undefined || options.directAgentControlVersion !== undefined ||
      options.toolActivityVersion !== undefined ||
      options.argvPromptVersion !== undefined || options.webUserMessageId !== undefined
      ? prompt ?? ''
      : await getInputPrompt(prompt ?? '', inputFormat, Boolean(options.approvalChannel || options.askChannel))
    await runHeadless(inputPrompt, buildHeadlessOptions(options))
    return
  } else {
    process.stderr.write(
      'atlascode 交互入口 = 壳波 #152 前向接缝（launchRepl 未落盘）\n',
    )
  }
  process.exit(1)
}

/**
 * 构造 commander program（option 面逐字 + 条件尾段 + 入域子命令子集）。
 * parse 时机由 runCli() 控制（print 模式跳过子命令注册后提前 parse）。
 */
export function buildProgram(): CommanderCommand {
  const program = new CommanderCommand()
    .configureHelp(createSortedHelpConfig())
    .enablePositionalOptions()

  // preAction hook（S-C2 最小 seam；裁登记见头注 preAction 段）：
  // 旧仓钩子体 = MDM/keychain 预取 + init() + process.title + sinks +
  // plugin-dir 接线 + migrations + 远程策略 + 设置同步，逐件裁/前向接缝。
  program.hook('preAction', async () => {
    if (!isEnvTruthy(process.env.ATLAS_DISABLE_TERMINAL_TITLE)) {
      process.title = 'atlascode'
    }
  })

  program
    .name('atlascode')
    .description(
      'AtlasCode - starts an interactive session by default, use -p/--print for non-interactive output',
    )
    .argument('[prompt]', 'Your prompt', String)
    // Subcommands inherit helpOption via commander's copyInheritedSettings —
    // setting it once here covers mcp, auto-mode and all other subcommands.
    .helpOption('-h, --help', 'Display help for command')
    .option(
      '-d, --debug [filter]',
      'Enable debug mode with optional category filtering (e.g., "api,hooks" or "!1p,!file")',
      (_value: string | true) => {
        // If value is provided, it will be the filter string
        // If not provided but flag is present, value will be true
        // 实际消费面（user-e2e 1606 §7 项 6 N9-debug 收口，argv 扫描）：
        //  - headless 车道 = cli/debugSink（runHeadless initDebugSink 接线）
        //  - TUI 车道 = tui/utils/debug.ts（直读 process.argv，原样生效）
        return true
      },
    )
    .addOption(
      new Option('--debug-to-stderr', 'Enable debug mode (to stderr)')
        .argParser(Boolean)
        .hideHelp(),
    )
    .option(
      '--debug-file <path>',
      'Write debug logs to a specific file path (implicitly enables debug mode)',
      String,
    )
    .option('--verbose', 'Override verbose mode setting from config', () => true)
    .option(
      '-p, --print',
      'Print response and exit (useful for pipes). Note: The workspace trust dialog is skipped when AtlasCode is run with the -p mode. Only use this flag in directories you trust.',
      () => true,
    )
    .option(
      // delta 登记：裁 keychain 句 + 3P providers 句（头注 delta 段）
      '--bare',
      'Minimal mode: skip hooks, LSP, plugin sync, attribution, auto-memory, background prefetches, keychain reads, and ATLAS.md auto-discovery. Sets ATLAS_SIMPLE=1. Auth is strictly OPENAI_API_KEY or apiKeyHelper via --settings. Skills still resolve via /skill-name. Explicitly provide context via: --system-prompt[-file], --append-system-prompt[-file], --add-dir (ATLAS.md dirs), --mcp-config, --settings, --agents, --plugin-dir.',
      () => true,
    )
    .addOption(
      new Option('--init', 'Run Setup hooks with init trigger, then continue')
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--init-only',
        'Run Setup and SessionStart:startup hooks, then exit',
      ).hideHelp(),
    )
    .addOption(
      new Option(
        '--maintenance',
        'Run Setup hooks with maintenance trigger, then continue',
      ).hideHelp(),
    )
    .addOption(
      new Option(
        '--output-format <format>',
        'Output format (only works with --print): "text" (default), "json" (single result), or "stream-json" (realtime streaming)',
      ).choices(['text', 'json', 'stream-json']),
    )
    .addOption(
      new Option(
        '--json-schema <schema>',
        'JSON Schema for structured output validation. ' +
          'Example: {"type":"object","properties":{"name":{"type":"string"}},"required":["name"]}',
      ).argParser(String),
    )
    .option(
      '--include-hook-events',
      'Include all hook lifecycle events in the output stream (only works with --output-format=stream-json)',
      () => true,
    )
    .option(
      '--include-partial-messages',
      'Include partial message chunks as they arrive (only works with --print and --output-format=stream-json)',
      () => true,
    )
    .addOption(
      new Option(
        '--input-format <format>',
        'Input format (only works with --print): "text" (default), or "stream-json" (realtime streaming input)',
      ).choices(['text', 'stream-json']),
    )
    .option(
      '--mcp-debug',
      '[DEPRECATED. Use --debug instead] Enable MCP debug mode (shows MCP server errors)',
      () => true,
    )
    .option(
      '--dangerously-skip-permissions',
      'Bypass all permission checks. Recommended only for sandboxes with no internet access.',
      () => true,
    )
    .option(
      '--allow-dangerously-skip-permissions',
      'Enable bypassing all permission checks as an option, without it being enabled by default. Recommended only for sandboxes with no internet access.',
      () => true,
    )
    .addOption(
      new Option(
        '--thinking <mode>',
        'Thinking mode: enabled (equivalent to adaptive), disabled',
      )
        .choices(['enabled', 'adaptive', 'disabled'])
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--max-thinking-tokens <tokens>',
        '[DEPRECATED. Use --thinking instead for newer models] Maximum number of thinking tokens (only works with --print)',
      )
        .argParser(Number)
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--max-turns <turns>',
        'Maximum number of agentic turns in non-interactive mode. This will early exit the conversation after the specified number of turns. (only works with --print)',
      )
        .argParser(Number)
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--task-budget <tokens>',
        'API-side task budget in tokens (output_config.task_budget)',
      )
        .argParser(value => {
          const tokens = Number(value)
          if (isNaN(tokens) || tokens <= 0 || !Number.isInteger(tokens)) {
            throw new Error('--task-budget must be a positive integer')
          }
          return tokens
        })
        .hideHelp(),
    )
    .option(
      '--replay-user-messages',
      'Re-emit user messages from stdin back on stdout for acknowledgment (only works with --input-format=stream-json and --output-format=stream-json)',
      () => true,
    )
    // W-MODELCFG-1（0.1.148 候）：执行元数据 opt-in（AtlasWeb contract v1）。
    // 版本 ≠1 或缺 stream-json = 启动期 exit 2（print.ts runHeadless 校验段
    // fail before task）。flag 缺席 = 零行为变更。
    .option(
      '--model-metadata-version <version>',
      'Add modelMetadata to the terminal result (only works with --output-format=stream-json)',
      Number,
    )
    .option(
      '--task-snapshot-version <version>',
      'Emit task_snapshot events and enable Task tools (only works with --output-format=stream-json)',
      Number,
    )
    // W-CE2-1（契约卡 v1.1 @bc493cb9 §〇 argv 冻结）：--task-execution-* 五旗标
    // 同现同缺（部分在场 = runHeadless 启动期 usage 拒 exit 2）；uuid 形
    // fail-closed（案 A 钉）；stream-json 强制。flag 缺席 = 零行为变更。
    .option(
      '--task-execution-version <version>',
      'Bind a task execution at launch (claim via CAS; only works with --output-format=stream-json)',
      Number,
    )
    .option('--web-review-request <json>', 'Bind a versioned file review to a single text stream-json run')
    .option('--task-execution-id <uuid>', 'Execution id (uuid, host-generated)', String)
    .option('--task-execution-task-id <id>', 'Task id to bind (project column)')
    .option(
      '--task-execution-expected-revision <n>',
      'CAS expected revision for the binding claim',
      Number,
    )
    .option('--task-execution-turn-id <uuid>', 'Turn id (uuid, host-generated, echoed verbatim)', String)
    // W46-CR CR0（工单 v1.0 @b2114fb0 §1）：--run-events-version 1 opt-in
    //（run_event 事件发射；要求 stream-json，默认关闭——旧消费者流上零新行，
    // CR-08 兼容面。版本/stream-json 校验在 runHeadless 启动期 fail-fast）。
    .option(
      '--run-events-version <version>',
      'Emit run_event lifecycle events for in-process background tasks (only works with --output-format=stream-json)',
      Number,
    )
    .addOption(
      new Option('--enable-auth-status', 'Enable auth status messages in SDK mode')
        .default(false)
        .hideHelp(),
    )
    .option(
      '--allowedTools, --allowed-tools <tools...>',
      'Comma or space-separated list of tool names to allow (e.g. "Bash(git:*) Edit")',
    )
    .option(
      '--tools <tools...>',
      'Specify the list of available tools from the built-in set. Use "" to disable all tools, "default" to use all tools, or specify tool names (e.g. "Bash,Edit,Read").',
    )
    .option(
      '--disallowedTools, --disallowed-tools <tools...>',
      'Comma or space-separated list of tool names to deny (e.g. "Bash(git:*) Edit")',
    )
    // C9-2（0.1.79 W-C，CC 2.1.248 对齐）：--restricted 受限模式（env 等价
    // ATLAS_RESTRICTED）——剥命令运行类工具 + WebFetch + Agent、拒
    // bypassPermissions/--dangerously-skip-permissions、忽略 user/project/local
    // settings（安全收紧向）。真值 fold = setRestrictedMode（engine/config
    // restrictedMode 叶模块单一事实源）。
    .option(
      '--restricted',
      'Run in restricted mode: strips command-execution tools (Bash/PowerShell), WebFetch, and Agent; rejects bypassPermissions and --dangerously-skip-permissions; ignores user/project/local settings (env: ATLAS_RESTRICTED)',
    )
    .option(
      '--mcp-config <configs...>',
      'Load MCP servers from JSON files or strings (space-separated)',
    )
    .addOption(
      new Option(
        '--permission-prompt-tool <tool>',
        'MCP tool to use for permission prompts (only works with --print)',
      )
        .argParser(String)
        .hideHelp(),
    )
    .addOption(
      // 0.1.129 C1-a（呈批书 §1，批复 @af5684e9）：-p 审批通道 opt-in flag。
      // stream-json = stdout approval_request + stdin 决策行（禁复用 SDK
      // control_request 面）；flag 缺席 = 零行为变更。互斥/组合校验在
      // -p action 内（C1-g 补注册：仅 --output-format stream-json 组合 +
      // --input-format stream-json 互斥）。
      new Option(
        '--approval-channel <channel>',
        'Structured approval channel for -p (stream-json: approval_request on stdout, approval_response on stdin)',
      )
        .choices(['stream-json'])
        .hideHelp(),
    )
    .addOption(new Option('--web-turn-id <value>').hideHelp())
    .addOption(new Option('--web-run-id <value>').hideHelp())
    .addOption(new Option('--ask-diagnostic-version <value>').hideHelp())
    .addOption(new Option('--ask-end-version <value>').hideHelp())
    .addOption(new Option('--ask-consumed-version <value>').hideHelp())
    .addOption(new Option('--turn-record-version <value>').hideHelp())
    .addOption(new Option('--tool-activity-version <value>').hideHelp())
    .addOption(new Option(turnActivityHistoryOption + ' <value>').hideHelp())
    .addOption(new Option('--argv-prompt-version <value>').hideHelp())
    .addOption(new Option(`${webUserMessageOption} <uuid>`).hideHelp())
    .addOption(new Option('--turn-cancel-record-version <value>').hideHelp())
    .addOption(new Option('--turn-steer-version <value>').hideHelp())
    .addOption(new Option('--turn-text-delta-version <value>').hideHelp())
    .addOption(new Option('--direct-agent-control-version <value>').hideHelp())
    .addOption(new Option('--agent-approval-preview-version <value>').hideHelp())
    .addOption(
      new Option(
        '--ask-channel <channel>',
        'Structured ask channel for -p (stream-json: ask_user_request on stdout, ask_user_response on stdin)',
      )
        .choices(['stream-json'])
        .hideHelp(),
    )
    .addOption(
      new Option('--system-prompt <prompt>', 'System prompt to use for the session')
        .argParser(String),
    )
    .addOption(
      new Option(
        '--system-prompt-file <file>',
        'Read system prompt from a file',
      )
        .argParser(String)
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--append-system-prompt <prompt>',
        'Append a system prompt to the default system prompt',
      ).argParser(String),
    )
    .addOption(
      new Option(
        '--append-system-prompt-file <file>',
        'Read system prompt from a file and append to the default system prompt',
      )
        .argParser(String)
        .hideHelp(),
    )
    .addOption(
      new Option('--permission-mode <mode>', 'Permission mode to use for the session')
        .argParser(String)
        // W-APPROVALRULES-1 W2（0.1.156 候）：headless 可识别模式与当前可
        // 用模式分开（SDD §1）——CLI 接受面加 'auto'（可用性归 W1a
        // resolvePermissions 运行时判定，headless Auto fail-closed 见
        // print.ts；TUI/settings/SDK 面 PERMISSION_MODES 五值集零触碰）。
        .choices([...PERMISSION_MODES, 'auto']),
    )
    .addOption(
      // 0.1.59 C9-3（CC 2.1.259）：--permission-prompts none = 无人值守，ask
      // 全自动 deny（折入 dontAsk mode，零新决策代码）。缺省 = 零变更。
      new Option(
        '--permission-prompts <mode>',
        "Permission prompt policy; 'none' auto-denies prompts that would otherwise ask",
      )
        .argParser(String)
        .choices(['none']),
    )
    .option(
      '-c, --continue',
      'Continue the most recent conversation in the current directory',
      () => true,
    )
    .option(
      '-r, --resume [value]',
      'Resume a conversation by session ID, or open interactive picker with optional search term',
      value => value || true,
    )
    .option(
      '--fork-session',
      'When resuming, create a new session ID instead of reusing the original (use with --resume or --continue)',
      () => true,
    )
    .addOption(
      new Option(
        '--prefill <text>',
        'Pre-fill the prompt input with text without submitting it',
      ).hideHelp(),
    )
    .addOption(
      new Option(
        '--deep-link-origin',
        'Signal that this session was launched from a deep link',
      ).hideHelp(),
    )
    .addOption(
      new Option(
        '--deep-link-repo <slug>',
        'Repo slug the deep link ?repo= parameter resolved to the current cwd',
      ).hideHelp(),
    )
    .addOption(
      new Option(
        '--deep-link-last-fetch <ms>',
        'FETCH_HEAD mtime in epoch ms, precomputed by the deep link trampoline',
      )
        .argParser(v => {
          const n = Number(v)
          return Number.isFinite(n) ? n : undefined
        })
        .hideHelp(),
    )
    .option(
      '--from-pr [value]',
      'Resume a session linked to a PR by PR number/URL, or open interactive picker with optional search term',
      value => value || true,
    )
    .option(
      '--no-session-persistence',
      'Disable session persistence - sessions will not be saved to disk and cannot be resumed (only works with --print)',
    )
    .addOption(
      new Option(
        '--resume-session-at <message id>',
        'Fork through this assistant transcript UUID (requires --print, --resume, --fork-session and a new --session-id)',
      )
        .argParser(String)
        .hideHelp(),
    )
    .addOption(
      new Option(
        '--rewind-files <user-message-id>',
        'Restore files to state at the specified user message and exit (requires --resume)',
      ).hideHelp(),
    )
    .option(
      '--model <model>',
      "Model for the current session. Provide a role alias (e.g. 'small' or 'premium') or a provider/model reference (e.g. 'bailian/qwen38-27b').",
    )
    .addOption(
      new Option(
        '--effort <level>',
        'Effort level for the current session (low, medium, high, xhigh, max)',
      ).argParser((rawValue: string) => {
        const value = rawValue.toLowerCase()
        const allowed = ['low', 'medium', 'high', 'xhigh', 'max']
        if (!allowed.includes(value)) {
          throw new InvalidArgumentError(`It must be one of: ${allowed.join(', ')}`)
        }
        return value
      }),
    )
    .option(
      '--agent <agent>',
      "Agent for the current session. Overrides the 'agent' setting.",
    )
    .option(
      '--betas <betas...>',
      'Beta headers to include in API requests (API key users only)',
    )
    .option(
      '--fallback-model <model>',
      'Enable automatic fallback to specified model when default model is overloaded (only works with --print)',
    )
    .option(
      '--fallback-models <m...>',
      '0.1.59（CC 2.1.166）：回合级有序 fallback 表（≤3 ref，按序逐个一次性重试）——主模型可重试错误时钉下一 ref 为本回合 sessionModel 重跑（区别于单串 --fallback-model 的 in-request 池末位）。缺省 = 零变更（only works with --print)',
    )
    .addOption(
      new Option(
        '--workload <tag>',
        'Workload tag for billing-header attribution (cc_workload). Process-scoped; set by SDK daemon callers that spawn subprocesses for cron work. (only works with --print)',
      ).hideHelp(),
    )
    .option(
      '--settings <file-or-json>',
      'Path to a settings JSON file or a JSON string to load additional settings from',
    )
    .option('--add-dir <directories...>', 'Additional directories to allow tool access to')
    .option(
      '--ide',
      'Automatically connect to IDE on startup if exactly one valid IDE is available',
      () => true,
    )
    .option(
      '--strict-mcp-config',
      'Only use MCP servers from --mcp-config, ignoring all other MCP configurations',
      () => true,
    )
    .option(
      '--session-id <uuid>',
      'Use a specific session ID for the conversation (must be a valid UUID)',
    )
    .option(
      '-n, --name <name>',
      'Set a display name for this session (shown in /resume and terminal title)',
    )
    .option(
      '--agents <json>',
      "JSON object defining custom agents (e.g. '{\"reviewer\": {\"description\": \"Reviews code\", \"prompt\": \"You are a code reviewer\"}}')",
    )
    .option(
      '--setting-sources <sources>',
      'Comma-separated list of setting sources to load (user, project, local).',
    )
    // gh-33508: <paths...> (variadic) consumed everything until the next
    // --flag. `atlascode --plugin-dir /path mcp add --transport http` swallowed
    // `mcp` and `add` as paths, then choked on --transport as an unknown
    // top-level option. Single-value + collect accumulator means each
    // --plugin-dir takes exactly one arg; repeat the flag for multiple dirs.
    .option(
      '--plugin-dir <path>',
      'Load plugins from a directory for this session only (repeatable: --plugin-dir A --plugin-dir B)',
      (val: string, prev: string[]) => [...prev, val],
      [] as string[],
    )
    .option('--disable-slash-commands', 'Disable all skills', () => true)
    .option('--chrome', 'Enable AtlasCode in Chrome integration')
    .option('--no-chrome', 'Disable AtlasCode in Chrome integration')
    .option(
      '--file <specs...>',
      'File resources to download at startup. Format: file_id:relative_path (e.g., --file file_abc:doc.txt file_def:img.png)',
    )
    .action(mainActionSeam)
    .version(
      `${resolveCliVersion()} (AtlasCode)`,
      '-v, --version',
      'Output the version number',
    )

  // Worktree flags
  program.option(
    '-w, --worktree [name]',
    'Create a new git worktree for this session (optionally specify a name)',
  )
  program.option(
    '--tmux',
    'Create a tmux session for the worktree (requires --worktree). Uses iTerm2 native panes when available; use --tmux=classic for traditional tmux.',
  )
  // 裁登记：--advisor（canUserConfigureAdvisor advisor 面域外，不随迁）
  if (feature('TRANSCRIPT_CLASSIFIER')) {
    program.addOption(
      new Option('--enable-auto-mode', 'Opt in to auto mode').hideHelp(),
    )
  }
  // delta 登记：旧 feature('UDS_INBOX') 门 → 新仓 remote 域 isUdsInboxEnabled()
  if (isUdsInboxEnabled()) {
    program.addOption(
      new Option(
        '--messaging-socket-path <path>',
        'Unix domain socket path for the UDS messaging server (defaults to a tmp path)',
      ),
    )
  }

  // Teammate identity options (set by leader when spawning tmux teammates)
  // These replace the ATLAS_* environment variables
  program.addOption(
    new Option('--agent-id <id>', 'Teammate agent ID').hideHelp(),
  )
  program.addOption(
    new Option('--agent-name <name>', 'Teammate display name').hideHelp(),
  )
  program.addOption(
    new Option('--team-name <name>', 'Team name for swarm coordination').hideHelp(),
  )
  program.addOption(
    new Option('--agent-color <color>', 'Teammate UI color').hideHelp(),
  )
  program.addOption(
    new Option('--plan-mode-required', 'Require plan mode before implementation')
      .hideHelp(),
  )
  program.addOption(
    new Option(
      '--parent-session-id <id>',
      'Parent session ID for analytics correlation',
    ).hideHelp(),
  )
  program.addOption(
    new Option(
      '--teammate-mode <mode>',
      'How to spawn teammates: "tmux", "in-process", or "auto"',
    )
      .choices(['auto', 'tmux', 'in-process'])
      .hideHelp(),
  )
  program.addOption(
    new Option('--agent-type <type>', 'Custom agent type for this teammate').hideHelp(),
  )

  // 裁登记：--teleport / --remote / --remote-control·--rc（remote 族波 / BRIDGE_MODE 桥面
  // 前向缝登记（§8.74.28 ⑭，#200））+ --sdk-url（W-opt 可信波 S1 C-3，#299：注册 + 消费 +
  // HeadlessOptions 字段全裁，裁后 = commander unknown option 拒，拒绝等价零行为变化）不随迁
  if (feature('HARD_FAIL')) {
    program.addOption(
      new Option(
        '--hard-fail',
        'Crash on logError calls instead of silently logging',
      ).hideHelp(),
    )
  }

  return program
}

/**
 * 入域子命令子集注册（mcp 族 + auto-mode 族；裁登记见头注）。导出 = 测试面
 * （seam 接线断言需 buildProgram + 本注册组合，不经 runCli 的 process.argv
 * 解析支）。
 */
export function registerInDomainSubcommands(program: CommanderCommand): void {
  // W-MODELCFG-1（0.1.148 候）：`models resolve`（AtlasWeb contract v1 读查询；
  // binMain 已对 argv[0]==='models' && argv[1]==='resolve' 早拦截（零 bootstrap
  // 副作用），本注册 = 直达 runCli 的承接路径 + `atlas models --help` 显文）。
  // handler 惰性加载（对齐 update/mcp 族模式）。
  const models = program
    .command('models')
    .description('Query the effective model configuration (read-only)')
  models
    .command('resolve')
    .description(
      'Resolve the effective model configuration as contract v1 JSON (for AtlasWeb)',
    )
    .option('--json', 'Emit contract v1 JSON (required)', () => true)
    .option('--schema-version <version>', 'Contract schema version (must be 1)', String)
    .option('--ref <model-ref>', 'Resolve an explicit model reference', String)
    .action(async (options: { json?: boolean; schemaVersion?: string; ref?: string }) => {
      const { runModelsResolve } = await import('./handlers/modelsResolve')
      runModelsResolve(options)
    })

  // atlascode update（R0 发布工具链 #177：远端升级车道；tag/release 归 W5）
  // 双通道（§8.74.23）：git 安装根 → pull+install+build；npm 全局安装 →
  // install -g <pkg>@latest。--check 仅报版本不拉取（H6 前向接缝核销）。
  program
    .command('update')
    .description(
      'Update AtlasCode in place (git: pull+bun+build / npm: install -g @latest)',
    )
    .option('--check', 'Only check for a newer version (no install), then exit')
    .action(async (options: { check?: boolean }) => {
      // 惰性加载（对齐 mcp handler 模式：仅命令执行时 import）
      const { updateHandler } = await import('./handlers/update')
      await updateHandler({ checkOnly: options.check === true })
    })

  // atlascode mcp
  const mcp = program
    .command('mcp')
    .description('Configure and manage MCP servers')
    .configureHelp(createSortedHelpConfig())
    .enablePositionalOptions()

  mcp
    .command('serve')
    .description('Start the AtlasCode MCP server')
    .option('-d, --debug', 'Enable debug mode', () => true)
    .option('--verbose', 'Override verbose mode setting from config', () => true)
    .action(async (options: McpServeOptions) => {
      // 惰性加载面保真（旧头注：dynamically imported only when the command
      // runs）
      const { mcpServeHandler } = await import('./handlers/mcp')
      await mcpServeHandler(options)
    })

  // 旧仓 commands/mcp/addCommand.ts 选项面逐字随迁（--xaa 裁：isXaaEnabled XAA
  // 面域外，登记）；handler = S-C4 handlers/mcp.ts
  mcp
    .command('add <name> <commandOrUrl> [args...]')
    .description(
      'Add an MCP server to AtlasCode.\n\n' +
        'Examples:\n' +
        '  # Add HTTP server:\n' +
        '  atlascode mcp add --transport http sentry https://mcp.sentry.dev/mcp\n\n' +
        '  # Add HTTP server with headers:\n' +
        '  atlascode mcp add --transport http corridor https://app.corridor.dev/api/mcp --header "Authorization: Bearer ..."\n\n' +
        '  # Add stdio server with environment variables:\n' +
        '  atlascode mcp add -e API_KEY=xxx my-server -- npx my-mcp-server\n\n' +
        '  # Add stdio server with subprocess flags:\n' +
        '  atlascode mcp add my-server -- my-command --some-flag arg1',
    )
    .option(
      '-s, --scope <scope>',
      'Configuration scope (local, user, or project)',
      'local',
    )
    .option(
      '-t, --transport <transport>',
      'Transport type (stdio, sse, http). Defaults to stdio if not specified.',
    )
    .option('-e, --env <env...>', 'Set environment variables (e.g. -e KEY=value)')
    .option(
      '-H, --header <header...>',
      'Set WebSocket headers (e.g. -H "X-Api-Key: abc123" -H "X-Custom: value")',
    )
    .option('--client-id <clientId>', 'OAuth client ID for HTTP/SSE servers')
    .option(
      '--client-secret',
      'Prompt for OAuth client secret (or set MCP_CLIENT_SECRET env var)',
    )
    .option(
      '--callback-port <port>',
      'Fixed port for OAuth callback (for servers requiring pre-registered redirect URIs)',
    )
    .helpOption('-h, --help', 'Display help for command')
    .action(
      async (
        name: string,
        commandOrUrl: string,
        args: string[] | undefined,
        options: McpAddOptions,
      ) => {
        const { mcpAddHandler } = await import('./handlers/mcp')
        await mcpAddHandler(name, commandOrUrl, args ?? [], options)
      },
    )

  mcp
    .command('remove <name>')
    .description(
      'Remove an MCP server',
    )
    .option(
      '-s, --scope <scope>',
      'Configuration scope (local, user, or project) - if not specified, removes from whichever scope it exists in',
    )
    .action(async (name: string, options: McpRemoveOptions) => {
      const { mcpRemoveHandler } = await import('./handlers/mcp')
      await mcpRemoveHandler(name, options)
    })

  mcp
    .command('list')
    .description(
      'List configured MCP servers. Note: The workspace trust dialog is skipped and stdio servers from .mcp.json are spawned for health checks. Only use this command in directories you trust.',
    )
    .action(async () => {
      const { mcpListHandler } = await import('./handlers/mcp')
      await mcpListHandler()
    })

  mcp
    .command('get <name>')
    .description(
      'Get details about an MCP server. Note: The workspace trust dialog is skipped and stdio servers from .mcp.json are spawned for health checks. Only use this command in directories you trust.',
    )
    .action(async (name: string) => {
      const { mcpGetHandler } = await import('./handlers/mcp')
      await mcpGetHandler(name)
    })

  mcp
    .command('add-json <name> <json>')
    .description('Add an MCP server (stdio or SSE) with a JSON string')
    .option(
      '-s, --scope <scope>',
      'Configuration scope (local, user, or project)',
      'local',
    )
    .option(
      '--client-secret',
      'Prompt for OAuth client secret (or set MCP_CLIENT_SECRET env var)',
    )
    .action(
      async (name: string, json: string, options: McpAddJsonOptions) => {
        const { mcpAddJsonHandler } = await import('./handlers/mcp')
        await mcpAddJsonHandler(name, json, options)
      },
    )

  // 裁登记：mcp reset-project-choices（.mcp.json 项目批准面 = 信任对话框面，
  // 壳波随迁）/ mcp add-from-claude-desktop（无 Desktop 面）/ mcp xaa-idp
  // （XAA 面域外）

  // Auto mode 子族（feature TRANSCRIPT_CLASSIFIER 门保留 ON_BY_DEFAULT；
  // 旧 getAutoModeEnabledStateIfCached 缓存态短路支裁登记见头注 delta 段；
  // handler = S-C4 handlers/autoMode.ts，消费 permissions autoMode 面）
  if (feature('TRANSCRIPT_CLASSIFIER')) {
    const autoModeCmd = program
      .command('auto-mode')
      .description('Inspect auto mode classifier configuration')
    autoModeCmd
      .command('defaults')
      .description(
        'Print the default auto mode environment, allow, and deny rules as JSON',
      )
      .action(async () => {
        // 惰性加载面保真（同 mcp 族：handler 模块按子命令动态 import）
        const { autoModeDefaultsHandler } = await import('./handlers/autoMode')
        autoModeDefaultsHandler()
      })
    autoModeCmd
      .command('config')
      .description(
        'Print the effective auto mode config as JSON: your settings where set, defaults otherwise',
      )
      .action(async () => {
        const { autoModeConfigHandler } = await import('./handlers/autoMode')
        autoModeConfigHandler()
      })
    autoModeCmd
      .command('critique')
      .description('Get AI feedback on your custom auto mode rules')
      .option('--model <model>', 'Override which model is used')
      .action(async (options: AutoModeCritiqueOptions) => {
        const { autoModeCritiqueHandler } = await import('./handlers/autoMode')
        await autoModeCritiqueHandler(options)
      })
  }
}

/**
 * CLI 主面入口（旧仓 run() 同型）：构造 program → print 模式跳过子命令注册
 * （commander 把 prompt 路由给默认 action；子命令注册路径旧仓实测 ~65ms）→
 * 全量 parse。
 */
export async function runCli(): Promise<CommanderCommand> {
  const program = buildProgram()
  const args = process.argv.slice(2)
  const argvPromptRequested = countArgvPromptOptions(args) > 0
  const toolActivityRequested = countToolActivityOptions(args) > 0
  const activityHistoryRequested = countTurnActivityHistoryOptions(args) > 0
  const webUserMessageRequested = countWebUserMessageOptions(args) > 0
  if (argvPromptRequested || toolActivityRequested || activityHistoryRequested || webUserMessageRequested) {
    // Versioned single-prompt launches have no subcommands, even if a value resembles a deep link.
    program.allowExcessArguments(false)
    program.exitOverride()
    try {
      await program.parseAsync(process.argv)
    } catch (error) {
      if (!(error instanceof CommanderError)) throw error
      if (activityHistoryRequested) rejectTurnActivityHistory()
      else if (webUserMessageRequested) rejectWebUserMessage()
      else if (argvPromptRequested) rejectArgvPrompt()
      else rejectToolActivity()
    }
    return program
  }

  // -p/--print mode: skip subcommand registration（旧仓注释逐字保真：
  // cc:// URLs 由 main() 预解析块改写（新仓该块域外裁登记），argv 检查安全）
  const isPrintMode =
    process.argv.includes('-p') || process.argv.includes('--print')
  const isCcUrl = process.argv.some(
    a => a.startsWith('cc://') || a.startsWith('cc+unix://'),
  )
  if (isPrintMode && !isCcUrl) {
    await program.parseAsync(process.argv)
    return program
  }

  registerInDomainSubcommands(program)
  await program.parseAsync(process.argv)
  return program
}

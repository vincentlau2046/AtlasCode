#!/usr/bin/env node
/* eslint-disable custom-rules/no-process-exit -- W4 全量 lint 复原（§8.74.21）：CLI/壳合法进程出口点（exit 分发层/关闭工具/对话框退出动作），登记延后（exit 助手收敛 W-opt 波再议） */
/**
 * bin 入口（package.json "atlascode" → dist/cli.js；build 根路径不变）— 薄壳。
 *
 * S-C2 落盘（S-C1 前向接缝核销）：dev 面嗅探（cli 域 dev.ts 5 flag）→ 命中
 * 走 dev 面；未命中交接主面（dispatch.main → parse.runCli commander 解析）。
 * 旧仓时序保真：debug 守卫（旧 main.tsx 顶层 L244）= 本壳首行，任何命令
 * 执行前生效。
 *
 * G-1（§8.74.31，#197）：TUI 启动支并入 bin——atlas / atlascode（无参）与
 * atlas code 起 TUI（懒闭包动态 import ui/main，launcher.ts 同款）。原 S-C1
 * 裁定「TUI 不经 bin」废止：三命令齐归 bin（package.json 增 atlascode）。
 * 基线移位登记：dist/cli.js 由 0 bytes 占位转真内容（四件套 build 项口径）。
 *
 * W3-3d G-α 修波（§8.74.16 G）：主面交接前组合根接线（getCoreDependencies
 * lazy 单例）。缺此步时 modelprovider EndpointConfigSource 窗口停默认空
 * stub（roles.ts emptyEndpointConfigSource）→ role 池恒空 → "No models
 * configured for role ... (empty pool)" 假阴性（~/.atlas/settings.json 已配
 * modelRoles/providers 也读不到）——G-α 真跑首跑发现。组合根 ①-⑨ 全步覆盖
 * executor port / hooks bootstrap（runHooks fail-fast 面）/ permissions /
 * sandbox access / settings 面（旧仓语义 = headless 在完全接线进程内运行；
 * 交互 TUI 支经 tui/factory 同款装配，本支 = atlascode/compose 消费面）。
 * 落位壳入口（atlascode 域）而非 cli 公共域分派：cli allow 面不含
 * atlascode（公共层不反向依赖壳，eslint boundaries/element-types 硬约束）。
 * dev 面（--tools/--skills/--check/--e2e/--auth-help）暂不接线：现 5 flag
 * 均无模型车道消费（--e2e = Ascend mock 探针非 gateway 面）；dev 面将来
 * 若消费模型车道，随该切片在此扩接线（残留守登记）。
 */
import {
  countArgvPromptOptions,
  countToolActivityOptions,
  countTurnActivityHistoryOptions,
  countWebUserMessageOptions,
  enforceNoDebugGuard,
  hasDevFlag,
  main,
  registerGlobalCrashBackstop,
  rejectArgvPrompt,
  rejectToolActivity,
  rejectTurnActivityHistory,
  rejectWebUserMessage,
  runDevCli,
} from '../cli'
import { getCoreDependencies } from './compose'
import { mountDomains } from './mount'

async function binMain(): Promise<void> {
  enforceNoDebugGuard()
  const argv = process.argv.slice(2)
  const activityOptions = countToolActivityOptions(argv)
  const activityHistoryOptions = countTurnActivityHistoryOptions(argv)
  const argvPromptOptions = countArgvPromptOptions(argv)
  const webUserMessageOptions = countWebUserMessageOptions(argv)
  if (activityOptions > 0 || activityHistoryOptions > 0 || argvPromptOptions > 0 || webUserMessageOptions > 0) {
    const endOfOptions = argv.indexOf('--')
    const flags = endOfOptions < 0 ? argv : argv.slice(0, endOfOptions)
    const invalidShape = (!flags.includes('-p') && !flags.includes('--print')) ||
      flags[0] === 'code' || hasDevFlag(flags) ||
      flags.some(flag => ['-h', '--help', '-v', '--version'].includes(flag))
    if (activityOptions > 0 && (activityOptions !== 1 || invalidShape)) {
      rejectToolActivity()
      return
    }
    if (activityHistoryOptions > 0 && (activityHistoryOptions !== 1 || invalidShape)) {
      rejectTurnActivityHistory()
      return
    }
    if (argvPromptOptions > 0 && (argvPromptOptions !== 1 || invalidShape)) {
      rejectArgvPrompt()
      return
    }
    if (webUserMessageOptions > 0 && (webUserMessageOptions !== 1 || invalidShape)) {
      rejectWebUserMessage()
      return
    }
  }
  // M3-S5：挂载 ascend 域包（先于组合根 + agent loop；getDomainMount() 消费面
  // 在 loopDeps 读 ascendTools / compose 读 skills+prompt+executor）
  mountDomains()
  if (activityOptions > 0 || activityHistoryOptions > 0 ||
      argvPromptOptions > 0 || webUserMessageOptions > 0) {
    await runHeadlessEntrypoint()
    return
  }
  if (argv[0] === 'reviews' && argv[1] === 'capabilities') {
    if (argv.length !== 3 || argv[1] !== 'capabilities' || argv[2] !== '--json') {
      process.stderr.write('Usage: atlas reviews capabilities --json\n')
      process.exitCode = 2
      return
    }
    process.stdout.write('{"v":1,"review_receipt":1,"review_user_message_id":1}\n')
    return
  }
  if (argv[0] === 'sessions' && argv[1] === 'capabilities') {
    if (argv.length !== 3 || argv[2] !== '--json') {
      process.stderr.write('Usage: atlas sessions capabilities --json\n')
      process.exitCode = 2
      return
    }
    process.stdout.write('{"v":1,"history_node_fork":1}\n')
    return
  }
  if (argv[0] === 'turns' && ['get', 'capabilities', 'activity'].includes(argv[1] ?? '')) {
    const { queryTurns } = await import('../cli/webTurn')
    try {
      process.stdout.write(JSON.stringify(await queryTurns(argv.slice(1))) + '\n')
    } catch {
      process.stderr.write('invalid_turn_query\n')
      process.exitCode = 2
    }
    return
  }
  if (hasDevFlag(argv)) {
    await runDevCli()
    return
  }
  // G-1（§8.74.31，#197）：交互 TUI 启动面——atlas / atlascode（无参）与
  // atlas code（子命令）起 TUI。TUI 支 = launcher.ts 同款懒闭包（动态 import
  // ui/main，执行期才触 tui 全闭包，headless 支零 TUI 重量）。`code` 子命令
  // 剥 token：TUI main 自读 process.argv（把剥后 positional 当初始 prompt）。
  // R4（P2）：leading-flag 交互形式（--dangerously-skip-permissions / -c / -r /
  // --version / --permission-mode 等）此前落 cli 公共域 main() → parse.ts 交互支
  // 前向缝（launchRepl 未落盘）exit 1 死胡同（`code` 子命令形可用、flag 形死）。
  // TUI main()（src/tui/main.tsx）= 旧仓全 commander 面（version/help/子命令 +
  // -p headless 支 + 交互 launchRepl），是 cli 公共域的超集 → 非 headless 的
  // leading-flag 形前向到 TUI。headless（-p/--print 在列）仍走 cli 公共域
  // main()（活着的 headless 车道不动，避回归）。dev flag（--tools/--check/
  // --skills/--e2e/--auth-help）已被上方 hasDevFlag 先行路由 runDevCli，不触此支。
  // W-ISS-A（issue #10，工单 §1 格 1）：word-leading 前向清单窄形——五族
  // {agents, doctor, auth, plugin(s), install} 未在 cli 公共域
  // parse.ts 注册（positional prompt 落默认 action → 非 print 支接缝文案
  // exit 1 死胡同），而 TUI main（全 commander 超集）实有此五族注册 → 命中
  // 清单即 R4 前向同形（走 TUI 支）。argv 原样透传（`code` 剥 token 逻辑
  // 不适用）；未命中清单的 word-leading 形维持现状（接缝留存面 = 壳波
  // #152 scope，工单 §1 格 4 枚举：server/ssh/open + mcp/update/auto-mode
  // 注册面 ≈6 族 ~14 形）。setup-token 已随 W-DOC-1 @0.1.147 死面裁除
  // （TUI 注册面摘除 → 清单同步摘除；word-leading 形落接缝 exit 1 fail-closed）。
  const tuiWordLeadingCommands = new Set([
    'agents',
    'doctor',
    'auth',
    'plugin',
    'plugins',
    'install',
  ])
  const hasPrintFlag = argv.includes('-p') || argv.includes('--print')
  // W-MODELCFG-1（0.1.148 候）：`models resolve` 早拦截（先于 TUI 前向与
  // getCoreDependencies——零 bootstrap 副作用：契约红线「must not initiate
  // inference, probe credentials over the network, start tools, run hooks,
  // solicit trust or modify configuration」；registerGlobalCrashBackstop/
  // hooks bootstrap 等 8 域装配一律不触）。自注入 EndpointConfigSource
  // （atlascode 适配器，settings 面 + env 车道）后进 cli handler。其余
  // `models` 形（--help / 裸词）维持现状（parse.ts/main.tsx 注册面承接）。
  if (argv[0] === 'models' && argv[1] === 'resolve') {
    // 窄注入经组合根包装（G-3 组合根唯一：port setter 调用点收敛 compose.ts，
    // 闭集 5 文件不变；本处仅调包装函数零 port-setter 字面）
    const { setEndpointConfigSourceForModelsQuery } = await import('./compose')
    setEndpointConfigSourceForModelsQuery()
    const { parseModelsResolveArgv, runModelsResolve } = await import(
      '../cli/handlers/modelsResolve.js'
    )
    runModelsResolve(parseModelsResolveArgv(argv.slice(2)))
    return
  }
  // W-MCPPANEL-1（0.1.151 候）：`mcp inventory` / `mcp probe` 早拦截
  // （models resolve 同形：先于 TUI 前向与 getCoreDependencies——契约红线
  // 「inventory 不连接/spawn/枚活工具/触发 hook/写配置；probe 四前置拒绝
  // 零进程零连接」；密钥经专用管道 fd 3，宿主 spawn stdio[3] 供钥）。其余
  // `mcp` 形（list/get/add/remove/serve/...）维持现状（parse.ts/main.tsx
  // 注册面承接，语义不变——契约显文 + §6a-3 headless-only 落钉）。
  if (argv[0] === 'mcp' && (argv[1] === 'inventory' || argv[1] === 'probe')) {
    const { dispatchMcpPanel } = await import('../cli/handlers/mcpPanel.js')
    await dispatchMcpPanel(argv.slice(1))
    return
  }
  // W-PROVIDERSETTINGS-1（0.1.152 候）：`models settings-read|settings-update|
  // settings-test` 早拦截（models resolve 同形：先于 TUI 前向——契约红线
  // 「零网络/零扩展/hooks/零写配置（read）」；密钥经专用管道 fd 3，中性
  // 读取器 fd3Key 与 MCP 面同形、用途前缀域分离）。EndpointConfigSource
  // 自注入（roles effectiveRef 解析同 models resolve 依赖）。其余 `models`
  // 形维持现状（parse.ts/main.tsx 注册面承接——§6 预注册 parse/main 零触碰）。
  if (
    argv[0] === 'models' &&
    typeof argv[1] === 'string' &&
    argv[1].startsWith('settings-')
  ) {
    // 前缀族窄形（SDD §4「坏参数也不得落入普通启动」）：settings-* 全族
    // 交 handler parse 判别——三命令合法形放行，未知 settings-* 形 exit 2。
    const { setEndpointConfigSourceForModelsQuery } = await import('./compose')
    setEndpointConfigSourceForModelsQuery()
    const { dispatchProviderSettings } = await import(
      '../cli/handlers/providerSettings.js'
    )
    await dispatchProviderSettings(argv.slice(1))
    return
  }
  // W-TASKSNAPSHOT-1（0.1.154 契约）：`tasks snapshot` 早拦截（models
  // settings-* 同形：先于 TUI 前向与 getCoreDependencies——契约红线「零推理/
  // hooks/工具/持久化/目录创建/锁文件/修复数据；stdout 恰一行 JSON」；D6
  // 退出表见 handlers/taskSnapshot 头注）。其余 `tasks` 形维持现状
  //（parse.ts/main.tsx 注册面承接）。
  if (argv[0] === 'tasks' && argv[1] === 'snapshot') {
    const { dispatchTaskSnapshot } = await import(
      '../cli/handlers/taskSnapshotCli.js'
    )
    await dispatchTaskSnapshot(argv.slice(2))
    return
  }
  // W-P40-2 AC-07（工单 v1.0 @05563dae）：`tasks create|update` 写命令早拦截
  //（tasks snapshot 同形 D6 rc 退出表；写面 = trust-gated + expected_revision
  // CAS + 引擎 tasks 域既有持久化路径——契约见 handlers/tasksWriteCore 头注
  // 红线五条）。其余 `tasks` 形维持现状（parse.ts/main.tsx 注册面承接）。
  if (argv[0] === 'tasks' && (argv[1] === 'create' || argv[1] === 'update')) {
    // G-1/G-3 工单 v1.1 装配归位（f4 批复 2026-12-25）：hooks bootstrap
    // 注入收敛组合根闭集成员 cli/hooksWiring（wireTasksCliHeadlessBootstrap
    // 单窗口变体），本调用侧 = 装配触发点；tasksWriteCli = 纯进程出口。
    const { wireTasksCliHeadlessBootstrap } = await import(
      '../cli/hooksWiring.js'
    )
    wireTasksCliHeadlessBootstrap()
    const { dispatchTasksWrite } = await import(
      '../cli/handlers/tasksWriteCli.js'
    )
    await dispatchTasksWrite(argv.slice(1))
    return
  }
  // W-P40-6（工单 v1.2 @ecf61fdf）：`tasks list` 项目列读命令早拦截
  //（tasks snapshot/create 同形 D6 rc 退出表；读面 = trust 同门 + engine 店
  // 单源 + 白名单回执——契约见 handlers/tasksListCore 头注；C3-(a)：list=
  // 项目列（f(cwd)），snapshot=会话私有列（f(session_id)），两列互斥——
  // list 拒 --session-id 为结构性执法）。其余 `tasks` 形维持现状。
  if (argv[0] === 'tasks' && argv[1] === 'list') {
    const { dispatchTasksList } = await import(
      '../cli/handlers/tasksListCli.js'
    )
    await dispatchTasksList(argv.slice(1))
    return
  }
  // W-CE2-1（契约卡 v1.1 @bc493cb9 形制钉 (a)）：`tasks executions get|list`
  // 执行记录查询动词族早拦截（tasks list 同形 D6 rc 退出表；形制 (a)=引擎
  // CLI 查询面宿主代调消费，禁直读记录文件/禁重推导列键——契约见
  // handlers/tasksExecutionsCore 头注 + docs/2026-12-23-ce2-task-execution-schema-v1.md §5）。
  if (argv[0] === 'tasks' && argv[1] === 'executions') {
    const { dispatchTasksExecutions } = await import(
      '../cli/handlers/tasksExecutionsCli.js'
    )
    await dispatchTasksExecutions(argv.slice(1))
    return
  }
  // W46-CR CR1（工单 v1.0 @b2114fb0 §1；SDD §CR1 锚 96eb0cad）：`runs
  // capabilities` 早拦截（tasks executions 同形：先于 TUI 前向与组合根——
  // 纯只读常量应答零副作用；七旗标 false 族=通过条件，诚实边界宪法⑥）。
  if (argv[0] === 'runs' && argv[1] === 'capabilities') {
    const { dispatchRunsCapabilities } = await import(
      '../cli/handlers/runsCapabilitiesCli.js'
    )
    await dispatchRunsCapabilities(argv.slice(1))
    return
  }
  // W47-CD CD1b（工单 v1.0 @1dcffe04 §1；SDD §CD1b 三命令表）：`files
  // checkpoints list|preview|restore` 早拦截（runs capabilities 同形——
  // trust 同门 + engine 核单源；恢复永不 git 破坏性命令，grep 守卫锁定）。
  if (argv[0] === 'files' && argv[1] === 'checkpoints') {
    const { dispatchFilesCheckpoints } = await import(
      '../cli/handlers/filesCheckpointsCli.js'
    )
    await dispatchFilesCheckpoints(argv.slice(1))
    return
  }
  // W47-CD CD2（工单 §1；SDD §CD2）：`changes list` 早拦截（同形——只读
  // git status --porcelain=v2 -z + GIT_OPTIONAL_LOCKS=0 零副作用；非 Git →
  // D6 not_git_repo；source 封闭双值分立）。
  if (argv[0] === 'changes' && argv[1] === 'list') {
    const { dispatchChangesList } = await import(
      '../cli/handlers/changesListCli.js'
    )
    await dispatchChangesList(argv.slice(1))
    return
  }
  // W48-CX CX0（工单 v1.0 @02e1ede5 §1；SDD §CX0 锚 96eb0cad）：六域只读
  // 命令族（goal/context/usage/memory/plugins/skills/hooks）早拦截（runs
  // capabilities 同形：先于 TUI 前向与组合根——八零硬边界 core 自持；
  // unsupported 闭集 = goal 变更动词/插件安装（argv 层拒绝）。
  if (['goal', 'context', 'usage', 'memory', 'plugins', 'skills', 'hooks'].includes(argv[0] ?? '')) {
    const { dispatchProjectReadonly } = await import(
      '../cli/handlers/projectReadonlyCli.js'
    )
    await dispatchProjectReadonly(argv)
    return
  }
  // W-APPROVALRULES-1（0.1.156 候）：`permissions capabilities` 早拦截
  //（tasks snapshot 同形：先于 TUI 前向与 getCoreDependencies——契约红线
  //「查询只读：零会话创建/零规则库/零 MCP/hooks/推理/网络探测/零配置写入；
  // stdout 恰一行 JSON；session_id 恒 null」；D6 退出表见 handlers/
  // permissionsCapabilities 头注）。其余 `permissions` 形维持现状
  //（parse.ts/main.tsx 注册面承接）。
  if (argv[0] === 'permissions' && argv[1] === 'capabilities') {
    // EndpointConfigSource 自注入（models settings-* 同形——resolveModelConfigQuery
    // 依赖注入面；早拦截路径无组合根，shell 层自注入）。
    const { setEndpointConfigSourceForModelsQuery } = await import('./compose')
    setEndpointConfigSourceForModelsQuery()
    const { dispatchPermissionsCapabilities } = await import(
      '../cli/handlers/permissionsCapabilities.js'
    )
    await dispatchPermissionsCapabilities(argv.slice(2))
    return
  }
  // W-APPROVALRULES-1 W5（0.1.156 候）：`permissions rules` 管理命令早拦截
  //（同形 D6；契约 §5「第二进程可调」——零模型/零端点注入，store deps 即
  // 全部依赖）。list 安全预览禁原始参数；revoke 事务；result 本进程最近
  // 保存结果。
  if (argv[0] === 'permissions' && argv[1] === 'rules') {
    const { dispatchPermissionsRules } = await import(
      '../cli/handlers/permissionsRules.js'
    )
    await dispatchPermissionsRules(argv.slice(2))
    return
  }
  // W-0138A W2（0.1.157 候）：`permissions trust` 三命令早拦截（rules 同形
  // D6——先于 TUI 前向与组合根；契约 = SDD v1.1 @8d485e33 §2：status 只读
  // 零副作用 / grant-revoke 经 kernel 写核同锁同原子写 / 写键与 TUI 完全
  // 同源；退出表见 handlers/permissionsTrust 头注）。其余 `permissions` 形
  // 维持现状（parse.ts/main.tsx 注册面承接）。
  if (argv[0] === 'permissions' && argv[1] === 'trust') {
    const { dispatchPermissionsTrust } = await import(
      '../cli/handlers/permissionsTrust.js'
    )
    await dispatchPermissionsTrust(argv.slice(2))
    return
  }
  const isTuiInvocation =
    argv.length === 0 ||
    argv[0] === 'code' ||
    (argv[0].startsWith('-') && !hasPrintFlag) ||
    tuiWordLeadingCommands.has(argv[0]!)
  if (isTuiInvocation) {
    const endOfOptions = argv.indexOf('--')
    const flags = endOfOptions < 0 ? argv : argv.slice(0, endOfOptions)
    if (flags.some(flag => flag === '--turn-steer-version' || flag.startsWith('--turn-steer-version='))) {
      process.stderr.write('Error: invalid_turn_steer_options\n')
      process.exitCode = 2
      return
    }
    if (flags.some(flag => flag === '--turn-text-delta-version' || flag.startsWith('--turn-text-delta-version='))) {
      process.stderr.write('Error: invalid_turn_text_delta_options\n')
      process.exitCode = 2
      return
    }
    if (flags.some(flag => flag === '--turn-cancel-record-version' || flag.startsWith('--turn-cancel-record-version='))) {
      process.stderr.write('Error: invalid_turn_cancel_options\n')
      process.exitCode = 2
      return
    }
    if (flags.some(flag => flag === '--direct-agent-control-version' || flag.startsWith('--direct-agent-control-version='))) {
      process.stderr.write('Error: invalid_direct_agent_control_options\n')
      process.exitCode = 2
      return
    }
    if (flags.some(flag => flag === '--agent-approval-preview-version' || flag.startsWith('--agent-approval-preview-version='))) {
      process.stderr.write('Error: invalid_agent_approval_preview_options\n')
      process.exitCode = 2
      return
    }
    if (flags.some(flag => flag === '--resume-session-at' || flag.startsWith('--resume-session-at='))) {
      process.stderr.write('Error: history_node_fork:invalid_options (--resume-session-at requires headless --print)\n')
      process.exitCode = 2
      return
    }
    // `code` 子命令剥 token；flag 形 / 无参形 / 前向清单形不重写 process.argv
    //（TUI main 自读原始 argv，flag 形原样透传；清单词为 TUI main 的
    // commander 子命令首参，透传即其原生消费形）。
    if (argv[0] === 'code') {
      process.argv = [process.argv[0]!, process.argv[1]!, ...argv.slice(1)]
    }
    // P0-1 修（TUI 车道空回合）：TUI 支挂 ui/main 前先 wire 壳组合根
    // （getCoreDependencies 8 域装配含 ⑤ hooks bootstrap）。旧路径 TUI 支只挂
    // tuiMain 不接线 → hooks 域 bootstrap 未设 → 首轮工具执行 pre-hook 抛
    // 「hooks bootstrap 未注入」reject 整个 agent loop（round_end 永不发射 /
    // record 永不执行）→ 空回合（斗兽棋确定性复现，斗兽棋→Write/Bash 2 tool_use
    // 后 preToolUse 断）。headless 支（下行 getCoreDependencies）同款接线，TUI 支对齐
    // （懒单例幂等，重复调用零副作用；tui 域 init 的 setEndpointConfigSource
    // 晚于本调用 = 后写者胜，#202/#203 模型池行为不变）。
    getCoreDependencies()
    const { main: tuiMain } = await import('./ui/main.js')
    await tuiMain()
    return
  }
  await runHeadlessEntrypoint()
}

async function runHeadlessEntrypoint(): Promise<void> {
  // loop-robustness 缺口①（#262，用户裁定最高优先）：headless 车道装全局崩溃
  // 兜底（对齐 TUI；headless 支此前无此兜底 → uncaught 走 Node 默认 FATAL 崩，
  // 击穿「长跑不中断」）。首段武装（早于 getCoreDependencies + main/loop），
  // 不触上方 TUI/dev 支（TUI 车道自有更富 setupGracefulShutdown，语义不变）。
  registerGlobalCrashBackstop()
  // 判别活探针（#262 func 活探针用）：ATLAS_TEST_CRASH_BACKSTOP=1 → 装兜底后
  // emit 受控 uncaught——兜底已接 → 被 log + 存活（process.exit 0）；未接
  // （回退未接）→ Node 默认 FATAL 崩（exit!=0）。生产 env 恒 unset → 零行为变更。
  if (process.env.ATLAS_TEST_CRASH_BACKSTOP === '1') {
    process.emit('uncaughtException', new Error('atlas crash-backstop live probe'))
    process.exit(0)
  }
  getCoreDependencies()
  await main()
}

void binMain().catch((err) => {
  console.error(err)
  process.exit(1)
})

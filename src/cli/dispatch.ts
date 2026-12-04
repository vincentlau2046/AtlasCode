/* eslint-disable custom-rules/no-process-exit -- W4 全量 lint 复原（§8.74.21）：CLI/壳合法进程出口点（exit 分发层/关闭工具/对话框退出动作），登记延后（exit 助手收敛 W-opt 波再议） */
/**
 * CLI 模式分派面（S-C2，§8.71.1.4）— 旧仓 main.tsx main() L517-773 逐字随迁 +
 * 裁登记，及 getInputPrompt L773-799 逐字随迁。
 *
 * 随迁：NoDefaultCurrentDirectoryInExePath 安全守卫 / SIGINT -p 特判 /
 * hasPrintFlag·hasInitOnlyFlag·isTTY → setIsInteractive 判定（hasSdkUrl 判定
 * W-opt 可信波 S1（C-3，#299）随 --sdk-url 死 flag 裁除）/
 * clientType 判定（GITHUB_ACTIONS / ATLAS_ENTRYPOINT 族）/
 * questionPreviewFormat /
 * eagerLoadSettings / runCli 交接 / getInputPrompt（stdin 3s peek 超时支）。
 *
 * 裁登记（不随迁，复审勿当遗漏重提）：
 *   - profileCheckpoint（性能剖析面未落盘，残留守）/ initializeWarningHandler
 *     （警告处理器面 = 残留守）/ process.on('exit', resetCursor)（TUI 光标面
 *     = 壳波 #152）
 *   - cc://·cc+unix:// 预解析改写块（feature DIRECT_CONNECT，_pendingConnect
 *     缺席）/ LODESTONE deep-link 块（--handle-uri / __CFBundleIdentifier
 *     Apple Event）/ SSH_REMOTE 预解析块（_pendingSSH 缺席）= 域外裁
 *     （remote 族波 / 网关波 前向缝登记（§8.74.28 ⑭，#200），§8.71.1.3）
 *   - stopCapturingEarlyInput（早期输入捕获面未落盘，残留守）
 *   - SIGINT 非 -p 支：旧 gracefulShutdown(0) 族缺席（残留守）→ process.exit(0)
 *     逐字落地（headless -p 支由 print.ts 自注册 handler，S-C3 核销）。
 *     P5（0.1.37 ④）处置 = 零码前向接缝登记：长驻非 print lane（bridge/
 *     launchRepl）未落盘（壳波 #152 前向接缝，else 支 exit(1) 快速终止），
 *     现所有非 print lane 均短命，process.exit(0) 行为正确（cli 域无 session
 *     态需冲刷）；TUI 车道（atlas code 支，atlascode/cli.ts 懒闭包 ui/main）
 *     不走 dispatch.main()，自有 setupGracefulShutdown（tui/entrypoints/
 *     init.ts:79，语义不变）。壳波 #152 落长驻 lane 时复用 TUI 装配
 *     （src/tui/utils/gracefulShutdown.ts 机械已存在）；cli 域 allow 面
 *     不含 tui（boundaries element-types）+ STR-1 门面收口（跨域仅
 *     index.ts）双阻 cli→tui import，cli 域内复用装配须产品级边界配置
 *     变更，④ 廉价批不裁。P5 验收（bridge Ctrl+C session 冲刷 + hook 执行
 *     + exit 0 + 无半写文件）随壳波 #152 延期。
 *   - clientType 'claude-vscode' / 'claude-desktop' / 'local-agent' 判定支保留
 *     （env 判定数据面，无消费依赖；'remote' 支 0.1.75 C-2b 整裁）
 */
import { isEnvTruthy, PRODUCT_BRAND } from '../shared' // BR-1（spec §6.2）：stderr 诊断品牌字面改经 shared 单一事实源
import {
  setClientType,
  setQuestionPreviewFormat,
  setIsInteractive,
} from '../bootstrap'
import {
  eagerLoadSettings,
  enforceNoDebugGuard,
  initializeEntrypoint,
} from './entryInit'
import { runCli } from './parse'

/**
 * CLI 主入口（旧仓 main() 同型；bin 壳 src/atlascode/cli.ts 经 cli 门面调用）。
 * 时序：debug 守卫 → 安全 env → SIGINT → 模式判定 → entrypoint → clientType →
 * settings 早加载 → runCli（commander parse）。
 */
export async function main(): Promise<void> {
  // 旧仓 main.tsx 顶层 L244 调试守卫 → 新仓 bin 入口首行（等价时序：任何命令
  // 执行前；de-ANT delta 见 entryInit.enforceNoDebugGuard 头注）
  enforceNoDebugGuard()

  // O-5（0.1.34，e2e O-5）：启动首行默认静默，仅 debug 门在场时输出（与 tui 车道
  // isDebugMode 同门：DEBUG env / --debug / -d / --debug=*；cli 域不 import tui
  // utils，此处轻量内联同语义门）
  const debugGate =
    isEnvTruthy(process.env.DEBUG) ||
    process.argv.includes('--debug') ||
    process.argv.includes('-d') ||
    process.argv.some(arg => arg.startsWith('--debug='))
  if (debugGate) {
    process.stderr.write(`[${PRODUCT_BRAND}] main() starting...\n`)
  }
  // 裁登记：profileCheckpoint（性能剖析面未落盘）

  // SECURITY: Prevent Windows from executing commands from current directory
  // This must be set before ANY command execution to prevent PATH hijacking attacks
  // See: https://docs.microsoft.com/en-us/windows/win32/api/processenv/nf-processenv-searchpathw
  process.env.NoDefaultCurrentDirectoryInExePath = '1'

  // 裁登记：initializeWarningHandler（警告处理器面 = 残留守）

  process.on('exit', () => {
    // exit-reason 日志（0.1.34-C ①）：headless 车道自然退出终码一行 stderr
    //（crashBackstop [atlas][*] 诊断族同型；cli 域不 import tui diagLogs，
    // 边界纪律见 crashBackstop.ts 头注）——headless 自发退出可复现定因。
    // e2e gate 观察项：本注册处日志在场（源级断言）。
    try {
      process.stderr.write(`[atlas][exit] code=${process.exitCode ?? 0}\n`)
    } catch {
      // stderr 已断（SIGHUP / PTY 关闭）忽略
    }
    // 裁登记：旧 resetCursor（TUI 光标面 = 壳波 #152 随迁），挂载点时序保留
  })
  process.on('SIGINT', () => {
    // In print mode, print.ts 注册自身 SIGINT handler = abort 在途 query
    //（S-C5 修波 B1，print.ts runHeadless 内 process.on('SIGINT', abort)；
    // 旧附 gracefulShutdown(0) 持久化/force-exit = 残留守〔进程生命周期/壳波〕）；
    // skip here to avoid preempting it with a synchronous process.exit().
    if (process.argv.includes('-p') || process.argv.includes('--print')) {
      return
    }
    // P5（0.1.37 ④）裁：现非 print lane 全短命，process.exit(0) 行为正确；
    // 长驻 lane SIGINT 复用 TUI gracefulShutdown 装配 = 壳波 #152 随长驻
    // lane 落盘（头注裁登记段 P5 段：边界双阻 + 前向接缝）
    process.exit(0)
  })

  // 裁登记：cc://·LODESTONE·SSH_REMOTE 三预解析块（域外裁，头注裁登记段）

  // Check for -p/--print and --init-only flags early to set isInteractiveSession before init()
  // This is needed because telemetry initialization calls auth functions that need this flag
  const cliArgs = process.argv.slice(2)
  const hasPrintFlag = cliArgs.includes('-p') || cliArgs.includes('--print')
  const hasInitOnlyFlag = cliArgs.includes('--init-only')
  // W-opt 可信波 S1（C-3，#299）：hasSdkUrl 判定裁除（--sdk-url 死 flag 注册已裁，
  // 裁后 = commander unknown option 拒，拒绝等价零行为变化）
  const isNonInteractive =
    hasPrintFlag || hasInitOnlyFlag || !process.stdout.isTTY

  // Stop capturing early input for non-interactive modes
  // 裁登记：stopCapturingEarlyInput（早期输入捕获面未落盘，残留守）

  // Set simplified tracking fields
  const isInteractive = !isNonInteractive
  setIsInteractive(isInteractive)

  // Initialize entrypoint based on mode - needs to be set before any event is logged
  initializeEntrypoint(isNonInteractive)

  // Determine client type
  const clientType = (() => {
    if (isEnvTruthy(process.env.GITHUB_ACTIONS)) return 'github-action'
    if (process.env.ATLAS_ENTRYPOINT === 'sdk-ts') return 'sdk-typescript'
    if (process.env.ATLAS_ENTRYPOINT === 'sdk-py') return 'sdk-python'
    if (process.env.ATLAS_ENTRYPOINT === 'sdk-cli') return 'sdk-cli'
    if (process.env.ATLAS_ENTRYPOINT === 'claude-vscode') return 'claude-vscode'
    if (process.env.ATLAS_ENTRYPOINT === 'local-agent') return 'local-agent'
    if (process.env.ATLAS_ENTRYPOINT === 'claude-desktop') return 'claude-desktop'

    return 'cli'
  })()
  setClientType(clientType)
  const previewFormat = process.env.ATLAS_QUESTION_PREVIEW_FORMAT
  if (previewFormat === 'markdown' || previewFormat === 'html') {
    setQuestionPreviewFormat(previewFormat)
  } else if (
    !clientType.startsWith('sdk-') &&
    // Desktop and CCR pass previewFormat via toolConfig; when the feature is
    // gated off they pass undefined — don't override that with markdown.
    clientType !== 'claude-desktop' &&
    clientType !== 'local-agent'
  ) {
    setQuestionPreviewFormat('markdown')
  }

  // W-opt 可信波 S1（C-2，#299）：setSessionSource('remote-control') 死面裁除（1P remote-control
  // 执行簇 §8.74.29 已裁，ATLAS_ENVIRONMENT_KIND='bridge' 门无写入方恒 false，零行为变化）

  // Parse and load settings flags early, before init()
  eagerLoadSettings()

  await runCli()
}

/**
 * 本地转写（旧仓 utils peekForStdinData 同语义）：stdin 首数据 peek，
 * timeoutMs 内无数据 resolve true（超时），有数据 resolve false。
 * 旧仓 utils 面缺席，本地最小实现（前向接缝登记：utils 域波可整换）。
 */
function peekForStdinData(
  stream: NodeJS.ReadStream,
  timeoutMs: number,
): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false
    const onFirstData = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(false)
    }
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      stream.removeListener('data', onFirstData)
      resolve(true)
    }, timeoutMs)
    stream.once('data', onFirstData)
  })
}

/**
 * 旧仓 getInputPrompt L773-799 逐字随迁（stdin 管道支 + stream-json 直透支 +
 * 3s 超时警告支）。
 */
export async function getInputPrompt(
  prompt: string,
  inputFormat: 'text' | 'stream-json',
  approvalChannelActive = false,
): Promise<string | AsyncIterable<string>> {
  if (
    !process.stdin.isTTY &&
    // Input hijacking breaks MCP.
    !process.argv.includes('mcp')
  ) {
    if (inputFormat === 'stream-json') {
      return process.stdin
    }
    process.stdin.setEncoding('utf8')
    let data = ''
    const onData = (chunk: string) => {
      data += chunk
    }
    process.stdin.on('data', onData)
    // If no data arrives in 3s, stop waiting and warn. Stdin is likely an
    // inherited pipe from a parent that isn't writing (subprocess spawned
    // without explicit stdin handling). 3s covers slow producers like curl,
    // jq on large files, python with import overhead. The warning makes
    // silent data loss visible for the rare producer that's slower still.
    const timedOut = await peekForStdinData(process.stdin, 3000)
    process.stdin.off('data', onData)
    if (timedOut && approvalChannelActive) {
      // 0.1.143 hotfix (carrier approval-window unref void, ticket
      // docs/2026-12-04-carrier-approval-window-hotfix-wave.md §1-1): in the
      // `--approval-channel stream-json` profile the host spawns with a
      // silent stdin (open-but-silent ≠ EOF — decision lines are written
      // only during a pending window), so this 3s probe times out on every
      // process. The #13 pause+unref below would release the last
      // event-loop anchor during the approval pending window (LLM socket
      // closed, tool awaiting verdict, approval channel awaiting its next
      // line) and the process silently exits 0 mid-turn — the decision line
      // is never applied, the tool never runs, and the host misreads
      // close=0 as completed. Here the stream-json approval channel is the
      // stdin's designated consumer and the host ends stdin at the result
      // point (upstream.ts contract), so the hang #13 guarded against
      // cannot occur: keep the handle referenced (off-only, measured to
      // hold the loop) and skip pause/unref entirely. The generic warning's
      // "< /dev/null" advice is omitted in this profile: the host following
      // it would turn open-but-silent into EOF → ApprovalStreamClosedError
      // → fail-closed deny.
      process.stderr.write(
        'Warning: no stdin data received in 3s (approval-channel profile: ' +
          'stdin stays reserved for approval decisions).\n',
      )
    } else if (timedOut) {
      process.stderr.write(
        'Warning: no stdin data received in 3s, proceeding without it. ' +
          'If piping from a slow command, redirect stdin explicitly: < /dev/null to skip, or wait longer.\n',
      )
      // #13 (0.1.136): the stdin stream stayed flowing and event-loop
      // referenced, so after the result printed the process hung until the
      // far end closed the pipe (e.g. `sleep 25 | atlas -p` exited ~25s
      // late). Pause + unref releases the handle; pause (not destroy) keeps
      // the fd intact for any late consumer and never raises EPIPE/EBADF.
      // Guarded unref: bun's stdin lacks unref for already-closed //dev/null
      // forms (net.Socket-backed pipes have it) — those forms are EOF'd and
      // hold no event-loop reference anyway; the hang case is the held-open
      // pipe, where unref exists.
      process.stdin.pause()
      if (typeof process.stdin.unref === 'function') {
        process.stdin.unref()
      }
    }
    return [prompt, data].filter(Boolean).join('\n')
  }
  return prompt
}

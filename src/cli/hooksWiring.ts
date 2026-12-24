/**
 * cli/hooksWiring — headless 车道 hooks 域三窗口接线（user-e2e 收口 ·
 * P0 headless「hooks bootstrap 未注入」回归修）。
 *
 * 根因：hooks 域（§8.14 注入序 permissions→task→hooks）三窗口
 * （bootstrap-env / shell-port / config-provider）此前仅 TUI 壳组合根
 * （atlascode/compose.ts createCoreDependencies ⑤ 步）注入；headless 车道
 * （cli 域 runHeadless）不经壳组合根 → 用户 HOME 存在 hooks 配置时
 * runHooks fail-fast 抛「hooks bootstrap 未注入」（空 hooks 配置的沙箱
 * HOME 走短路支不触达 → e2e 沙箱假 PASS，用户面真炸）。
 *
 * 本模块 = cli 域侧等价接线（与壳 ⑤ 步同一事实源 6 成员 + 同源适配器
 * 语义：executor 真 Shell → HookShellPort，壳侧 = atlascode/adapters/
 * hookShellAdapter.ts 逐字同形）。setter 幂等，runHeadless 入口调用。
 */
import {
  getCwdState,
  getIsNonInteractiveSession,
  getMainThreadAgentType,
  getTranscriptPathForSession,
  getSessionId,
  hasTrustAccepted,
} from '../bootstrap'
import { execShell } from '../executor'
import {
  captureHooksConfigSnapshot,
  createHooksConfigProvider,
} from '../engine'
import {
  setHookConfigProvider,
  setHooksBootstrapEnv,
  getHooksBootstrapEnv,
  setHookShellPort,
  type HookShellExecution,
} from '../hooks'

/**
 * tasks CLI 写命令单窗口变体（G-1/G-3 工单 v1.1 装配归位，f4 批复
 * 2026-12-25——原 tasksWriteCli.ts 内联装配迁此：bootstrap-env port
 * setter 调用归位组合根 5 文件闭集成员，G-3 组合根唯一不变量履行）。
 * 一次性 CLI 进程（atlascode/cli.ts tasks create|update 早拦截点 dispatch
 * 前调用）：写核默认 runner 走引擎真实钩子执行器，其信任门按
 * isNonInteractive 官方语义跳过钩子（SDK/headless = 信任隐式，taskHooks
 * 注①「无配置源/信任门跳过 → { results: [] } 正常返回」）——引擎工具面
 * 语义零变，CLI 面无钩子运行时上下文（session/transcript）不属拒绝路径。
 * 已注入（宿主先到）不覆盖。与三窗口 wireCliHooksDeps 分立：单发命令无
 * shell/config-provider 运行时需求，零多余装配。
 */
export function wireTasksCliHeadlessBootstrap(): void {
  try {
    getHooksBootstrapEnv()
    return
  } catch {
    // 未注入 = 一次性 CLI 进程 → 落 headless 缺省注入
  }
  setHooksBootstrapEnv({
    getSessionId: () => 'cli-headless',
    getCwd: () => process.cwd(),
    getTranscriptPath: () => '',
    getMainThreadAgentType: () => undefined,
    isNonInteractive: () => true,
    hasTrustAccepted: () => true,
  })
}

/**
 * headless 车道 hooks 三窗口接线（幂等；§8.14 推荐序
 * setHooksBootstrapEnv → setHookShellPort → setHookConfigProvider →
 * captureHooksConfigSnapshot）。
 */
export function wireCliHooksDeps(): void {
  setHooksBootstrapEnv({
    getSessionId,
    getCwd: getCwdState,
    getTranscriptPath: getTranscriptPathForSession,
    getMainThreadAgentType,
    isNonInteractive: getIsNonInteractiveSession,
    hasTrustAccepted,
  })
  // executor 真 Shell → HookShellPort（壳 hookShellAdapter 逐字同形：
  // execShell(command, signal, { timeout, env }) → result 四元映射，
  // interrupted → aborted）
  setHookShellPort({
    runCommand: async (
      command: string,
      env: Record<string, string>,
      signal: AbortSignal,
      timeoutMs?: number,
    ): Promise<HookShellExecution> => {
      const shellCmd = await execShell(command, signal, {
        timeout: timeoutMs,
        env,
      })
      const result = await shellCmd.result
      return {
        stdout: result.stdout,
        stderr: result.stderr,
        code: result.code,
        aborted: result.interrupted,
      }
    },
  })
  setHookConfigProvider(createHooksConfigProvider())
  captureHooksConfigSnapshot()
}

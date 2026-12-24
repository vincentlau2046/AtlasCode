/**
 * runsCapabilitiesCore — `atlas runs capabilities` 查询命令核心（W46-CR CR1，
 * 工单 docs/2026-12-24-w46-cr-ticket.md v1.0 @b2114fb0 §1；SDD §CR1 锚
 * 96eb0cad）。tasksExecutionsCore 同族 D6 rc 形（早期拦截零副作用——纯函数
 * 面，零 stdin 读取/零文件写入/零网络/零进程探测）。
 *
 * 面定形（§1 冻结面逐字）：
 *   atlas runs capabilities --json --version-contract 1
 *
 * 七旗标（诚实边界宪法⑥——false 族=通过条件：Web 看到即隐藏对应按钮，
 * 永不回退 PID 扫描或伪造 runs 调用；回合级停止走宿主既有 abort/reapRider）：
 *   live_turn_run_events:true / turn_stop:true / single_item_stop:false /
 *   cross_process_attach:false / cross_process_stop:false /
 *   postmortem_output:false / persistent_run_history:false
 *
 * rc 形（D6 家族同文）：成功 rc0 恰一行 JSON；argv 语法违规 rc2 stdout 空；
 * 本命令无业务失败分立态（纯常量应答）。
 */
export const RUNS_CAPABILITIES_VERSION = '1'

export const RUNS_CAPABILITIES_USAGE =
  'usage: atlas runs capabilities --json --version-contract 1'

export type RunsCapabilitiesReceipt = {
  v: 1
  status: 'ok'
  capabilities: {
    live_turn_run_events: true
    turn_stop: true
    single_item_stop: false
    cross_process_attach: false
    cross_process_stop: false
    postmortem_output: false
    persistent_run_history: false
  }
}

export type ParsedRunsCapabilitiesArgs =
  | { ok: true }
  | { ok: false; reason: string }

export function parseRunsCapabilitiesArgs(argv: string[]): ParsedRunsCapabilitiesArgs {
  if (argv.length === 0 || argv[0] !== 'capabilities') {
    return { ok: false, reason: 'verb must be capabilities' }
  }
  const rest = argv.slice(1)
  if (!rest.includes('--json')) {
    return { ok: false, reason: 'missing --json' }
  }
  const contractIdx = rest.findIndex(
    a => a === '--version-contract' || a.startsWith('--version-contract='),
  )
  if (contractIdx === -1) {
    return { ok: false, reason: 'missing --version-contract' }
  }
  const value =
    rest[contractIdx] === '--version-contract'
      ? rest[contractIdx + 1]
      : rest[contractIdx]!.slice('--version-contract='.length)
  if (value !== RUNS_CAPABILITIES_VERSION) {
    return {
      ok: false,
      reason: `unsupported --version-contract '${value}' (supported: ${RUNS_CAPABILITIES_VERSION})`,
    }
  }
  // 未知旗标拒（早拦截面闭集——零副作用纪律）；--version-contract 的值
  // token 随旗标跳过（tasksExecutionsCore 同形——值消费不落旗标集）。
  const allowed = new Set(['--json', '--version-contract'])
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!
    if (a === '--json') continue
    if (a === '--version-contract') {
      i++
      continue
    }
    if (a.startsWith('--version-contract=')) continue
    if (!allowed.has(a)) {
      return { ok: false, reason: `unknown flag: ${a}` }
    }
  }
  return { ok: true }
}

export type RunsCapabilitiesDeps = {
  write?: (line: string) => void
}

/** 纯应答核（零 stdin/零文件/零网络——注入 writer 供测试与 dispatch 消费）。 */
export function runRunsCapabilities(
  _parsed: { ok: true },
  deps: RunsCapabilitiesDeps = {},
): RunsCapabilitiesReceipt {
  const receipt: RunsCapabilitiesReceipt = {
    v: 1,
    status: 'ok',
    capabilities: {
      live_turn_run_events: true,
      turn_stop: true,
      single_item_stop: false,
      cross_process_attach: false,
      cross_process_stop: false,
      postmortem_output: false,
      persistent_run_history: false,
    },
  }
  deps.write?.(JSON.stringify(receipt))
  return receipt
}

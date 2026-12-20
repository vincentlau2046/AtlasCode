// -p 审批通道单测（0.1.129 呈批书 §1 C1-f，批复 @af5684e9 + C1-g 补注册）：
// ① digest 白名单 + 200 截断；② 决策三值映射（approved/denied/expired）；
// ③ wire 事件形断言；④ malformed/非 JSON 行 warn + 继续等待；⑤ 未知
// approval_id warn + 丢弃；⑥ EOF → ApprovalStreamClosedError（fail-closed）；
// ⑦ 跨请求持久缓冲（多行单块）。
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ApprovalStreamClosedError,
  DIGEST_COMPLETE_MAX_BYTES,
  PURPOSE_MAX_BYTES,
  StreamJsonApprovalChannel,
  buildApprovalDigest,
  classifyApprovalKind,
  sanitizePurpose,
} from '../../src/cli/approvalChannel'
import { buildHeadlessOptions } from '../../src/cli/parse'

/** 可编程 stdin 替身：push 行 / end 触发 EOF。 */
class QueueInput implements AsyncIterable<string> {
  private queue: string[] = []
  private wake: (() => void) | null = null
  private ended = false

  push(line: string): void {
    // wire 分帧 = '\n' 终止（runner 侧写 JSON + '\n'）——替身自动补帧符。
    this.queue.push(line.endsWith('\n') ? line : line + '\n')
    this.wake?.()
  }

  end(): void {
    this.ended = true
    this.wake?.()
  }

  [Symbol.asyncIterator](): AsyncIterator<string> {
    return {
      next: async () => {
        for (;;) {
          if (this.queue.length > 0) {
            return { done: false, value: this.queue.shift()! }
          }
          if (this.ended) return { done: true, value: undefined }
          await new Promise<void>(resolve => (this.wake = resolve))
          this.wake = null
        }
      },
    }
  }
}

function makeChannel(input: QueueInput, warns: string[] = []) {
  const written: Array<Record<string, unknown>> = []
  const channel = new StreamJsonApprovalChannel({
    write: async message => {
      written.push(message)
    },
    input,
    warn: line => warns.push(line),
  })
  return { channel, written }
}

describe('buildApprovalDigest 安全投影（D7 + 落钉 c，v2 取代 C1-c 200 截形）', () => {
  test('kind 四类映射（command/file/network/other）', () => {
    expect(classifyApprovalKind('Bash')).toBe('command')
    expect(classifyApprovalKind('PowerShell')).toBe('command')
    expect(classifyApprovalKind('Read')).toBe('file')
    expect(classifyApprovalKind('Edit')).toBe('file')
    expect(classifyApprovalKind('WebFetch')).toBe('network')
    expect(classifyApprovalKind('WebSearch')).toBe('network')
    expect(classifyApprovalKind('SomeMcpTool')).toBe('other')
  })

  test('command complete：逐字一致（LF 多行允许，禁修剪规范化）', () => {
    const cmd = 'echo a\nls -la  trailing'
    const d = buildApprovalDigest('Bash', { command: cmd })
    expect(d.state).toBe('complete')
    expect(d.fields['command']).toBe(cmd)
  })

  test('command >8192 UTF-8 字节 → truncated 且无 command 字段', () => {
    const long = 'x'.repeat(DIGEST_COMPLETE_MAX_BYTES + 1)
    const d = buildApprovalDigest('Bash', { command: long, description: 'd' })
    expect(d.state).toBe('truncated')
    expect(d.fields['command']).toBeUndefined()
  })

  test('落钉 c：Edit/Write/NotebookEdit 恒非 complete（reason=sensitive）', () => {
    for (const t of ['Edit', 'Write', 'NotebookEdit']) {
      const d = buildApprovalDigest(t, { file_path: '/tmp/a.ts', content: 'x' })
      expect(d.state).toBe('unavailable')
      expect(d.reason).toBe('sensitive')
      expect(d.fields).toEqual({})
    }
    // Read 可 complete
    const r = buildApprovalDigest('Read', { file_path: '/tmp/a.ts' })
    expect(r.state).toBe('complete')
    expect(r.fields['file_path']).toBe('/tmp/a.ts')
  })

  test('network：url 完整在场；缺 url → unavailable', () => {
    const d = buildApprovalDigest('WebFetch', { url: 'https://example.com/path?q=1' })
    expect(d.state).toBe('complete')
    expect(d.fields['url']).toBe('https://example.com/path?q=1')
    const miss = buildApprovalDigest('WebFetch', {})
    expect(miss.state).toBe('unavailable')
  })

  test('other（未登记）→ unavailable + reason=unknown（禁批）', () => {
    const d = buildApprovalDigest('UnknownTool', { anything: 'x' })
    expect(d.state).toBe('unavailable')
    expect(d.reason).toBe('unknown')
  })

  test('终端控制/方向控制字符拒绝（LF 允许）', () => {
    const d = buildApprovalDigest('Bash', { command: 'echo [31m red' })
    expect(d.state).toBe('truncated')
    expect(d.fields['command']).toBeUndefined()
    const ok = buildApprovalDigest('Bash', { command: 'echo a\necho b' })
    expect(ok.state).toBe('complete')
  })

  test('落钉 d：purpose ≤256 UTF-8 字节单行（引擎强制脱敏）', () => {
    expect(sanitizePurpose('line1\nline2\r\nline3')).toBe('line1 line2 line3')
    expect(sanitizePurpose('a\x1bb')).toBe('a b')
    const long = '意'.repeat(300)
    const p = sanitizePurpose(long)!
    expect(Buffer.byteLength(p, 'utf8')).toBeLessThanOrEqual(PURPOSE_MAX_BYTES)
    expect(sanitizePurpose(undefined)).toBeUndefined()
    expect(sanitizePurpose('   \n  ')).toBeUndefined()
  })

  test('undefined 输入 → 空 fields 投影', () => {
    const d = buildApprovalDigest('Read', undefined)
    expect(d.state).toBe('complete')
    expect(d.fields).toEqual({})
  })
})

describe('StreamJsonApprovalChannel 决策流（C1-b/C1-d/C1-e）', () => {
  test('approved：事件形断言 + 决策返回', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({
      toolName: 'Read',
      input: { file_path: '/tmp/a.ts' },
      sessionId: 'sess-1',
    })
    // 等事件写出
    await Bun.sleep(5)
    expect(written).toHaveLength(1)
    const event = written[0]!
    expect(event.type).toBe('approval_request')
    expect(event.tool_name).toBe('Read')
    expect(event.session_id).toBe('sess-1')
    expect(event.input_digest).toEqual({ state: 'complete', fields: { file_path: '/tmp/a.ts' } })
    expect(event.kind).toBe('file')
    expect(typeof event.operation_id).toBe('string')
    expect(typeof event.approval_id).toBe('string')
    // 回决策行
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: event.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('approved')
  })

  test('denied 决策行 → deny', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({ toolName: 'Bash', input: undefined, sessionId: 's' })
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'denied' }),
    )
    expect(await pending).toBe('denied')
  })

  test('expired 决策行 → expired（调用方映射 deny reason=expired）', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({ toolName: 'Bash', input: undefined, sessionId: 's' })
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'expired' }),
    )
    expect(await pending).toBe('expired')
  })

  test('malformed 非 JSON 行 → warn + 继续等待（不悬挂不误判）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    input.push('not json at all')
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('approved')
    expect(warns.some(l => l.includes('non-JSON'))).toBe(true)
  })

  test('未知 approval_id 决策行 → warn + 丢弃，继续等待', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    input.push(JSON.stringify({ type: 'approval_response', approval_id: 'other-uuid', decision: 'approved' }))
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'denied' }),
    )
    expect(await pending).toBe('denied')
    expect(warns.some(l => l.includes('unknown approval_id'))).toBe(true)
  })

  test('非 approval_response 类型行 → warn + 丢弃', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    input.push(JSON.stringify({ type: 'other_event' }))
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('approved')
    expect(warns.some(l => l.includes('non-approval_response'))).toBe(true)
  })

  test('EOF（stdin 闭/未接）→ ApprovalStreamClosedError（fail-closed）', async () => {
    const input = new QueueInput()
    const { channel } = makeChannel(input)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    input.end()
    await expect(pending).rejects.toBeInstanceOf(ApprovalStreamClosedError)
  })

  test('跨请求持久缓冲：多行单块到达按序消费', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const first = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    // 单块推入两行：第一行匹配本请求，第二行缓冲给下一请求
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }) +
        '\n' +
        JSON.stringify({ type: 'approval_response', approval_id: 'will-not-match', decision: 'denied' }),
    )
    expect(await first).toBe('approved')
    const second = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    // 第二请求收到的是缓冲中 stale 行（unknown id → 丢弃）后 EOF → closed
    input.end()
    await expect(second).rejects.toBeInstanceOf(ApprovalStreamClosedError)
  })
})

// ── W-APPROVALPREVIEW-1（0.1.154 契约，D8 绑定与一次性 + 落钉 c 决策面）──
describe('D8 绑定与一次性（wire v2 决策行校验）', () => {
  test('额外规则字段拒绝 → warn + 丢弃，继续等待', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 's' })
    await Bun.sleep(5)
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: written[0]!.approval_id,
        decision: 'approved',
        rule: 'always-allow', // 额外规则字段 → 整行拒
      }),
    )
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('approved')
    expect(warns.some(l => l.includes('extra fields'))).toBe(true)
  })

  test('错会话决策拒绝（显式 session_id ≠ 本会话 → warn + 丢弃）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({ toolName: 'Read', input: {}, sessionId: 'sess-real' })
    await Bun.sleep(5)
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: written[0]!.approval_id,
        decision: 'approved',
        session_id: 'sess-other',
      }),
    )
    await Bun.sleep(5)
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: written[0]!.approval_id,
        decision: 'approved',
        session_id: 'sess-real',
      }),
    )
    expect(await pending).toBe('approved')
    expect(warns.some(l => l.includes('wrong session'))).toBe(true)
  })

  test('落钉 c：Edit approved 决策 fail-closed 映射 deny（v1 wire 无内容字段）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({
      toolName: 'Edit',
      input: { file_path: '/tmp/a.ts', old_string: 'a', new_string: 'b' },
      sessionId: 's',
    })
    await Bun.sleep(5)
    expect((written[0]!.input_digest as { state: string }).state).toBe('unavailable')
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('denied')
    expect(warns.some(l => l.includes('fail-closed'))).toBe(true)
  })

  test('other（未登记工具）approved 同禁批 → deny', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({ toolName: 'MysteryTool', input: { x: '1' }, sessionId: 's' })
    await Bun.sleep(5)
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('denied')
  })

  test('wire v2 事件形：kind/purpose/operation_id/input_digest 结构化', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannel(input)
    const pending = channel.requestApproval({
      toolName: 'Bash',
      input: { command: 'cargo build --release', description: 'build the project\nsecond line' },
      sessionId: 's',
    })
    await Bun.sleep(5)
    const ev = written[0]!
    expect(ev.kind).toBe('command')
    expect(ev.operation_id).toBeTruthy()
    expect(ev.purpose).toBe('build the project second line')
    expect(ev.input_digest).toEqual({
      state: 'complete',
      fields: { command: 'cargo build --release', description: 'build the project\nsecond line' },
    })
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: ev.approval_id, decision: 'denied' }),
    )
    expect(await pending).toBe('denied')
  })
})

// ── 安全审查加固腿（digest fail-closed 通用门 + 显示伪装拒绝 + per-tool 投影）──
describe('安全审查加固（approved×state≠complete 通用禁批 + bidi + per-tool）', () => {
  test('truncated Bash（>8192）approved → deny fail-closed', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannel(input, warns)
    const pending = channel.requestApproval({
      toolName: 'Bash',
      input: { command: 'x'.repeat(9000) },
      sessionId: 's',
    })
    await Bun.sleep(5)
    expect((written[0]!.input_digest as { state: string }).state).toBe('truncated')
    input.push(
      JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
    )
    expect(await pending).toBe('denied')
    expect(warns.some(l => l.includes('fail-closed'))).toBe(true)
  })

  test('unavailable WebFetch（缺 url）/ WebSearch（缺 query）→ state unavailable 且 approved→deny', async () => {
    for (const [tool, input_] of [['WebFetch', { x: '1' }], ['WebSearch', { x: '1' }]] as const) {
      const qi = new QueueInput()
      const { channel, written } = makeChannel(qi)
      const pending = channel.requestApproval({ toolName: tool, input: input_, sessionId: 's' })
      await Bun.sleep(5)
      expect((written[0]!.input_digest as { state: string }).state).toBe('unavailable')
      qi.push(
        JSON.stringify({ type: 'approval_response', approval_id: written[0]!.approval_id, decision: 'approved' }),
      )
      expect(await pending).toBe('denied')
    }
  })

  test('WebSearch query 在场 → complete；WebFetch url 在场 → complete（per-tool 必需投影）', () => {
    const ws = buildApprovalDigest('WebSearch', { query: 'atlas docs' })
    expect(ws.state).toBe('complete')
    expect(ws.fields['query']).toBe('atlas docs')
    const wf = buildApprovalDigest('WebFetch', { url: 'https://example.com' })
    expect(wf.state).toBe('complete')
  })

  test('bidi/不可见格式字符拒绝（U+202E 重排序、U+2066 isolate、U+200E 方向标记、U+00AD）', () => {
    for (const poison of ['safe\u202Eevil', '\u2066x', 'a\u200Eb', 'so\u00ADft']) {
      const d = buildApprovalDigest('Bash', { command: `echo ${poison}` })
      expect(d.state).toBe('truncated')
      expect(d.fields['command']).toBeUndefined()
    }
    // purpose 同源脱敏：bidi 剥为空格
    const p = sanitizePurpose('build\u202Erev')
    expect(p).not.toContain('\u202E')
  })

  test('bidi/控制扩集拒绝（U+061C ALM、U+2028/2029 行段分隔、U+2060–206F 段、U+200B–200D 零宽）', () => {
    // 安全审查 finding ② 回归：每字符入 command → 非 complete → approved 必拒
    for (const poison of ['a\u061Cb', 'x\u2028y', 'x\u2029y', 'a\u2060b', 'a\u2063b', 'a\u206Fb', 'a\u200Bb', 'a\u200Db']) {
      const d = buildApprovalDigest('Bash', { command: `echo ${poison}` })
      expect(d.state).toBe('truncated')
      expect(d.fields['command']).toBeUndefined()
    }
  })

  test('purpose 多控制字符全局清除（安全审查 finding ①：非全局 replace 仅清首匹配）', () => {
    // 两个 ESC + bidi 混排：残留任一即红
    const p1 = sanitizePurpose('a\u001b[31mb\u001bc\u202Ed')
    expect(p1).not.toContain('\u001b')
    expect(p1).not.toContain('\u202E')
    const p2 = sanitizePurpose('\u202Ax\u202By\u2066z')
    expect(p2).not.toMatch(/[\u202a\u202b\u2066]/)
    // 极端：首字符即控制，后续仍须清
    const p3 = sanitizePurpose('\u001babc\u001bdef')
    expect(p3).not.toContain('\u001b')
  })

  test('LF 与 tab 允许（命令合法字符非伪装面——非 code range 回归锁）', () => {
    const d = buildApprovalDigest('Bash', { command: 'echo a\tb\necho c' })
    expect(d.state).toBe('complete')
    expect(d.fields['command']).toBe('echo a\tb\necho c')
  })
})

// ── C1-f 补腿件（0.1.129 呈批书 §11 注记 1，f4 裁定；tests-only 零制品影响）──
describe('C1-f 补腿：flag 缺席回归 + 决策→verdict 映射契约', () => {
  test('① flag 缺席 → HeadlessOptions.approvalChannel = undefined（通道不构造 ⇒ 零 approval_request 写出面）', () => {
    // opt-in 门：buildHeadlessOptions 不补默认值，flag 缺席即 undefined
    expect(buildHeadlessOptions({}).approvalChannel).toBeUndefined()
    // 显式 opt-in 透传
    expect(buildHeadlessOptions({ approvalChannel: 'stream-json' }).approvalChannel).toBe(
      'stream-json',
    )
    // 通道创建 gate 形契约钉：print.ts 仅在 flag === 'stream-json' 时构造
    // StreamJsonApprovalChannel（否则 undefined——非 stream-json 值同样不构造）
    const printSrc = readFileSync(
      join(import.meta.dir, '..', '..', 'src', 'cli', 'print.ts'),
      'utf8',
    )
    expect(printSrc).toContain("options.approvalChannel === 'stream-json'")
  })

  test('② permission_mode 回执 v1（W-APPROVALRULES-1 W2）：首个推理/工具动作前站点（零工具轮也发）+ v/workspace_id 契约字段 + Auto fail-closed 独立失败事件（契约钉）', () => {
    const printSrc = readFileSync(
      join(import.meta.dir, '..', '..', 'src', 'cli', 'print.ts'),
      'utf8',
    )
    // v1 形：subtype + v + workspace_id（workspaceIdentity 单源）+ 恒发
    // 站点（stream-json 门内 loop 装配前；0.1.154 首工具惰性站点已裁）
    expect(printSrc).toContain("subtype: 'permission_mode'")
    expect(printSrc).toContain('computeWorkspaceId(process.cwd())')
    expect(printSrc).toContain('v: 1')
    expect(printSrc).not.toContain('permissionModeReceiptSent')
    // Auto fail-closed：判定走 W1a 单源 + 独立失败事件 + 非零退出
    expect(printSrc).toContain("subtype: 'permission_mode_failed'")
    expect(printSrc).toContain("requested: 'auto'")
    expect(printSrc).toContain('resolvePermissions({')
    expect(printSrc).toContain('process.exit(1)')
  })

  test('③ 决策→verdict 映射契约（print.ts checkPermission 审批分支）：approved→allow / denied→deny / expired→deny(reason=expired) / closed→deny(fail-closed)', () => {
    // 映射 inline 于 print.ts checkPermission（~1301-1330）——tests-only
    // 约束下采契约钉形（锁文本先例）：四支 reason 字面 + fail-closed 分支
    // 逐字在场。行为面由 channel 层三决策值腿（上 describe）+ pw 审批腿
    //（AtlasWeb e2e 20 approve / 21 deny）端到端覆盖采认（⑤ 免单测）。
    const printSrc = readFileSync(
      join(import.meta.dir, '..', '..', 'src', 'cli', 'print.ts'),
      'utf8',
    )
    // approved → allow
    expect(printSrc).toContain("if (decision === 'approved')")
    expect(printSrc).toContain('{ allowed: true }')
    // denied / expired → deny + reason 区分（expired 独立 reason）
    expect(printSrc).toContain("'approval expired'")
    expect(printSrc).toContain("'approval denied'")
    expect(printSrc).toContain("decision === 'expired'")
    // closed（EOF）→ ApprovalStreamClosedError → deny reason（fail-closed 零悬挂）
    expect(printSrc).toContain('error instanceof ApprovalStreamClosedError')
    expect(printSrc).toContain("'approval stream closed before decision'")
    // C1-g 优先序：审批通道分支先于 SDK prompt 路由（hasPromptRoute）
    //（W3：两分支加 !autoDecide 门——auto ask 层交分类器，路由分支封禁）
    const approvalIdx = printSrc.indexOf('if (verdict.ask && approvalChannel && !autoDecide)')
    const promptIdx = printSrc.indexOf('if (verdict.ask && hasPromptRoute && !autoDecide)')
    expect(approvalIdx).toBeGreaterThan(-1)
    expect(promptIdx).toBeGreaterThan(approvalIdx)
  })
})

// ── W4（0.1.156 候）decide_and_save 通道腿（冻结契约 §2/§8 落钉 A/C）──
type DecideAndSaveResult =
  | { ok: true; ruleId: string; revision: number }
  | {
      ok: false
      errorCode:
        | 'invalid_request'
        | 'scope_denied'
        | 'expired'
        | 'cancelled'
        | 'already_consumed'
        | 'stale'
        | 'policy_denied'
        | 'storage_error'
    }

describe('W4 decide_and_save 通道腿', () => {
  function makeChannelWithSave(
    input: QueueInput,
    decideAndSave: (req: {
      approvalId: string
      operationId: string
      offerId: string
      scope: 'session' | 'workspace'
      expectedRevision: number
    }) => DecideAndSaveResult | Promise<DecideAndSaveResult>,
    warns: string[] = [],
  ) {
    const written: Array<Record<string, unknown>> = []
    const channel = new StreamJsonApprovalChannel({
      write: async message => {
        written.push(message)
      },
      input,
      warn: line => warns.push(line),
      decideAndSave,
    })
    return { channel, written }
  }

  test('committed：approval_rule_result committed + 决策 approved（digest complete）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    const { channel, written } = makeChannelWithSave(
      input,
      () => ({ ok: true, ruleId: 'rule-1', revision: 3 }),
      warns,
    )
    const pending = channel
      .requestApproval({
        toolName: 'WebSearch',
        input: { query: 'atlas' },
        sessionId: 's-1',
      })
      .then(decision => ({ decision, written: [...written] }))
    await new Promise(resolve => setTimeout(resolve, 20))
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: (await firstApprovalId(written)) ?? '',
        operation_id: firstOperationId(written) ?? '',
        offer_id: 'offer-1',
        scope: 'session',
        expected_revision: 2,
      }),
    )
    const { decision, written: final } = await pending
    expect(decision).toBe('approved')
    const ruleResult = final.find(m => m['type'] === 'approval_rule_result')
    expect(ruleResult).toBeDefined()
    expect(ruleResult!['status']).toBe('committed')
    expect(ruleResult!['rule_id']).toBe('rule-1')
    expect(ruleResult!['revision']).toBe(3)
    expect(ruleResult!['operation_id']).toBe(firstOperationId(final))
  })

  test('保存失败：failed 事件（八枚举码）+ 决策仍 approved（不拖累）', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannelWithSave(input, () => ({
      ok: false as const,
      errorCode: 'stale',
    }))
    const pending = channel
      .requestApproval({
        toolName: 'WebSearch',
        input: { query: 'atlas' },
        sessionId: 's-1',
      })
      .then(decision => ({ decision, written: [...written] }))
    await new Promise(resolve => setTimeout(resolve, 20))
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: firstApprovalId(written) ?? '',
        operation_id: firstOperationId(written) ?? '',
        offer_id: 'offer-1',
        scope: 'workspace',
        expected_revision: 0,
      }),
    )
    const { decision, written: final } = await pending
    expect(decision).toBe('approved')
    const ruleResult = final.find(m => m['type'] === 'approval_rule_result')
    expect(ruleResult!['status']).toBe('failed')
    expect(ruleResult!['error']).toBe('stale')
  })

  test('invalid_request：缺 operation_id/offer_id 非 string → failed + 继续等待（不消费决策）', async () => {
    const input = new QueueInput()
    const warns: string[] = []
    let called = 0
    const { channel, written } = makeChannelWithSave(
      input,
      () => {
        called += 1
        return { ok: true, ruleId: 'r', revision: 1 }
      },
      warns,
    )
    const pending = channel
      .requestApproval({
        toolName: 'WebSearch',
        input: { query: 'atlas' },
        sessionId: 's-1',
      })
      .then(decision => ({ decision, written: [...written] }))
    await new Promise(resolve => setTimeout(resolve, 20))
    // 第一行：offer_id 缺失 → invalid_request
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: firstApprovalId(written) ?? '',
        operation_id: firstOperationId(written) ?? '',
        scope: 'session',
        expected_revision: 0,
      }),
    )
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(called).toBe(0)
    expect(
      written.find(m => m['type'] === 'approval_rule_result')!['error'],
    ).toBe('invalid_request')
    // 第二行：合规 decide_and_save → 消费
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: firstApprovalId(written) ?? '',
        operation_id: firstOperationId(written) ?? '',
        offer_id: 'offer-1',
        scope: 'session',
        expected_revision: 0,
      }),
    )
    const { decision, written: final } = await pending
    expect(called).toBe(1)
    expect(decision).toBe('approved')
    expect(final.filter(m => m['type'] === 'approval_rule_result')).toHaveLength(2)
  })

  test('operation_id 不匹配 → invalid_request（D8 绑定面）', async () => {
    const input = new QueueInput()
    let called = 0
    const { channel, written } = makeChannelWithSave(
      input,
      () => {
        called += 1
        return { ok: true, ruleId: 'r', revision: 1 }
      },
    )
    const pending = channel
      .requestApproval({
        toolName: 'WebSearch',
        input: { query: 'atlas' },
        sessionId: 's-1',
      })
      .then(decision => ({ decision, written: [...written] }))
    await new Promise(resolve => setTimeout(resolve, 20))
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: firstApprovalId(written) ?? '',
        operation_id: 'wrong-operation',
        offer_id: 'offer-1',
        scope: 'session',
        expected_revision: 0,
      }),
    )
    // EOF 结束等待（决策未被消费——循环继续）
    input.end()
    await expect(pending.then(r => r.decision)).rejects.toBeInstanceOf(
      ApprovalStreamClosedError,
    )
    expect(called).toBe(0)
    expect(
      written.find(m => m['type'] === 'approval_rule_result')!['error'],
    ).toBe('invalid_request')
  })

  test('approval_request 附 rule_offer（v + offer 五字段展开）', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannelWithSave(input, () => ({
      ok: true,
      ruleId: 'r',
      revision: 1,
    }))
    const pending = channel.requestApproval({
      toolName: 'WebSearch',
      input: { query: 'atlas' },
      sessionId: 's-1',
      ruleOffer: {
        offer_id: 'offer-9',
        preview: 'p',
        scopes: ['session', 'workspace'],
        expires_at: '2026-12-20T00:10:00.000Z',
        revision: 2,
      },
    })
    await new Promise(resolve => setTimeout(resolve, 20))
    input.push(
      JSON.stringify({
        type: 'approval_response',
        approval_id: firstApprovalId(written) ?? '',
        decision: 'approved',
      }),
    )
    await pending
    const req = written.find(m => m['type'] === 'approval_request')
    const offer = req!['rule_offer'] as Record<string, unknown>
    expect(offer['v']).toBe(1)
    expect(offer['offer_id']).toBe('offer-9')
    expect(offer['scopes']).toEqual(['session', 'workspace'])
    expect(offer['revision']).toBe(2)
  })

  test('decide_and_save + digest state≠complete → denied fail-closed（保存事件仍发）', async () => {
    const input = new QueueInput()
    const { channel, written } = makeChannelWithSave(input, () => ({
      ok: true,
      ruleId: 'r',
      revision: 1,
    }))
    const pending = channel
      .requestApproval({
        toolName: 'Edit',
        input: { file_path: '/x', old_string: 'a', new_string: 'b' },
        sessionId: 's-1',
      })
      .then(decision => ({ decision, written: [...written] }))
    await new Promise(resolve => setTimeout(resolve, 20))
    input.push(
      JSON.stringify({
        type: 'approval_decide_and_save',
        approval_id: firstApprovalId(written) ?? '',
        operation_id: firstOperationId(written) ?? '',
        offer_id: 'offer-1',
        scope: 'session',
        expected_revision: 0,
      }),
    )
    const { decision } = await pending
    expect(decision).toBe('denied')
  })
})

/** 从已写 approval_request 中取 approval_id（测试辅助）。 */
function firstApprovalId(
  written: Array<Record<string, unknown>>,
): string | undefined {
  const req = written.find(m => m['type'] === 'approval_request')
  return req?.['approval_id'] as string | undefined
}

function firstOperationId(
  written: Array<Record<string, unknown>>,
): string | undefined {
  const req = written.find(m => m['type'] === 'approval_request')
  return req?.['operation_id'] as string | undefined
}

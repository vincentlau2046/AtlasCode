/**
 * transcript 搜索文本面（E-7 S-7d d2，§8.49）：旧仓 utils/transcriptSearch.ts
 * 202L 逐字随迁（renderableSearchText / computeSearchText / toolUseSearchText /
 * toolResultSearchText + WeakMap 缓存 + RENDERED_AS_SENTINEL 防虚影 + system-reminder
 * 剥离）。算法体逐字；仅类型面 delta 登记如下。
 *
 * 裁面 / 解耦登记（H6 前向接缝——预声明接缝非遗漏，复审勿当遗漏重提）：
 *   - INTERRUPT_MESSAGE / INTERRUPT_MESSAGE_FOR_TOOL_USE：旧仓 utils/messages.ts:218-220
 *     （shell 消息域）→ 本域内化常量（串逐字），使搜索文本面与 shell 消息域解耦；
 *     shell /interrupt 渲染面自持副本（跨波重复，UI 波登记）。
 *   - RenderableMessage：旧仓 types/message.ts:30 `RenderableMessage = Message`
 *     （Message = 带 `[key: string]: any` 索引签名的宽接口，非 union；审视 N-3
 *     措辞订正）→ 本域最小形（types.ts：computeSearchText 消费 6 型面 +
 *     toolUseResult duck 面；兼容口径 = 运行时对象层，旧 TS 宽类型不可直接
 *     赋给字面量判别联合）；UI 渲染消费面 = REPL /transcript 搜索波，前向接缝。
 *   - ContentBlock 类型面 delta：旧仓 types/atlas.ts:1 `[key: string]: any` → 新仓
 *     shared/types.ts:20 收窄 `[key: string]: unknown`；本文件 b.text 3 处直接索引
 *     以 `as string` 还原 string 面（TextBlock 形 { type: 'text'; text: string }，
 *     cast 健全），算法体零 delta。
 *   - 探针锚点 P-S4：toolResultSearchText `if (typeof o.stdout === 'string')` 支
 *     （Bash {stdout,stderr} duck 形；删支 → func/unit duck 测恰 1 红）。
 */
import type { RenderableMessage } from './types'

/** 旧仓 utils/messages.ts:218 逐字（解耦登记见文件头）。 */
export const INTERRUPT_MESSAGE = '[Request interrupted by user]'
/** 旧仓 utils/messages.ts:219-220 逐字（解耦登记见文件头）。 */
export const INTERRUPT_MESSAGE_FOR_TOOL_USE =
  '[Request interrupted by user for tool use]'

const SYSTEM_REMINDER_CLOSE = '</system-reminder>'

// UserTextMessage.tsx:~84 replaces these with <InterruptedByUser />
// (renders 'Interrupted · /issue...'). Raw text never appears on screen;
// searching it yields phantom matches — /terr → in[terr]upted.
const RENDERED_AS_SENTINEL = new Set([
  INTERRUPT_MESSAGE,
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
])

const searchTextCache = new WeakMap<RenderableMessage, string>()

/** Flatten a RenderableMessage to lowercased searchable text. WeakMap-
 *  cached — messages are append-only and immutable so a hit is always
 *  valid. Lowercased at cache time: the only caller immediately
 *  .toLowerCase()d the result, re-lowering ~1.5MB on every keystroke
 *  (the backspace hang). Returns '' for non-searchable types. */
export function renderableSearchText(msg: RenderableMessage): string {
  const cached = searchTextCache.get(msg)
  if (cached !== undefined) return cached
  const result = computeSearchText(msg).toLowerCase()
  searchTextCache.set(msg, result)
  return result
}

/** Match a lowercased literal against visible text and return its original snippet. */
export function renderableSearchSnippet(
  msg: RenderableMessage,
  lowercaseNeedle: string,
): string | undefined {
  const text = computeSearchText(msg)
  const folded = text.toLowerCase()
  let start = folded.indexOf(lowercaseNeedle)
  if (start === -1) return undefined

  if (folded.length !== text.length) {
    // Whole-string lowercasing above preserves contextual mappings such as final
    // sigma. Here only widths matter. A hit inside an expansion belongs to its
    // source character (for example, the combining dot produced by İ).
    let remaining = start
    start = 0
    for (const codePoint of text) {
      const width = codePoint.toLowerCase().length
      if (remaining < width) break
      remaining -= width
      start += codePoint.length
    }
  }

  // 512 code points need at most 1024 UTF-16 units. Bound the conversion first.
  return Array.from(text.slice(start, start + 1024)).slice(0, 512).join('')
}

function computeSearchText(msg: RenderableMessage): string {
  let raw = ''
  switch (msg.type) {
    case 'user': {
      const c = msg.message.content
      if (typeof c === 'string') {
        raw = RENDERED_AS_SENTINEL.has(c) ? '' : c
      } else {
        const parts: string[] = []
        for (const b of c) {
          if (b.type === 'text') {
            // 类型面 delta：旧 any → 新 unknown（shared/types.ts:20），见文件头登记
            const text = b.text as string
            if (!RENDERED_AS_SENTINEL.has(text)) parts.push(text)
          } else if (b.type === 'tool_result') {
            // b.content is the MODEL-facing serialization (from each tool's
            // mapToolResultToToolResultBlockParam) — adds system-reminders,
            // <persisted-output> wrappers, backgroundInfo strings,
            // CYBER_RISK_MITIGATION_REMINDER. The UI
            // renders msg.toolUseResult (the tool's native Out) via
            // renderToolResultMessage — DIFFERENT text. Indexing b.content
            // yields phantoms: /malware → matches the reminder, /background
            // → matches the model-only ID string, none render.
            //
            // Duck-type the native Out instead. Covers the common shapes:
            // Bash {stdout,stderr}, Grep {content,filenames}, Read
            // {file.content}. Unknown shapes index empty — under-count is
            // honest, phantom is a lie. Proper fix is per-tool
            // extractSearchText(Out) on the Tool interface (TODO).
            parts.push(toolResultSearchText(msg.toolUseResult))
          }
        }
        raw = parts.join('\n')
      }
      break
    }
    case 'assistant': {
      const c = msg.message.content
      if (Array.isArray(c)) {
        // text blocks + tool_use inputs. tool_use renders as "⏺ Bash(cmd)"
        // — the command/pattern/path is visible and searchable-expected.
        // Skip thinking (hidden by hidePastThinking in transcript mount).
        raw = c
          .flatMap(b => {
            if (b.type === 'text')
              // 类型面 delta：旧 any → 新 unknown（shared/types.ts:20），见文件头登记
              return [b.text as string]
            if (b.type === 'tool_use') return [toolUseSearchText(b.input)]
            return []
          })
          .join('\n')
      }
      break
    }
    case 'attachment': {
      // relevant_memories renders full m.content in transcript mode
      // (AttachmentMessage.tsx <Ansi>{m.content}</Ansi>). Visible but
      // unsearchable without this — [ dump finds it, / doesn't.
      if (msg.attachment.type === 'relevant_memories') {
        // pack 严格 tsconfig（noUncheckedIndexedAccess 域）窄化：memories 可
        // 缺席 → 空串（搜索面无内容可索引，与渲染面守卫同族）
        raw = (msg.attachment.memories ?? []).map(m => m.content).join('\n')
      } else if (
        // Mid-turn prompts — queued while an agent is running. Render via
        // UserTextMessage (AttachmentMessage.tsx:~348). stickyPromptText
        // (VirtualMessageList.tsx:~103) has the same guards — mirror here.
        msg.attachment.type === 'queued_command' &&
        msg.attachment.commandMode !== 'task-notification' &&
        !msg.attachment.isMeta
      ) {
        const p = msg.attachment.prompt
        raw =
          typeof p === 'string'
            ? p
            : (p ?? [])
                .flatMap(b =>
                  // 类型面 delta：旧 any → 新 unknown（shared/types.ts:20），见文件头登记
                  b.type === 'text' ? [b.text as string] : [],
                )
                .join('\n')
      }
      break
    }
    case 'collapsed_read_search': {
      // relevant_memories attachments are absorbed into collapse groups
      // (collapseReadSearch.ts); their content is visible in transcript mode
      // via CollapsedReadSearchContent, so mirror it here for / search.
      if (msg.relevantMemories) {
        raw = msg.relevantMemories.map(m => m.content).join('\n')
      }
      break
    }
    default:
      // grouped_tool_use, system — no text content
      break
  }
  // Strip <system-reminder> anywhere — Claude context, not user-visible.
  // Mid-message on cc -c resumes (memory reminders between prompt lines).
  let t = raw
  let open = t.indexOf('<system-reminder>')
  while (open >= 0) {
    const close = t.indexOf(SYSTEM_REMINDER_CLOSE, open)
    if (close < 0) break
    t = t.slice(0, open) + t.slice(close + SYSTEM_REMINDER_CLOSE.length)
    open = t.indexOf('<system-reminder>')
  }
  return t
}

/** Tool invocation display: renderToolUseMessage shows input fields like
 *  command (Bash), pattern (Grep), file_path (Read/Edit), prompt (Agent).
 *  Same duck-type strategy as toolResultSearchText — known field names,
 *  unknown → empty. Under-count > phantom. */
export function toolUseSearchText(input: unknown): string {
  if (!input || typeof input !== 'object') return ''
  const o = input as Record<string, unknown>
  const parts: string[] = []
  // renderToolUseMessage typically shows one or two of these as the
  // primary argument. tool_name itself is in the "⏺ Bash(...)" chrome,
  // handled by under-count (the overlay matches it but we don't count it).
  for (const k of [
    'command',
    'pattern',
    'file_path',
    'path',
    'prompt',
    'description',
    'query',
    'url',
    'skill', // SkillTool
  ]) {
    const v = o[k]
    if (typeof v === 'string') parts.push(v)
  }
  // args[] (Tmux/TungstenTool), files[] (SendUserFile) — tool-use
  // renders the joined array as the primary display. Under-count > skip.
  for (const k of ['args', 'files']) {
    const v = o[k]
    if (Array.isArray(v) && v.every(x => typeof x === 'string')) {
      parts.push((v as string[]).join(' '))
    }
  }
  return parts.join('\n')
}

/** Duck-type the tool's native Out for searchable text. Known shapes:
 *  {stdout,stderr} (Bash/Shell), {content} (Grep), {file:{content}} (Read),
 *  {filenames:[]} (Grep/Glob), {output} (generic). Falls back to concating
 *  all top-level string fields — crude but better than indexing model-chatter.
 *  Empty for unknown shapes: under-count > phantom. */
export function toolResultSearchText(r: unknown): string {
  if (!r || typeof r !== 'object') return typeof r === 'string' ? r : ''
  const o = r as Record<string, unknown>
  // Known shapes first (common tools).
  if (typeof o.stdout === 'string') {
    const err = typeof o.stderr === 'string' ? o.stderr : ''
    return o.stdout + (err ? '\n' + err : '')
  }
  if (
    o.file &&
    typeof o.file === 'object' &&
    typeof (o.file as { content?: unknown }).content === 'string'
  ) {
    return (o.file as { content: string }).content
  }
  // Known output-field names only. A blind walk would index metadata
  // the UI doesn't show (rawOutputPath, backgroundTaskId, filePath,
  // durationMs-as-string). Allowlist the fields tools actually render.
  // Tools not matching any shape index empty — add them here as found.
  const parts: string[] = []
  for (const k of ['content', 'output', 'result', 'text', 'message']) {
    const v = o[k]
    if (typeof v === 'string') parts.push(v)
  }
  for (const k of ['filenames', 'lines', 'results']) {
    const v = o[k]
    if (Array.isArray(v) && v.every(x => typeof x === 'string')) {
      parts.push((v as string[]).join('\n'))
    }
  }
  return parts.join('\n')
}

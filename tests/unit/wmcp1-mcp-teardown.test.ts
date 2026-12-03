/**
 * W-MCP-1 判别单测 —— MCP transport 子进程句柄挂起根修三格静态判形
 * （工单 docs/2026-11-30-wmcp1-mcp-handle-teardown-ticket.md §1/§2）。
 *
 * 格 1（headless 出口 teardown）：print.ts runHeadless 公共尾 MCP 终结序
 *   —— closeAll 调用 + failsafe timer（budget max(2000, 750×N)）+ settle 后
 *   clearTimeout（try/finally 形）+ 空面（N=0）不臂 + unref。
 * 格 2（pending 态 closeAll 补漏）：pendingChildren 旁账——声明 /
 *   connectStdio spawn 后 set / connectOnce finally 清 / closeAll 遍历
 *   pendingChildren 直处理 terminateChild；头注「4 态」字面清零（勘正义务）。
 * 格 3（TUI gracefulShutdown 接入）：closeAll 插入序 = runCleanupFunctions
 *   之后、executeSessionEndHooks 之前。
 * 调用点枚计：closeAll 产品调用点 2→4（handlers/mcp.ts ×2 + print.ts +
 *   gracefulShutdown；interface decl / impl / 测试 reset 不计产品）。
 *
 * I/O 面：只读 src（kernel-state-seam 先例范型）→ unit 层。
 */
import { describe, test, expect } from 'bun:test'
import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'

const REPO = join(import.meta.dir, '..', '..')
const SRC = join(REPO, 'src')

function readSrc(rel: string): string {
  return readFileSync(join(SRC, rel), 'utf8')
}

/** 递归收集 src 下 .ts/.tsx 文件（相对路径）。 */
function walkSrc(dir = SRC): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...walkSrc(p))
    else if (e.name.endsWith('.ts') || e.name.endsWith('.tsx')) out.push(p)
  }
  return out
}

describe('W-MCP-1 格 1: headless 出口 MCP 终结序（print.ts）', () => {
  const src = readSrc('cli/print.ts')

  test('runHeadless 公共尾含 closeAll 调用（W-MCP-1 格 1 锚注在场）', () => {
    expect(src).toContain('W-MCP-1 格 1')
    expect(src).toContain('await mcpManager.closeAll()')
  })

  test('failsafe timer 形：budget max(2000, 750×N) + unref + forceExit(0)', () => {
    expect(src).toContain('Math.max(2_000, 750 * mcpExitCount)')
    expect(src).toContain('mcpTeardownTimer.unref()')
    // forceExit(0) 仅在 timer 回调内（掩蔽防护：settle 后 clearTimeout）
    expect(src).toContain('process.exit(0)')
  })

  test('settle 后 clearTimeout（try/finally 形——timer 仅罩 MCP 终结段）', () => {
    expect(src).toMatch(
      /try \{\s*await mcpManager\.closeAll\(\)\s*\} finally \{\s*clearTimeout\(mcpTeardownTimer\)\s*\}/,
    )
  })

  test('空面（N=0）不臂 timer', () => {
    expect(src).toContain('if (mcpExitCount > 0)')
  })

  test('N 口径 = connected 数 + pending 数（getPendingServerNames 消费）', () => {
    expect(src).toContain("getPendingServerNames()")
    expect(src).toContain("c.type === 'connected'")
  })

  test('终结序位置：closeAll 在 flushDebugSink 之前（closeAll 日志入 sink）', () => {
    expect(src.indexOf('await mcpManager.closeAll()')).toBeGreaterThan(-1)
    expect(src.indexOf('await mcpManager.closeAll()')).toBeLessThan(
      src.lastIndexOf('await flushDebugSink()'),
    )
  })
})

describe('W-MCP-1 格 2: pendingChildren 旁账（mcpConnectionManager.ts）', () => {
  const src = readSrc('mcp/mcpConnectionManager.ts')

  test('pendingChildren Map 声明在场（ChildProcess 旁账）', () => {
    expect(src).toMatch(/const pendingChildren = new Map<string, ChildProcess>\(\)/)
  })

  test('connectStdio spawn 后 set（旁账登记）', () => {
    const spawnIdx = src.indexOf('spawnMcpStdioClient({')
    const setIdx = src.indexOf('pendingChildren.set(name, child)')
    expect(spawnIdx).toBeGreaterThan(-1)
    expect(setIdx).toBeGreaterThan(-1)
    // set 紧随 spawn（同函数域内、且在 connectOnce finally 之前）
    expect(setIdx).toBeGreaterThan(spawnIdx)
  }, 60_000)

  test('connectOnce finally 清账（成功/失败都清）', () => {
    // finally 块内 pending.delete 与 pendingChildren.delete 并置
    expect(src).toMatch(
      /finally \{[\s\S]*?pending\.delete\(name\)[\s\S]*?pendingChildren\.delete\(name\)[\s\S]*?\}/,
    )
  })

  test('closeAll 遍历 pendingChildren 直处理 terminateChild（补漏）', () => {
    const closeAllIdx = src.indexOf('async closeAll()')
    const pendingLoopIdx = src.indexOf('for (const [name, child] of [...pendingChildren])')
    expect(closeAllIdx).toBeGreaterThan(-1)
    expect(pendingLoopIdx).toBeGreaterThan(closeAllIdx)
    expect(src).toContain('await terminateChild(name, child)')
  })

  test('头注「4 态」字面清零（勘正义务：connections 实存 connected/failed 两态）', () => {
    // 「4 态」仅允许在勘正注记中自引 1 次（「4 态」与实况不符勘正）；
    // 旧「connections Map（4 态）」描述形清零。
    expect(src.split('4 态').length - 1).toBe(1)
    expect(src).not.toContain('connections Map（4 态）')
    expect(src).toContain('connected/failed 两态')
  })
})

describe('W-MCP-1 格 3: TUI gracefulShutdown 接入（gracefulShutdown.ts）', () => {
  const src = readSrc('tui/utils/gracefulShutdown.ts')

  test('import getMcpConnectionManager 在场（门面 import，STR-1 index.ts 出口）', () => {
    expect(src).toContain("import { getMcpConnectionManager } from '../../mcp'")
  })

  test('插入序：runCleanupFunctions → closeAll → executeSessionEndHooks', () => {
    const cleanupIdx = src.indexOf('await runCleanupFunctions()')
    const closeAllIdx = src.indexOf('getMcpConnectionManager().closeAll()')
    const hooksIdx = src.indexOf('await executeSessionEndHooks(')
    expect(cleanupIdx).toBeGreaterThan(-1)
    expect(closeAllIdx).toBeGreaterThan(cleanupIdx)
    expect(hooksIdx).toBeGreaterThan(closeAllIdx)
  })

  test('终结失败不阻断 shutdown（try/catch 形）', () => {
    expect(src).toMatch(
      /try \{\s*await getMcpConnectionManager\(\)\.closeAll\(\)\s*\} catch \{/,
    )
  })
})

describe('W-MCP-1 调用点枚计: closeAll 产品调用点 2→4', () => {
  test('src 全域 .closeAll() 调用点 = 5（产品 4 + manager 内测试 reset 1）', () => {
    // 工单 §2 Δ 预注册口径（产品调用点计 2→4）。`.closeAll()` 点形全域
    // 代码行实况 = 5：产品 4（handlers/mcp.ts :297/:374 + print.ts 格 1 +
    // gracefulShutdown.ts 格 3）+ manager 内 resetMcpConnectionManager
    // singleton.closeAll()（测试面）；interface decl / impl 无点形不计；
    // ide.ts closeAllDiffTabs 异名不计；handlers/mcp.ts :30 头注引用行
    // 注释剥离不计。
    const hits: string[] = []
    for (const f of walkSrc()) {
      const lines = readFileSync(f, 'utf8').split('\n')
      lines.forEach((line, i) => {
        // 代码行口径：剥注释行（工单 §2：grep 全文本代码行；handlers/mcp.ts
        // :30 头注引用行不计）
        const trimmed = line.trim()
        if (
          trimmed.startsWith('*') ||
          trimmed.startsWith('//') ||
          trimmed.startsWith('/*')
        ) {
          return
        }
        if (line.includes('.closeAll()')) {
          hits.push(`${f.replace(SRC + '/', '')}:${i + 1}`)
        }
      })
    }
    // 产品 4：handlers/mcp.ts ×2 + print.ts ×1 + gracefulShutdown.ts ×1
    const product = hits.filter(h => {
      const f = h.split(':')[0]
      return (
        f === 'cli/handlers/mcp.ts' ||
        f === 'cli/print.ts' ||
        f === 'tui/utils/gracefulShutdown.ts'
      )
    })
    expect(product.filter(h => h.startsWith('cli/handlers/mcp.ts')).length).toBe(2)
    expect(product.filter(h => h.startsWith('cli/print.ts')).length).toBe(1)
    expect(
      product.filter(h => h.startsWith('tui/utils/gracefulShutdown.ts')).length,
    ).toBe(1)
    // 全域总数 = 产品 4 + manager 内测试 reset（singleton.closeAll）= 5
    expect(hits.length).toBe(5)
  })
})

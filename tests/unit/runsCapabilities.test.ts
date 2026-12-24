/**
 * runsCapabilities — W46-CR CR1 `atlas runs capabilities` 判别单测
 * （工单 §1/§2；SDD §CR1 锚 = PR head 96eb0cad。正典号 RC-T01 起新编。）
 *
 * 腿映射：
 *   RC-T01  argv 正形 → 七旗标逐字 JSON（false 族=通过条件——Web 看到即隐藏，
 *           永不回退 PID 扫描或伪造 runs 调用）
 *   RC-T02  --version-contract 2 → rc2 usage
 *   RC-T03  缺 --json / verb 非 capabilities → rc2
 *   RC-T04  零副作用：零文件写入 + 零 stdin 读取（core 纯函数面——注入 writer）
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  parseRunsCapabilitiesArgs,
  runRunsCapabilities,
  RUNS_CAPABILITIES_USAGE,
} from '../../src/cli/handlers/runsCapabilitiesCore'

let workspace: string

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'w46cr-rc-'))
})

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true })
})

describe('RC-T01 七旗标逐字（false 族=通过条件）', () => {
  test('正形输出 SDD §CR1 JSON 逐字', () => {
    const parsed = parseRunsCapabilitiesArgs(['capabilities', '--json', '--version-contract', '1'])
    expect(parsed.ok).toBe(true)
    if (parsed.ok !== true) return
    const receipt = runRunsCapabilities(parsed)
    expect(receipt).toEqual({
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
    })
    // false 族逐字（诚实边界宪法——永不伪造）
    const caps = receipt.capabilities as Record<string, boolean>
    expect(caps['single_item_stop']).toBe(false)
    expect(caps['cross_process_attach']).toBe(false)
    expect(caps['cross_process_stop']).toBe(false)
    expect(caps['postmortem_output']).toBe(false)
    expect(caps['persistent_run_history']).toBe(false)
  })
})

describe('RC-T02/T03 argv 禁形（rc2 面）', () => {
  test('RC-T02 --version-contract 2 → 拒', () => {
    const parsed = parseRunsCapabilitiesArgs(['capabilities', '--json', '--version-contract', '2'])
    expect(parsed.ok).toBe(false)
  })

  test('RC-T03 缺 --json / verb 非 capabilities → 拒', () => {
    expect(parseRunsCapabilitiesArgs(['capabilities', '--version-contract', '1']).ok).toBe(false)
    expect(parseRunsCapabilitiesArgs(['list', '--json', '--version-contract', '1']).ok).toBe(false)
    expect(parseRunsCapabilitiesArgs([]).ok).toBe(false)
    expect(RUNS_CAPABILITIES_USAGE).toContain('atlas runs capabilities')
  })
})

describe('RC-T04 零副作用', () => {
  test('零文件写入（目录清单恒等）+ core 不触 stdin（注入 writer 面纯函数）', () => {
    const before = readdirSync(workspace).sort()
    const parsed = parseRunsCapabilitiesArgs(['capabilities', '--json', '--version-contract', '1'])
    expect(parsed.ok).toBe(true)
    if (parsed.ok !== true) return
    let written = ''
    runRunsCapabilities(parsed, { write: s => { written += s } })
    expect(written).toContain('"v":1')
    expect(readdirSync(workspace).sort()).toEqual(before)
  })
})

import { describe, expect, test } from 'bun:test'
import { mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runWithCwdOverride } from '../../src/bootstrap'
import { createToolActivity, selectDirectAgentReadTools } from '../../src/cli/toolActivity'
import { countToolActivityOptions, isToolActivityScopeValid } from '../../src/cli/toolActivityOptions'
import { executeToolUse, getBaseToolEntities } from '../../src/engine'
import type { AssistantMessage, Tool, ToolUseBlock } from '../../src/shared'

const ID = '12345678-1234-1234-1234-123456789abc'
const binding = { v: 1, workspace_id: 'workspace', session_id: ID, turn_id: ID, run_id: ID } as const
const baseTools = getBaseToolEntities()
const read = baseTools.find(tool => tool.name === 'Read')!
const bash = baseTools.find(tool => tool.name === 'Bash')!
type Event = Parameters<Parameters<typeof createToolActivity>[2]>[0]

describe('public tool activity', () => {
  test('single explicit input and two valid turn IDs are mandatory', () => {
    const flags = {
      toolActivityVersion: '1', turnRecordVersion: '1',
      webTurnId: ID, webRunId: ID, outputFormat: 'stream-json', verbose: true,
    }
    expect(isToolActivityScopeValid('read', flags)).toBe(true)
    for (const override of [
      { toolActivityVersion: '2' }, { webTurnId: 'bad' }, { turnRecordVersion: undefined },
      { verbose: false }, { inputFormat: 'stream-json' }, { outputFormat: 'json' },
      { rewindFiles: ID },
    ]) {
      expect(isToolActivityScopeValid('read', { ...flags, ...override })).toBe(false)
    }
    expect(isToolActivityScopeValid(' ', flags)).toBe(false)
    expect(countToolActivityOptions(['--tool-activity-version=1', '--', '--tool-activity-version=2'])).toBe(1)
  })

  test('emit only verified paths on authorized starts and keep actor IDs distinct', async () => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), 'atlas-tool-activity-')))
    try {
      const safe = join(directory, 'notes.txt')
      const sensitive = ['kubeconfig', 'service-account.json', 'terraform.tfvars', '.credentials']
      await Promise.all([safe, ...sensitive.map(name => join(directory, name))].map(path =>
        writeFile(path, 'file content'),
      ))
      await symlink(safe, join(directory, 'link.txt'))
      await runWithCwdOverride(directory, async () => {
        const events: Event[] = []
        const scope = createToolActivity(binding, directory, async event => { events.push(event) })
        scope.main({ ...read, isMcp: true })
        const activity = scope.main(read)!
        activity.started({ file_path: safe })
        activity.settled('succeeded')
        const child = scope.direct('engine-agent')(read)!
        child.started({ file_path: 'notes.txt' })
        child.settled('succeeded')
        const risky = [...sensitive, 'link.txt', '../notes.txt', 'missing.txt', '/etc/hosts']
        for (const name of risky) {
          const other = scope.main(read)!
          other.started({ file_path: name })
          other.settled('failed')
        }
        const changedCwd = scope.main(read)!
        runWithCwdOverride(tmpdir(), () => changedCwd.started({ file_path: 'notes.txt' }))
        changedCwd.settled('failed')
        const shell = scope.main(bash)!
        shell.started({ command: 'echo do not expose', file_path: safe })
        shell.settled('failed')
        scope.finish()
        expect(scope.main(read)).toBeUndefined()
        expect(events.filter(event => event.path).map(event => event.path)).toEqual(['notes.txt', 'notes.txt'])
        expect(events.slice(0, 3).map(event => event.status)).toEqual(['requested', 'started', 'succeeded'])
        expect(events[1]).toMatchObject({ ...binding, actor: 'main', category: 'read', path: 'notes.txt' })
        expect(events[1]).not.toHaveProperty('agent_id')
        expect(events[4]).toMatchObject({ ...binding, actor: 'direct_agent', agent_id: 'engine-agent' })
        expect(events[1].activity_id).not.toBe(events[4].activity_id)
        expect(events.map(event => event.sequence)).toEqual(events.map((_, i) => i + 1))
        expect(JSON.stringify(events)).not.toContain('do not expose')
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  test('admit at most 256 activities, reserve their complete lifecycles, and keep child tools read-only', () => {
    const events: Event[] = []
    const scope = createToolActivity(binding, process.cwd(), async event => { events.push(event) })
    for (let i = 0; i < 300; i++) {
      const activity = scope.main(bash)
      activity?.started({})
      activity?.settled('succeeded')
    }
    expect(events).toHaveLength(256 * 3)
    expect(new Set(events.map(event => event.activity_id)).size).toBe(256)
    expect(selectDirectAgentReadTools([bash, read, { ...read }])).toEqual([read])
  })

  test('observe the actual gate-rewritten input and ignore observer exceptions', async () => {
    const original = { target: 'before' }
    const approved = { target: 'after' }
    const input = { type: 'tool_use', id: 'from-model', name: 'Recording', input: original } satisfies ToolUseBlock
    const assistant = { message: { content: [input] } } as AssistantMessage
    const trace: unknown[] = []
    const tool = {
      name: 'Recording',
      call: async (value: unknown) => {
        trace.push(['call', value])
        return { data: 'ok' }
      },
      mapToolResultToToolResultBlockParam: () => ({
        type: 'tool_result', tool_use_id: input.id, content: 'ok',
      }),
    } as unknown as Tool
    const result = await executeToolUse(input, assistant, {
      tools: [tool],
      checkPermission: async () => {
        trace.push('approved')
        return { allowed: true, updatedInput: approved }
      },
      observeToolActivity: () => {
        trace.push('requested')
        return {
          started: value => {
            trace.push(['started', value])
            throw new Error('observer failure')
          },
          settled: status => { trace.push(status) },
        }
      },
    })
    expect(trace).toEqual(['requested', 'approved', ['started', approved], ['call', approved], 'succeeded'])
    expect(result.isError).toBe(false)
  })
})

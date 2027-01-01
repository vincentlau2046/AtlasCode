import type { Tool } from '../../shared'
import { AgentTool } from './agent/AgentTool'
import { BashTool, type Out as BashOutput } from './bash/bashTool'
import { EditTool, GlobTool, GrepTool, ReadTool, WriteTool } from './files'

export type ToolActivityCategory = 'read' | 'search' | 'list' | 'write' | 'edit' | 'shell' | 'agent'

export function getToolActivityCategory(tool: Tool): ToolActivityCategory | undefined {
  if (tool === ReadTool) return 'read'
  if (tool === GrepTool) return 'search'
  if (tool === GlobTool) return 'list'
  if (tool === WriteTool) return 'write'
  if (tool === EditTool) return 'edit'
  if (tool === BashTool) return 'shell'
  if (tool === AgentTool) return 'agent'
}

export function didBuiltinShellFail(tool: Tool, data: unknown): boolean {
  if (tool !== BashTool || typeof data !== 'object' || data === null) return false
  const result = data as BashOutput
  return result.interrupted === true || (typeof result.exitCode === 'number' && result.exitCode !== 0)
}

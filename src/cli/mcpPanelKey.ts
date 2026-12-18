/**
 * W-MCPPANEL-1（0.1.151 候）W1 — MCP 面板专用密钥通道读端（fd 3）。
 *
 * W-PROVIDERSETTINGS-1（0.1.152 候）W1 抽取重锚：读端本体中性化迁入
 * `src/cli/fd3Key.ts`（SDD §4「复用或抽取中性读取器」；fd 3 管道形双域
 * 共用，用途前缀域分离在各自 revision 计算面）。本文件 = MCP 面兼容
 * 再导出壳：既有 MCP 消费面（mcpPanel handler / 单测夹具）API 面逐字
 * 不变（导出名 / 判别码 / 超时语义 / 密钥 Buffer 所有权全同——Fd3KeyError
 * 同类别名，instanceof 双向成立）。
 *
 * MCP 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD 交接版
 * 1.0 §4 / §4.1（宿主 spawn stdio[3] 写原始 32 字节 + EOF；同宿主生命周期
 * 复用同一 K；密钥不落 argv/env/日志）。
 */
import {
  FD3_KEY_BYTES,
  FD3_KEY_TIMEOUT_MS,
  Fd3KeyError,
  readFd3Key,
  type Fd3KeyErrorCode,
  type Fd3KeyOptions,
} from './fd3Key'

export const MCP_PANEL_KEY_BYTES = FD3_KEY_BYTES
export const MCP_PANEL_KEY_TIMEOUT_MS = FD3_KEY_TIMEOUT_MS
export type McpPanelKeyErrorCode = Fd3KeyErrorCode
export const McpPanelKeyError = Fd3KeyError
export type McpPanelKeyError = Fd3KeyError
export type McpPanelKeyOptions = Fd3KeyOptions

export function readMcpPanelKey(opts: McpPanelKeyOptions = {}): Promise<Buffer> {
  return readFd3Key(opts)
}

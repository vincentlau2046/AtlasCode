/**
 * W-MCPPANEL-1（0.1.151 候）W1 — MCP 面板专用密钥通道读端（fd 3）。
 *
 * 契约锚：docs/atlasweb-mcp-inventory-contract.md @26b20538 + SDD 交接版
 * 1.0 §4（两次调用如何共享密钥）/ §4.1（宿主↔CLI 最小互通协议）：
 *   - AtlasWeb 宿主启动时生成 32 字节随机密钥 K，经专用管道（stdio[3]）
 *     供给 inventory / probe 两次 CLI 调用（同宿主生命周期复用同一 K）
 *   - CLI 参数合法后读 fd 3：只接受专用管道 / 本地 socket，拒绝普通文件、
 *     终端、缺失（SDD「Node 可能自行复用 fd 3，先确认句柄类型再接管」）
 *   - 恰好 32 字节后 EOF：短包 / 超长 / 无 EOF / 提前断开 → 错
 *   - 限时（SDD 建议 500ms）内读毕；不从 stdin、环境或磁盘回退
 *   - 读端由本模块唯一管理：EOF 后主动关闭 fd；错误以判别码抛出
 *     （handler 面 exit 1 + stdout 恒空）；密钥 Buffer 由调用方在摘要
 *     完成后擦除（本模块不复制 K、不留引用、不序列化为字符串日志）
 *
 * 实现面：callback fs.read promisify 直读 raw fd 3（双运行时公共子集——
 * bun 下 fs.promises.read 对管道 fd 返回 bytesRead=undefined〔运行时差异
 * 实测，2026-12-17〕，FileHandle open-adopt 形亦不采纳 fd；callback 形
 * node/bun 均正确回传 bytesRead）。超时取消 = close(fd) 解阻塞 pending
 * read（单靠 Promise.race 留后台读 = SDD 6.3 禁形；race 仅提前结算，
 * fd 关闭为真取消，pending read 的 settle 在 finally 显式吞掉）。
 *
 * 域面：cli 域叶子模块（零 engine/tui import；boundaries 同 modelsResolve
 * handler 域纪律）。
 */
import { close as closeCb, fstatSync, read as readCb } from 'node:fs'
import { promisify } from 'node:util'

const readFd = promisify(readCb) as (
  fd: number,
  buffer: Buffer,
  offset: number,
  length: number,
  position: null,
) => Promise<{ bytesRead: number }>
const closeFd = promisify(closeCb) as (fd: number) => Promise<void>

/** 协议密钥长度（SDD §4.1：宿主 node:crypto.randomBytes(32)，原始 32 字节）。 */
export const MCP_PANEL_KEY_BYTES = 32

/** 默认读限时（SDD §4.1 建议 500ms；两端调整须同步夹具）。 */
export const MCP_PANEL_KEY_TIMEOUT_MS = 500

/** 判别码（handler 面统一映射 exit 1 + stdout 空；stderr 单行固定码）。 */
export type McpPanelKeyErrorCode =
  | 'channel-unavailable' // fd 3 缺失 / 非管道非 socket
  | 'protocol-violation' // 短包 / 超长 / 零字节 EOF / 通道半途失效
  | 'timeout' // 限时内未收满 32 字节 + EOF

export class McpPanelKeyError extends Error {
  readonly code: McpPanelKeyErrorCode
  constructor(code: McpPanelKeyErrorCode, message: string) {
    super(message)
    this.name = 'McpPanelKeyError'
    this.code = code
  }
}

export interface McpPanelKeyOptions {
  /** 读限时（测试缩时注入口；生产缺省 500ms）。 */
  timeoutMs?: number
}

/**
 * 读专用密钥通道（fd 3）：fstat 验型 → 限时累计读 → 恰 32 字节 + EOF
 * 校验 → 关 fd → 返回独占 Buffer（调用方摘要后负责清零）。
 *
 * 返回 Buffer 为调用方独占（本模块不复用、不留引用）；EOF 后 fd 已关闭
 * （重复消费不可能——两次调用各一条管道，宿主面保证）。
 */
export async function readMcpPanelKey(
  opts: McpPanelKeyOptions = {},
): Promise<Buffer> {
  const timeoutMs = opts.timeoutMs ?? MCP_PANEL_KEY_TIMEOUT_MS
  // ── 句柄类型确认（SDD：先确认句柄类型再接管）───────────────────────
  let stat: import('node:fs').Stats
  try {
    // eslint-disable-next-line custom-rules/no-sync-fs -- fd 3 验型须先于任何读面（继承 fd 非磁盘 I/O，无阻塞面；fs/promises 无 fstat 等价面）——W-MCPPANEL-1 段 L 残留正式重提（0.1.151 发布树 lint 4→3 还原，零产品 delta）
    stat = fstatSync(3)
  } catch {
    throw new McpPanelKeyError('channel-unavailable', 'mcp panel key fd 3 unavailable')
  }
  const isPipe = stat.isFIFO() || stat.isSocket()
  if (!isPipe) {
    // 普通文件 / 终端（character device）/ 其他 → 拒绝
    throw new McpPanelKeyError('channel-unavailable', 'mcp panel key fd 3 is not a pipe or socket')
  }

  // ── 限时累计读（raw fd 3）──────────────────────────────────────────
  // 注意两点：(a) length-0 read 立返 bytesRead=0（非 EOF 信号）——满 32
  // 后须以 1 字节 scratch 探测真 EOF（超长检测）；不足 32 时 EOF = short。
  // (b) bun 运行时下 close(fd) 不解阻塞线程池挂起 read（实测
  // 2026-12-17）——deadline 须以 Promise.race 提前结算，后台 read 的
  // promise 显式吞错（防 unhandled rejection），fd close 为真取消。
  const key = Buffer.alloc(MCP_PANEL_KEY_BYTES)
  const scratch = Buffer.alloc(1)
  let timedOut = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true
      // 真取消 = close(fd)（race 已提前结算本 promise）
      void closeFd(3).catch(() => {})
      reject(new McpPanelKeyError('timeout', 'mcp panel key channel read timed out'))
    }, timeoutMs)
  })
  const loop = (async (): Promise<Buffer> => {
    let filled = 0
    for (;;) {
      if (filled < MCP_PANEL_KEY_BYTES) {
        const p = readFd(3, key, filled, MCP_PANEL_KEY_BYTES - filled, null)
        void p.catch(() => {}) // 后台遗弃读吞错（deadline 胜出时）
        const { bytesRead } = (await p) ?? { bytesRead: 0 }
        if (bytesRead === 0) {
          // EOF：未满 32 = short
          throw new McpPanelKeyError('protocol-violation', 'mcp panel key channel short read')
        }
        filled += bytesRead
        continue
      }
      // 已满 32：恰 EOF 校验——1 字节探测（>0 = 超长）
      const p = readFd(3, scratch, 0, 1, null)
      void p.catch(() => {})
      const { bytesRead: extra } = (await p) ?? { bytesRead: 0 }
      if (extra === 0) {
        return key
      }
      throw new McpPanelKeyError('protocol-violation', 'mcp panel key channel oversized')
    }
  })()
  try {
    return await Promise.race([loop, deadline])
  } catch (error) {
    if (error instanceof McpPanelKeyError) throw error
    // 读错（EIO / EBADF 非超时形）= 通道半途失效 → protocol 违约
    throw new McpPanelKeyError(
      timedOut ? 'timeout' : 'protocol-violation',
      'mcp panel key channel read failed',
    )
  } finally {
    if (timer !== undefined) clearTimeout(timer)
    void loop.catch(() => {}) // deadline 胜出后 loop 迟到结算吞错
    // EOF / 错误路径统一主动关闭（读端唯一管理面）；幂等吞错
    await closeFd(3).catch(() => {})
  }
}

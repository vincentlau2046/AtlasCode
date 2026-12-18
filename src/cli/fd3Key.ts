/**
 * 中性 fd 3 密钥通道读端（W-PROVIDERSETTINGS-1 W1 抽取）。
 *
 * 原 mcpPanelKey.ts 读端本体中性化迁入（SDD §4「复用或抽取中性读取器」；
 * 工单要点⑥「fd 3 管道复用 mcpPanelKey 形 + 独立用途前缀域分离」——读取器
 * 中性共用，用途前缀在各自 revision 计算面分离，本模块不携带任何域语义）。
 *
 * 契约形（与 MCP 面同）：
 *   - 只接受专用管道 / 本地 socket（fd 3），拒绝普通文件 / 终端 / 缺失
 *   - 恰好 32 原始字节后 EOF；短包 / 超长 / 无 EOF / 提前断开 → 错
 *   - 限时（缺省 500ms）内读毕；不从 stdin、环境或磁盘回退
 *   - EOF 后读端主动关闭 fd；错误以判别码抛出；密钥 Buffer 调用方独占
 *     （摘要后自行清零；本模块不复制 K、不留引用、不日志）
 *
 * 实现面（K02 双运行时注记，2026-12-17 实测）：callback fs.read promisify
 * 直读 raw fd 3（bun 下 fs.promises.read 对管道 fd 返回 bytesRead=undefined，
 * FileHandle open-adopt 形不采纳 fd）；超时取消 = close(fd) 解阻塞 pending
 * read + Promise.race 提前结算 + 后台读 promise 显式吞错。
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

/** 协议密钥长度（宿主 node:crypto.randomBytes(32)，原始 32 字节）。 */
export const FD3_KEY_BYTES = 32

/** 默认读限时（SDD 建议 500ms；两端调整须同步夹具）。 */
export const FD3_KEY_TIMEOUT_MS = 500

/** 判别码（handler 面统一映射 exit 1 + stdout 空；stderr 单行固定码）。 */
export type Fd3KeyErrorCode =
  | 'channel-unavailable' // fd 3 缺失 / 非管道非 socket
  | 'protocol-violation' // 短包 / 超长 / 零字节 EOF / 通道半途失效
  | 'timeout' // 限时内未收满 32 字节 + EOF

export class Fd3KeyError extends Error {
  readonly code: Fd3KeyErrorCode
  constructor(code: Fd3KeyErrorCode, message: string) {
    super(message)
    this.name = 'Fd3KeyError'
    this.code = code
  }
}

export interface Fd3KeyOptions {
  /** 读限时（测试缩时注入口；生产缺省 500ms）。 */
  timeoutMs?: number
}

/**
 * 读专用密钥通道（fd 3）：fstat 验型 → 限时累计读 → 恰 32 字节 + EOF
 * 校验 → 关 fd → 返回独占 Buffer（调用方摘要后负责清零）。
 */
export async function readFd3Key(opts: Fd3KeyOptions = {}): Promise<Buffer> {
  const timeoutMs = opts.timeoutMs ?? FD3_KEY_TIMEOUT_MS
  // ── 句柄类型确认（先确认句柄类型再接管）─────────────────────────────
  let stat: import('node:fs').Stats
  try {
    // eslint-disable-next-line custom-rules/no-sync-fs -- fd 3 验型须先于任何读面（继承 fd 非磁盘 I/O，无阻塞面；fs/promises 无 fstat 等价面）
    stat = fstatSync(3)
  } catch {
    throw new Fd3KeyError('channel-unavailable', 'fd 3 key channel unavailable')
  }
  const isPipe = stat.isFIFO() || stat.isSocket()
  if (!isPipe) {
    // 普通文件 / 终端（character device）/ 其他 → 拒绝
    throw new Fd3KeyError('channel-unavailable', 'fd 3 key channel is not a pipe or socket')
  }

  // ── 限时累计读（raw fd 3）──────────────────────────────────────────
  // (a) length-0 read 立返 bytesRead=0（非 EOF 信号）——满 32 后以 1 字节
  //     scratch 探测真 EOF（超长检测）；不足 32 时 EOF = short。
  // (b) bun 下 close(fd) 不解阻塞线程池挂起 read（实测 2026-12-17）——
  //     deadline 以 Promise.race 提前结算，后台 read promise 显式吞错，
  //     fd close 为真取消。
  const key = Buffer.alloc(FD3_KEY_BYTES)
  const scratch = Buffer.alloc(1)
  let timedOut = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true
      void closeFd(3).catch(() => {})
      reject(new Fd3KeyError('timeout', 'fd 3 key channel read timed out'))
    }, timeoutMs)
  })
  const loop = (async (): Promise<Buffer> => {
    let filled = 0
    for (;;) {
      if (filled < FD3_KEY_BYTES) {
        const p = readFd(3, key, filled, FD3_KEY_BYTES - filled, null)
        void p.catch(() => {}) // 后台遗弃读吞错（deadline 胜出时）
        const { bytesRead } = (await p) ?? { bytesRead: 0 }
        if (bytesRead === 0) {
          throw new Fd3KeyError('protocol-violation', 'fd 3 key channel short read')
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
      throw new Fd3KeyError('protocol-violation', 'fd 3 key channel oversized')
    }
  })()
  try {
    return await Promise.race([loop, deadline])
  } catch (error) {
    if (error instanceof Fd3KeyError) throw error
    throw new Fd3KeyError(
      timedOut ? 'timeout' : 'protocol-violation',
      'fd 3 key channel read failed',
    )
  } finally {
    if (timer !== undefined) clearTimeout(timer)
    void loop.catch(() => {}) // deadline 胜出后 loop 迟到结算吞错
    await closeFd(3).catch(() => {})
  }
}

/**
 * W-PROVIDERSETTINGS-1 W2 多进程并发夹具：子进程经 engine
 * updateSettingsForSource 写入一个 provider（argv 注入），文件屏障同步
 * 起跑（同 tick 并发竞争窗口最大化——真独立进程，非睡眠猜时序）。
 */
import { existsSync, writeFileSync, unlinkSync } from 'node:fs'
import { updateSettingsForSource } from '../../src/engine/config/settings'

const providerId = process.argv[2]!
const barrier = process.argv[3]!

// 屏障：等测试方落屏障文件（三个 writer 都已 spawn 起跑）后同窗消费。
// ★不删除（自删会与兄弟 writer 的 existsSync 轮询竞态——先见者删文件，
// 后到者永等超时）；屏障路径每次运行唯一，无残留消费面。
const t0 = Date.now()
while (!existsSync(barrier)) {
  if (Date.now() - t0 > 15_000) {
    process.stderr.write('barrier timeout\n')
    process.exit(2)
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
}

const { error } = updateSettingsForSource('userSettings', {
  providers: {
    [providerId]: {
      baseURL: `https://${providerId}.invalid/v1`,
      api: 'openai-completions',
      apiKey: `sk-${providerId}-test`,
      models: [{ id: 'm1' }],
    },
  },
})
if (error) {
  process.stderr.write(`writer ${providerId} failed: ${error.message}\n`)
  process.exit(1)
}
process.exit(0)

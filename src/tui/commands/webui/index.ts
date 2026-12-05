/**
 * /webui — 在浏览器中打开本项目的 AtlasWeb UI（绑定当前 session）。
 * W-WEB-1 AC-T1（工单 AtlasWeb/docs/2026-12-06-wwb1-webui-ticket.md v1.2）。
 * 本体在 ./webui.ts（runWebui，全 seam 注入可单测）；此处只做命令注册 + 真实
 * deps 组装（defaultWebuiDeps，惰性拉 bootstrap/sessionStorage）。
 */
import type { Command } from '../../commands.js'

const webui = {
  type: 'local',
  name: 'webui',
  description: 'Open the AtlasWeb UI for this project in your browser (binds this session)',
  supportsNonInteractive: false,
  argumentHint: '[--readonly] [--port <n>] [--actor-id <id>]',
  load: () => import('./webui.js'),
} satisfies Command

export default webui

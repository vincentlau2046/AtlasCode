// Attach to a node process's inspector (already enabled via SIGUSR1), pause,
// and dump the JS call stack. Usage: node inspector-pause.js <pid>
const http = require('node:http')

const pid = process.argv[2]
if (!pid) {
  console.error('usage: inspector-pause.js <pid>')
  process.exit(1)
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let b = ''
        res.on('data', (c) => (b += c))
        res.on('end', () => resolve(JSON.parse(b)))
      })
      .on('error', reject)
  })
}

async function main() {
  process.kill(Number(pid), 'SIGUSR1')
  await new Promise((r) => setTimeout(r, 700))
  let targets
  for (let i = 0; i < 10; i++) {
    try {
      targets = await getJson('http://127.0.0.1:9229/json/list')
      break
    } catch {
      await new Promise((r) => setTimeout(r, 300))
    }
  }
  if (!targets) throw new Error('inspector endpoint never came up')
  const page = targets.find((t) => t.webSocketDebuggerUrl)
  if (!page) throw new Error('no debuggable target: ' + JSON.stringify(targets))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let msgId = 0
  const pending = new Map()
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++msgId
      pending.set(id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })

  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m)
      pending.delete(m.id)
    }
    if (m.method === 'Debugger.paused') {
      const frames = m.params.callFrames.slice(0, 25)
      console.log('=== PAUSED STACK ===')
      for (const f of frames) {
        console.log(
          `${f.functionName || '(anonymous)'} @ ${f.url}:${
            f.location.lineNumber + 1
          }:${f.location.columnNumber}`,
        )
      }
      // resume + close so the process continues (we kill it separately)
      ws.send(JSON.stringify({ id: ++msgId, method: 'Debugger.resume' }))
      setTimeout(() => process.exit(0), 300)
    }
  }
  ws.onopen = async () => {
    await send('Debugger.enable')
    await send('Debugger.pause')
  }
  ws.onerror = (e) => {
    console.error('ws error', e.message || e)
    process.exit(1)
  }
  setTimeout(() => {
    console.error('TIMEOUT waiting for pause event')
    process.exit(1)
  }, 8000)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

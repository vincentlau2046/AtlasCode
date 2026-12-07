// Repro parent: spawns the engine exactly like AtlasWeb upstream.ts
// (atlas -p <text> --output-format stream-json --verbose --approval-channel
//  stream-json, stdio 3 pipes, detached), then SIGKILLs ITSELF at the
// scenario-chosen moment so the engine is orphaned with dead pipe peers.
//
// Scenarios:
//   b1  = host dies AFTER result, stdin left open-silent (host never end()ed)
//   b2  = host dies MID-TURN (stdin open, result not yet seen)
//   b3  = host dies AFTER result AND after end()-ing stdin (upstream real form)
//
// Prints the engine pid to <out>/engine.pid before dying.
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const scenario = process.argv[2]
const outDir = process.argv[3]
const engineBin = process.argv[4] // node dist/cli.js argv0..n passed after
const engineArgs = process.argv.slice(5)

const wsDir = path.join(outDir, 'ws')
fs.mkdirSync(wsDir, { recursive: true })
const log = (msg) =>
  fs.appendFileSync(path.join(outDir, 'parent.log'), `${Date.now()} ${msg}\n`)

const child = spawn(engineBin, engineArgs, {
  cwd: wsDir,
  stdio: ['pipe', 'pipe', 'pipe'],
  detached: true,
})
fs.writeFileSync(path.join(outDir, 'engine.pid'), String(child.pid))
log(`spawned engine pid=${child.pid} scenario=${scenario}`)

child.stdout?.on('data', (d) => {
  fs.appendFileSync(path.join(outDir, 'engine-stdout.log'), d)
  if (String(d).includes('"type":"result"')) log('result-line-seen')
})
child.stderr?.on('data', (d) =>
  fs.appendFileSync(path.join(outDir, 'engine-stderr.log'), d),
)
child.on('error', (e) => log(`spawn-error ${e.message}`))
child.on('exit', (code, sig) => log(`engine-exit code=${code} sig=${sig}`))

const die = () => {
  log(`parent SIGKILL self now (${scenario})`)
  process.kill(process.pid, 'SIGKILL')
}

if (scenario === 'b2') {
  // die mid-turn: before any result could arrive
  setTimeout(die, 1200)
} else {
  // wait for result line (max 60s), then optional stdin end, then die
  let seen = false
  child.stdout?.on('data', (d) => {
    if (!seen && String(d).includes('"type":"result"')) {
      seen = true
      log('result-detected-arming-die')
      if (scenario === 'b3') {
        try {
          child.stdin.end()
        } catch {}
      }
      setTimeout(die, 2000) // let the engine settle into post-turn state
    }
  })
  setTimeout(() => {
    if (!seen) {
      log('TIMEOUT-no-result-dying-anyway')
      die()
    }
  }, 60000)
}

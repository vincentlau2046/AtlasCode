// Minimal OpenAI-protocol stub gateway (chat/completions, stream + non-stream).
// Returns a fixed assistant text, no tool calls — enough for the engine to
// complete one turn so it reaches the post-turn wait loop.
const http = require('node:http')
const port = Number(process.argv[2] || 18999)

const TEXT = 'stub-ok'
const id = 'chatcmpl-stub'

function sse(res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  })
  const chunk = (delta) =>
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      created: 0,
      model: 'stub',
      choices: [{ index: 0, delta, finish_reason: null }],
    })}\n\n`
  res.write(chunk({ role: 'assistant' }))
  res.write(chunk({ content: TEXT }))
  res.write(
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      created: 0,
      model: 'stub',
      choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
    })}\n\n`,
  )
  res.write('data: [DONE]\n\n')
  res.end()
}

const server = http.createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    let wantStream = false
    try {
      wantStream = JSON.parse(body || '{}').stream === true
    } catch {}
    if (wantStream) return sse(res)
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify({
        id,
        object: 'chat.completion',
        created: 0,
        model: 'stub',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: TEXT },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 1,
          completion_tokens: 1,
          total_tokens: 2,
        },
      }),
    )
  })
})
server.listen(port, '127.0.0.1', () => console.log(`stub-gateway :${port}`))

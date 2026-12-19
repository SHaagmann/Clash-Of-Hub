import { createServer } from 'node:http'
import { getPlayer, normalizeTag } from './sync-player.mjs'

const origin = process.env.COC_ALLOWED_ORIGIN
if (!origin || new URL(origin).origin !== origin || !/^https?:/.test(origin)) {
  throw new Error('COC_ALLOWED_ORIGIN muss eine exakte Herkunft ohne Pfad sein.')
}
if (!process.env.COC_API_TOKEN || !process.env.COC_ALLOWED_TAGS) {
  throw new Error('COC_API_TOKEN und COC_ALLOWED_TAGS sind erforderlich.')
}
const tags = new Set(process.env.COC_ALLOWED_TAGS.split(',').map(normalizeTag))
const port = Number(process.env.COC_PROXY_PORT ?? 8787)

// One outstanding request per permitted tag. Cache successes for 2 minutes
// and suppress repeated failures for 15 seconds to protect the API quota.
const cache = new Map()
function read(tag) {
  const last = cache.get(tag)
  if (last && last.until > Date.now()) return last.response
  const record = {
    until: Date.now() + 120000,
    response: getPlayer(tag).catch(error => {
      record.until = Date.now() + 15000
      throw error
    }),
  }
  cache.set(tag, record)
  return record.response
}

createServer(async (req, res) => {
  function send(status, body = {}) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
    })
    res.end(JSON.stringify(body))
  }
  if (req.headers.origin !== origin) return send(403)
  res.setHeader('Access-Control-Allow-Origin', origin)
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET')
    return send(204)
  }
  if (req.method !== 'GET') return send(405)
  const match = /^\/players\/%23([0289PYLQGRJCUV]{3,15})$/.exec(req.url ?? '')
  if (!match) return send(404)
  const tag = '#' + match[1]
  if (!tags.has(tag)) return send(403)
  try {
    send(200, await read(tag))
  } catch (error) {
    send([403, 404, 429].includes(error.status) ? error.status : 502)
  }
}).listen(port, '127.0.0.1', () => console.log('Lokaler API-Proxy auf http://127.0.0.1:' + port))

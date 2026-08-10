// 정적 파일 + /events(SSE) + /action(브라우저·WebMCP) + /mcp(외부 MCP 클라이언트)
// WebMCP 는 SecureContext 를 요구하므로 localhost 로 서빙한다.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, snapshot, subscribe } from './state.js'
import { handleMcp } from './mcp.js'

// resolve 로 끝 구분자를 없앤 뒤 정확히 하나만 붙인다 (fileURLToPath 는 붙여서 주므로)
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url))) + sep
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.jpg': 'image/jpeg', '.png': 'image/png',
}
const PORT = Number(process.env.PORT) || 4173
const MAX_BODY = 1 << 20   // 1MB — 신뢰 경계이므로 상한을 둔다

// MCP 스펙의 Streamable HTTP 보안 요구사항:
//  · Origin 헤더를 검증해 DNS 리바인딩 공격을 막는다 (MUST)
//  · 로컬 실행 시 모든 인터페이스가 아니라 루프백에만 바인딩한다 (SHOULD)
const HOST = process.env.HOST || '127.0.0.1'
const ALLOWED_HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]
const ALLOWED_ORIGINS = [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`, `http://[::1]:${PORT}`]

/** 우리가 직접 만든 엔드포인트(/action, /events)도 같은 기준으로 막는다. */
const badOrigin = req => {
  const o = req.headers.origin
  return !!o && !ALLOWED_ORIGINS.includes(o)
}

const readBody = req => new Promise((res, rej) => {
  let n = 0
  const chunks = []
  req.on('data', c => {
    n += c.length
    if (n > MAX_BODY) { rej(new Error('body too large')); req.destroy(); return }
    chunks.push(c)
  })
  req.on('end', () => res(Buffer.concat(chunks).toString('utf8')))
  req.on('error', rej)
})

const json = (res, code, obj) =>
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(obj))

createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]

  // ---- 외부 MCP 클라이언트 ----
  if (path === '/mcp') {
    if (req.method !== 'POST') return void res.writeHead(405, { allow: 'POST' }).end('POST only')
    try {
      await handleMcp(req, res, JSON.parse(await readBody(req)),
        { allowedHosts: ALLOWED_HOSTS, allowedOrigins: ALLOWED_ORIGINS })
    } catch (e) {
      if (!res.headersSent) json(res, 400, { error: String(e.message ?? e) })
    }
    return
  }

  // ---- 브라우저 구독 ----
  if (path === '/events') {
    if (badOrigin(req)) return void res.writeHead(403).end('bad origin')
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    })
    const send = snap => res.write(`data: ${JSON.stringify(snap)}\n\n`)
    send(snapshot())                       // 접속 즉시 현재 상태
    const off = subscribe(send)
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000)
    req.on('close', () => { clearInterval(ping); off() })
    return
  }

  // ---- 사람이 UI 조작 / WebMCP 폼 제출 ----
  if (path === '/action') {
    if (req.method !== 'POST') return void res.writeHead(405, { allow: 'POST' }).end('POST only')
    if (badOrigin(req)) return void res.writeHead(403).end('bad origin')
    try {
      const { action, args, by } = JSON.parse(await readBody(req))
      if (typeof action !== 'string') return void json(res, 400, { ok: false, text: 'action 이 필요합니다' })
      // 브라우저가 스스로 'mcp' 를 주장해도 무시한다 — 하이라이트는 서버측 MCP 전용
      const source = by === 'webmcp' ? 'webmcp' : 'human'
      json(res, 200, apply(action, args, source))
    } catch (e) {
      json(res, 400, { ok: false, text: String(e.message ?? e) })
    }
    return
  }

  // ---- 정적 파일 ----
  const file = path === '/' ? join(ROOT, 'index.html') : join(ROOT, decodeURIComponent(path).slice(1))
  if (!file.startsWith(ROOT)) return void res.writeHead(403).end('forbidden')   // 경로 탈출 차단
  try {
    const body = await readFile(file)
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    res.writeHead(200, { 'content-type': type.startsWith('text/') ? `${type}; charset=utf-8` : type }).end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
}).listen(PORT, HOST, () => {
  console.log(`겜팩샵         → http://localhost:${PORT}`)
  console.log(`MCP 엔드포인트 → http://localhost:${PORT}/mcp`)
  console.log(`바인딩         → ${HOST}:${PORT} (루프백 전용)`)
})

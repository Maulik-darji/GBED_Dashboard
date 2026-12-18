// Fake Node request/response objects, so a route can be called directly:
//
//   const res = await call(loginRoute, { method: 'POST', body: { email, code } })
//   assert.equal(res.status, 200)
//   res.json        → parsed reply
//   res.cookies     → Set-Cookie values as an array
//   res.headers     → all response headers (lower-case names)
import { Readable } from 'node:stream'

export const ORIGIN = 'http://localhost:5173'

export function makeReq({ method = 'GET', url = '/', headers = {}, body, rawBody, ip = '203.0.113.10' } = {}) {
  const text = rawBody ?? (body === undefined ? '' : JSON.stringify(body))
  const req = Readable.from(text ? [Buffer.from(text)] : [])
  req.method = method
  req.url = url
  req.socket = { remoteAddress: ip }
  req.headers = {
    host: 'localhost:5173',
    ...(body !== undefined ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)) } : {}),
    ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
  }
  return req
}

export function makeRes() {
  const headers = {}
  let body = ''
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader: (k, v) => { headers[k.toLowerCase()] = v },
    getHeader: (k) => headers[k.toLowerCase()],
    write: (chunk) => { body += chunk; res.headersSent = true },
    end: (chunk = '') => { body += chunk; res.headersSent = true },
  }
  return {
    res,
    result: () => {
      const set = headers['set-cookie']
      let json = null
      try { json = body ? JSON.parse(body) : null } catch { /* not JSON */ }
      return { status: res.statusCode, headers, body, json, cookies: set === undefined ? [] : [].concat(set) }
    },
  }
}

/** Call a route handler with a fake request and return what it replied. */
export async function call(handler, opts = {}) {
  const req = makeReq(opts)
  const { res, result } = makeRes()
  await handler(req, res)
  return result()
}

/** A same-site browser POST with a JSON body. */
export const browserPost = (body, extra = {}) => ({
  method: 'POST',
  body,
  headers: { origin: ORIGIN, 'sec-fetch-site': 'same-origin', ...extra },
})

/** Turn Set-Cookie values into a Cookie request header. */
export const cookieHeader = (setCookies) => setCookies.map((c) => c.split(';')[0]).join('; ')

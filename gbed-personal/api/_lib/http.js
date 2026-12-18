// HTTP helpers shared by every API route.
//
// Routes use plain Node (req, res), so the same file runs on Vercel, in the
// local Vite dev server (vite.config.js) and in the tests (tests/helpers.js).
// Files in api/_lib are helpers and are never served as routes.
//
// HOW A REQUEST IS HANDLED (see route() at the bottom):
//   1. route() gives the request an ID and a logger: req.id, req.log
//   2. the handler runs; it throws HttpError(status, message) for expected
//      problems (bad input, not signed in, too many tries…)
//   3. route() turns any error into a JSON reply { error, requestId } and logs
//      one "http.request" line with method, path, status and duration.
// To investigate a complaint, ask for the requestId shown to the user (or in
// the X-Request-Id response header) and search the logs for it.

import { randomUUID } from 'node:crypto'
import { createLogger } from './log.js'

/** Requests larger than this are refused. Auth payloads are tiny. */
export const MAX_BODY_BYTES = 8 * 1024

/** An expected failure with a status code and a message that is safe to show the user. */
export class HttpError extends Error {
  /**
   * @param {number} status HTTP status, e.g. 400, 401, 403, 429
   * @param {string} message shown to the user, so never include internals
   * @param {Record<string, string>} [headers] extra response headers, e.g. Retry-After
   */
  constructor(status, message, headers = {}) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.headers = headers
  }
}

/** Send a JSON reply. Every API reply goes through here: no caching, no sniffing. */
export function send(res, status, body, headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
  res.end(body === undefined ? '' : JSON.stringify(body))
}

/** Send a 302 redirect (used by the Microsoft sign-in flow). */
export function redirect(res, location, headers = {}) {
  res.statusCode = 302
  res.setHeader('Location', location)
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
  res.end()
}

/**
 * The caller's IP address. On Vercel the platform sets x-real-ip /
 * x-forwarded-for (first entry = the real client); locally it is the socket.
 */
export function clientIp(req) {
  const fwd = req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0]
  return String(fwd || req.socket?.remoteAddress || 'unknown').trim().slice(0, 64)
}

/** True on Vercel / in production: cookies then get the Secure flag. */
export function isHttps(req) {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https'
}

/** The site's own origin, e.g. https://gbed.patelinfra.com (APP_ORIGIN wins if set). */
export function ownOrigin(req) {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, '')
  const host = req.headers['x-forwarded-host'] || req.headers.host
  // `npm run preview` is production mode, but still plain http on this computer
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host || '')
  const https = local ? req.headers['x-forwarded-proto'] === 'https' : isHttps(req)
  return `${https ? 'https' : 'http'}://${host}`
}

/**
 * CSRF defence for requests that change something: the browser must say the
 * request came from this site. With SameSite=Strict cookies and JSON-only
 * bodies, a page on another site cannot sign in, out, or act as a user.
 * @throws {HttpError} 403
 */
export function assertSameOrigin(req) {
  const origin = req.headers.origin
  const fetchSite = req.headers['sec-fetch-site']
  if (fetchSite && !['same-origin', 'none'].includes(fetchSite)) throw new HttpError(403, 'Forbidden')
  if (origin && origin !== ownOrigin(req)) throw new HttpError(403, 'Forbidden')
  // Browsers always send one of the two; only scripts and tools send neither
  if (!origin && !fetchSite && process.env.NODE_ENV === 'production') throw new HttpError(403, 'Forbidden')
}

/** @throws {HttpError} 405 when the method is not one of `methods` */
export function allowMethods(req, ...methods) {
  if (!methods.includes(req.method)) throw new HttpError(405, 'Method not allowed', { Allow: methods.join(', ') })
}

/**
 * Read a JSON object body, at most `maxBytes` (MAX_BODY_BYTES unless a route needs more). Only application/json is
 * accepted, which also stops plain HTML forms from posting here.
 * @returns {Promise<Record<string, unknown>>}
 * @throws {HttpError} 400 bad JSON, 413 too large, 415 wrong content type
 */
export async function readJson(req, maxBytes = MAX_BODY_BYTES) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') throw new HttpError(415, 'Unsupported content type')
  if (Number(req.headers['content-length'] || 0) > maxBytes) throw new HttpError(413, 'Request too large')

  // Vercel may have parsed the body already
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body
    return parseObject(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body))
  }

  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw new HttpError(413, 'Request too large')
    chunks.push(chunk)
  }
  return parseObject(Buffer.concat(chunks).toString('utf8'))
}

function parseObject(text) {
  try {
    const value = JSON.parse(text)
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
    return value
  } catch {
    throw new HttpError(400, 'Invalid request')
  }
}

/** Cookies sent by the browser, as { name: value }. Malformed values are skipped. */
export function parseCookies(req) {
  const out = {}
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    if (!k) continue
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim())
    } catch {
      // bad %-encoding: ignore this cookie
    }
  }
  return out
}

/** Build a Set-Cookie value. Defaults are the safe ones: HttpOnly, SameSite=Strict, Path=/. */
export function cookie(name, value, { maxAge, httpOnly = true, secure, path = '/', sameSite = 'Strict' } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`]
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`)
  if (httpOnly) parts.push('HttpOnly')
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

// Vercel gives every request an ID (x-vercel-id); reuse it so our log lines
// match Vercel's own. Otherwise make one.
const requestIdFor = (req) => {
  const fromVercel = String(req.headers['x-vercel-id'] || '')
  return /^[\w:-]{1,128}$/.test(fromVercel) ? fromVercel : randomUUID()
}

/**
 * Wrap a route handler. Adds req.id and req.log, turns errors into safe JSON
 * replies, and logs one line per request. Internal error details go to the
 * logs only, never to the browser.
 * @param {(req: any, res: any) => Promise<void>} handler
 */
export function route(handler) {
  return async (req, res) => {
    const started = performance.now()
    req.id = requestIdFor(req)
    req.log = createLogger({ requestId: req.id })
    res.setHeader('X-Request-Id', req.id)

    try {
      await handler(req, res)
    } catch (err) {
      if (err instanceof HttpError) {
        send(res, err.status, { error: err.message, requestId: req.id }, err.headers)
      } else {
        req.log.error('http.unhandled_error', { err })
        send(res, 500, { error: 'Something went wrong. Please try again.', requestId: req.id })
      }
    } finally {
      const status = res.statusCode
      req.log[status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info']('http.request', {
        method: req.method,
        path: String(req.url || '').split('?')[0],
        status,
        ms: Math.round(performance.now() - started),
      })
    }
  }
}

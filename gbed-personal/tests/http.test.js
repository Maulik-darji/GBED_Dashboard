import './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { HttpError, MAX_BODY_BYTES, assertSameOrigin, cookie, parseCookies, readJson, route } from '../api/_lib/http.js'
import { call, makeReq } from './helpers.js'

describe('readJson (api/_lib/http.js)', () => {
  it('reads a JSON object', async () => {
    assert.deepEqual(await readJson(makeReq({ method: 'POST', body: { a: 1 } })), { a: 1 })
  })

  const rejects = (opts, status) =>
    assert.rejects(readJson(makeReq({ method: 'POST', ...opts })), (e) => e instanceof HttpError && e.status === status)

  it('refuses non-JSON content types (stops HTML form posts)', () =>
    rejects({ rawBody: 'a=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } }, 415))
  it('refuses broken JSON', () => rejects({ rawBody: '{bad', headers: { 'content-type': 'application/json' } }, 400))
  it('refuses arrays and plain values', () => rejects({ rawBody: '[1,2]', headers: { 'content-type': 'application/json' } }, 400))
  it('refuses bodies over the size limit, even without content-length', () =>
    rejects({ rawBody: `{"x":"${'a'.repeat(MAX_BODY_BYTES)}"}`, headers: { 'content-type': 'application/json' } }, 413))
})

describe('assertSameOrigin (CSRF check)', () => {
  const check = (headers) => () => assertSameOrigin(makeReq({ headers }))
  it('allows requests from this site', () => assert.doesNotThrow(check({ origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin' })))
  it('blocks another origin', () => assert.throws(check({ origin: 'https://evil.example' }), { status: 403 }))
  it('blocks cross-site fetches', () => assert.throws(check({ 'sec-fetch-site': 'cross-site' }), { status: 403 }))
})

describe('cookies', () => {
  it('builds safe cookies by default', () => {
    const c = cookie('s', 'v', { maxAge: 60, secure: true })
    for (const part of ['s=v', 'Path=/', 'SameSite=Strict', 'Max-Age=60', 'HttpOnly', 'Secure']) assert.ok(c.includes(part), part)
  })
  it('parses cookies and skips broken encodings instead of crashing', () => {
    assert.deepEqual(parseCookies(makeReq({ headers: { cookie: 'a=1; b=%E0%A4%A; c=x%20y' } })), { a: '1', c: 'x y' })
  })
})

describe('route() wrapper', () => {
  it('gives every reply a request ID and turns HttpError into a safe JSON reply', async () => {
    const res = await call(route(async () => { throw new HttpError(418, 'Nope') }))
    assert.equal(res.status, 418)
    assert.equal(res.json.error, 'Nope')
    assert.equal(res.json.requestId, res.headers['x-request-id'])
  })

  it('hides internal error details from the browser', async () => {
    const res = await call(route(async () => { throw new Error('db password is hunter2') }))
    assert.equal(res.status, 500)
    assert.ok(!res.body.includes('hunter2'))
    assert.ok(res.json.requestId)
  })

  it('reuses the Vercel request ID so logs line up', async () => {
    const res = await call(route(async (req, r) => r.end()), { headers: { 'x-vercel-id': 'bom1::abc-123' } })
    assert.equal(res.headers['x-request-id'], 'bom1::abc-123')
  })
})

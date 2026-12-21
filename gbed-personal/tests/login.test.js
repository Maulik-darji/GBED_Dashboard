import './setup.js'
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import login, { LOGIN_LIMITS, parseLoginBody } from '../api/_auth/login.js'
import logout from '../api/_auth/logout.js'
import session from '../api/_auth/session.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { browserPost, call, cookieHeader } from './helpers.js'
import { TEST_USERS } from './setup.js'

const { admin, team } = TEST_USERS
beforeEach(() => resetRateLimits())

describe('parseLoginBody', () => {
  it('normalises the email', () => {
    assert.deepEqual(parseLoginBody({ email: '  Team@Test.PatelInfra.com ', password: '333444' }), { email: 'team@test.patelinfra.com', password: '333444' })
  })

  const bad = {
    'SQL injection': { email: "a@b.com' OR 1=1--", password: '123456' },
    'NoSQL operator object': { email: { $ne: null }, password: '123456' },
    'password as an array': { email: 'a@b.com', password: ['123456'] },
    'script tag': { email: '<script>@x.com', password: '123456' },
    'empty password': { email: 'a@b.com', password: '' },
    'password too long': { email: 'a@b.com', password: 'x'.repeat(129) },
    'very long email': { email: `${'a'.repeat(250)}@b.com`, password: '123456' },
    'missing fields': {},
  }
  for (const [name, body] of Object.entries(bad)) {
    it(`refuses ${name}`, () => assert.throws(() => parseLoginBody(body), { status: 400 }))
  }
})

describe('POST /api/auth/login', () => {
  it('signs in with the right password and sets a safe cookie', async () => {
    const res = await call(login, browserPost({ email: admin.email, password: admin.password }))
    assert.equal(res.status, 200)
    assert.equal(res.json.user.role, 'admin')
    assert.equal(res.json.user.codeHash, undefined, 'hash must never reach the browser')
    assert.match(res.cookies[0], /HttpOnly/)
    assert.match(res.cookies[0], /SameSite=Strict/)
  })

  it('gives the same reply for an unknown email and a wrong password', async () => {
    const unknown = await call(login, browserPost({ email: 'nobody@test.patelinfra.com', password: 'wrong-password-0' }))
    const wrong = await call(login, browserPost({ email: team.email, password: 'wrong-password-0' }))
    assert.equal(unknown.status, 401)
    assert.equal(wrong.status, 401)
    assert.equal(unknown.json.error, wrong.json.error)
    assert.equal(unknown.cookies.length, 0)
  })

  it('refuses other websites, GET requests and form posts', async () => {
    assert.equal((await call(login, browserPost({ email: team.email, password: team.password }, { origin: 'https://evil.example' }))).status, 403)
    assert.equal((await call(login, { method: 'GET' })).status, 405)
    const form = await call(login, { method: 'POST', rawBody: `email=${team.email}&code=${team.password}`, headers: { origin: 'http://localhost:5173', 'content-type': 'application/x-www-form-urlencoded' } })
    assert.equal(form.status, 415)
  })

  it(`locks an account after ${LOGIN_LIMITS.perEmail} tries, even with the right password`, async () => {
    for (let i = 0; i < LOGIN_LIMITS.perEmail; i++) {
      assert.equal((await call(login, browserPost({ email: team.email, password: 'wrong-password-0' }))).status, 401)
    }
    const locked = await call(login, browserPost({ email: team.email, password: team.password }))
    assert.equal(locked.status, 429)
    assert.ok(Number(locked.headers['retry-after']) > 0)
  })

  it(`limits one IP to ${LOGIN_LIMITS.perIp} tries across all accounts`, async () => {
    for (let i = 0; i < LOGIN_LIMITS.perIp; i++) {
      await call(login, browserPost({ email: 'x' }, {})) // invalid body still counts
    }
    assert.equal((await call(login, browserPost({ email: admin.email, password: admin.password }))).status, 429)
  })
})

describe('session and sign-out', () => {
  it('session shows the user while signed in and null after sign-out', async () => {
    const signedIn = await call(login, browserPost({ email: team.email, password: team.password }))
    const cookie = cookieHeader(signedIn.cookies)

    assert.equal((await call(session, { headers: { cookie } })).json.user.email, team.email)

    const out = await call(logout, browserPost(undefined, { cookie }))
    assert.equal(out.status, 200)
    assert.match(out.cookies[0], /Max-Age=0/)
    assert.equal((await call(session)).json.user, null)
  })
})

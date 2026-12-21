// "Connect LinkedIn": the OAuth state, the encrypted token store, the three
// routes, and the publisher using the connected token. LinkedIn is replaced by
// a fake fetch; nothing is sent anywhere.
import { TEST_USERS } from './setup.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { findUser } from '../api/_lib/config.js'
import linkedin from '../api/_lib/publishers/linkedin.js'
import {
  authorizeUrl, checkState, clearConnection, connectionInfo, loadConnection, newState, resetConnectionCache, saveConnection, seal, unseal,
} from '../api/_lib/publishers/linkedinAuth.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { signToken } from '../api/_lib/session.js'
import callbackRoute from '../api/_social/linkedin/callback.js'
import connectRoute from '../api/_social/linkedin/connect.js'
import disconnectRoute from '../api/_social/linkedin/disconnect.js'
import { ORIGIN, call } from './helpers.js'

const admin = findUser(TEST_USERS.admin.email)
const team = findUser(TEST_USERS.team.email)
const session = (u) => `gbed_personal_session=${signToken(u)}`

// A fake LinkedIn: records requests and answers like the docs say it does
const realFetch = globalThis.fetch
let calls = []
function fakeLinkedIn({ scope = 'openid,profile,w_member_social', tokenStatus = 200 } = {}) {
  calls = []
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url)
    calls.push({ url: u, opts })
    const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
    if (u === 'https://www.linkedin.com/oauth/v2/accessToken') {
      return tokenStatus === 200
        ? json(200, { access_token: 'AQ-fake-token', expires_in: 5184000, scope })
        : json(tokenStatus, { error: 'invalid_request', error_description: 'authorization code not found' })
    }
    if (u === 'https://api.linkedin.com/v2/userinfo') return json(200, { sub: 'abc123', name: 'Test Person', given_name: 'Test', family_name: 'Person' })
    if (u.startsWith('https://api.linkedin.com/rest/posts')) return json(201, {}, { 'x-restli-id': 'urn:li:share:999' })
    return json(404, { message: 'not faked' })
  }
}

beforeEach(async () => {
  resetRateLimits()
  process.env.LINKEDIN_CLIENT_ID = 'client-id-123'
  process.env.LINKEDIN_CLIENT_SECRET = 'client-secret-xyz'
  fs.rmSync(process.env.LINKEDIN_CONNECTION_FILE, { force: true })
  resetConnectionCache()
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.LINKEDIN_CLIENT_ID
  delete process.env.LINKEDIN_CLIENT_SECRET
  delete process.env.LINKEDIN_VISIBILITY
})

// Start the flow as `user` and return what LinkedIn would hand back
async function start(user = admin) {
  const res = await call(connectRoute, { url: '/api/social/linkedin/connect', headers: { cookie: session(user) } })
  const location = res.headers.location ? new URL(res.headers.location) : null
  const stateCookie = res.cookies.find((c) => c.startsWith('gbed_li_state='))
  return { res, location, cookie: stateCookie?.split(';')[0] }
}

describe('OAuth state', () => {
  it('matches only its own state, unchanged and in time', () => {
    const { state, cookieValue } = newState('a@b.com', 1000)
    assert.equal(checkState(cookieValue, state, 2000), 'a@b.com')
    assert.equal(checkState(cookieValue, 'other-state', 2000), null)
    assert.equal(checkState(cookieValue, state, 1000 + 11 * 60_000), null) // older than 10 minutes
    const [body, sig] = cookieValue.split('.')
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url')), email: 'evil@x.com' })).toString('base64url')
    assert.equal(checkState(`${forged}.${sig}`, state, 2000), null)
  })
  it('asks LinkedIn for exactly openid, profile and w_member_social', () => {
    const u = new URL(authorizeUrl('http://localhost/cb', 'st'))
    assert.equal(u.origin + u.pathname, 'https://www.linkedin.com/oauth/v2/authorization')
    assert.equal(u.searchParams.get('response_type'), 'code')
    assert.equal(u.searchParams.get('scope'), 'openid profile w_member_social')
    assert.equal(u.searchParams.get('client_id'), 'client-id-123')
  })
})

describe('token store', () => {
  it('is encrypted, and a changed box is refused', () => {
    const box = seal({ accessToken: 'secret-token' })
    assert.doesNotMatch(JSON.stringify(box), /secret-token/)
    assert.equal(unseal(box).accessToken, 'secret-token')
    const data = Buffer.from(box.data, 'base64url')
    data[0] ^= 1
    assert.equal(unseal({ ...box, data: data.toString('base64url') }), null)
  })
  it('saves to disk without the token in clear text and loads back', async () => {
    await saveConnection({ accessToken: 'tok-on-disk', expiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(), sub: 's', name: 'N' }, admin.email)
    assert.doesNotMatch(fs.readFileSync(process.env.LINKEDIN_CONNECTION_FILE, 'utf8'), /tok-on-disk/)
    resetConnectionCache()
    assert.equal((await loadConnection()).accessToken, 'tok-on-disk')
    assert.equal(connectionInfo().daysLeft, 29)
    assert.equal('accessToken' in connectionInfo(), false)
    await clearConnection(admin.email)
    assert.equal(fs.existsSync(process.env.LINKEDIN_CONNECTION_FILE), false)
  })
})

describe('connect route', () => {
  it('is for signed-in admins only', async () => {
    assert.equal((await call(connectRoute, { url: '/api/social/linkedin/connect' })).status, 401)
    assert.equal((await start(team)).res.status, 403)
  })
  it('says what is missing when the app is not set up', async () => {
    delete process.env.LINKEDIN_CLIENT_SECRET
    assert.equal((await start()).res.status, 503)
  })
  it('sends the browser to LinkedIn with a state bound to a short-lived cookie', async () => {
    const { res, location, cookie } = await start()
    assert.equal(res.status, 302)
    assert.equal(location.host, 'www.linkedin.com')
    assert.equal(location.searchParams.get('redirect_uri'), `${ORIGIN}/api/social/linkedin/callback`)
    assert.ok(location.searchParams.get('state'))
    const raw = res.cookies.find((c) => c.startsWith('gbed_li_state='))
    assert.match(raw, /HttpOnly/)
    assert.match(raw, /SameSite=Lax/)
    assert.match(raw, /Max-Age=600/)
    assert.ok(cookie)
  })
})

describe('callback route', () => {
  it('connects: trades the code, saves the token, goes back to Auto-post', async () => {
    fakeLinkedIn()
    const { location, cookie } = await start()
    const res = await call(callbackRoute, { url: `/api/social/linkedin/callback?code=AQTcode12345&state=${location.searchParams.get('state')}`, headers: { cookie } })
    assert.equal(res.status, 302)
    assert.equal(res.headers.location, '/publisher?linkedin=connected')
    const tokenCall = calls.find((c) => c.url.endsWith('/oauth/v2/accessToken'))
    const form = new URLSearchParams(tokenCall.opts.body)
    assert.equal(form.get('grant_type'), 'authorization_code')
    assert.equal(form.get('code'), 'AQTcode12345')
    assert.equal(form.get('redirect_uri'), `${ORIGIN}/api/social/linkedin/callback`)
    assert.ok(res.cookies.some((c) => c.startsWith('gbed_li_state=;') && /Max-Age=0/.test(c)))
    resetConnectionCache()
    const saved = await loadConnection()
    assert.equal(saved.accessToken, 'AQ-fake-token')
    assert.equal(saved.name, 'Test Person')
    assert.equal(connectionInfo().connected, true)
  })
  it('refuses a state that does not match the cookie (CSRF)', async () => {
    fakeLinkedIn()
    const { cookie } = await start()
    const res = await call(callbackRoute, { url: '/api/social/linkedin/callback?code=AQTcode12345&state=forged-state', headers: { cookie } })
    assert.equal(res.headers.location, '/publisher?linkedin=expired')
    assert.equal(calls.length, 0)
  })
  it('refuses without the cookie (started in another browser)', async () => {
    fakeLinkedIn()
    const { location } = await start()
    const res = await call(callbackRoute, { url: `/api/social/linkedin/callback?code=AQTcode12345&state=${location.searchParams.get('state')}` })
    assert.equal(res.headers.location, '/publisher?linkedin=expired')
  })
  it('reports "cancelled" when the member presses Cancel', async () => {
    const res = await call(callbackRoute, { url: '/api/social/linkedin/callback?error=user_cancelled_authorize&state=x' })
    assert.equal(res.headers.location, '/publisher?linkedin=cancelled')
  })
  it('fails cleanly when LinkedIn rejects the code or skips posting permission', async () => {
    for (const opts of [{ tokenStatus: 400 }, { scope: 'openid,profile' }]) {
      fakeLinkedIn(opts)
      const { location, cookie } = await start()
      const res = await call(callbackRoute, { url: `/api/social/linkedin/callback?code=AQTcode12345&state=${location.searchParams.get('state')}`, headers: { cookie } })
      assert.equal(res.headers.location, '/publisher?linkedin=failed')
      assert.equal(fs.existsSync(process.env.LINKEDIN_CONNECTION_FILE), false)
    }
  })
})

describe('disconnect route', () => {
  it('needs an admin and a same-site request, then forgets the token', async () => {
    await saveConnection({ accessToken: 't', expiresAt: new Date(Date.now() + 86400_000).toISOString(), sub: 's', name: 'N' }, admin.email)
    const post = (u, extra = {}) => call(disconnectRoute, { method: 'POST', url: '/api/social/linkedin/disconnect', body: {}, headers: { cookie: session(u), origin: ORIGIN, ...extra } })
    assert.equal((await post(team)).status, 403)
    assert.equal((await post(admin, { origin: 'https://evil.example' })).status, 403)
    const res = await post(admin)
    assert.equal(res.status, 200)
    assert.equal(res.json.linkedin.connected, false)
    assert.equal(linkedin.ready(), false)
  })
})

describe('publisher with a connected profile', () => {
  it('posts to the connected profile with its token and the chosen visibility', async () => {
    fakeLinkedIn()
    process.env.LINKEDIN_VISIBILITY = 'connections'
    await saveConnection({ accessToken: 'AQ-connected', expiresAt: new Date(Date.now() + 86400_000 * 50).toISOString(), sub: 'abc123', name: 'Test Person' }, admin.email)
    assert.equal(linkedin.ready(), true)
    assert.deepEqual(await linkedin.whoami(), { id: 'urn:li:person:abc123', name: 'Test Person', url: 'https://www.linkedin.com/in/me/' })
    const out = await linkedin.publish({ text: 'Hello #GBED', title: '', link: '', imageUrl: '', videoUrl: '' })
    assert.equal(out.id, 'urn:li:share:999')
    const sent = calls.find((c) => c.url.startsWith('https://api.linkedin.com/rest/posts'))
    assert.equal(sent.opts.headers.Authorization, 'Bearer AQ-connected')
    assert.equal(sent.opts.headers['X-Restli-Protocol-Version'], '2.0.0')
    const body = JSON.parse(sent.opts.body)
    assert.equal(body.author, 'urn:li:person:abc123')
    assert.equal(body.visibility, 'CONNECTIONS')
    assert.equal(body.lifecycleState, 'PUBLISHED')
  })
  it('warns before the 60-day token runs out, and is not ready once it has', async () => {
    await saveConnection({ accessToken: 'AQ-old', expiresAt: new Date(Date.now() + 86400_000 * 3).toISOString(), sub: 's', name: 'N' }, admin.email)
    assert.match(linkedin.warnings({ text: 'x' })[0], /runs out in 2 days|runs out in 3 days/)
    await saveConnection({ accessToken: 'AQ-dead', expiresAt: new Date(Date.now() - 1000).toISOString(), sub: 's', name: 'N' }, admin.email)
    assert.equal(linkedin.ready(), false)
    assert.match(linkedin.notReady(), /expired/)
  })
})

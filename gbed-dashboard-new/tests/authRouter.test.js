import './setup.js'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import auth from '../api/auth.js'
import { browserPost, call, cookieHeader } from './helpers.js'
import { TEST_USERS } from './setup.js'

const api = new URL('../api/', import.meta.url)
const served = (dir = '') => readdirSync(new URL(dir, api), { withFileTypes: true }).flatMap((f) => {
  if (f.name.startsWith('_') || f.name.startsWith('.')) return []
  if (f.isDirectory()) return served(`${dir}${f.name}/`)
  return f.name.endsWith('.js') ? [dir + f.name] : []
})

describe('api/auth.js', () => {
  it('signs in, reads the session and signs out', async () => {
    const { email, password } = TEST_USERS.admin
    const login = await call(auth, { url: '/api/auth/login', ...browserPost({ email, password }) })
    assert.equal(login.status, 200)
    const headers = { cookie: cookieHeader(login.cookies) }
    const session = await call(auth, { url: '/api/auth/session', headers })
    assert.equal(session.json.user.email, email)
    assert.equal((await call(auth, { url: '/api/auth/logout', ...browserPost({}, headers) })).status, 200)
  })

  // Vercel may hand over the address the visitor used, or the rewritten one
  it('finds every route by address and by ?route=', async () => {
    const expected = { login: 405, logout: 405, name: 405, password: 405, providers: 200, session: 200, 'entra/start': 503, 'entra/callback': 302 }
    for (const [name, status] of Object.entries(expected)) {
      assert.equal((await call(auth, { url: `/api/auth/${name}?code=abc` })).status, status, name)
      assert.equal((await call(auth, { url: `/api/auth?route=${name}&code=abc` })).status, status, `?route=${name}`)
    }
  })

  it('answers 404 to anything else', async () => {
    for (const url of ['/api/auth', '/api/auth/', '/api/auth/nope', '/api/auth/constructor', '/api/auth?route=../users']) {
      assert.equal((await call(auth, { url })).status, 404, url)
    }
  })
})

describe('Vercel Hobby limits', () => {
  it('has at most 12 functions', () => {
    assert.ok(served().length <= 12, `${served().length} functions: ${served().join(', ')}`)
  })
  it('sends /api/auth/... to api/auth.js', () => {
    const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
    assert.deepEqual(rewrites[0], { source: '/api/auth/(.*)', destination: '/api/auth?route=$1' })
  })
})

import './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import entraCallback from '../api/_auth/entra/callback.js'
import entraStart from '../api/_auth/entra/start.js'
import providers from '../api/_auth/providers.js'
import health from '../api/health.js'
import status from '../api/integrations/status.js'
import { findUser } from '../api/_lib/config.js'
import { signToken } from '../api/_lib/session.js'
import { call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const as = (who) => ({ headers: { cookie: `gbed_session=${signToken(findUser(TEST_USERS[who].email))}` } })

describe('public routes', () => {
  it('health says ok and nothing else', async () => {
    assert.deepEqual((await call(health)).json, { ok: true })
  })

  it('providers only gives true/false', async () => {
    const { json } = await call(providers)
    assert.deepEqual(Object.keys(json).sort(), ['microsoft'])
    assert.equal(json.microsoft, false)
  })
})

describe('GET /api/integrations/status', () => {
  it('needs sign-in, and admin', async () => {
    assert.equal((await call(status)).status, 401)
    assert.equal((await call(status, as('team'))).status, 403)
  })

  it('lists missing setting NAMES, never values', async () => {
    process.env.LINKEDIN_CLIENT_ID = 'value-that-must-not-leak'
    const { config } = await import('../api/_lib/config.js')
    config.social.linkedin.clientId = process.env.LINKEDIN_CLIENT_ID // config is read at start-up
    const res = await call(status, as('admin'))
    assert.equal(res.status, 200)
    assert.deepEqual(res.json.linkedin, { ready: false, missing: ['LINKEDIN_CLIENT_SECRET'] })
    assert.ok(!res.body.includes('value-that-must-not-leak'))
    config.social.linkedin.clientId = ''
  })
})

describe('Microsoft sign-in while switched off', () => {
  it('start says it is not set up', async () => {
    assert.equal((await call(entraStart)).status, 503)
  })
  it('callback sends the user back to sign-in with a message', async () => {
    const res = await call(entraCallback, { url: '/api/auth/entra/callback?code=abc' })
    assert.equal(res.status, 302)
    assert.match(res.headers.location, /\/login\?error=microsoft-off$/)
  })
})

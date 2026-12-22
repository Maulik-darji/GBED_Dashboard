import './setup.js'
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import providers from '../api/ai/providers.js'
import { findUser } from '../api/_lib/config.js'
import { signToken } from '../api/_lib/session.js'
import { call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const as = (who) => ({ headers: { cookie: `gbed_session=${signToken(findUser(TEST_USERS[who].email))}` } })

afterEach(() => { for (const k of ['GROQ_API_KEY', 'ANTHROPIC_API_KEY', 'CLAUDE_CREDIT_USD']) delete process.env[k] })

describe('GET /api/ai/providers', () => {
  it('needs sign-in', async () => {
    assert.equal((await call(providers)).status, 401)
  })

  it('lists which AIs are set up, never a key', async () => {
    process.env.GROQ_API_KEY = 'gsk_secret_value'
    const { json, body } = await call(providers, as('team'))
    assert.equal(json.default, 'groq')
    assert.deepEqual(json.providers.map((p) => [p.id, p.ready]), [['groq', true], ['claude', false]])
    assert.ok(!body.includes('gsk_secret_value'))
  })

  it('shows Claude’s credit to admins only', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-secret'
    process.env.CLAUDE_CREDIT_USD = '100'
    assert.equal((await call(providers, as('admin'))).json.claudeCredit.creditUsd, 100)
    assert.equal((await call(providers, as('team'))).json.claudeCredit, undefined)
  })
})

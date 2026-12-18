import './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findUser } from '../api/_lib/config.js'
import { currentUser, requireUser, signToken, verifyToken } from '../api/_lib/session.js'
import { makeReq } from './helpers.js'
import { TEST_USERS } from './setup.js'

const admin = findUser(TEST_USERS.admin.email)
const team = findUser(TEST_USERS.team.email)
const withCookie = (token) => makeReq({ headers: { cookie: `gbed_personal_session=${token}` } })

describe('session tokens (api/_lib/session.js)', () => {
  it('accepts a token it signed', () => {
    assert.equal(verifyToken(signToken(team)).sub, team.email)
  })

  it('refuses a token whose role was edited to admin', () => {
    const [body, sig] = signToken(team).split('.')
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    const forged = Buffer.from(JSON.stringify({ ...payload, role: 'admin', sub: admin.email })).toString('base64url')
    assert.equal(verifyToken(`${forged}.${sig}`), null)
  })

  it('refuses expired, malformed and oversized tokens', () => {
    assert.equal(verifyToken(signToken(team, 'code', 1000)), null) // signed in 1970
    for (const t of ['', 'abc', 'a.b.c', 'x'.repeat(3000), undefined]) assert.equal(verifyToken(t), null)
  })

  it('takes the role from the directory, not from the token', async () => {
    assert.equal((await currentUser(withCookie(signToken({ ...team, role: 'admin' })))).role, 'team')
  })

  it('requireUser enforces sign-in and roles', async () => {
    await assert.rejects(requireUser(makeReq()), { status: 401 })
    await assert.rejects(requireUser(withCookie(signToken(team)), 'admin'), { status: 403 })
    assert.equal((await requireUser(withCookie(signToken(admin)), 'admin')).email, admin.email)
  })

  it('ignores directory entries with an invalid role', () => {
    assert.equal(findUser('broken@test.patelinfra.com'), null)
  })
})

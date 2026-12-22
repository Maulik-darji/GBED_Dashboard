import './setup.js'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import chats from '../api/poster/chats.js'
import { findUser } from '../api/_lib/config.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const as = (who) => ({ cookie: `gbed_session=${signToken(findUser(TEST_USERS[who].email))}` })
const list = async (who) => (await call(chats, { headers: as(who) })).json
const act = (who, body) => call(chats, browserPost(body, as(who)))
const entry = (id, ask = 'Bridge deck') => ({ id, title: ask, company: 'pil', at: new Date().toISOString(), options: { tone: 'Friendly', selected: ['linkedin'] }, chat: { id, turns: [{ id: 't', ask, text: 'Post' }] } })

describe('AI Poster chat history on the server', () => {
  it('needs sign-in', async () => {
    assert.equal((await call(chats)).status, 401)
  })

  it('keeps each person’s chats apart, and says how long it keeps them', async () => {
    assert.equal((await act('team', { action: 'save', chat: entry('c1') })).status, 200)
    const mine = await list('team')
    assert.equal(mine.keepDays, 30)
    assert.deepEqual(mine.chats.map((c) => c.id), ['c1'])
    assert.equal(mine.chats[0].options.tone, 'Friendly')
    assert.ok(!(await list('admin')).chats.some((c) => c.id === 'c1'))
    // Deleting someone else's id only touches your own list
    await act('admin', { action: 'delete', id: 'c1' })
    assert.ok((await list('team')).chats.some((c) => c.id === 'c1'))
  })

  it('updates a chat in place and deletes it', async () => {
    await act('team', { action: 'save', chat: entry('c2', 'First') })
    await act('team', { action: 'save', chat: entry('c2', 'Second') })
    assert.deepEqual((await list('team')).chats.filter((c) => c.id === 'c2').map((c) => c.title), ['Second'])
    await act('team', { action: 'delete', id: 'c2' })
    assert.ok(!(await list('team')).chats.some((c) => c.id === 'c2'))
  })

  it('forgets chats not used for 30 days', async () => {
    await act('team', { action: 'save', chat: entry('old') })
    const file = process.env.CHATS_FILE
    const all = JSON.parse(readFileSync(file, 'utf8'))
    const email = TEST_USERS.team.email
    all[email] = all[email].map((c) => (c.id === 'old' ? { ...c, updatedAt: new Date(Date.now() - 31 * 86_400_000).toISOString() } : c))
    writeFileSync(file, JSON.stringify(all))
    assert.ok(!(await list('team')).chats.some((c) => c.id === 'old'))
  })

  it('turns away bad requests and other sites', async () => {
    assert.equal((await act('team', { action: 'save', chat: { id: '../x', chat: { turns: [{}] } } })).status, 400)
    assert.equal((await act('team', { action: 'save', chat: { id: 'ok', chat: { turns: [] } } })).status, 400)
    assert.equal((await act('team', { action: 'delete', id: 'a b' })).status, 400)
    assert.equal((await call(chats, { method: 'POST', body: { action: 'save', chat: entry('x') }, headers: { ...as('team'), origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' } })).status, 403)
  })
})

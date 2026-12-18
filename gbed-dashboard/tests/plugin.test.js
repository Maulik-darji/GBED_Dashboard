import './setup.js'
import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { afterEach, beforeEach, describe, it } from 'node:test'
import plugin from '../api/plugin.js'
import posts from '../api/poster/posts.js'
import { findUser } from '../api/_lib/config.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const KEY = 'test-plugin-key-that-is-long-enough-123'
const rpc = (method, params, headers = { authorization: `Bearer ${KEY}` }) => call(plugin, { method: 'POST', headers, body: { jsonrpc: '2.0', id: 1, method, params } })
const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).json.result
const as = (who) => ({ cookie: `gbed_session=${signToken(findUser(TEST_USERS[who].email))}` })
const act = (who, body) => call(posts, browserPost(body, as(who)))
const seenBy = async (who) => (await call(posts, { headers: as(who) })).json.posts
const post = { company: 'pil', title: 'Bypass', text: 'The bypass is open.', platforms: ['linkedin'], sources: ['https://example.com/a', 'javascript:alert(1)'], media_idea: 'A drone shot' }

describe('Claude plugin', () => {
  beforeEach(() => { process.env.PLUGIN_KEY = KEY; rmSync(process.env.POSTER_FILE, { force: true }); resetRateLimits() })
  afterEach(() => { delete process.env.PLUGIN_KEY })

  it('is off without a key, and shut to a wrong, missing or weak one', async () => {
    for (const headers of [{}, { authorization: 'Bearer wrong' }, { cookie: as('admin').cookie }]) assert.equal((await rpc('tools/list', {}, headers)).status, 401)
    assert.equal((await rpc('tools/list', {}, { 'x-api-key': KEY })).status, 200)
    process.env.PLUGIN_KEY = 'short'
    assert.equal((await rpc('tools/list', {}, { authorization: 'Bearer short' })).status, 500)
    delete process.env.PLUGIN_KEY
    assert.equal((await rpc('tools/list', {}, { authorization: 'Bearer ' })).status, 404)
  })

  it('stops guessing', async () => {
    for (let i = 0; i < 30; i++) await rpc('ping', {}, { authorization: 'Bearer guess' })
    assert.equal((await rpc('ping', {}, { authorization: 'Bearer guess' })).status, 429)
    assert.equal((await rpc('ping')).status, 200)
  })

  it('speaks the protocol and offers only two tools', async () => {
    const hello = (await rpc('initialize', { protocolVersion: '2025-06-18' })).json.result
    assert.equal(hello.protocolVersion, '2025-06-18')
    assert.equal((await call(plugin, { method: 'POST', headers: { authorization: `Bearer ${KEY}` }, body: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status, 202)
    assert.equal((await call(plugin, { headers: { authorization: `Bearer ${KEY}` } })).status, 405)
    assert.deepEqual((await rpc('tools/list')).json.result.tools.map((t) => t.name), ['list_posts', 'add_post_for_approval'])
    assert.equal((await rpc('tools/call', { name: 'publish' })).json.error.code, -32602)
    assert.equal((await rpc('nope')).json.error.code, -32601)
  })

  it('a post waits for an admin, whatever the call asks for', async () => {
    const result = await tool('add_post_for_approval', { ...post, status: 'published', owner: TEST_USERS.admin.email, id: 'x' })
    assert.equal(result.isError, false)
    const [seen] = await seenBy('admin')
    assert.equal(seen.status, 'pending')
    assert.equal(seen.owner, 'plugin')
    assert.deepEqual(seen.sources, ['https://example.com/a'])
    assert.equal(seen.mediaIdea, 'A drone shot')
    assert.equal((await seenBy('team')).length, 0)
  })

  it('tells the AI what to correct', async () => {
    for (const [change, says] of [[{ company: 'acme' }, /company/], [{ platforms: ['tiktok'] }, /platforms/], [{ text: ' ' }, /text/], [{ platforms: ['linkedin', 'x'], text: 'a'.repeat(281) }, /x allows 280/]]) {
      const result = await tool('add_post_for_approval', { ...post, ...change })
      assert.equal(result.isError, true)
      assert.match(result.content[0].text, says)
    }
    assert.equal((await seenBy('admin')).length, 0)
  })

  it('adds a repeated call once, and at most ten a day, also all at once', async () => {
    await Promise.all([1, 2, 3].map(() => tool('add_post_for_approval', post)))
    assert.equal((await seenBy('admin')).length, 1)
    const results = await Promise.all(Array.from({ length: 15 }, (_, i) => tool('add_post_for_approval', { ...post, text: `Post ${i}` })))
    assert.equal(results.filter((r) => !r.isError).length, 9)
    assert.equal((await seenBy('admin')).length, 10)
  })

  it('shows the admin’s note, but never other people’s drafts', async () => {
    await act('team', { action: 'save', title: 'T', text: 'A private draft', channels: ['x'], company: 'pil' })
    await act('team', { action: 'submit', title: 'T', text: 'A waiting post', channels: ['x'], company: 'pil' })
    await tool('add_post_for_approval', post)
    const id = (await seenBy('admin')).find((p) => p.owner === 'plugin').id
    await act('admin', { action: 'reject', id, note: 'Add the project name' })
    const { text } = (await tool('list_posts')).content[0]
    assert.match(text, /sent back/)
    assert.match(text, /Add the project name/)
    assert.doesNotMatch(text, /private draft|waiting post|patelinfra\.com/)
  })
})

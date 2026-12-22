import './setup.js'
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import posts from '../api/poster/posts.js'
import { findUser } from '../api/_lib/config.js'
import { signToken } from '../api/_lib/session.js'
import { browserPost, call } from './helpers.js'
import { TEST_USERS } from './setup.js'

const as = (who) => ({ cookie: `gbed_session=${signToken(findUser(TEST_USERS[who].email))}` })
const act = (who, body) => call(posts, browserPost(body, as(who)))
const list = async (who) => (await call(posts, { headers: as(who) })).json.posts
const draft = { title: 'Deck done', text: 'The deck is complete.', channels: ['linkedin'], company: 'pil' }
const realFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.PUBLISH_DRY_RUN
  delete process.env.LINKEDIN_ACCESS_TOKEN
})

describe('AI Poster posts', () => {
  it('needs sign-in', async () => {
    assert.equal((await call(posts)).status, 401)
  })

  it('an employee drafts and submits; only then does the admin see it', async () => {
    const { json } = await act('team', { action: 'save', ...draft })
    const id = json.post.id
    assert.ok(!(await list('admin')).some((p) => p.id === id))
    assert.equal((await act('team', { action: 'submit', ...draft, id })).json.post.status, 'pending')
    assert.ok((await list('admin')).some((p) => p.id === id))
    // cannot change it while it waits, and can never publish or reject
    assert.equal((await act('team', { action: 'save', ...draft, id, text: 'Changed' })).status, 409)
    for (const action of ['publish', 'reject']) assert.equal((await act('team', { action, id })).status, 403)
    const back = await act('admin', { action: 'reject', id, note: 'Add the site name' })
    assert.equal(back.json.post.status, 'rejected')
    // Sent back = the writer's private draft again
    assert.ok(!JSON.stringify(back.json).includes(draft.text))
    assert.ok(!(await list('admin')).some((p) => p.id === id))
    assert.equal((await act('team', { action: 'delete', id })).status, 200)
  })

  it('keeps the text of each platform; LinkedIn’s is the main one', async () => {
    const { post } = (await act('team', { action: 'save', ...draft, channels: ['linkedin', 'x', 'facebook'], versions: { linkedin: 'Other', x: 'Deck done!', facebook: draft.text, youtube: 'Not picked' } })).json
    assert.equal(post.text, draft.text)
    assert.deepEqual(post.versions, { x: 'Deck done!' })
    assert.equal((await act('team', { action: 'save', ...draft, channels: ['x'], versions: { x: 'a'.repeat(5001) } })).status, 400)
    assert.equal((await act('team', { action: 'delete', id: post.id })).status, 200)
  })

  it('an admin publishes once, and a test run sends nothing', async () => {
    process.env.PUBLISH_DRY_RUN = 'true'
    globalThis.fetch = async () => assert.fail('nothing should be sent')
    const { post } = (await act('team', { action: 'submit', ...draft })).json
    assert.equal((await act('admin', { action: 'publish', id: post.id, updatedAt: 'old' })).status, 409)
    const done = await act('admin', { action: 'publish', id: post.id, updatedAt: post.updatedAt })
    assert.equal(done.json.post.status, 'pending') // still waiting: nothing went out
    // A test run sent nothing, so it can still go out for real, or be deleted
    assert.equal(done.json.post.testRun, true)
    assert.equal((await act('admin', { action: 'delete', id: post.id })).status, 200)
  })

  it('a calendar post sent with "Post now" goes out once', async () => {
    process.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    let shares = 0
    globalThis.fetch = async (url) => {
      if (String(url).includes('userinfo')) return Response.json({ sub: 'abc', name: 'Test' })
      shares++
      return new Response('{}', { status: 201, headers: { 'x-restli-id': 'urn:li:share:1' } })
    }
    const go = async () => {
      const { post } = (await act('admin', { action: 'save', ...draft, planned: 'main:1' })).json
      return act('admin', { action: 'publish', id: post.id, updatedAt: post.updatedAt })
    }
    assert.equal((await go()).json?.post?.status, 'published')
    assert.equal((await go()).status, 409)
    assert.equal(shares, 1)
    // Only an admin can tie a post to the calendar
    assert.equal((await act('team', { action: 'save', ...draft, planned: 'main:2' })).json.post.planned, undefined)
  })

  it('a LinkedIn failure leaves the post waiting', async () => {
    process.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    const { post } = (await act('team', { action: 'submit', ...draft })).json
    globalThis.fetch = async () => new Response('{}', { status: 401 })
    assert.equal((await act('admin', { action: 'publish', id: post.id, updatedAt: post.updatedAt })).status, 502)
    assert.equal((await list('team')).find((p) => p.id === post.id).status, 'pending')
  })

  it('a post deleted on LinkedIn is marked once someone says so, and its text can go out again', async () => {
    process.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    const calls = []
    globalThis.fetch = async (url, options = {}) => {
      calls.push(options.method || 'GET')
      if (String(url).includes('userinfo')) return new Response(JSON.stringify({ sub: 'abc', name: 'Tester' }))
      return new Response(null, { status: options.method === 'DELETE' ? 204 : 201, headers: { 'x-restli-id': 'urn:li:share:987' } })
    }
    const publish = async () => {
      const { post } = (await act('admin', { action: 'save', ...draft, text: 'Same text' })).json
      assert.equal((await act('admin', { action: 'publish', id: post.id, updatedAt: post.updatedAt })).json.post.status, 'published')
      return post.id
    }
    const seen = async (id) => (await list('admin')).find((p) => p.id === id)
    const first = await publish()
    assert.equal((await seen(first)).removed, undefined)
    assert.equal((await act('team', { action: 'removed', id: first })).status, 403)
    assert.equal((await act('admin', { action: 'removed', id: first })).status, 200)
    assert.equal((await seen(first)).removed, true)
    assert.ok(!calls.includes('DELETE')) // only noted
    // The old record still cannot go out twice; a new one with the same text can
    assert.equal((await act('admin', { action: 'save', ...draft, id: first })).status, 409)
    const second = await publish()
    assert.equal((await act('admin', { action: 'removed', id: second, live: true })).status, 200)
    assert.ok(calls.includes('DELETE'))
    assert.equal((await seen(second)).removed, true)
  })
})

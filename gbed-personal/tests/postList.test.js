import { TEST_USERS } from './setup.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findUser } from '../api/_lib/config.js'
import { collectPosts, countHiddenDrafts } from '../api/_lib/postList.js'
import { signToken } from '../api/_lib/session.js'
import route from '../api/posts/list.js'
import { byMonth, filterPosts, postsWith } from '../src/services/postList.js'
import fs from 'node:fs'
import { browserPost, call } from './helpers.js'

const at = new Date(2026, 11, 10, 12, 5).toISOString()
const poster = [
  { id: 'a', title: 'AI post', theme: 'safety', status: 'published', company: 'pil', owner: 'x@test.com', ownerName: 'Asha', channels: ['instagram', 'linkedin'], publishedAt: at, url: 'https://www.linkedin.com/x' },
  { id: 'b', title: 'Waiting', status: 'pending', company: 'pil', channels: ['linkedin'] },
  { id: 'c', title: 'Test run', status: 'published', testRun: true, company: 'pil', channels: ['linkedin'], publishedAt: at },
]
const queue = [
  { id: 'd', title: '', text: 'Half out\nmore', status: 'partial', createdBy: 'y@test.com', createdByName: 'Ravi', results: { linkedin: { status: 'published', url: 'https://l/1', at }, x: { status: 'failed', at } } },
  { id: 'e', title: 'Tested', status: 'tested', results: { linkedin: { status: 'tested', at } } },
]

const admin = { email: 'admin@test.com', role: 'admin' }
const someone = { email: 'z@test.com', role: 'team' }
const published = (user = someone) => collectPosts({ poster_posts: poster, personal_posts: queue }, user).filter((p) => p.status === 'Published')

describe('posts page lists', () => {
  it('collects what went out from both sites, by anyone, without emails', () => {
    const out = published()
    assert.deepEqual(out.map((p) => [p.title, p.by, p.channels.map((c) => c.id)]), [['AI post', 'Asha', ['linkedin']], ['Half out', 'Ravi', ['linkedin']]])
    assert.ok(!JSON.stringify(out).includes('@test.com'))
  })
  it('lists the first posted at the top; posts without a company always show', () => {
    const planner = [
      { id: 2, title: 'Later', status: 'Published', date: '2026-12-10', time: '16:00', channels: ['x'] },
      { id: 1, title: 'Earlier', status: 'Published', date: '2026-12-10', time: '09:00', channels: ['x'] },
      { id: 3, title: 'Not out', status: 'Scheduled', date: '2026-12-01', time: '09:00', channels: ['x'] },
    ]
    const live = published()
    assert.deepEqual(postsWith('Published', planner, live, 'pil').map((p) => p.title), ['Earlier', 'AI post', 'Half out', 'Later'])
    assert.deepEqual(postsWith('Published', [], live, 'bridge').map((p) => p.title), ['Half out'])
  })
  it('filters by search text, dates and platform', () => {
    const items = postsWith('Published', [], published(), 'pil')
    const titles = (f) => filterPosts(items, f).map((p) => p.title)
    assert.deepEqual(titles({ query: ' RAVI ' }), ['Half out'])
    assert.deepEqual(titles({ from: '2026-12-10', to: '2026-12-10' }), ['AI post', 'Half out']) // both days included
    assert.deepEqual(titles({ from: '2026-12-11' }), [])
    assert.deepEqual(titles({ to: '2026-12-09' }), [])
    assert.deepEqual(titles({ channel: 'linkedin' }), ['AI post', 'Half out'])
    assert.deepEqual(titles({ channel: 'x' }), []) // it failed there, so it is not live there
  })
  it('groups by month, either month order, years kept apart', () => {
    const days = ['2025-12-30', '2026-11-22', '2026-11-27', '2026-12-02'].map((date) => ({ date }))
    assert.deepEqual(byMonth(days, true).map((m) => [m.month, m.posts.length]), [['2026-12', 1], ['2026-11', 2], ['2025-12', 1]])
    assert.deepEqual(byMonth(days, true)[1].posts.map((p) => p.date), ['2026-11-22', '2026-11-27'])
  })
  it('scheduled posts show to everyone; drafts only to their owner, and to admins once sent', () => {
    const data = {
      poster_posts: [
        { id: 'p1', title: 'My draft', status: 'draft', owner: 'x@test.com', channels: ['linkedin'], updatedAt: at },
        { id: 'p2', title: 'For approval', status: 'pending', owner: 'x@test.com', channels: ['linkedin'], updatedAt: at },
      ],
      personal_posts: [
        { id: 'q1', title: 'Going out', status: 'approved', createdBy: 'y@test.com', channels: ['x'], scheduledAt: at },
        { id: 'q2', title: 'Test only', status: 'approved', dryRun: true, createdBy: 'y@test.com', channels: ['x'], scheduledAt: at },
        { id: 'q3', title: 'Queue draft', status: 'draft', createdBy: 'y@test.com', channels: ['x'], createdAt: at },
        { id: 'q4', title: 'Failed', status: 'failed', createdBy: 'y@test.com', channels: ['x'], results: { x: { status: 'failed' } } },
      ],
    }
    const seen = (user) => collectPosts(data, user).map((p) => `${p.status}: ${p.title}`)
    assert.deepEqual(seen(someone), ['Scheduled: Going out'])
    assert.deepEqual(seen(admin), ['Draft: For approval', 'Scheduled: Going out'])
    assert.deepEqual(seen({ email: 'x@test.com', role: 'team' }), ['Draft: My draft', 'Draft: For approval', 'Scheduled: Going out'])
    // Admins get the number of other people's private drafts; employees get nothing
    assert.equal(countHiddenDrafts(data, admin), 2)
    assert.equal(countHiddenDrafts(data, someone), 0)
    assert.ok(seen({ email: 'y@test.com', role: 'team' }).includes('Draft: Queue draft'))
  })
  it('a published post can be taken off by its author or an admin, and stays off', async () => {
    const file = process.env.POSTS_FILE
    const cookieOf = (who) => `gbed_personal_session=${signToken(findUser(TEST_USERS[who].email))}`
    const mk = (id, owner) => ({ id, title: id, status: 'published', createdBy: owner, channels: ['linkedin'], results: { linkedin: { status: 'published', at } } })
    fs.writeFileSync(file, JSON.stringify([mk('r1', 'someone@else.com'), mk('r2', TEST_USERS.team.email), mk('r3', 'someone@else.com')]))
    const ids = async () => (await call(route, { headers: { cookie: cookieOf('admin') } })).json.posts.map((p) => p.id)
    const remove = (who, id) => call(route, browserPost({ action: 'remove', id }, { cookie: cookieOf(who) }))
    assert.equal((await remove('team', 'r1')).status, 403)
    assert.equal((await remove('team', 'nope')).status, 404)
    assert.equal((await remove('team', 'r2')).status, 200)
    assert.equal((await remove('admin', 'r1')).status, 200)
    assert.deepEqual(await ids(), ['r3'])
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).length, 3) // the records themselves are kept
    fs.rmSync(file)
  })
  it('an admin can delete a post on LinkedIn; a refusal leaves it in the list', async () => {
    const file = process.env.POSTS_FILE
    const cookieOf = (who) => `gbed_personal_session=${signToken(findUser(TEST_USERS[who].email))}`
    const url = 'https://www.linkedin.com/feed/update/urn:li:share:77/'
    fs.writeFileSync(file, JSON.stringify([{ id: 'live1', title: 'Live', status: 'published', createdBy: TEST_USERS.team.email, channels: ['linkedin'], results: { linkedin: { status: 'published', at, url } } }]))
    process.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    const realFetch = globalThis.fetch
    const sent = []
    let status = 403
    globalThis.fetch = async (u, o) => { sent.push([o.method, String(u)]); return new Response(null, { status }) }
    try {
      const get = async (who) => (await call(route, { headers: { cookie: cookieOf(who) } })).json.posts.map((p) => [p.id, p.canDelete])
      const del = (who) => call(route, browserPost({ action: 'remove', id: 'live1', live: true }, { cookie: cookieOf(who) }))
      assert.deepEqual(await get('team'), [['live1', false]])
      assert.equal((await del('team')).status, 403)
      assert.equal(sent.length, 0)
      assert.equal((await del('admin')).status, 502)
      assert.deepEqual(await get('admin'), [['live1', true]])
      status = 204
      assert.equal((await del('admin')).status, 200)
      assert.deepEqual(sent.at(-1), ['DELETE', 'https://api.linkedin.com/rest/posts/urn%3Ali%3Ashare%3A77'])
      assert.deepEqual(await get('admin'), [])
    } finally {
      globalThis.fetch = realFetch
      delete process.env.LINKEDIN_ACCESS_TOKEN
      fs.rmSync(file)
    }
  })
  it('needs sign-in; every role can read it', async () => {
    assert.equal((await call(route)).status, 401)
    for (const who of ['admin', 'team']) {
      const cookie = `gbed_personal_session=${signToken(findUser(TEST_USERS[who].email))}`
      const res = await call(route, { headers: { cookie } })
      assert.equal(res.status, 200)
      assert.ok(Array.isArray(res.json.posts))
    }
  })
})

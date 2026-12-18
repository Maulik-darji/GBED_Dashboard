// Real posting (personal copy): the queue, approvals, the scheduler, and the
// parts of each platform request that are easy to get wrong. Platforms are
// replaced by fakes here; nothing is sent anywhere.
import { TEST_USERS } from './setup.js'
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { findUser } from '../api/_lib/config.js'
import { toLittleText } from '../api/_lib/publishers/linkedin.js'
import { publishers } from '../api/_lib/publishers/index.js'
import { oauthHeader, xLength } from '../api/_lib/publishers/x.js'
import { cleanPostInput, createPost, decide, listPosts, publishPost, runDue, updatePost } from '../api/_lib/queue.js'
import { resetRateLimits } from '../api/_lib/rateLimit.js'
import { signToken } from '../api/_lib/session.js'
import postsRoute from '../api/social/posts.js'
import accountsRoute from '../api/social/accounts.js'
import { ORIGIN, call } from './helpers.js'

const admin = findUser(TEST_USERS.admin.email)
const team = findUser(TEST_USERS.team.email)
const cookie = (u) => ({ cookie: `gbed_personal_session=${signToken(u)}` })

// A fake LinkedIn that records what it was asked to post
let sent = []
let failNext = false
function fakeLinkedIn() {
  sent = []
  failNext = false
  publishers.linkedin = {
    ...publishers.linkedin,
    ready: () => true,
    whoami: async () => ({ id: 'urn:li:person:abc', name: 'Test Person', url: 'https://www.linkedin.com/in/me/' }),
    publish: async (post) => {
      if (failNext) {
        failNext = false
        const err = new Error('LinkedIn refused it: test failure [HTTP 500]')
        err.name = 'PublishError'
        throw err
      }
      sent.push(post)
      return { id: `urn:li:share:${sent.length}`, url: `https://www.linkedin.com/feed/update/urn:li:share:${sent.length}/` }
    },
  }
}
const base = { title: 'Test', text: 'Hello from the test suite #Testing', channels: ['linkedin'] }

beforeEach(() => {
  resetRateLimits()
  fakeLinkedIn()
})

describe('cleanPostInput', () => {
  it('keeps known platforms only and needs text and a platform', () => {
    assert.deepEqual(cleanPostInput({ ...base, channels: ['linkedin', 'myspace', 'linkedin'] }).channels, ['linkedin'])
    assert.throws(() => cleanPostInput({ ...base, channels: [] }), { status: 400 })
    assert.throws(() => cleanPostInput({ ...base, text: '  ' }), { status: 400 })
  })
  it('only accepts https links (no javascript:, no http)', () => {
    for (const k of ['link', 'imageUrl', 'videoUrl']) {
      assert.throws(() => cleanPostInput({ ...base, [k]: 'javascript:alert(1)' }), { status: 400 })
      assert.throws(() => cleanPostInput({ ...base, [k]: 'http://example.com/a.jpg' }), { status: 400 })
    }
  })
  it('keeps a text per platform only for the chosen platforms', () => {
    const p = cleanPostInput({ ...base, variants: { linkedin: { text: 'LI text' }, x: { text: 'X text' } } })
    assert.deepEqual(Object.keys(p.variants), ['linkedin'])
  })
})

describe('approval flow', () => {
  it('draft → approval → approved → posted once, with a full history', async () => {
    let post = await createPost(base, 'draft', team)
    assert.equal(post.status, 'draft')
    post = await decide(post.id, 'submit', team)
    assert.equal(post.status, 'waiting')
    await assert.rejects(decide(post.id, 'approve', team), { status: 403 }, 'team cannot approve')
    post = await decide(post.id, 'approve', admin)
    assert.equal(post.status, 'approved')
    assert.equal(sent.length, 0, 'approving does not post by itself')

    const [done] = await runDue()
    assert.equal(done.status, 'published')
    assert.equal(sent.length, 1)
    assert.match(done.results.linkedin.url, /^https:\/\/www\.linkedin\.com\//)
    assert.deepEqual(done.history.map((h) => h.what.split(' ')[0]), ['saved', 'sent', 'approved', 'started', 'finished'])
    await assert.rejects(publishPost(done.id, admin), { status: 409 }, 'cannot post twice')
  })

  it('a send-back returns it to draft with the reason', async () => {
    const post = await createPost(base, 'submit', team)
    const back = await decide(post.id, 'reject', admin, 'Add a photo')
    assert.equal(back.status, 'draft')
    assert.equal(back.history.at(-1).comment, 'Add a photo')
  })

  it('only admins can schedule or post without approval', async () => {
    await assert.rejects(createPost(base, 'now', team), { status: 403 })
    await assert.rejects(createPost({ ...base, scheduledAt: new Date(Date.now() + 1e6).toISOString() }, 'schedule', team), { status: 403 })
  })

  it('an edit by a team member after approval needs approving again', async () => {
    const post = await createPost(base, 'submit', team)
    await decide(post.id, 'approve', admin)
    const edited = await updatePost(post.id, { ...base, text: 'Changed text' }, team)
    assert.equal(edited.status, 'waiting')
    assert.equal(edited.approval, null)
  })
})

describe('scheduler', () => {
  it('posts only what is due', async () => {
    const later = await createPost({ ...base, title: 'later', scheduledAt: new Date(Date.now() + 3600e3).toISOString() }, 'schedule', admin)
    const soon = await createPost({ ...base, title: 'soon', scheduledAt: new Date(Date.now() + 60e3).toISOString() }, 'schedule', admin)
    assert.equal((await runDue()).length, 0)
    const done = await runDue({ at: Date.now() + 120e3 })
    assert.deepEqual(done.map((p) => p.id), [soon.id])
    assert.equal((await listPosts(admin)).find((p) => p.id === later.id).status, 'approved')
    await decide(later.id, 'cancel', admin)
  })

  it('marks a run that never finished as failed, for a person to check', async () => {
    const post = await createPost({ ...base, scheduledAt: new Date(Date.now() + 3600e3).toISOString() }, 'schedule', admin)
    // simulate a crash: stuck in "publishing" for 20 minutes
    const { default: fs } = await import('node:fs/promises')
    const list = JSON.parse(await fs.readFile(process.env.POSTS_FILE, 'utf8'))
    const stuck = list.map((p) => (p.id === post.id ? { ...p, status: 'publishing', startedAt: new Date(Date.now() - 20 * 60e3).toISOString() } : p))
    await fs.writeFile(process.env.POSTS_FILE, JSON.stringify(stuck))
    await runDue()
    const after = (await listPosts(admin)).find((p) => p.id === post.id)
    assert.equal(after.status, 'failed')
    assert.equal(after.interrupted, true)
    assert.equal(sent.length, 0, 'never retried on its own')
  })
})

describe('failures and retries', () => {
  it('a failed platform can be retried, and platforms that worked are not posted again', async () => {
    publishers.x = { ...publishers.x, ready: () => true, problems: () => [], publish: async () => ({ id: '1', url: 'https://x.com/a/status/1' }) }
    failNext = true
    let post = await createPost({ ...base, channels: ['x', 'linkedin'] }, 'now', admin)
    assert.equal(post.status, 'partial')
    assert.equal(post.results.linkedin.status, 'failed')
    assert.match(post.results.linkedin.error, /test failure/)
    post = await publishPost(post.id, admin)
    assert.equal(post.status, 'published')
    assert.equal(post.results.linkedin.attempts, 2)
    assert.equal(post.results.x.attempts, 1, 'X was not posted twice')
    assert.equal(sent.length, 1)
  })

  it('after an unclear answer, a retry needs a person to say they checked', async () => {
    publishers.linkedin.publish = async () => { throw Object.assign(new Error('no answer'), { name: 'PublishError', uncertain: true }) }
    const made = await createPost(base, 'now', admin)
    assert.equal(made.results.linkedin.uncertain, true)
    await assert.rejects(publishPost(made.id, admin), { status: 409 })
    fakeLinkedIn()
    assert.equal((await publishPost(made.id, admin, { sure: true })).status, 'published')
  })
  it('the scheduler leaves a post that was moved to later', async () => {
    const made = await createPost({ ...base, scheduledAt: new Date(Date.now() + 3600_000).toISOString() }, 'schedule', admin)
    await assert.rejects(publishPost(made.id, null), { status: 409 })
    assert.equal(sent.length, 0)
  })
  it('approving needs the version that was read, and a live post is kept', async () => {
    const made = await createPost(base, 'submit', team)
    const seen = made.history.length
    await updatePost(made.id, { ...base, text: 'Something else entirely' }, team)
    await assert.rejects(decide(made.id, 'approve', admin, '', seen), { status: 409 })
    await decide(made.id, 'approve', admin, '', seen + 1)
    await publishPost(made.id, admin)
    await assert.rejects(decide(made.id, 'delete', admin), { status: 409 })
  })

  it('an unconnected platform fails with the names of the settings to add', async () => {
    const post = await createPost({ ...base, channels: ['facebook'] }, 'now', admin)
    assert.equal(post.status, 'failed')
    assert.match(post.results.facebook.error, /META_PAGE_ID/)
  })
})

describe('test runs (dry run)', () => {
  it('checks the account and shows the request, but posts nothing', async () => {
    const post = await createPost({ ...base, dryRun: true }, 'now', admin)
    assert.equal(post.status, 'tested')
    assert.equal(sent.length, 0)
    assert.equal(post.results.linkedin.account.name, 'Test Person')
    assert.match(post.results.linkedin.request.endpoint, /rest\/posts/)
    assert.doesNotMatch(JSON.stringify(post), /Bearer|access_token/i, 'no token in the saved post')

    const real = await publishPost(post.id, admin, { real: true })
    assert.equal(real.status, 'published')
    assert.equal(sent.length, 1)
  })

  it('PUBLISH_DRY_RUN=true makes every post a test run', async () => {
    process.env.PUBLISH_DRY_RUN = 'true'
    try {
      const post = await createPost(base, 'now', admin)
      assert.equal(post.status, 'tested')
      assert.equal(sent.length, 0)
    } finally {
      delete process.env.PUBLISH_DRY_RUN
    }
  })
})

describe('routes', () => {
  it('need a signed-in person', async () => {
    assert.equal((await call(postsRoute, { url: '/api/social/posts' })).status, 401)
    assert.equal((await call(accountsRoute, { url: '/api/social/accounts' })).status, 401)
  })
  it('never send setting values to the browser, only names', async () => {
    process.env.X_API_SECRET = 'super-secret-value'
    try {
      const res = await call(accountsRoute, { url: '/api/social/accounts', headers: cookie(admin) })
      assert.equal(res.status, 200)
      assert.doesNotMatch(JSON.stringify(res.json), /super-secret-value/)
      assert.ok(res.json.platforms.find((p) => p.id === 'x').missing.includes('X_API_KEY'))
    } finally {
      delete process.env.X_API_SECRET
    }
  })
  it('keep a draft private to its writer, from admins too, until it is sent for approval', async () => {
    const post = await createPost({ ...base, text: 'Private words' }, 'draft', team)
    const act = (user, body) => call(postsRoute, { method: 'POST', url: '/api/social/posts', headers: { ...cookie(user), origin: ORIGIN }, body: { id: post.id, ...body } })
    const list = async (user) => (await call(postsRoute, { url: '/api/social/posts', headers: cookie(user) })).json.posts.some((p) => p.id === post.id)
    assert.equal(await list(team), true)
    assert.equal(await list(admin), false)
    for (const body of [{ action: 'approve' }, { action: 'delete' }, { action: 'submit' }, { action: 'publish' }, { action: 'update', post: base }]) {
      assert.equal((await act(admin, body)).status, 404, body.action)
    }
    await act(team, { action: 'submit' })
    assert.equal(await list(admin), true)
    const back = await act(admin, { action: 'reject', comment: 'Shorter please' })
    assert.deepEqual(back.json.post, { id: post.id, deleted: true })
    assert.equal(await list(admin), false)
    assert.equal(await list(team), true)
  })
  it('a calendar post sent with "Post now" goes out once, even after a failure', async () => {
    const go = (planned) => call(postsRoute, { method: 'POST', url: '/api/social/posts', headers: { ...cookie(admin), origin: ORIGIN }, body: { action: 'create', mode: 'now', post: { ...base, planned, company: 'pil' } } })
    const first = await go('personal:1')
    assert.equal(first.json.post.status, 'published')
    assert.equal(first.json.post.company, 'pil')
    assert.equal((await go('personal:1')).status, 409)
    assert.equal(sent.length, 1)
    failNext = true
    assert.equal((await go('personal:2')).json.post.status, 'failed')
    assert.equal((await go('personal:2')).status, 409)
    assert.equal(sent.length, 1)
  })
  it('refuse a team member posting straight away', async () => {
    const res = await call(postsRoute, { method: 'POST', url: '/api/social/posts', headers: { ...cookie(team), origin: ORIGIN }, body: { action: 'create', mode: 'now', post: base } })
    assert.equal(res.status, 403)
  })
})

describe('platform details', () => {
  it('LinkedIn: escapes reserved characters and turns hashtags into hashtag links', () => {
    assert.equal(toLittleText('Done (finally) #Win_2026 @home'), 'Done \\(finally\\) {hashtag|\\#|Win_2026} \\@home')
  })
  it('X: counts every link as 23 characters', () => {
    assert.equal(xLength(`hi https://example.com/${'a'.repeat(100)}`), 3 + 23)
  })
  it('X: signs requests the way X documents (OAuth 1.0a example)', () => {
    const header = oauthHeader(
      'POST',
      'https://api.twitter.com/1.1/statuses/update.json?include_entities=true&status=Hello%20Ladies%20%2B%20Gentlemen%2C%20a%20signed%20OAuth%20request%21',
      { consumerKey: 'xvz1evFS4wEEPTGEFPHBog', consumerSecret: 'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw', token: '370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb', tokenSecret: 'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE' },
      { nonce: 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg', timestamp: 1318622958 },
    )
    assert.match(header, /oauth_signature="hCtSmYh%2BiHYCEqBWrE7C7hYmtUk%3D"/)
  })
})

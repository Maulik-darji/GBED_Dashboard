// /api/poster/posts — needs access to AI Poster.
//   GET  → { posts, linkedin }   your own posts; admins also see everyone's
//                                posts that are waiting or published
//   POST { action, id?, ... }
//     save     keep a draft (new, or edit one)          anyone, own posts
//     submit   send it to the admins for approval       anyone, own posts
//     delete   remove a draft or a waiting post         own posts (admins: also waiting ones)
//     reject   send a waiting post back with a note     admin
//     publish  post it to LinkedIn                      admin
//     removed  it is no longer on LinkedIn; live: true  own posts (admins: any;
//              deletes it there first                   live: admins only)
//
// LinkedIn lets apps post but not look, so a post deleted there only counts as
// deleted once someone says so, here or in the Content calendar. It then comes
// with removed: true, and its text can be posted again as a new post.
//
// The role comes from the signed session, never from the request. An employee
// cannot change a post while it is waiting, so what the admin reads is what
// gets posted.
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { dryRun, linkedinAuthor, linkedinReady, publishToLinkedIn } from '../_lib/linkedin.js'
import { removePost } from '../_lib/postList.js'
import { readPosts, writePosts } from '../_lib/posterStore.js'
import { readRemoved } from '../_lib/removedPosts.js'
import { randomToken } from '../_lib/crypto.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

const CHANNELS = ['instagram', 'linkedin', 'facebook', 'x', 'youtube']
const s = (v, n) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, n) : '')

const visibleTo = (user) => (p) => p.owner === user.email || (user.role === 'admin' && ['pending', 'publishing', 'published'].includes(p.status))

function fields(body) {
  const text = s(body.text, 20_000)
  if (text.length > 5000) throw new HttpError(400, `That is ${text.length} characters. A post can have 5,000 at most.`)
  const channels = [...new Set(Array.isArray(body.channels) ? body.channels : [])].filter((c) => CHANNELS.includes(c))
  if (!text) throw new HttpError(400, 'Write the post first.')
  if (!channels.length) throw new HttpError(400, 'Pick at least one platform.')
  // Platforms with a text of their own. LinkedIn's is always `text`, the one that is published.
  const versions = {}
  for (const c of channels) {
    const own = c === 'linkedin' ? '' : s(body.versions?.[c], 20_000)
    if (own.length > 5000) throw new HttpError(400, `The ${c} text is ${own.length} characters. A post can have 5,000 at most.`)
    if (own && own !== text) versions[c] = own
  }
  return { text, versions, channels, title: s(body.title, 120) || 'Untitled post', theme: s(body.theme, 40), company: s(body.company, 40) }
}

/** The post `id`, if this person may see it. */
function find(list, id, user) {
  const post = list.find((p) => p.id === id && visibleTo(user)(p))
  if (!post) throw new HttpError(404, 'That post no longer exists.')
  return post
}

const replace = (list, post) => list.map((p) => (p.id === post.id ? post : p))

async function save(body, user, status) {
  const data = fields(body)
  const now = new Date().toISOString()
  let saved
  await writePosts((list) => {
    if (!body.id) {
      // `planned`: the calendar post this is ("Post now" there, admins only)
      const planned = user.role === 'admin' ? s(body.planned, 60) : ''
      saved = { id: randomToken(12), owner: user.email, ownerName: user.name, status, createdAt: now, updatedAt: now, note: '', ...data, ...(planned && { planned }) }
      return [saved, ...list]
    }
    const post = find(list, body.id, user)
    const admin = user.role === 'admin'
    // Sent back or changed by someone else while it was open in the form
    if (body.updatedAt && body.updatedAt !== post.updatedAt) throw new HttpError(409, 'That post changed since you opened it. Open it again first.')
    if (post.status === 'publishing' || (post.status === 'published' && !post.testRun)) throw new HttpError(409, 'That post is already published.')
    if (post.status === 'pending' && !admin) throw new HttpError(409, 'That post is waiting for approval, so it cannot be changed.')
    // An admin editing someone's waiting post leaves it waiting
    const next = post.status === 'pending' ? 'pending' : status
    saved = { ...post, ...data, status: next, note: next === 'pending' ? '' : post.note, updatedAt: now }
    return replace(list, saved)
  })
  return saved
}

async function publish(body, user, log) {
  let post
  await writePosts((list) => {
    post = find(list, body.id, user)
    if (post.status === 'published' && !post.testRun) throw new HttpError(409, 'That post is already published.')
    if (post.status === 'publishing') throw new HttpError(409, 'That post is being published. If this stays, check LinkedIn, then delete it.')
    if (post.updatedAt !== body.updatedAt) throw new HttpError(409, 'That post changed since you opened it. Check it again.')
    if (!post.channels.includes('linkedin')) throw new HttpError(400, 'LinkedIn is not one of this post’s platforms.')
    if (post.planned && list.some((p) => p.id !== post.id && p.planned === post.planned && (p.status === 'publishing' || (p.status === 'published' && !p.testRun)))) {
      throw new HttpError(409, 'This scheduled post has already been posted.')
    }
    if (post.text.length > 3000) throw new HttpError(400, 'LinkedIn allows 3,000 characters.')
    // Claimed before posting, so two admins cannot post it twice
    return replace(list, { ...post, status: 'publishing', startedAt: new Date().toISOString() })
  })
  let result
  try {
    result = dryRun() ? null : await publishToLinkedIn(post.text)
  } catch (err) {
    // No answer: it may be live. It stays "publishing" until a person has checked, so it can't go out twice
    if (err.uncertain) throw err
    await writePosts((list) => list.map((p) => (p.id === post.id ? post : p)))
    throw err
  }
  if (dryRun()) {
    // Nothing was sent: it goes back to where it was, marked as tested
    const tested = { ...post, status: post.status === 'published' ? 'draft' : post.status, testRun: true }
    await writePosts((list) => replace(list, tested))
    log.info('poster.tested', { id: post.id })
    return tested
  }
  const done = { ...post, status: 'published', testRun: false, url: result.url, publishedBy: user.email, publishedAt: new Date().toISOString() }
  await writePosts((list) => (list.some((p) => p.id === done.id) ? replace(list, done) : [done, ...list]))
  log.info('poster.published', { id: post.id })
  return done
}

export default route(async (req, res) => {
  allowMethods(req, 'GET', 'POST')
  if (req.method === 'POST') assertSameOrigin(req)
  const user = await requirePage(req, 'poster')
  const admin = user.role === 'admin'
  await limit('poster', clientIp(req), 300, 60)

  if (req.method === 'GET') {
    const linkedin = { ready: linkedinReady(), testRun: dryRun(), account: '', picture: '', headline: '' }
    if (admin && linkedin.ready) {
      const author = await linkedinAuthor().catch(() => null)
      // LinkedIn does not give apps the headline, so it comes from the settings
      Object.assign(linkedin, { account: author?.name || '', picture: author?.picture || '', headline: process.env.LINKEDIN_HEADLINE?.trim() || '' })
    }
    const removed = new Set((await readRemoved()).map((r) => r.id))
    const gone = (p) => p.status === 'published' && (removed.has(p.id) || removed.has(`${p.id}#linkedin`))
    return send(res, 200, { posts: (await readPosts()).filter(visibleTo(user)).map((p) => (gone(p) ? { ...p, removed: true } : p)), linkedin })
  }

  const body = await readJson(req, 128 * 1024)
  const action = body.action
  if (['publish', 'reject'].includes(action) && !admin) throw new HttpError(403, 'Only an admin can do that.')

  if (action === 'save') return send(res, 200, { post: await save(body, user, 'draft') })
  if (action === 'submit') {
    const post = await save(body, user, 'pending')
    req.log.info('poster.submitted', { id: post.id })
    return send(res, 200, { post })
  }
  if (action === 'publish') {
    if (!linkedinReady() && !dryRun()) throw new HttpError(503, 'LinkedIn is not connected yet.')
    return send(res, 200, { post: await publish(body, user, req.log) })
  }
  if (action === 'reject') {
    let post
    await writePosts((list) => {
      const found = find(list, body.id, user)
      if (found.status !== 'pending') throw new HttpError(409, 'That post is not waiting for approval.')
      post = { ...found, status: 'rejected', note: s(body.note, 500), updatedAt: new Date().toISOString() }
      return replace(list, post)
    })
    // It is the writer's private draft again, so its content is not sent back
    return send(res, 200, { post: { id: post.id, status: post.status } })
  }
  if (action === 'removed') {
    await removePost(s(body.id, 60), user, { live: body.live === true })
    req.log.info('poster.removed', { id: s(body.id, 60), live: body.live === true })
    return send(res, 200, { ok: true })
  }
  if (action === 'delete') {
    await writePosts((list) => {
      const post = find(list, body.id, user)
      if (post.status === 'published' && !post.testRun) throw new HttpError(409, 'Published posts are kept as a record.')
      if (post.status === 'publishing' && Date.now() - Date.parse(post.startedAt || 0) < 2 * 60 * 1000) throw new HttpError(409, 'It is being posted right now. Wait two minutes, then check LinkedIn.')
      return list.filter((p) => p.id !== post.id)
    })
    return send(res, 200, { ok: true })
  }
  throw new HttpError(400, 'Unknown action.')
})

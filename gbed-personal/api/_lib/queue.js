// The posting queue: every post made in this copy, from first draft to the
// links of the live posts, with a history of who did what and when.
//
//   draft ──submit──▶ waiting ──approve──▶ approved ──(its time comes)──▶ publishing ──▶ published
//     ▲                  │                    │                                      ├──▶ partial (some platforms failed)
//     └────send back─────┘                    └─cancel─▶ draft                       └──▶ failed
//   A test run (dryRun) checks everything and shows what would be sent, then ends as "tested".
//
// The scheduler (runDue) publishes approved posts whose time has come. It runs
// every 30 s inside `npm run dev` (vite.config.js) and can be called on demand
// with POST /api/social/run-due.
//
// Never posts twice: a post is marked "publishing" before any platform is
// called, platforms that already worked are skipped on a retry, and a post
// left "publishing" by a crash is marked failed for a person to check.
//
// Saved in Supabase (table app_settings, key 'personal_posts') when connected,
// otherwise in .data/personal-posts.json on this Mac.

import path from 'node:path'
import { randomToken } from './crypto.js'
import { HttpError } from './http.js'
import { log } from './log.js'
import { CHANNELS, checkPost, preparePublishers, publishers } from './publishers/index.js'
import { changeSetting, readSetting } from './settings.js'

const KEY = 'personal_posts'
const MAX_POSTS = 500
const STUCK_MS = 15 * 60 * 1000
const file = () => process.env.POSTS_FILE || path.resolve('.data', 'personal-posts.json')

export const dryRunEverywhere = () => process.env.PUBLISH_DRY_RUN === 'true'

// ---- storage ----------------------------------------------------------------
async function readAll() {
  const list = await readSetting(KEY, file())
  return Array.isArray(list) ? list : []
}

/** Change the list. `change` returns the new list; it may run twice (see settings.js). */
const write = (change) =>
  changeSetting(KEY, file(), async (saved) => {
    const list = Array.isArray(saved) ? saved : []
    const next = await change(list)
    // Finished posts are a record and don't count
    const open = (l) => l.filter((p) => !['published', 'partial'].includes(p.status)).length
    if (open(next) > MAX_POSTS && open(next) > open(list)) throw new HttpError(409, 'Too many saved posts. Delete some old ones first.')
    return next
  }, 'Saving posts needs the database, which is not connected yet.')

// ---- posts ------------------------------------------------------------------
const str = (v, max) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '')
const now = () => new Date().toISOString()

/** Check and normalise what the browser sent. Pure: easy to test. */
export function cleanPostInput(raw = {}) {
  const channels = [...new Set(Array.isArray(raw.channels) ? raw.channels.filter((c) => CHANNELS.includes(c)) : [])]
  let scheduledAt = null
  if (raw.scheduledAt) {
    const t = new Date(raw.scheduledAt)
    if (Number.isNaN(t.getTime())) throw new HttpError(400, 'The posting time is not a valid date.')
    scheduledAt = t.toISOString()
  }
  // Optional text per platform (e.g. what the AI wrote for each); `text` is used where there is none
  const variants = {}
  for (const c of channels) {
    const v = raw.variants?.[c]
    // An empty text counts: it means "no words on this platform", not "use the shared text"
    if (v && typeof v === 'object' && typeof v.text === 'string') variants[c] = { text: str(v.text, 63206), title: str(v.title, 150) }
  }
  const post = {
    title: str(raw.title, 150),
    text: str(raw.text, 63206),
    variants,
    link: str(raw.link, 2048),
    imageUrl: str(raw.imageUrl, 2048),
    videoUrl: str(raw.videoUrl, 2048),
    channels,
    scheduledAt,
    dryRun: raw.dryRun === true,
  }
  // Only sent by "Post now" in the Content calendar; `planned` is the calendar post it is
  for (const k of ['company', 'theme', 'planned']) if (str(raw[k], 60)) post[k] = str(raw[k], 60)
  for (const k of ['link', 'imageUrl', 'videoUrl']) {
    if (post[k] && !/^https:\/\//i.test(post[k])) throw new HttpError(400, `${k === 'link' ? 'The link' : k === 'imageUrl' ? 'The image link' : 'The video link'} must start with https://`)
  }
  if (!post.text && !Object.values(variants).some((v) => v.text) && !post.imageUrl && !post.videoUrl) throw new HttpError(400, 'Write the post text first.')
  if (!channels.length) throw new HttpError(400, 'Pick at least one platform.')
  return post
}

/** The post as one platform gets it: its own text and title when it has them. */
export function forChannel(post, channel) {
  const v = post.variants?.[channel] || {}
  return { ...post, text: v.text ?? post.text ?? '', title: v.title || post.title || '' }
}

/** Problems per platform for this post (empty object = ready to go). */
export function readiness(post) {
  return Object.fromEntries(post.channels.map((c) => [c, checkPost(c, forChannel(post, c))]))
}

const note = (post, by, what, extra = {}) => ({ ...post, history: [...(post.history || []), { at: now(), by: by?.email || 'scheduler', byName: by?.name || 'Scheduler', what, ...extra }] })

// `user`: who is asking; left out only by the scheduler
function find(list, id, user) {
  const post = list.find((p) => p.id === id)
  if (!post || (user && !canSee(post, user))) throw new HttpError(404, 'That post no longer exists.')
  return post
}
const replace = (list, post) => list.map((p) => (p.id === post.id ? post : p))

// A draft is private to the person who wrote it, admins included, until it is
// sent for approval. (A post sent back or cancelled is a draft again.) While it
// waits, only its writer and the admins see it.
export const canSee = (post, user) =>
  post.createdBy === user.email || (user.role === 'admin' ? post.status !== 'draft' : !['draft', 'waiting'].includes(post.status))

const hasLive = (post) => Object.values(post.results || {}).some((r) => r?.status === 'published')
// The calendar post this is was already sent (or is about to be) by another real post
const plannedTwice = (list, post) =>
  Boolean(post.planned) && list.some((p) => p.id !== post.id && p.planned === post.planned && !p.dryRun && ['approved', 'publishing', 'published', 'partial', 'failed'].includes(p.status))
// `seen`: how long the post's history was when this person opened it
const checkSeen = (post, seen) => {
  if (Number.isInteger(seen) && (post.history || []).length !== seen) throw new HttpError(409, 'That post changed since you opened it. Read it again first.')
}

/** The posts `user` may see. */
export async function listPosts(user) {
  return (await readAll()).filter((p) => canSee(p, user))
}

/**
 * Make a post. mode:
 *   draft     save it
 *   submit    send it for approval
 *   schedule  approved now; goes out at scheduledAt (admins only)
 *   now       approved and published straight away (admins only)
 */
export async function createPost(input, mode, by) {
  const post = cleanPostInput(input)
  if (['schedule', 'now'].includes(mode) && by.role !== 'admin') throw new HttpError(403, 'Only an admin can schedule or post without approval. Send it for approval instead.')
  if (mode === 'schedule' && !post.scheduledAt) throw new HttpError(400, 'Pick a date and time to post.')
  const status = mode === 'draft' ? 'draft' : mode === 'submit' ? 'waiting' : 'approved'
  let made = {
    id: `post-${Date.now().toString(36)}-${randomToken(4)}`,
    ...post,
    scheduledAt: mode === 'now' ? null : post.scheduledAt,
    status,
    createdAt: now(),
    createdBy: by.email,
    createdByName: by.name,
    approval: status === 'approved' ? { by: by.email, byName: by.name, at: now() } : null,
    results: {},
    history: [],
  }
  made = note(made, by, { draft: 'saved a draft', submit: 'sent it for approval', schedule: 'scheduled it', now: 'posted it straight away' }[mode] || 'saved it')
  await write((list) => {
    // A calendar post goes out once. After a failure it is retried in Auto-post, not sent anew.
    if (mode === 'now' && plannedTwice(list, made)) {
      throw new HttpError(409, 'This scheduled post was already sent. See it in Auto-post.')
    }
    return [made, ...list]
  })
  log.info('queue.created', { id: made.id, status, channels: made.channels, dryRun: made.dryRun })
  return mode === 'now' ? publishPost(made.id, by) : made
}

/** Edit the words, media, platforms or time of a post that has not gone out. */
export async function updatePost(id, input, by, seen) {
  const next = cleanPostInput(input)
  let out
  await write((list) => {
    const post = find(list, id, by)
    // An admin may also fix the words of one that failed everywhere, then retry it
    const editable = ['draft', 'waiting', 'approved', ...(by.role === 'admin' && !hasLive(post) ? ['failed'] : [])]
    if (!editable.includes(post.status)) throw new HttpError(409, 'This post has already gone out; it can no longer be changed.')
    if (by.role !== 'admin' && post.createdBy !== by.email) throw new HttpError(403, 'You can only change your own posts.')
    checkSeen(post, seen)
    // A change after approval needs approving again (unless an admin made it)
    let status = post.status === 'approved' && by.role !== 'admin' ? 'waiting' : post.status
    // A failed one with a new time goes out then, unless it may be live somewhere already
    const unclear = post.interrupted || Object.values(post.results || {}).some((r) => r?.uncertain)
    if (status === 'failed' && !unclear && Date.parse(next.scheduledAt || '') > Date.now()) status = 'approved'
    out = note({ ...post, ...next, status, approval: ['approved', 'failed'].includes(status) ? post.approval : null }, by, 'edited it')
    return replace(list, out)
  })
  return out
}

/** approve | reject | cancel | delete | submit */
export async function decide(id, action, by, text = '', seen) {
  const comment = str(text, 1000)
  let out
  await write((list) => {
    const post = find(list, id, by)
    const admin = by.role === 'admin'
    const need = (ok, msg) => { if (!ok) throw new HttpError(409, msg) }
    switch (action) {
      case 'submit':
        need(post.status === 'draft', 'Only a draft can be sent for approval.')
        out = note({ ...post, status: 'waiting' }, by, 'sent it for approval', comment ? { comment } : {})
        break
      case 'approve':
        if (!admin) throw new HttpError(403, 'Only an admin can approve posts.')
        need(['waiting', 'draft'].includes(post.status), 'Only a post waiting for approval can be approved.')
        checkSeen(post, seen) // what is approved is what the admin read
        out = note({ ...post, status: 'approved', approval: { by: by.email, byName: by.name, at: now() } }, by, Date.parse(post.scheduledAt || '') > Date.now() ? 'approved it; it goes out at its time' : 'approved it; it goes out with the next scheduler run', comment ? { comment } : {})
        break
      case 'reject':
        if (!admin) throw new HttpError(403, 'Only an admin can send posts back.')
        need(['waiting', 'approved'].includes(post.status), 'Only a post waiting for approval can be sent back.')
        out = note({ ...post, status: 'draft', approval: null }, by, 'sent it back for changes', { comment: comment || 'No reason given' })
        break
      case 'cancel':
        need(post.status === 'approved', 'Only a scheduled post can be cancelled.')
        if (!admin && post.createdBy !== by.email) throw new HttpError(403, 'You can only cancel your own posts.')
        out = note({ ...post, status: 'draft', approval: null }, by, 'cancelled the schedule')
        break
      case 'delete':
        need(post.status !== 'publishing', 'Wait until it has finished posting.')
        need(!hasLive(post), 'It is live, so it is kept as a record. You can take it off the list in the Content calendar.')
        if (!admin && post.createdBy !== by.email) throw new HttpError(403, 'You can only delete your own posts.')
        out = { ...post, deleted: true }
        return list.filter((p) => p.id !== id)
      default:
        throw new HttpError(400, 'Unknown action.')
    }
    return replace(list, out)
  })
  log.info('queue.decided', { id, action, by: by.email })
  return out
}

// ---- publishing -------------------------------------------------------------
async function runChannel(channel, whole, dryRun) {
  await preparePublishers([channel])
  const at = now()
  const post = forChannel(whole, channel)
  const { problems, warnings } = checkPost(channel, post)
  if (problems.length) return { status: 'failed', error: problems.join(' '), warnings, at }
  const p = publishers[channel]
  try {
    if (dryRun) {
      const account = await p.whoami()
      return { status: 'tested', account, request: p.describe(post), warnings, at }
    }
    const { id, url } = await p.publish(post)
    return { status: 'published', id, url, warnings, at }
  } catch (err) {
    const known = err?.name === 'PublishError'
    if (!known) log.error('queue.publisher_crashed', { channel, err })
    // uncertain: no clear answer, so it may be live there
    return { status: 'failed', error: known ? err.message : `Unexpected error while posting to ${p.name}. Check ${p.name}, and see the server log.`, retry: Boolean(err?.retry), ...((!known || err.uncertain) && { uncertain: true }), warnings, at }
  }
}

/**
 * Publish one approved post now (or test it). Platforms it already went out on
 * are skipped. Only one run per post at a time.
 * real: true turns a test-run post into a real one ("Post for real").
 * sure: true = a person checked the platforms after an unclear or interrupted run.
 * dueAt: the scheduler's clock. The post may have been moved or sent since it looked.
 */
export async function publishPost(id, by, { real = false, sure = false, dueAt = Date.now() } = {}) {
  let post
  await write((list) => {
    const p = find(list, id, by)
    if (p.status === 'publishing') throw new HttpError(409, 'It is posting right now.')
    if (p.status === 'published') throw new HttpError(409, 'It has already gone out everywhere.')
    if (by && by.role !== 'admin') throw new HttpError(403, 'Only an admin can post.')
    if (!['approved', 'partial', 'failed', 'tested'].includes(p.status)) throw new HttpError(409, 'Approve it first.')
    if (!by && (p.status !== 'approved' || (p.scheduledAt && Date.parse(p.scheduledAt) > dueAt))) throw new HttpError(409, 'It is no longer due.')
    if ((real || !p.dryRun) && !dryRunEverywhere() && plannedTwice(list, p)) throw new HttpError(409, 'This scheduled post was already sent.')
    // The platforms still to do: is it unclear whether one of them has it already?
    const unclear = p.channels.map((c) => p.results?.[c]).some((r) => r?.status !== 'published' && (p.interrupted || r?.uncertain))
    if (by && !sure && unclear) {
      throw new HttpError(409, 'It may already be live. Check the platforms first, then retry.')
    }
    const approval = p.approval || (by ? { by: by.email, byName: by.name, at: now() } : null)
    post = note({ ...p, ...(real && { dryRun: false }), status: 'publishing', interrupted: false, startedAt: now(), approval }, by, real ? 'started posting for real' : 'started posting')
    return replace(list, post)
  })

  const dryRun = post.dryRun || dryRunEverywhere()
  const results = { ...post.results }
  for (const channel of post.channels) {
    if (results[channel]?.status === 'published') continue // never post twice
    results[channel] = { ...(await runChannel(channel, post, dryRun)), attempts: (results[channel]?.attempts || 0) + 1 }
    // Saved straight away: if the server stops now, a retry must not post here again
    await write((list) => list.map((p) => (p.id === id ? { ...p, results: { ...results }, startedAt: now() } : p)))
    log.info('queue.channel_done', { id, channel, status: results[channel].status, dryRun })
  }

  const states = post.channels.map((c) => results[c]?.status)
  const status = dryRun
    ? states.every((s) => s === 'tested') ? 'tested' : 'failed'
    : states.every((s) => s === 'published') ? 'published' : states.some((s) => s === 'published') ? 'partial' : 'failed'
  const summary = post.channels.map((c) => `${publishers[c]?.name || c}: ${results[c]?.status}`).join(', ')

  let out
  await write((list) => {
    const current = list.find((p) => p.id === id) || post
    out = note({ ...current, status, results, finishedAt: now() }, by, dryRun ? `test run finished (${summary})` : `finished posting (${summary})`)
    return replace(list, out)
  })
  return out
}

/** Approved posts whose time has come, plus clean-up of interrupted runs. */
export async function runDue({ at = Date.now() } = {}) {
  // A run that never finished (server stopped mid-way): a person must check
  const stuck = (p) => p.status === 'publishing' && at - new Date(p.startedAt).getTime() >= STUCK_MS
  if ((await readAll()).some(stuck)) await write((list) => list.map((p) => {
    if (!stuck(p)) return p
    if (p.channels.every((c) => p.results?.[c]?.status === 'published')) return note({ ...p, status: 'published', finishedAt: now() }, null, 'finished posting')
    log.warn('queue.interrupted', { id: p.id })
    return note({ ...p, status: 'failed', interrupted: true }, null, 'was interrupted while posting. Check each platform before retrying, so it does not go out twice.')
  }))
  const due = (await readAll()).filter((p) => p.status === 'approved' && (!p.scheduledAt || new Date(p.scheduledAt).getTime() <= at))
  const done = []
  for (const p of due.reverse()) {
    try {
      done.push(await publishPost(p.id, null, { dueAt: at }))
    } catch (err) {
      log[err.status === 409 ? 'info' : 'error']('queue.run_failed', { id: p.id, reason: err.message })
    }
  }
  if (done.length) log.info('queue.scheduler_ran', { published: done.length })
  return done
}

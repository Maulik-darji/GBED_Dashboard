// The posts the Content calendar (/posts) lists, from both sites: AI Poster on the main dashboard
// ('poster_posts') and Auto-post on the personal copy ('personal_posts'). Both
// sites save to the same database, so both show the same lists.
//   Published  really went out. Test runs are left out: nothing was posted.
//   Scheduled  approved and waiting for its time.
//   Draft      being written, sent back, or waiting for approval. People see only
//              their own; admins also see the ones waiting for approval. Of other
//              people's private drafts an admin gets the number, nothing else.
// Keep this file the same in gbed-dashboard and gbed-personal.
import fs from 'node:fs/promises'
import path from 'node:path'
import { canDeleteLive, deleteLive, OWN_SOURCE } from './deleteLive.js'
import { HttpError } from './http.js'
import { addRemoved, readRemoved } from './removedPosts.js'
import { db, dbReady } from './supabase.js'

const SOURCES = {
  poster_posts: () => process.env.POSTER_FILE || path.resolve('.data', 'poster-posts.json'),
  personal_posts: () => process.env.POSTS_FILE || path.resolve('.data', 'personal-posts.json'),
}

const titleOf = (p, text) => p.title || text.split('\n')[0].slice(0, 80) || 'Untitled post'

const channelsOf = (p) => (p.channels || []).map((id) => ({ id, url: '' }))
const draftNote = { pending: 'Sent for approval', waiting: 'Sent for approval', rejected: 'Sent back for changes' }

function fromPoster(p, user) {
  const base = { id: p.id, source: 'poster', title: titleOf(p, p.text || ''), theme: p.theme || '', company: p.company || '', by: p.ownerName || '', note: '', planned: p.planned || '' }
  // AI Poster publishes to LinkedIn only, whatever other platforms were picked
  if (p.status === 'published') return p.testRun || !p.publishedAt ? null : { ...base, status: 'Published', canRemove: user.role === 'admin' || p.owner === user.email, at: p.publishedAt, channels: [{ id: 'linkedin', url: p.url || '' }] }
  const mine = p.owner === user.email || (user.role === 'admin' && p.status === 'pending')
  if (!['draft', 'rejected', 'pending'].includes(p.status) || !mine) return null
  return { ...base, status: 'Draft', at: p.updatedAt || p.createdAt, undated: true, note: draftNote[p.status] || '', channels: channelsOf(p) }
}

function fromQueue(p, user) {
  // Auto-post keeps a result per platform. Some may have failed; the ones that
  // worked are live, whatever the status of the post as a whole.
  const live = Object.entries(p.results || {}).filter(([, r]) => r?.status === 'published')
  const text = p.text || Object.values(p.variants || {}).find((v) => v?.text)?.text || ''
  const base = { id: p.id, source: 'queue', title: titleOf(p, text), theme: p.theme || '', company: p.company || '', by: p.createdByName || '', note: '', planned: p.planned || '' }
  if (live.length) {
    return {
      ...base, status: 'Published', canRemove: user.role === 'admin' || p.createdBy === user.email,
      at: live.map(([, r]) => r.at || p.finishedAt || p.createdAt).sort()[0],
      channels: live.map(([id, r]) => ({ id, url: r.url || '' })),
    }
  }
  const next = { ...base, at: p.scheduledAt || p.approval?.at || p.createdAt, undated: !p.scheduledAt, channels: channelsOf(p) }
  if (['approved', 'publishing'].includes(p.status)) return p.dryRun ? null : { ...next, status: 'Scheduled' }
  const mine = p.createdBy === user.email || (user.role === 'admin' && p.status === 'waiting')
  return ['draft', 'waiting'].includes(p.status) && mine ? { ...next, status: 'Draft', note: draftNote[p.status] || '' } : null
}

/** Only what the lists need, and only what `user` may see: no emails or history. */
export function collectPosts({ poster_posts: poster = [], personal_posts: queue = [] }, user) {
  const all = [...poster.map((p) => fromPoster(p, user)), ...queue.map((p) => fromQueue(p, user))].filter(Boolean)
  return [...new Map(all.map((p) => [p.id, p])).values()]
}

/** How many drafts other people have not sent for approval. Admins only; else 0. */
export function countHiddenDrafts({ poster_posts: poster = [], personal_posts: queue = [] }, user) {
  if (user.role !== 'admin') return 0
  const ids = [
    ...poster.filter((p) => ['draft', 'rejected'].includes(p.status) && p.owner !== user.email),
    ...queue.filter((p) => p.status === 'draft' && p.createdBy !== user.email),
  ].map((p) => p.id)
  return new Set(ids).size
}

// Posts saved on this computer, e.g. before the database was connected
async function readLocal(key) {
  if (process.env.VERCEL) return []
  try {
    return JSON.parse(await fs.readFile(SOURCES[key](), 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
}

export async function listAllPosts(user) {
  const keys = Object.keys(SOURCES)
  const rows = dbReady() ? await db('app_settings', { query: { select: 'key,value', key: `in.(${keys.join(',')})` } }) : []
  const lists = await Promise.all(keys.map(async (key) => {
    const saved = rows.find((r) => r.key === key)?.value
    return [key, [...(await readLocal(key)), ...(Array.isArray(saved) ? saved : [])]]
  }))
  const data = Object.fromEntries(lists)
  const removed = new Set((await readRemoved()).map((r) => r.id))
  const deletes = user.role === 'admin' && (await canDeleteLive())
  const all = collectPosts(data, user).map((p) => {
    if (p.status !== 'Published') return p
    const channels = p.channels.filter((c) => !removed.has(`${p.id}#${c.id}`))
    // canDelete: an admin can delete it on LinkedIn from here (only posts this site sent)
    return { ...p, channels, canDelete: Boolean(deletes && p.source === OWN_SOURCE && linkedinUrn({ channels })) }
  })
  const gone = (p) => p.status === 'Published' && (removed.has(p.id) || !p.channels.length)
  return {
    posts: all.filter((p) => !gone(p)),
    removedPlanned: all.filter((p) => gone(p) && p.planned).map((p) => p.planned),
    hiddenDrafts: countHiddenDrafts(data, user),
  }
}

// "urn:li:share:123" from the post's LinkedIn link
const linkedinUrn = (p) => p.channels.find((c) => c.id === 'linkedin')?.url.match(/urn:li:(?:share|ugcPost|activity):\d+/)?.[0] || ''

/**
 * Take a published post off the calendar: admins any, others only their own.
 * `live`: also delete it on LinkedIn (admins). Copies on other platforms stay, and so does the post then.
 */
export async function removePost(id, user, { live = false } = {}) {
  const post = (await listAllPosts(user)).posts.find((p) => p.id === id && p.status === 'Published')
  if (!post) throw new HttpError(404, 'That post is no longer in the list.')
  if (!post.canRemove) throw new HttpError(403, 'Only the person who posted it or an admin can remove it.')
  if (live) {
    if (!post.canDelete) throw new HttpError(403, 'This post cannot be deleted on LinkedIn from here.')
    await deleteLive(linkedinUrn(post))
  }
  // Per platform, so a copy that goes live later (a retry that worked) still shows
  for (const c of live ? [{ id: 'linkedin' }] : post.channels) await addRemoved(`${id}#${c.id}`, user.email)
}

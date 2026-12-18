// Everything the posts pages show about one post: SAMPLE engagement for published
// posts, when it goes out, a caption, and so on. Numbers are made up but
// always the same for the same post, so the demo is stable.
// When the social APIs are connected, replace engagementFor() with real insights.

import { people } from '../store/directoryStore'
import { channelById } from '../config/platforms'
import { hasMetric } from '../config/socialApis'
import { themeById } from '../data/planner'
import { daysBetween, toISODate, todayISO } from '../utils/date'
import { byMonth } from './postList'
import { postDaysOn } from './socialLedger'

// A post is a Draft, then Scheduled once approved, then Published. URL name for each, e.g. /posts/draft
export const postStatuses = [
  { slug: 'published', status: 'Published', tone: 'good', blurb: 'Live on our channels.' },
  { slug: 'scheduled', status: 'Scheduled', tone: 'info', blurb: 'Approved and queued to go out automatically.' },
  { slug: 'draft', status: 'Draft', tone: 'muted', blurb: 'Being written or waiting for approval.' },
]
export const statusBySlug = Object.fromEntries(postStatuses.map((s) => [s.slug, s]))
export const slugFor = (status) => postStatuses.find((s) => s.status === status)?.slug

// A draft sent to its approver. It stays a draft until approved (then Scheduled)
// and is decided on the Approvals page.
export const isWaiting = (post) => post.status === 'Draft' && post.approval === 'waiting'
// Text for a post's status badge
export const statusLabel = (post) => (isWaiting(post) ? 'Sent for approval' : post.status)

// Same order as the Content calendar, so Previous / Next follow its rows
export function sortForStatus(posts, status) {
  const key = (p) => `${p.date} ${p.time || ''}`
  const sorted = [...posts].sort((a, b) => key(a).localeCompare(key(b)))
  return byMonth(sorted, status === 'Published').flatMap((m) => m.posts)
}

// Small repeatable "random" number between 0 and 1 for a post + salt
function seeded(id, salt) {
  let h = 2166136261
  for (const ch of `${id}:${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

// How a post's engagements split into likes, comments, shares and saves on each
// platform (shares of the total; likes take the rest)
const split = {
  linkedin: { comments: 0.08, shares: 0.07 },
  instagram: { comments: 0.06, shares: 0.05, saves: 0.08 },
  facebook: { comments: 0.07, shares: 0.08 },
  youtube: { comments: 0.06, shares: 0.05 },
  x: { comments: 0.1, shares: 0.12, saves: 0.05 },
}

// SAMPLE numbers for a published post, one row per channel, taken from the same
// daily account data as the dashboard (services/socialLedger.js), so they always
// fit inside the account's totals. Only metrics the channel's API gives are filled;
// the others are null, never a made-up zero.
// `pending`: posted today; platforms report the first full day tomorrow.
export function engagementFor(post) {
  if (post.status !== 'Published') return null
  const perChannel = post.channels.map((ch) => {
    const days = postDaysOn(post, ch)
    const r = (salt) => seeded(post.id, `${ch}-${salt}`)
    const has = (m) => hasMetric(ch, m)
    const sum = (k) => days.reduce((t, d) => t + (d[k] || 0), 0)
    const views = sum('views')
    const interactions = sum('engagements')
    // Split the engagements; whatever is left after comments, shares and saves is likes
    const part = (k) => (split[ch][k] ? Math.round(interactions * split[ch][k] * (0.7 + r(k) * 0.6)) : 0)
    const comments = part('comments')
    const shares = part('shares')
    const saves = has('saves') ? part('saves') : null
    const likes = interactions - comments - shares - (saves || 0)
    const row = {
      channel: ch,
      name: channelById[ch].name,
      views,
      reach: has('reach') ? Math.round(views * (0.55 + r('reach') * 0.25)) : null,
      likes,
      comments,
      shares,
      saves,
      clicks: has('clicks') ? sum('clicks') : null,
      watch: has('watch') ? sum('watch') : null, // minutes
      interactions,
      rate: views ? interactions / views : 0,
    }
    return { row, days }
  })
  const channels = perChannel.map((c) => c.row)
  const sum = (k) => channels.reduce((s, c) => s + (c[k] || 0), 0)
  // Channels that give a metric, e.g. clicks only from LinkedIn and Facebook
  const from = (k) => channels.filter((c) => c[k] != null).map((c) => c.name)
  const views = sum('views')
  const interactions = sum('interactions')
  // Engagements on each of the first 7 days (as many as have been reported).
  // Platforms give post totals, so this comes from the daily snapshot our system saves.
  const known = Math.min(7, ...perChannel.map((c) => c.days.length))
  const daily = Array.from({ length: Number.isFinite(known) ? known : 0 }, (_, d) =>
    perChannel.reduce((s, c) => s + (c.days[d]?.engagements || 0), 0))
  return {
    channels,
    views,
    interactions,
    likes: sum('likes'),
    comments: sum('comments'),
    shares: sum('shares'),
    saves: from('saves').length ? sum('saves') : null,
    clicks: from('clicks').length ? sum('clicks') : null,
    watch: from('watch').length ? sum('watch') : null,
    from: { saves: from('saves'), clicks: from('clicks') },
    rate: views ? interactions / views : 0,
    daily,
    pending: perChannel.every((c) => c.days.length === 0),
    best: [...channels].sort((a, b) => b.rate - a.rate)[0],
  }
}

// When it goes out / how long it has waited
export function timingFor(post) {
  const d = daysBetween(todayISO(), post.date)
  if (post.status === 'Scheduled') return d < 0 ? `Its date passed ${-d} day${d === -1 ? '' : 's'} ago` : d === 0 ? 'Goes out today' : `Goes out in ${d} day${d === 1 ? '' : 's'}`
  if (isWaiting(post)) {
    const waited = waitedDays(post)
    return waited ? `Waiting ${waited} day${waited === 1 ? '' : 's'} for approval` : 'Sent for approval today'
  }
  if (post.status === 'Draft') return d < 0 ? 'Draft, date passed' : d === 0 ? 'Planned for today' : `Planned in ${d} day${d === 1 ? '' : 's'}`
  if (d === 0) return 'Today'
  return `${-d} day${d === -1 ? '' : 's'} ago`
}

const hashtags = {
  safety: '#SafetyFirst #ZeroHarm', progress: '#Infrastructure #BuildingIndia', people: '#OurPeople #TeamPatel',
  csr: '#Community #GivingBack', brand: '#PatelInfra #Milestone', sustainability: '#GreenBuilding #Sustainability',
  technology: '#ConstructionTech #Innovation',
}

// SAMPLE caption until real post text is stored with each post
export function captionFor(post) {
  const theme = themeById[post.theme]
  return `${post.title}. ${theme ? `${theme.description} ` : ''}Proud of the team that makes this happen every day. ${hashtags[post.theme] || '#PatelInfra'}`
}

// Exact numbers in Indian grouping (1,23,456), so parts always add up to the totals shown
export const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-IN'))
export const pctText = (r) => `${(r * 100).toFixed(1)}%`

// A post with everything the pages show about it
export const enrich = (p) => ({ ...p, eng: engagementFor(p), timing: timingFor(p), caption: captionFor(p) })

// ---------- Who wrote a post, and how long it has waited ----------
// SAMPLE: posts don't store their author yet, so each one gets a team member.
const writers = () => {
  const team = people().filter((u) => u.role === 'team')
  return team.length ? team : people()
}

export function authorFor(post) {
  const all = writers()
  if (post.author?.email) return post.author // already looked up
  if (post.author) return people().find((u) => u.email === post.author) || { email: post.author, name: post.author }
  return all[Math.floor(seeded(post.id, 'author') * all.length)]
}

// Days a post has been waiting for approval
export function waitedDays(post) {
  if (post.decision?.at) return Math.max(0, daysBetween(toISODate(new Date(post.decision.at)), todayISO()))
  return 1 + Math.floor(seeded(post.id, 'wait') * 4)
}

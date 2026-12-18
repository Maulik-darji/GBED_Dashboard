import { toISODate } from '../utils/date.js'

// A post from the server (api/posts/list.js), in the shape the list shows
function fromServer(p) {
  const at = new Date(p.at)
  return {
    ...p,
    serverId: p.id,
    id: `server-${p.id}`,
    date: toISODate(at),
    time: `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`,
  }
}

// Every post with one status ("Published", "Scheduled" or "Draft"), earliest first.
// `planner`: the company's planner posts; `server`: posts made in AI Poster and
// Auto-post. One without a company shows for every company, so none is missed.
export function postsWith(status, planner, server, company) {
  const when = (p) => `${p.date} ${p.time || ''}`
  return [
    ...planner.filter((p) => p.status === status).map((p) => ({ ...p, channels: p.channels.map((id) => ({ id })), to: `/posts/${status.toLowerCase()}/${p.id}` })),
    ...server.filter((p) => p.status === status && (!p.company || p.company === company)).map(fromServer),
  ].sort((a, b) => when(a).localeCompare(when(b)))
}

// Planner posts that are shown as their live post instead, or were taken off the calendar (by key, see postNow.js)
export const plannedGone = (server) => new Set(server.posts.filter((p) => p.status === 'Published' && p.planned).map((p) => p.planned).concat(server.removedPlanned))

// The search box, dates ("YYYY-MM-DD", both included) and platform choice. Searches the title, theme and who posted it.
export function filterPosts(items, { query = '', channel = 'all', from = '', to = '', themeName = () => '' }) {
  const q = query.trim().toLowerCase()
  return items
    .filter((p) => channel === 'all' || p.channels.some((c) => c.id === channel))
    .filter((p) => (!from || p.date >= from) && (!to || p.date <= to))
    .filter((p) => !q || `${p.title} ${themeName(p.theme) || ''} ${p.by || ''}`.toLowerCase().includes(q))
}

/** [{ month: "2026-12", posts }], posts in their order. `latestFirst`: newest month at the top. */
export function byMonth(items, latestFirst = false) {
  const months = new Map()
  for (const p of items) {
    const month = p.date.slice(0, 7)
    months.set(month, [...(months.get(month) || []), p])
  }
  const list = [...months].map(([month, posts]) => ({ month, posts })).sort((a, b) => a.month.localeCompare(b.month))
  return latestFirst ? list.reverse() : list
}

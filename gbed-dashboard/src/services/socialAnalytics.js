// Numbers for the social media dashboard, for one company or the whole Patel group.
//
// Account totals per day (followers, views, engagements, clicks, watch time) come
// from socialLedger.js, the same source as each post's numbers, so the dashboard,
// the posts pages and the post pages always agree. Account totals include views of
// older posts too, not only posts published in the period.

import { channels as allChannels } from '../config/platforms'
import { addDays, fromISODate, toISODate } from '../utils/date'
import { engagementFor } from './postInsights'
import { accountLedger, accountTotal as total, dataThrough } from './socialLedger'

export { dataThrough }

const addUp = (list, k) => (list.every((x) => x[k] == null) ? null : list.reduce((s, x) => s + (x[k] || 0), 0))
const rate = (t) => (t.views ? t.engagements / t.views : 0)
const shortDate = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const monthShort = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { month: 'short' })

// The channels a company is on: the ones it posts to
export const channelsOf = (company, posts) =>
  allChannels.map((c) => c.id).filter((id) => posts.some((p) => p.company === company && p.channels.includes(id)))

// Everything the dashboard shows for these companies in a period
// (services/periods.js: { start, end, prevStart, prevEnd, step }), compared
// with the period before it. Without a period: the last `days` days.
export function socialOverview({ companyIds, posts, period, days = 28 }) {
  const end = period?.end ?? dataThrough()
  const start = period?.start ?? addDays(end, -(days - 1))
  const prevEnd = period?.prevEnd ?? addDays(start, -1)
  const prevStart = period?.prevStart ?? addDays(prevEnd, -(days - 1))

  // Every account (company × channel) with its daily rows
  const accounts = companyIds.flatMap((company) => {
    return channelsOf(company, posts).map((channel) => {
      const { rows } = accountLedger(company, channel)
      return { company, channel, rows, now: total(rows, start, end), before: total(rows, prevStart, prevEnd) }
    })
  })

  const published = (list, a, b) => list.filter((p) => p.status === 'Published' && p.date >= a && p.date <= b)
  const scoped = posts.filter((p) => companyIds.includes(p.company))
  const sumGroup = (list) => {
    const now = list.map((a) => a.now)
    const before = list.map((a) => a.before)
    const t = { followers: addUp(now, 'followers'), net: addUp(now, 'net'), views: addUp(now, 'views'), engagements: addUp(now, 'engagements'), clicks: addUp(now, 'clicks'), watch: addUp(now, 'watch') }
    const p = { followers: addUp(before, 'followers'), views: addUp(before, 'views'), engagements: addUp(before, 'engagements') }
    return { ...t, rate: rate(t), prev: { ...p, rate: rate(p) } }
  }

  const totals = {
    ...sumGroup(accounts),
    published: published(scoped, start, end).length,
    publishedPrev: published(scoped, prevStart, prevEnd).length,
  }

  const byChannel = allChannels
    .map((c) => ({ id: c.id, list: accounts.filter((a) => a.channel === c.id) }))
    .filter((c) => c.list.length)
    .map((c) => ({
      id: c.id,
      accounts: c.list.length,
      ...sumGroup(c.list),
      published: published(scoped, start, end).filter((p) => p.channels.includes(c.id)).length,
    }))
    .sort((a, b) => b.followers - a.followers)

  const byCompany = companyIds
    .map((id) => ({ id, list: accounts.filter((a) => a.company === id) }))
    .filter((c) => c.list.length)
    .map((c) => ({
      id: c.id,
      channels: c.list.map((a) => a.channel),
      ...sumGroup(c.list),
      published: published(scoped, start, end).filter((p) => p.company === c.id).length,
    }))
    .sort((a, b) => b.views - a.views)

  // Trend: one point per day, or per month for a year
  const monthly = period?.step === 'month'
  const trend = []
  for (let from = start; from <= end;) {
    const d = fromISODate(from)
    const next = monthly ? toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 1)) : addDays(from, 1)
    const to = [addDays(next, -1), end].sort()[0]
    const parts = accounts.map((a) => total(a.rows, from, to))
    trend.push({
      week: monthly ? monthShort(from) : shortDate(from), // the day, or the month
      views: addUp(parts, 'views') || 0,
      engagements: addUp(parts, 'engagements') || 0,
      followers: addUp(parts, 'net') || 0,
    })
    from = next
  }

  // Best posts published in the period, by interactions (totals since posting)
  const topPosts = published(scoped, start, end)
    .map((p) => ({ ...p, eng: engagementFor(p) }))
    .sort((a, b) => b.eng.interactions - a.eng.interactions)
    .slice(0, 5)

  return { range: { start, end, days }, totals, byChannel, byCompany, trend, topPosts, accountCount: accounts.length }
}

// Change between two numbers as a fraction (0.12 = +12%); null when there is nothing to compare
export const change = (now, before) => (before ? (now - before) / before : null)

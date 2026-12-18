// SAMPLE social numbers: one source for every number on the site, so they always agree.
//
// It works the way the real integration will:
// - Each account (company × platform) has daily totals: followers, views,
//   engagements, clicks, watch time. The platforms' account insights give these.
// - Each published post gets a share of its account's numbers on each day after it
//   went out. The rest of a day's numbers come from older posts and the profile.
//
// So a post can never have more views than its account had, the posts of a period
// never add up to more than the account's total, and the per-post numbers line up
// with the dashboard. Numbers are repeatable (seeded), so the demo is stable.

import { demoScale } from '../config/companies'
import { DEMO } from '../config/demo'
import { hasMetric } from '../config/socialApis'
import { uploadCycle } from '../data/planner'
import { addDays, daysBetween, fromISODate, todayISO } from '../utils/date'

// Small repeatable "random" number between 0 and 1
export function rnd(...parts) {
  let h = 2166136261
  for (const ch of parts.join(':')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

// SAMPLE audience at Patel Infrastructure's scale; other companies are scaled with demoScale
const followerBase = { linkedin: 12400, instagram: 5200, facebook: 7800, youtube: 1900, x: 850 }
const viewsPerThousand = { linkedin: 34, instagram: 52, facebook: 26, youtube: 60, x: 40 } // per day
const engagementRate = { linkedin: 0.042, instagram: 0.05, facebook: 0.03, youtube: 0.038, x: 0.014 }
const growth = { linkedin: 0.0011, instagram: 0.0009, facebook: 0.0004, youtube: 0.001, x: 0.0003 } // per follower per day
const weekendFactor = { linkedin: 0.55, instagram: 1.05, facebook: 1, youtube: 1.15, x: 0.8 }
const clickRate = { linkedin: 0.009, facebook: 0.006 }
const themeBoost = { people: 1.3, csr: 1.2, brand: 1.15, progress: 1.1, safety: 0.95, technology: 1.05, sustainability: 0.9 }

// Daily history from 1 January two years ago: enough to show any month or year
// since last January, compared with the period before it (see services/periods.js)
const historyDays = (end) => daysBetween(`${Number(end.slice(0, 4)) - 2}-01-01`, end) + 1
const POST_LIFE = 45 // days a post keeps getting a share of views
const OLDER = 0.45 // weight of older posts + profile in a day's numbers

// Account numbers run up to yesterday: platforms report a day once it is over
export const dataThrough = () => addDays(todayISO(), -1)

const published = (company, channel) =>
  uploadCycle.filter((p) => p.company === company && p.status === 'Published' && p.channels.includes(channel))

const cache = new Map()

// One account: its daily rows, and each published post's numbers per day
export function accountLedger(company, channel) {
  const end = dataThrough()
  const key = `${company}|${channel}|${end}`
  if (cache.has(key)) return cache.get(key)

  // Demo data off: no made-up numbers. Real account numbers need the platforms' insights APIs.
  if (!DEMO) {
    const empty = { company, channel, rows: [], perPost: {} }
    cache.set(key, empty)
    return empty
  }

  const posts = published(company, channel)
  const postDays = new Set(posts.map((p) => p.date))
  const scale = demoScale[company] ?? 1
  const HISTORY_DAYS = historyDays(end)
  // Start low enough that the audience grows to about its sample size by today
  let followers = Math.round(followerBase[channel] * scale * Math.exp(-growth[channel] * HISTORY_DAYS * 0.72))
  const liveliness = 0.7 + rnd(company, channel, 'liveliness') * 0.6 // some audiences are more active
  // How strongly each post pulls views, and how engaging it is, on this platform
  const pull = Object.fromEntries(posts.map((p) => [p.id, (themeBoost[p.theme] || 1) * (0.5 + rnd(p.id, channel, 'pull') * 1.2)]))
  const appeal = Object.fromEntries(posts.map((p) => [p.id, 0.6 + rnd(p.id, channel, 'appeal') * 0.9]))
  const perPost = Object.fromEntries(posts.map((p) => [p.id, []])) // [{ date, views, engagements, clicks, watch }]

  const rows = []
  for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
    const date = addDays(end, -i)
    const dow = fromISODate(date).getDay()
    const week = dow === 0 || dow === 6 ? weekendFactor[channel] : 1
    const boost = postDays.has(date) ? 1.7 : postDays.has(addDays(date, -1)) ? 1.25 : 1
    const r = (salt) => rnd(company, channel, date, salt)
    const views = Math.round((followers / 1000) * viewsPerThousand[channel] * week * boost * (0.75 + r('v') * 0.5))
    const gained = Math.round(followers * growth[channel] * week * (boost > 1 ? 1.4 : 1) * (0.6 + r('g') * 0.8))
    const lost = Math.round(gained * (0.15 + r('l') * 0.2))
    followers += gained - lost
    const row = {
      date,
      followers,
      net: gained - lost,
      views,
      engagements: Math.round(views * engagementRate[channel] * liveliness * (0.8 + r('e') * 0.4)),
      clicks: clickRate[channel] ? Math.round(views * clickRate[channel] * (0.7 + r('c') * 0.6)) : null,
      watch: hasMetric(channel, 'watch') ? Math.round(views * (1.8 + r('w') * 1.2)) : null, // minutes
    }
    rows.push(row)

    // Share this day's numbers among the posts that are live, newest getting the most.
    // Rounded down, so the posts never add up to more than the account.
    const live = posts.filter((p) => p.date <= date && p.date > addDays(date, -POST_LIFE))
    if (!live.length) continue
    const w = live.map((p) => pull[p.id] / (Math.round((fromISODate(date) - fromISODate(p.date)) / 86400000) + 1) ** 1.3)
    const we = live.map((p, k) => w[k] * appeal[p.id])
    const sw = w.reduce((a, b) => a + b, 0) + OLDER
    const swe = we.reduce((a, b) => a + b, 0) + OLDER
    live.forEach((p, k) => {
      perPost[p.id].push({
        date,
        views: Math.floor((row.views * w[k]) / sw),
        engagements: Math.floor((row.engagements * we[k]) / swe),
        clicks: row.clicks == null ? null : Math.floor((row.clicks * w[k]) / sw),
        watch: row.watch == null ? null : Math.floor((row.watch * w[k]) / sw),
      })
    })
  }

  const result = { company, channel, rows, perPost }
  cache.set(key, result)
  return result
}

// Add up an account's days between a and b (inclusive)
export function accountTotal(rows, a, b) {
  const sel = rows.filter((r) => r.date >= a && r.date <= b)
  const sum = (k) => (sel[0]?.[k] == null ? null : sel.reduce((s, r) => s + r[k], 0))
  return {
    followers: sel.at(-1)?.followers ?? 0,
    net: sum('net') ?? 0,
    views: sum('views') ?? 0,
    engagements: sum('engagements') ?? 0,
    clicks: sum('clicks'),
    watch: sum('watch'),
  }
}

// One post's days on one platform (empty until its first full day is reported)
export const postDaysOn = (post, channel) => accountLedger(post.company || 'pil', channel).perPost[post.id] || []

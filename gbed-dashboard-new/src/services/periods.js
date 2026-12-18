// Periods the dashboard can show: a week, a calendar month or a calendar year,
// each compared with the one before it. Numbers run up to yesterday
// (dataThrough), so the current month or year is "so far", and is compared
// with the same number of days of the previous one.

import { addDays, daysBetween, fromISODate, toISODate, todayISO } from '../utils/date'
import { dataThrough } from './socialLedger'

export const periodKinds = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const WEEKS_BACK = 12
const short = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
const monthStart = (y, m) => toISODate(new Date(y, m, 1))
const monthEnd = (y, m) => toISODate(new Date(y, m + 1, 0))
const earlier = (a, b) => (a < b ? a : b)

// The first year you can pick: last year. The demo history (socialLedger) also
// covers the year before it, so last year has something to compare with.
export const firstYear = () => Number(todayISO().slice(0, 4)) - 1

// What you can pick for each kind, newest first: { value, label }
export function periodOptions(kind) {
  const last = dataThrough()
  if (kind === 'week') {
    return Array.from({ length: WEEKS_BACK }, (_, i) => {
      const end = addDays(last, -7 * i)
      return { value: end, label: i === 0 ? `Last 7 days · ${short(addDays(end, -6))} – ${short(end)}` : `${short(addDays(end, -6))} – ${short(end)}` }
    })
  }
  if (kind === 'month') {
    // Every month from this one back to January of last year
    const d = fromISODate(last)
    const count = (d.getFullYear() - firstYear()) * 12 + d.getMonth() + 1
    return Array.from({ length: count }, (_, i) => {
      const at = new Date(d.getFullYear(), d.getMonth() - i, 1)
      return { value: toISODate(at).slice(0, 7), label: monthName(at.getFullYear(), at.getMonth()) }
    })
  }
  const out = []
  for (let y = Number(last.slice(0, 4)); y >= firstYear(); y--) out.push({ value: String(y), label: String(y) })
  return out
}

// Everything about one period. `key`: a week's last day, "YYYY-MM" or "YYYY".
export function periodFor(kind, key) {
  const last = dataThrough()
  let start, natural, prevStart, label, prevName
  if (kind === 'week') {
    natural = key
    start = addDays(key, -6)
    prevStart = addDays(start, -7)
    label = `${short(start)} – ${short(natural)}`
    prevName = 'the week before'
  } else if (kind === 'month') {
    const y = Number(key.slice(0, 4))
    const m = Number(key.slice(5, 7)) - 1
    start = monthStart(y, m)
    natural = monthEnd(y, m)
    prevStart = monthStart(y, m - 1)
    label = monthName(y, m)
    prevName = monthName(y, m - 1)
  } else {
    start = `${key}-01-01`
    natural = `${key}-12-31`
    prevStart = `${Number(key) - 1}-01-01`
    label = key
    prevName = String(Number(key) - 1)
  }
  const end = earlier(natural, last)
  const partial = end < natural
  // A finished period is compared with the whole one before it; one still running
  // with the same number of days of the one before (1–16 Nov for 1–16 Dec)
  const prevEnd = partial ? earlier(addDays(prevStart, daysBetween(start, end)), addDays(start, -1)) : addDays(start, -1)
  return {
    kind, key, start, end, prevStart, prevEnd, partial,
    days: daysBetween(start, end) + 1,
    label: partial ? `${label} so far` : label,
    range: `${short(start)} – ${short(end)}`,
    // "vs November 2026", or "vs 1 – 16 Nov" while this month isn't over
    prevLabel: partial && kind !== 'week' ? `${short(prevStart)} – ${short(prevEnd)}${kind === 'year' ? ` ${prevEnd.slice(0, 4)}` : ''}` : prevName,
    step: kind === 'year' ? 'month' : 'day',
  }
}

// The latest period of a kind
export const latestPeriod = (kind) => periodFor(kind, periodOptions(kind)[0].value)

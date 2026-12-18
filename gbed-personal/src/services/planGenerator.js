// Turns a schedule (dates + themes) into a full posting plan.
//
// Rules pick the channels that suit each theme and a good posting time. The
// post ideas (titles) come from AI (POST /api/ai/plan). If AI is off or fails,
// a built-in idea bank is used instead.

import { channels } from '../config/platforms'
import { themes } from '../data/planner'
import { planWithAi } from './social'
import { addDays, fromISODate, toISODate, todayISO } from '../utils/date'

// ---------- 1. Reading an uploaded schedule (CSV) ----------

export const TEMPLATE_CSV = [
  'date,theme,channels,time,topic',
  '2027-01-05,Project progress,instagram;linkedin,,Tower B 10th floor slab',
  '2027-01-07,Site safety,,,',
  '2027-01-09,Our people,linkedin,11:00,Meet our site engineers',
  '2027-01-12,Sustainability,,,',
].join('\n')

// Small CSV reader that handles quoted cells ("a, b").
// Cells pasted from Excel / Google Sheets are tab-separated, so tabs work too.
function parseCsv(text) {
  const firstLine = text.split(/\r?\n/)[0]
  const sep = firstLine.includes('\t') ? '\t' : ','
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

// null for days that don't exist, e.g. 31 February
function realDate(y, m, d) {
  const date = new Date(y, m - 1, d)
  return date.getMonth() === m - 1 && date.getDate() === d ? toISODate(date) : null
}

// "9:30", "09:30", "6:30 PM" → "HH:MM"; '' when it isn't a time
function readTime(value) {
  const m = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i)
  if (!m || +m[2] > 59) return ''
  const half = m[3]?.toLowerCase()
  const h = half ? (+m[1] % 12) + (half === 'pm' ? 12 : 0) : +m[1]
  if (h > 23 || (half && (+m[1] < 1 || +m[1] > 12))) return ''
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

// Accepts 2027-01-05, 05/01/2027, 05-01-2027, 5 Jan 2027
function readDate(value) {
  const v = value.trim()
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return realDate(+m[1], +m[2], +m[3])
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) // day first, as in India
  if (m) return realDate(+m[3], +m[2], +m[1])
  // Only with a month name and a year: the browser reads all-number dates month first, and makes up a missing year
  if (!/[a-z]{3}/i.test(v) || !/\b\d{4}\b/.test(v)) return null
  const d = new Date(v)
  // "31 Feb 2027" would become 3 March
  if (Number.isNaN(d.getTime()) || !new RegExp(`(^|\\D)0?${d.getDate()}(\\D|$)`).test(v)) return null
  return toISODate(d)
}

const findTheme = (value) => {
  const v = value.trim().toLowerCase()
  if (!v) return null
  return themes.find((t) => t.id === v || t.name.toLowerCase() === v)
    || themes.find((t) => t.name.toLowerCase().includes(v) || v.includes(t.id))
    || null
}

// → { ids, unknown: the names that are not a channel }
function findChannels(value) {
  const names = value.split(/[;,|/ ]+/).filter(Boolean)
  const idOf = (name) => {
    const v = name.toLowerCase()
    return channels.find((c) => c.id === v || c.name.toLowerCase() === v || (v === 'twitter' && c.id === 'x'))?.id
  }
  return { ids: [...new Set(names.map(idOf).filter(Boolean))], unknown: names.filter((n) => !idOf(n)) }
}

// Returns { slots, problems }. A slot = one post to plan.
export function readSchedule(text) {
  const rows = parseCsv(text)
  if (!rows.length) return { slots: [], problems: ['The file is empty.'] }

  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = (name) => header.findIndex((h) => h.includes(name))
  const has = col('date') !== -1
  const idx = has
    ? { date: col('date'), theme: col('theme'), channels: col('channel'), time: col('time'), topic: Math.max(col('topic'), col('note')) }
    : { date: 0, theme: 1, channels: 2, time: 3, topic: 4 } // no header: assume the template order
  const body = has ? rows.slice(1) : rows

  const slots = []
  const problems = []
  body.forEach((r, i) => {
    const line = i + (has ? 2 : 1)
    const get = (k) => (idx[k] >= 0 ? r[idx[k]] || '' : '')
    const date = readDate(get('date'))
    if (!date) { problems.push(`Line ${line}: “${get('date')}” is not a date, skipped.`); return }
    const themeText = get('theme')
    const theme = findTheme(themeText)
    if (themeText && !theme) problems.push(`Line ${line}: theme “${themeText}” not found, AI picked one.`)
    if (date < todayISO()) problems.push(`Line ${line}: ${get('date').trim()} is in the past.`)
    const { ids, unknown } = findChannels(get('channels'))
    if (unknown.length) problems.push(`Line ${line}: “${unknown.join(', ')}” is not one of our channels${ids.length ? '' : ', AI picked them'}.`)
    const time = readTime(get('time'))
    if (get('time').trim() && !time) problems.push(`Line ${line}: “${get('time').trim()}” is not a time, AI picked one.`)
    slots.push({ date, theme: theme?.id || null, channels: ids, time, topic: get('topic').trim() })
  })
  return { slots, problems }
}

// ---------- 2. Building a schedule from a simple pattern ----------

// weekdays: 0 = Sunday … 6 = Saturday
export function slotsFromPattern({ start, end, weekdays, themeIds, channelIds = [], perDay = 1 }) {
  const slots = []
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (!weekdays.includes(fromISODate(d).getDay())) continue
    for (let n = 0; n < perDay; n++) slots.push({ date: d, theme: null, channels: channelIds, time: '', topic: '', pool: themeIds })
  }
  return slots
}

// ---------- 3. The "AI" part ----------

// Where each theme usually does best
const themeChannels = {
  safety: ['linkedin', 'instagram'],
  progress: ['instagram', 'linkedin', 'x'],
  people: ['linkedin', 'instagram'],
  csr: ['facebook', 'linkedin'],
  brand: ['linkedin', 'x'],
  sustainability: ['linkedin', 'instagram'],
  technology: ['youtube', 'linkedin'],
}

// Good posting times per channel (weekday / weekend)
const bestTime = {
  linkedin: ['11:00', '10:00'],
  instagram: ['18:30', '12:00'],
  facebook: ['13:00', '11:00'],
  x: ['09:30', '10:30'],
  youtube: ['17:00', '11:00'],
}

const ideas = {
  safety: ['Toolbox talk of the week', 'PPE check: how our crews gear up', 'Fire drill highlights', 'Working at height: our checklist', 'Safety champion of the month', 'Zero-incident days: our count so far'],
  progress: ['Weekly site update', 'Before and after: one month of work', 'Milestone reached on site', 'Drone view of this week’s progress', 'Slab casting in 30 seconds', 'What we built this month'],
  people: ['Meet the engineer', 'A day on site with our crew', 'Women in engineering at Patel', 'New joiners this month', 'Behind the hard hat: team stories', 'Thank you to our site workers'],
  csr: ['Community drive near our site', 'School visit by our engineers', 'Health camp for site workers', 'Tree plantation update', 'Giving back: this month’s CSR'],
  brand: ['Our year in numbers', 'Award and recognition update', 'Why clients choose Patel', 'Leadership message', 'Throwback: a landmark project'],
  sustainability: ['Water saved on our sites', 'Reusing concrete waste', 'Solar power at site offices', 'Green building practices we follow', 'Dust control on city sites'],
  technology: ['How we use BIM to avoid rework', 'Drone surveys explained', 'New machinery on site', 'Digital site reports in action', 'Time-lapse: watch it rise'],
}

const channelName = Object.fromEntries(channels.map((c) => [c.id, c.name]))

// slots -> posts, each with a short "why" so people can see the reasoning.
export async function generatePlan(slots, company) {
  const used = {}
  let rotate = 0
  const taken = new Set(slots.filter((s) => s.time).map((s) => `${s.date} ${s.time}`))
  // The best time, or two hours later (and so on) when another post of the plan has it
  const freeTime = (date, best) => {
    let [h, m] = best.split(':').map(Number)
    for (let i = 0; i < 12; i++) {
      const at = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      if (!taken.has(`${date} ${at}`)) {
        taken.add(`${date} ${at}`)
        return at
      }
      h = h + 2 > 21 ? 8 + (h % 2) : h + 2
      if (i === 6) m = (m + 15) % 60
    }
    return best
  }
  const planned = slots.map((s) => {
    const pool = s.pool?.length ? s.pool : themes.map((t) => t.id)
    const theme = s.theme || pool[rotate++ % pool.length]
    const chans = s.channels.length ? s.channels : themeChannels[theme] || ['instagram', 'linkedin']
    const weekend = [0, 6].includes(fromISODate(s.date).getDay())
    const best = bestTime[chans[0]][weekend ? 1 : 0]
    const time = s.time || freeTime(s.date, best)

    const list = ideas[theme] || ['Post idea']
    const n = used[theme] = (used[theme] || 0) + 1
    const title = s.topic || list[(n - 1) % list.length]

    const why = [
      !s.theme && 'theme rotated',
      !s.channels.length && `${chans.map((c) => channelName[c]).join(' + ')} suit this theme`,
      !s.time && `${channelName[chans[0]]} does best around ${best}${weekend ? ' on weekends' : ''}`,
      !s.topic && 'title from idea bank',
    ].filter(Boolean).join(' · ')

    return { date: s.date, time, title, theme, channels: chans, status: 'Draft', why: why || 'Taken from your file' }
  })
  return withAiTitles(planned, slots, company)
}

// Swaps idea-bank titles for AI-written ones. Titles from your file stay as they are.
async function withAiTitles(planned, slots, company) {
  const open = planned.map((p, i) => (slots[i].topic ? -1 : i)).filter((i) => i >= 0).slice(0, 60)
  if (!open.length) return { posts: planned, aiError: '' }
  try {
    const { titles } = await planWithAi({
      company,
      slots: open.map((i) => {
        const p = planned[i]
        return { date: p.date, theme: themes.find((t) => t.id === p.theme)?.name || p.theme, channels: p.channels.map((c) => channelName[c] || c) }
      }),
    })
    open.forEach((i, n) => {
      if (!titles?.[n]) return
      planned[i] = { ...planned[i], title: titles[n], why: planned[i].why.replace('title from idea bank', 'title written by AI') }
    })
    return { posts: planned, aiError: '' }
  } catch (err) {
    return { posts: planned, aiError: err.message }
  }
}

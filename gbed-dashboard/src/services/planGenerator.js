// Turns a schedule (dates + themes) into a full posting plan.
//
// RIGHT NOW: rule-based. It picks post ideas from a bank per theme, the
// channels that suit each theme, and a good posting time per channel.
// LATER: replace `generatePlan` with a call to an AI model. Keep the same
// input (slots) and output (posts) and the Planner page keeps working.

import { channels } from '../config/platforms'
import { themes } from '../data/planner'
import { addDays, fromISODate, toISODate } from '../utils/date'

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

// Accepts 2027-01-05, 05/01/2027, 05-01-2027, 5 Jan 2027
function readDate(value) {
  const v = value.trim()
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return toISODate(new Date(+m[1], +m[2] - 1, +m[3]))
  m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/) // day first, as in India
  if (m) return toISODate(new Date(+m[3], +m[2] - 1, +m[1]))
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : toISODate(d)
}

const findTheme = (value) => {
  const v = value.trim().toLowerCase()
  if (!v) return null
  return themes.find((t) => t.id === v || t.name.toLowerCase() === v)
    || themes.find((t) => t.name.toLowerCase().includes(v) || v.includes(t.id))
    || null
}

const findChannels = (value) =>
  value.split(/[;|/ ]+/).map((v) => v.trim().toLowerCase()).filter(Boolean)
    .map((v) => channels.find((c) => c.id === v || c.name.toLowerCase() === v || (v === 'twitter' && c.id === 'x'))?.id)
    .filter(Boolean)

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
    const time = /^\d{1,2}:\d{2}$/.test(get('time').trim()) ? get('time').trim().padStart(5, '0') : ''
    slots.push({ date, theme: theme?.id || null, channels: findChannels(get('channels')), time, topic: get('topic').trim() })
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
export async function generatePlan(slots) {
  await new Promise((r) => setTimeout(r, 900)) // feels like thinking; remove with real AI

  const used = {}
  let rotate = 0
  return slots.map((s) => {
    const pool = s.pool?.length ? s.pool : themes.map((t) => t.id)
    const theme = s.theme || pool[rotate++ % pool.length]
    const chans = s.channels.length ? s.channels : themeChannels[theme] || ['instagram', 'linkedin']
    const weekend = [0, 6].includes(fromISODate(s.date).getDay())
    const time = s.time || bestTime[chans[0]][weekend ? 1 : 0]

    const list = ideas[theme] || ['Post idea']
    const n = used[theme] = (used[theme] || 0) + 1
    const title = s.topic || list[(n - 1) % list.length]

    const why = [
      !s.theme && 'theme rotated',
      !s.channels.length && `${chans.map((c) => channelName[c]).join(' + ')} suit this theme`,
      !s.time && `${channelName[chans[0]]} does best around ${time}${weekend ? ' on weekends' : ''}`,
      !s.topic && 'title from idea bank',
    ].filter(Boolean).join(' · ')

    return { date: s.date, time, title, theme, channels: chans, status: 'Draft', why: why || 'Taken from your file' }
  })
}

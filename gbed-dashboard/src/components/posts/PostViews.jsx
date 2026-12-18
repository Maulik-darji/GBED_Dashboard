import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { themeById } from '../../data/planner'
import { fmt, isWaiting, pctText, statusLabel } from '../../services/postInsights'
import { addDays, dayLabel, fromISODate, toISODate, todayISO } from '../../utils/date'
import { ChannelChip, StatusBadge } from '../ui/Chip'
import PostCover from './PostCover'

// Four ways to show the same posts. Every post links to its own detail page.
// Each item is a post plus `eng` (engagement, published only) and `timing`.

function Theme({ id }) {
  const t = themeById[id]
  if (!t) return null
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="h-2 w-2 rounded-full" style={{ background: t.color }} /> {t.name}
    </span>
  )
}

// The one line that matters most for this status
function KeyFact({ p }) {
  if (p.eng?.pending) return <span className="text-xs text-muted">Posted today · numbers arrive tomorrow</span>
  if (p.eng) {
    return (
      <span className="text-xs text-muted">
        <b className="text-text">{fmt(p.eng.views)}</b> views · <b className="text-text">{fmt(p.eng.interactions)}</b> engagements · <b className="text-good">{pctText(p.eng.rate)}</b>
      </span>
    )
  }
  return <span className={clsx('text-xs', isWaiting(p) ? 'font-semibold text-warn' : 'text-muted')}>{p.timing}</span>
}

export function ListView({ items, linkTo }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {items.map((p) => (
        <li key={p.id}>
          <Link to={linkTo(p)} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition hover:bg-hover/60">
            <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: themeById[p.theme]?.color }} />
            <div className="w-28 shrink-0">
              <p className="text-sm font-semibold">{dayLabel(p.date)}</p>
              <p className="text-xs text-muted">{p.time}</p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.title}</p>
              <div className="flex flex-wrap items-center gap-x-3"><Theme id={p.theme} /><KeyFact p={p} /></div>
            </div>
            <div className="flex shrink-0 gap-1">{p.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
            <ChevronRight size={16} className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function GalleryView({ items, linkTo }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {items.map((p) => (
        <Link key={p.id} to={linkTo(p)} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:-translate-y-0.5 hover:border-brand hover:shadow-lg">
          <PostCover post={p} />
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{dayLabel(p.date)} · {p.time}</span>
              <StatusBadge status={statusLabel(p)} />
            </div>
            <Theme id={p.theme} />
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
              <div className="flex gap-1">{p.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
              {p.eng ? (
                <span className="text-xs text-muted"><b className="text-text">{fmt(p.eng.interactions)}</b> engagements</span>
              ) : (
                <KeyFact p={p} />
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

export function TableView({ items, linkTo, status }) {
  const published = status === 'Published'
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-3 font-normal">Date</th>
            <th className="px-4 py-3 font-normal">Post</th>
            <th className="px-4 py-3 font-normal">Channels</th>
            {published ? (
              ['Views', 'Likes', 'Comments', 'Shares', 'Eng. rate'].map((h) => <th key={h} className="px-4 py-3 text-right font-normal">{h}</th>)
            ) : (
              <th className="px-4 py-3 font-normal">When</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((p) => (
            <tr key={p.id} className="hover:bg-hover/60">
              <td className="whitespace-nowrap px-4 py-3">{dayLabel(p.date)} <span className="text-muted">· {p.time}</span></td>
              <td className="px-4 py-3">
                <Link to={linkTo(p)} className="font-bold hover:text-brand hover:underline">{p.title}</Link>
                <div><Theme id={p.theme} /></div>
              </td>
              <td className="px-4 py-3"><div className="flex gap-1">{p.channels.map((c) => <ChannelChip key={c} id={c} />)}</div></td>
              {published ? (
                <>
                  <td className="px-4 py-3 text-right font-semibold">{fmt(p.eng.views)}</td>
                  <td className="px-4 py-3 text-right">{fmt(p.eng.likes)}</td>
                  <td className="px-4 py-3 text-right">{fmt(p.eng.comments)}</td>
                  <td className="px-4 py-3 text-right">{fmt(p.eng.shares)}</td>
                  <td className="px-4 py-3 text-right font-bold text-good">{pctText(p.eng.rate)}</td>
                </>
              ) : (
                <td className="px-4 py-3"><KeyFact p={p} /></td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Month grid. Starts on the month of the first post in the list.
export function CalendarView({ items, linkTo }) {
  const first = items[0]?.date || todayISO()
  const [month, setMonth] = useState(first.slice(0, 7)) // "YYYY-MM"
  const start = fromISODate(`${month}-01`)
  const lead = (start.getDay() + 6) % 7 // days before the 1st, weeks start on Monday
  const gridStart = addDays(`${month}-01`, -lead)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const byDay = {}
  for (const p of items) (byDay[p.date] ||= []).push(p)
  const shift = (n) => {
    const d = new Date(start.getFullYear(), start.getMonth() + n, 1)
    setMonth(toISODate(d).slice(0, 7))
  }
  const today = todayISO()
  const inMonth = items.filter((p) => p.date.startsWith(month)).length

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="rounded-lg border border-line p-1.5 hover:bg-hover"><ChevronLeft size={15} /></button>
        <button type="button" onClick={() => shift(1)} aria-label="Next month" className="rounded-lg border border-line p-1.5 hover:bg-hover"><ChevronRight size={15} /></button>
        <p className="font-bold">{start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
        <span className="text-xs text-muted">{inMonth} post{inMonth === 1 ? '' : 's'} this month</span>
      </div>
      <div className="grid grid-cols-7 border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
        {weekdays.map((d) => <div key={d} className="px-2 py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => (
          <div key={d} className={clsx('min-h-[96px] border-b border-r border-line p-1.5', !d.startsWith(month) && 'bg-page/60 text-muted')}>
            <p className={clsx('mb-1 w-fit rounded px-1 text-xs font-semibold', d === today && 'bg-brand text-on-brand')}>{Number(d.slice(8))}</p>
            <div className="space-y-1">
              {(byDay[d] || []).map((p) => (
                <Link
                  key={p.id}
                  to={linkTo(p)}
                  title={p.title}
                  className="block truncate rounded px-1.5 py-0.5 text-[11px] font-semibold text-white hover:opacity-85"
                  style={{ background: themeById[p.theme]?.color || '#f58220' }}
                >
                  {p.time} {p.title}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

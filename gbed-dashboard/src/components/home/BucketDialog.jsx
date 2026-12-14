import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { themeById } from '../../data/planner'
import { dayLabel, daysBetween, todayISO } from '../../utils/date'
import { ChannelChip, StatusBadge } from '../ui/Chip'
import Modal from '../ui/Modal'
import { toneVar } from '../ui/tones'

function dueText(f) {
  if (f.status === 'closed') return `Closed ${dayLabel(f.due)}`
  const d = daysBetween(todayISO(), f.due)
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? '' : 's'}`
  if (d === 0) return 'Due today'
  return `Due in ${d} day${d === 1 ? '' : 's'}`
}

function PostRow({ p }) {
  const theme = themeById[p.theme]
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
      <div className="w-24 shrink-0">
        <p className="text-sm font-semibold">{dayLabel(p.date)}</p>
        <p className="text-xs text-muted">{p.time}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{p.title}</p>
        {theme && (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: theme.color }} /> {theme.name}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-1">{p.channels.map((c) => <ChannelChip key={c} id={c} />)}</div>
      <StatusBadge status={p.status} />
    </li>
  )
}

function FindingRow({ f }) {
  const late = f.status === 'open' && f.due < todayISO()
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{f.title}</p>
        <p className="text-xs text-muted">{f.audit} · raised {dayLabel(f.raised)}</p>
      </div>
      <span className={`shrink-0 text-xs font-semibold ${late ? 'text-danger' : 'text-muted'}`}>{dueText(f)}</span>
      <StatusBadge status={f.severity} />
    </li>
  )
}

function CheckRow({ c }) {
  return (
    <li className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{c.title}</p>
        <p className="text-xs text-muted">{c.audit}</p>
      </div>
      <span className="shrink-0 text-xs text-muted">Checked {dayLabel(c.checked)}</span>
    </li>
  )
}

// Shows the items behind one Audit number (e.g. every open finding).
export default function BucketDialog({ bucket, onClose }) {
  const [q, setQ] = useState('')
  const items = bucket.items.filter((it) => !q || JSON.stringify(it).toLowerCase().includes(q.toLowerCase()))
  const Row = { post: PostRow, finding: FindingRow, check: CheckRow }[bucket.kind]
  const prop = { post: 'p', finding: 'f', check: 'c' }[bucket.kind]

  return (
    <Modal title={bucket.label} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-3">
        <span className="flex items-center gap-2 text-sm">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: toneVar[bucket.tone] }} />
          <span className="font-bold">{bucket.items.length}</span>
          <span className="text-muted">{bucket.kind === 'post' ? 'posts' : bucket.kind === 'check' ? 'checks' : 'findings'}</span>
        </span>
        <label className="ml-auto flex w-full items-center gap-2 rounded-ui border border-line bg-page px-3 py-1.5 sm:w-64">
          <Search size={14} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="w-full bg-transparent text-sm outline-none" />
        </label>
      </div>

      <div className="px-6">
        {items.length ? (
          <ul className="divide-y divide-line">{items.map((it) => <Row key={it.id} {...{ [prop]: it }} />)}</ul>
        ) : (
          <p className="py-10 text-center text-sm text-muted">{bucket.items.length ? 'Nothing matches your search.' : 'Nothing here right now.'}</p>
        )}
      </div>

      {bucket.link && (
        <div className="flex justify-end border-t border-line px-6 py-3">
          <Link to={bucket.link} className="flex items-center gap-1.5 text-sm font-bold text-brand hover:underline">
            Open in Planner <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </Modal>
  )
}

import clsx from 'clsx'
import { Check, ExternalLink, Layers, Pencil, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import BrandLogo from '../ui/BrandLogo'
import { channelById } from '../../config/platforms'
import { companyDirectory, logoUrl } from '../../data/competitors'
import Dropdown from '../ui/Dropdown'
import { useCompetitors, useCompetitorStore } from '../../store/competitorStore'
import Modal from '../ui/Modal'
import { safeUrl } from '../../utils/safeUrl'

const MAX_COMPETITORS = 10

const initials = (name) => name.split(/[\s.&]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

// The company's own logo (its website icon). Falls back to coloured initials
// when there is no confirmed website or the icon fails to load.
// Logos sit in a white box a little wider than tall, so wordmarks (Afcons, Adani)
// stay readable and square logos sit centred.
export function Avatar({ c, size = 'h-8 w-12 text-[11px]' }) {
  const [failed, setFailed] = useState(false)
  const src = logoUrl(c.name)
  if (src && !failed) {
    return (
      <span className={clsx('flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white px-1 py-[3px] ring-1 ring-line', size)}>
        <img
          src={src}
          alt={`${c.name} logo`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    )
  }
  return (
    <span className={clsx('flex shrink-0 items-center justify-center rounded-lg font-extrabold text-white', size)} style={{ background: c.color }}>
      {initials(c.name)}
    </span>
  )
}

// Real numbers for one company, worked out from its collected posts
function statsFor(posts) {
  const total = posts.reduce((sum, p) => sum + p.views, 0)
  const top = posts.reduce((best, p) => (!best || p.views > best.views ? p : best), null)
  return { count: posts.length, total, top }
}
const fmt = (n) => (n >= 1e5 ? `${(n / 1e5).toFixed(1).replace(/\.0$/, '')} lakh` : n.toLocaleString('en-IN'))

// The platforms competitors post on, in the order the team uses them
const PLATFORMS = ['linkedin', 'instagram', 'facebook', 'youtube', 'x']

function PlatformIcon({ id }) {
  const c = channelById[id]
  if (!c) return <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-hover"><Layers size={14} className="text-muted" /></span>
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-page">
      <BrandLogo id={id} size={18} title={c.name} />
    </span>
  )
}

// Two dropdowns: which competitor, and which social platform
export function CompetitorSwitcher({ list, posts, selected, onSelect, platform, onPlatform, onEdit }) {
  const forCompany = selected === 'all' ? posts : posts.filter((p) => p.competitor === selected)
  const forPlatform = platform === 'all' ? posts : posts.filter((p) => p.channel === platform)
  const count = (arr, key, val) => arr.filter((p) => p[key] === val).length

  const competitorOptions = [
    { value: 'all', label: 'All competitors', icon: <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-hover"><Users size={14} className="text-muted" /></span>, count: forPlatform.length },
    ...list.map((c, i) => ({ value: c.id, label: `#${i + 1}  ${c.name}`, icon: <Avatar c={c} />, count: count(forPlatform, 'competitor', c.id), note: c.focus })),
  ]
  const platformOptions = [
    { value: 'all', label: 'All platforms', icon: <PlatformIcon />, count: forCompany.length },
    ...PLATFORMS.map((id) => {
      const n = count(forCompany, 'channel', id)
      return { value: id, label: channelById[id].name, icon: <PlatformIcon id={id} />, count: n, note: n ? null : 'Not collected yet' }
    }),
  ]

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dropdown label="Competitor" value={selected} options={competitorOptions} onChange={onSelect} className="w-full sm:w-80" menuWidth="w-80" />
      <Dropdown label="Platform" value={platform} options={platformOptions} onChange={onPlatform} className="w-full sm:w-56" menuWidth="w-64" />
      <button type="button" onClick={onEdit} className="ml-auto flex shrink-0 items-center gap-1.5 rounded-ui border border-line bg-card px-3 py-2.5 text-sm font-semibold text-muted hover:text-text">
        <Pencil size={14} /> Choose competitors
      </button>
    </div>
  )
}

// "All": every competitor side by side, most total reach first
export function CompetitorTable({ list, posts, onSelect }) {
  const rows = list
    .map((c) => ({ c, ...statsFor(posts.filter((p) => p.competitor === c.id)) }))
    .sort((a, b) => b.total - a.total)
  const max = Math.max(1, ...rows.map((r) => r.total))
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-wider text-muted">
            <th className="px-5 py-3 font-normal">Company</th>
            <th className="px-3 py-3 font-normal">Total reach</th>
            <th className="px-3 py-3 font-normal">Most-viewed post</th>
            <th className="px-5 py-3 text-right font-normal">Posts found</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ c, count, total, top }) => (
            <tr key={c.id} onClick={() => onSelect(c.id)} className="cursor-pointer hover:bg-hover/50">
              <td className="px-5 py-3">
                <div className="flex items-center gap-3">
                  <Avatar c={c} />
                  <div>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-muted">{c.focus}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="w-20 font-bold">{count ? fmt(total) : '—'}</span>
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-hover">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${(total / max) * 100}%` }} />
                  </span>
                </div>
              </td>
              <td className="max-w-[280px] px-3 py-3">
                {top ? (
                  <>
                    <p className="truncate font-semibold">{top.title}</p>
                    <p className="text-xs text-muted">{top.viewsText} {top.metric || 'views'} · {top.time}</p>
                  </>
                ) : (
                  <span className="text-xs text-muted">No public posts found yet</span>
                )}
              </td>
              <td className="px-5 py-3 text-right font-semibold">{count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// One competitor: their numbers at a glance
export function CompetitorProfile({ c, rank, posts }) {
  const { count, total, top } = statsFor(posts)
  const stats = [
    ['Posts found', count],
    ['Total reach', count ? fmt(total) : '—'],
    ['Average reach', count ? fmt(Math.round(total / count)) : '—'],
  ]
  return (
    <section className="flex flex-wrap items-center gap-6 rounded-2xl border border-line bg-card p-5">
      <div className="flex min-w-[220px] items-center gap-3">
        <Avatar c={c} size="h-14 w-20 text-base" />
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Competitor #{rank}</p>
          <h2 className="text-lg font-extrabold">{c.name}</h2>
          <p className="text-xs text-muted">{c.focus}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {stats.map(([label, value]) => (
          <div key={label} className="min-w-[96px] rounded-ui border border-line bg-page px-3 py-2 text-center">
            <p className="text-lg font-extrabold">{value}</p>
            <p className="text-[11px] text-muted">{label}</p>
          </div>
        ))}
      </div>
      {top && (
        <a href={safeUrl(top.url)} target="_blank" rel="noopener noreferrer" className="group flex min-w-[260px] flex-1 items-center gap-3 rounded-ui border border-brand/30 bg-brand/5 p-2 pr-4 hover:border-brand">
          {top.thumb ? (
            <img src={top.thumb} alt="" className="h-14 w-24 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="ml-2 grid size-10 shrink-0 place-items-center"><PlatformIcon id={top.channel} /></span>
          )}
          <span className="min-w-0">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-brand">{top.sample ? 'Top post · sample' : 'Most-viewed post'}</span>
            <span className="block truncate text-sm font-bold group-hover:underline">{top.title}</span>
            <span className="block text-xs text-muted">{top.viewsText} {top.metric || 'views'} · {top.time}</span>
          </span>
          <ExternalLink size={14} className="ml-auto shrink-0 text-muted group-hover:text-brand" />
        </a>
      )}
    </section>
  )
}

// Choose which companies to watch: search the top-50 list or add any name.
export function EditCompetitorsDialog({ onClose: closeBox, companyName }) {
  // A name still being typed is saved when its box loses focus, so do that first
  const onClose = () => { document.activeElement?.blur(); closeBox() }
  const list = useCompetitors()
  const { add, rename, remove, reset } = useCompetitorStore()
  const [query, setQuery] = useState('')
  const full = list.length >= MAX_COMPETITORS
  const chosen = useMemo(() => new Set(list.map((c) => c.name.toLowerCase())), [list])

  const q = query.trim().toLowerCase()
  const matches = companyDirectory
    .map((c, i) => ({ ...c, rank: i + 1 }))
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.focus.toLowerCase().includes(q))
  const exact = companyDirectory.some((c) => c.name.toLowerCase() === q) || chosen.has(q)

  return (
    <Modal title={`Choose competitors for ${companyName}`} onClose={onClose} wide>
      <div className="grid gap-6 px-6 py-5 md:grid-cols-2">
        {/* Left: the companies being watched */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Watching <span className="text-sm font-normal text-muted">{list.length} of {MAX_COMPETITORS}</span></h3>
            <button type="button" onClick={reset} className="flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-text">
              <RotateCcw size={13} /> Reset
            </button>
          </div>
          {list.length === 0 && <p className="rounded-ui border border-dashed border-line px-3 py-6 text-center text-sm text-muted">No competitors yet. Pick some from the list.</p>}
          <ul className="space-y-2">
            {list.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2">
                <span className="w-6 font-mono text-xs text-muted">#{i + 1}</span>
                <Avatar c={c} />
                <input
                  key={c.name} // shows the new name after Reset
                  defaultValue={c.name}
                  onBlur={(e) => {
                    const name = e.target.value.trim()
                    // Empty, or the name of another one: put the old name back
                    if (name !== c.name && (!name || !rename(c.id, name))) e.target.value = c.name
                  }}
                  aria-label={`Name of competitor ${i + 1}`}
                  className="min-w-0 flex-1 rounded-ui border border-line bg-page px-3 py-1.5 text-sm outline-none focus:border-brand"
                />
                <button type="button" aria-label={`Remove ${c.name}`} onClick={() => remove(c.id)} className="rounded-md p-1.5 text-muted hover:bg-danger-bg hover:text-danger">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Right: search the top-50 list */}
        <section className="space-y-3">
          <h3 className="font-bold">Find companies <span className="text-sm font-normal text-muted">top {companyDirectory.length}</span></h3>
          <label className="flex items-center gap-2 rounded-ui border border-line bg-page px-3 py-2 focus-within:border-brand">
            <Search size={15} className="text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or work, e.g. metro"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
          {full && <p className="rounded-ui bg-warn/10 px-3 py-2 text-xs text-warn">List is full. Remove a company to add another.</p>}
          <ul className="max-h-[46vh] divide-y divide-line overflow-y-auto rounded-ui border border-line">
            {matches.map((c) => {
              const added = chosen.has(c.name.toLowerCase())
              return (
                <li key={c.name} className="flex items-center gap-3 px-3 py-2">
                  <span className="w-7 font-mono text-[11px] text-muted">#{c.rank}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.name}</p>
                    <p className="truncate text-xs text-muted">{c.focus}</p>
                  </div>
                  {added ? (
                    <span className="flex items-center gap-1 text-xs font-bold text-good"><Check size={13} /> Added</span>
                  ) : (
                    <button type="button" disabled={full} onClick={() => add(c.name, c.focus)} className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs font-bold hover:border-brand hover:text-brand disabled:opacity-40">
                      <Plus size={13} /> Add
                    </button>
                  )}
                </li>
              )
            })}
            {matches.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">Not in the list.</li>}
          </ul>
          {q && !exact && (
            <button type="button" disabled={full} onClick={() => { add(query.trim()); setQuery('') }} className="flex w-full items-center justify-center gap-1.5 rounded-ui border border-dashed border-line px-3 py-2 text-sm font-semibold text-muted hover:border-brand hover:text-brand disabled:opacity-40">
              <Plus size={14} /> Add “{query.trim()}” as another company
            </button>
          )}
        </section>
      </div>
      <div className="flex justify-end border-t border-line px-6 py-3">
        <button type="button" onClick={onClose} className="rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover">Done</button>
      </div>
    </Modal>
  )
}

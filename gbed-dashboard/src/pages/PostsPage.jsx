import clsx from 'clsx'
import { CalendarDays, Images, List, Search, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import BackButton from '../components/ui/BackButton'
import ViewSwitcher from '../components/ui/ViewSwitcher'
import Breadcrumbs from '../components/ui/Breadcrumbs'
import { CalendarView, GalleryView, ListView, TableView } from '../components/posts/PostViews'
import { Card, CardHeader } from '../components/ui/Card'
import { ChannelChip } from '../components/ui/Chip'
import Dropdown from '../components/ui/Dropdown'
import SampleNote from '../components/ui/SampleNote'
import { toneVar } from '../components/ui/tones'
import { companyById } from '../config/companies'
import { channels } from '../config/platforms'
import { themes } from '../data/planner'
import useCompanyPosts from '../hooks/useCompanyPosts'
import { enrich, fmt, isWaiting, pctText, postStatuses, sortForStatus, statusBySlug } from '../services/postInsights'
import { useCompanyStore } from '../store/companyStore'
import { addDays, dayLabel, todayISO } from '../utils/date'

const VIEW_KEY = 'gbed-posts-view'
const views = [
  { id: 'list', label: 'List', icon: List, component: ListView },
  { id: 'gallery', label: 'Gallery', icon: Images, component: GalleryView },
  { id: 'table', label: 'Table', icon: Table2, component: TableView },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, component: CalendarView },
]

function Tile({ label, value, sub, tone }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-2xl font-extrabold" style={tone ? { color: toneVar[tone] } : undefined}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-muted">{sub}</p>}
    </div>
  )
}

// Horizontal bars, e.g. views per channel
// `of`: what a full bar means (e.g. all the posts); by default the biggest row
function Bars({ rows, of }) {
  const max = of || Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold">{r.icon}{r.label}</span>
            <span className="text-muted">{r.text}</span>
          </div>
          <div className="h-2 rounded-full bg-hover">
            <div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color || 'var(--color-brand)' }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Summary at the top of the page: different numbers for each status
function Overview({ status, posts, linkTo }) {
  const today = todayISO()
  const byChannel = channels
    .map((c) => {
      const mine = posts.filter((p) => p.channels.includes(c.id))
      const views = mine.reduce((s, p) => s + (p.eng?.channels.find((x) => x.channel === c.id)?.views || 0), 0)
      const inter = mine.reduce((s, p) => s + (p.eng?.channels.find((x) => x.channel === c.id)?.interactions || 0), 0)
      return { id: c.id, color: c.color, label: c.name, count: mine.length, views, inter }
    })
    .filter((c) => c.count)

  let tiles
  let side
  if (status === 'Published') {
    const views = posts.reduce((s, p) => s + p.eng.views, 0)
    const inter = posts.reduce((s, p) => s + p.eng.interactions, 0)
    const top = [...posts].sort((a, b) => b.eng.interactions - a.eng.interactions)
    tiles = [
      { label: 'Posts published', value: posts.length, sub: posts.length ? `since ${dayLabel(posts.at(-1).date)}` : '' },
      { label: 'Views', value: fmt(views), sub: `${fmt(Math.round(views / Math.max(1, posts.length)))} per post, all channels` },
      { label: 'Engagements', value: fmt(inter), sub: 'likes, comments, shares, saves' },
      { label: 'Engagement rate', value: pctText(views ? inter / views : 0), sub: top[0] ? `Best: ${top[0].title}` : '', tone: 'good' },
    ]
    side = (
      <Card>
        <CardHeader title="Top posts" note="by engagements" />
        <ol className="space-y-2.5">
          {top.slice(0, 4).map((p, i) => (
            <li key={p.id}>
              <Link to={linkTo(p)} className="flex items-center gap-3 hover:text-brand">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-hover text-xs font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.title}</span>
                <span className="text-xs text-muted">{fmt(p.eng.interactions)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    )
  } else {
    const weekEnd = addDays(today, 6)
    const upcoming = posts.filter((p) => p.date >= today)
    const sent = posts.filter(isWaiting).length
    tiles = [
      { label: `Posts ${status === 'Draft' ? 'in draft' : status.toLowerCase()}`, value: posts.length },
      status === 'Draft'
        ? { label: 'Sent for approval', value: sent, sub: sent ? 'approved on the Approvals page' : 'none waiting', tone: sent ? 'warn' : undefined }
        : { label: 'Channels used', value: byChannel.length, sub: byChannel.map((c) => c.label).join(', ') },
      { label: 'In the next 7 days', value: posts.filter((p) => p.date >= today && p.date <= weekEnd).length },
      { label: 'Next one', value: upcoming[0] ? dayLabel(upcoming[0].date) : '—', sub: upcoming[0]?.title },
    ]
    side = (
      <Card>
        <CardHeader title="Coming up" />
        <ul className="space-y-2.5">
          {upcoming.slice(0, 4).map((p) => (
            <li key={p.id}>
              <Link to={linkTo(p)} className="flex items-center gap-3 hover:text-brand">
                <span className="w-20 shrink-0 text-xs text-muted">{dayLabel(p.date)}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.title}</span>
              </Link>
            </li>
          ))}
          {!upcoming.length && <li className="text-sm text-muted">Nothing coming up.</li>}
        </ul>
      </Card>
    )
  }

  const published = status === 'Published'
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => <Tile key={t.label} {...t} />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={published ? 'Views by channel' : 'Where these posts go'} note={published ? 'engagement rate on the right' : undefined} />
          <Bars
            of={published ? undefined : posts.length}
            rows={byChannel.map((c) => ({
              label: c.label,
              color: c.color,
              icon: <ChannelChip id={c.id} />,
              value: published ? c.views : c.count,
              text: published ? `${fmt(c.views)} views · ${pctText(c.views ? c.inter / c.views : 0)}` : `${c.count} of ${posts.length} post${posts.length === 1 ? '' : 's'}`,
            }))}
          />
          {!published && (
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
              One post can go to several channels, so it is counted on each.{' '}
              {posts.length} post{posts.length === 1 ? '' : 's'} → {byChannel.reduce((s, c) => s + c.count, 0)} uploads in total.
            </p>
          )}
        </Card>
        {side}
      </div>
    </div>
  )
}

// One page per Home card: every post with that status, in the view you choose.
export default function PostsPage() {
  const { status: slug } = useParams()
  const def = statusBySlug[slug]
  const company = useCompanyStore((s) => s.company)
  const all = useCompanyPosts()
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'list')
  const [q, setQ] = useState('')
  const [channel, setChannel] = useState('all')
  const [theme, setTheme] = useState('all')
  const [sort, setSort] = useState('default')

  const posts = useMemo(() => (def ? sortForStatus(all.filter((p) => p.status === def.status), def.status).map(enrich) : []), [all, def])

  // Old links: "In review" posts are now drafts on the Approvals page; "Failed" no longer exists
  if (slug === 'in-review') return <Navigate to="/approvals" replace />
  if (!def) return <Navigate to="/posts/published" replace />
  const status = def.status
  const linkTo = (p) => `/posts/${slug}/${p.id}`

  const sorts = [
    { value: 'default', label: status === 'Published' ? 'Newest first' : 'Soonest first' },
    { value: 'reverse', label: status === 'Published' ? 'Oldest first' : 'Latest first' },
    ...(status === 'Published'
      ? [{ value: 'interactions', label: 'Most engagements' }, { value: 'views', label: 'Most views' }, { value: 'rate', label: 'Highest engagement rate' }]
      : []),
  ]
  let shown = posts.filter(
    (p) =>
      (channel === 'all' || p.channels.includes(channel)) &&
      (theme === 'all' || p.theme === theme) &&
      (!q || `${p.title} ${p.theme}`.toLowerCase().includes(q.toLowerCase())),
  )
  if (sort === 'reverse') shown = [...shown].reverse()
  if (['interactions', 'views', 'rate'].includes(sort)) shown = [...shown].sort((a, b) => b.eng[sort] - a.eng[sort])

  const View = views.find((v) => v.id === view)?.component || ListView
  const changeView = (id) => {
    localStorage.setItem(VIEW_KEY, id)
    setView(id)
  }
  const counts = Object.fromEntries(postStatuses.map((s) => [s.slug, all.filter((p) => p.status === s.status).length]))

  return (
    <div className="space-y-5 px-8 pb-10 pt-6">
      <div className="space-y-3">
        <Breadcrumbs trail={[['Dashboard', '/'], ['Posts', '/posts'], [status, null]]} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-[1.75rem] tracking-tight">
              <BackButton fallback="/" />
              <span className="font-extrabold">{status} posts</span>
              <span className="rounded-lg bg-hover px-2 py-0.5 text-base font-bold text-muted">{posts.length}</span>
            </h1>
            <p className="mt-1 text-sm text-muted">{def.blurb} {companyById[company].name}.</p>
          </div>
          <Link to={`/planner?status=${encodeURIComponent(status)}`} className="text-sm font-bold text-brand hover:underline">Open in Planner →</Link>
        </div>

        {/* Switch between the statuses without going back */}
        <div className="flex flex-wrap gap-1 rounded-ui border border-line bg-card p-1">
          {postStatuses.map((s) => (
            <Link
              key={s.slug}
              to={`/posts/${s.slug}`}
              className={clsx(
                'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition',
                s.slug === slug ? 'bg-hover text-text' : 'text-muted hover:text-text',
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: toneVar[s.tone] }} />
              {s.status}
              <span className="text-xs text-muted">{counts[s.slug]}</span>
            </Link>
          ))}
        </div>
      </div>

      {status === 'Published' && (
        <SampleNote>Engagement numbers are samples until the social media accounts are connected. They stay the same for each post so you can compare.</SampleNote>
      )}

      {posts.length > 0 && <Overview status={status} posts={posts} linkTo={linkTo} />}

      {/* Toolbar: search, filters, sort and view */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex w-full items-center gap-2 rounded-ui border border-line bg-card px-3 py-2.5 sm:w-64">
          <Search size={14} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts…" className="w-full bg-transparent text-sm outline-none" />
        </label>
        <Dropdown
          label="Channel"
          value={channel}
          onChange={setChannel}
          className="w-44"
          menuWidth="w-56"
          options={[{ value: 'all', label: 'All channels' }, ...channels.map((c) => ({ value: c.id, label: c.name, icon: <ChannelChip id={c.id} />, count: posts.filter((p) => p.channels.includes(c.id)).length }))]}
        />
        <Dropdown
          label="Theme"
          value={theme}
          onChange={setTheme}
          className="w-48"
          menuWidth="w-60"
          options={[{ value: 'all', label: 'All themes' }, ...themes.map((t) => ({ value: t.id, label: t.name, icon: <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />, count: posts.filter((p) => p.theme === t.id).length }))]}
        />
        <Dropdown label="Sort" value={sort} onChange={setSort} className="w-52" menuWidth="w-60" options={sorts} />

        <div className="ml-auto">
          <ViewSwitcher views={views} value={view} onChange={changeView} orderKey="gbed-posts-view-order" />
        </div>
      </div>

      <p className="text-xs text-muted">Showing {shown.length} of {posts.length} posts. Click a post to see its details.</p>

      {shown.length ? (
        <div key={view} className="anim-fade">
          <View items={shown} linkTo={linkTo} status={status} />
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          {posts.length ? 'No posts match these filters.' : `No ${status.toLowerCase()} posts right now.`}
        </p>
      )}
    </div>
  )
}

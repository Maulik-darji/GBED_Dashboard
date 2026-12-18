import clsx from 'clsx'
import { CalendarDays, ChevronLeft, ChevronRight, Images, LayoutGrid, List, Lock, Plus, Search, Table2, Trash2 } from 'lucide-react'
import { createContext, useContext, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import landmarks from '../../assets/india-landmarks.webp'
import { channels } from '../../config/platforms'
import { themeById } from '../../data/planner'
import useCompanyPosts from '../../hooks/useCompanyPosts'
import usePageState from '../../hooks/usePageState'
import { isWaiting } from '../../services/postInsights'
import { plannedKey } from '../../services/postNow'
import { byMonth, filterPosts, postsWith, plannedGone } from '../../services/postList'
import { useAuthStore } from '../../store/authStore'
import { useCompanyStore } from '../../store/companyStore'
import { addDays, fromISODate, timeLabel, toISODate, todayISO } from '../../utils/date'
import { safeUrl } from '../../utils/safeUrl'
import BrandLogo from '../ui/BrandLogo'
import { ChannelChip } from '../ui/Chip'
import { DatePicker } from '../ui/DateTimePicker'
import ViewSwitcher from '../ui/ViewSwitcher'
import PostCover from './PostCover'
import RemovePostDialog from './RemovePostDialog'

// Opens the "Remove from the calendar" box for a post
const AskRemove = createContext(() => {})

// Opens a post: its page here, else the live post on the platform
function Open({ p, children, ...props }) {
  const url = safeUrl(p.channels.find((c) => c.url)?.url)
  if (p.to) return <Link to={p.to} {...props}>{children}</Link>
  if (url) return <a href={url} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>
  return <span {...props}>{children}</span>
}

// Platform logos; each opens the live post there when we have its link. Then a
// bin, on posts this person may take off the calendar. "relative" keeps them
// above the link that covers the whole row or card.
function Channels({ p }) {
  const askRemove = useContext(AskRemove)
  return (
    <div className="flex shrink-0 gap-1 [&_a]:relative [&_button]:relative">
      {p.channels.map((c) => {
        const url = safeUrl(c.url)
        return url ? <a key={c.id} href={url} target="_blank" rel="noopener noreferrer"><ChannelChip id={c.id} /></a> : <ChannelChip key={c.id} id={c.id} />
      })}
      {p.canRemove && (
        <button type="button" onClick={() => askRemove(p)} title={p.canDelete ? 'Delete or remove' : 'Remove from the calendar'} aria-label={`${p.canDelete ? 'Delete or remove' : 'Remove'} “${p.title}”`} className="inline-flex items-center rounded-md border border-line bg-page p-1 text-muted transition hover:border-danger hover:text-danger">
          <Trash2 size={16} />
        </button>
      )}
    </div>
  )
}

const colorOf = (p, none = 'var(--color-line)') => themeById[p.theme]?.color || none
const details = (p) => [themeById[p.theme]?.name, p.by && `By ${p.by}`, p.note || (isWaiting(p) && 'Sent for approval'), p.undated && 'No posting date yet'].filter(Boolean).join(' · ')
// "2 Dec | Wed"
const dateText = (iso) => {
  const d = fromISODate(iso)
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} | ${d.toLocaleDateString('en-IN', { weekday: 'short' })}`
}
// The title's link covers its whole row or card (the nearest "relative" parent), so a click anywhere opens the post
const cover = 'outline-none after:absolute after:inset-0'
const row = 'group relative transition has-[a]:hover:bg-hover/60 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-inset has-[a:focus-visible]:ring-brand'
const titleStyle = `font-bold ${cover} [a&]:group-hover:text-brand`

// "December 2026 · 5 posts"
function MonthTitle({ month, count }) {
  return (
    <>
      {fromISODate(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
      <span className="ml-2 text-xs font-semibold text-muted">{count} post{count === 1 ? '' : 's'}</span>
    </>
  )
}

// One section per month, each showing its posts with `view`
function Months({ items, latestFirst, view: View }) {
  return (
    <div className="space-y-7">
      {byMonth(items, latestFirst).map(({ month, posts }) => (
        <section key={month}>
          <h2 className="mb-3 flex items-center gap-3 text-lg font-extrabold after:h-px after:flex-1 after:bg-line"><span><MonthTitle month={month} count={posts.length} /></span></h2>
          <View items={posts} />
        </section>
      ))}
    </div>
  )
}

function ListRows({ items }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {items.map((p) => (
        <li key={p.id} className={clsx(row, 'flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5')}>
          <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: colorOf(p) }} />
          <div className="w-28 shrink-0 grow sm:grow-0">
            <p className="text-sm font-semibold">{dateText(p.date)}</p>
            <p className="text-xs text-muted">{timeLabel(p.time)}</p>
          </div>
          <div className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
            <p className="truncate text-sm"><Open p={p} className={titleStyle}>{p.title}</Open></p>
            <p className="text-xs text-muted">{details(p)}</p>
          </div>
          <Channels p={p} />
        </li>
      ))}
    </ul>
  )
}

function GalleryCards({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {items.map((p) => (
        <div key={p.id} className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:border-brand has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand">
          <Open p={p} className={clsx('block', cover)}><PostCover post={p} className="aspect-[4/3] [&>p]:m-3 [&>p]:p-0 [&>p]:text-sm" /></Open>
          <div className="flex flex-1 flex-col gap-1.5 p-3">
            <p className="text-xs font-semibold">{dateText(p.date)} · {timeLabel(p.time)}</p>
            <p className="text-xs text-muted">{details(p)}</p>
            <div className="mt-auto border-t border-line pt-2.5"><Channels p={p} /></div>
          </div>
        </div>
      ))}
    </div>
  )
}

const ListView = (props) => <Months {...props} view={ListRows} />
const GalleryView = (props) => <Months {...props} view={GalleryCards} />

// One table, so the columns line up, with a heading row per month
function TableView({ items, latestFirst }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
          <tr>{['Date', 'Post', 'Theme', 'By', 'Platforms'].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
        </thead>
        {byMonth(items, latestFirst).map(({ month, posts }) => (
          <tbody key={month} className="divide-y divide-line border-t border-line first-of-type:border-t-0">
            <tr className="bg-hover/70"><th colSpan={5} scope="rowgroup" className="px-4 py-2.5 text-left text-sm font-extrabold"><MonthTitle month={month} count={posts.length} /></th></tr>
            {posts.map((p) => (
              <tr key={p.id} className={row}>
                <td className="whitespace-nowrap px-4 py-3">{dateText(p.date)} <span className="text-muted">· {timeLabel(p.time)}</span></td>
                <td className="px-4 py-3"><Open p={p} className={titleStyle}>{p.title}</Open></td>
                <td className="px-4 py-3 text-muted">{themeById[p.theme]?.name || '—'}</td>
                <td className="px-4 py-3 text-muted">{p.by || '—'}</td>
                <td className="px-4 py-3"><Channels p={p} /></td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

// The posts of one day, next to the month grid
function DayOverview({ day, posts, words }) {
  const canOpen = useAuthStore((s) => s.canOpen)
  const used = channels.filter((c) => posts.some((p) => p.channels.some((x) => x.id === c.id)))
  return (
    <aside aria-live="polite" aria-label="Day overview" className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs text-muted">{fromISODate(day).toLocaleDateString('en-IN', { weekday: 'long' })}{day === todayISO() && ' · Today'}</p>
      <h2 className="text-lg font-extrabold">{fromISODate(day).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</h2>
      {posts.length ? (
        <>
          <p className="mt-1 text-sm text-muted">{posts.length} post{posts.length === 1 ? '' : 's'} {words.on} {used.map((c) => c.name).join(', ')}</p>
          <ul className="mt-4 space-y-3">
            {posts.map((p) => (
              <li key={p.id} className="relative rounded-ui border border-l-4 border-line p-3 transition has-[a]:hover:bg-hover/60 has-[a]:hover:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand" style={{ borderLeftColor: colorOf(p, '#f58220') }}>
                <p className="text-xs font-semibold text-muted">{timeLabel(p.time)}</p>
                <p className="mt-0.5 break-words text-sm"><Open p={p} className={clsx('font-bold', cover)}>{p.title}</Open></p>
                <p className="mt-0.5 text-xs text-muted">{details(p)}</p>
                <div className="mt-2"><Channels p={p} /></div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 rounded-ui border border-dashed border-line px-3 py-8 text-center text-sm text-muted">{words.emptyDay}</p>
      )}
      {/* Admins post from AI Poster directly; everyone else sends it for approval there */}
      {canOpen('poster') && (
        <Link to="/ai/poster" state={{ fresh: true }} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-ui border border-dashed border-line px-3 py-2.5 text-sm font-bold text-brand transition hover:border-brand hover:bg-hover/60">
          <Plus size={15} /> {posts.length ? 'Add another post' : 'Add a post'}
        </Link>
      )}
    </aside>
  )
}

// Month grid with the picked day's overview on the right. Opens on the latest
// post, or for what's ahead on the next one.
function CalendarView({ items, latestFirst, words, saveAs }) {
  const today = todayISO()
  const first = ((!latestFirst && items.find((p) => p.date >= today)) || items.at(-1))?.date || today
  // The picked day is kept, so it is still open when you come back from a post
  const [picked, setPicked] = usePageState(saveAs, null, (v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v))
  const day = picked || first
  const month = day.slice(0, 7) // "YYYY-MM"
  const start = fromISODate(`${month}-01`)
  const gridStart = addDays(`${month}-01`, -((start.getDay() + 6) % 7)) // weeks start on Monday
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const byDay = {}
  for (const p of items) (byDay[p.date] ||= []).push(p)
  // A new month picks its latest day with a post (for what's ahead, its first), else today or the 1st
  const shift = (n) => {
    const m = toISODate(new Date(start.getFullYear(), start.getMonth() + n, 1)).slice(0, 7)
    const inMonth = items.filter((p) => p.date.startsWith(m))
    setPicked(inMonth.at(latestFirst ? -1 : 0)?.date || (today.startsWith(m) ? today : `${m}-01`))
  }
  const arrow = 'rounded-lg border border-line p-1.5 hover:bg-hover'

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <div className="relative isolate min-w-[640px]">
          {/* Faint line drawing of Indian landmarks; "multiply" drops its white */}
          <img src={landmarks} alt="" aria-hidden="true" draggable="false" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 w-full select-none opacity-[0.11] mix-blend-multiply" />
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className={arrow}><ChevronLeft size={15} /></button>
            <button type="button" onClick={() => shift(1)} aria-label="Next month" className={arrow}><ChevronRight size={15} /></button>
            <p className="font-bold">{start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
          </div>
          <div className="grid grid-cols-7 border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="px-2 py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const posts = byDay[d] || []
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPicked(d)}
                  aria-pressed={d === day}
                  aria-label={`${fromISODate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}, ${posts.length} post${posts.length === 1 ? '' : 's'}`}
                  className={clsx(
                    'flex min-h-[96px] min-w-0 flex-col border-b border-r border-line p-1.5 text-left transition hover:bg-hover/60',
                    !d.startsWith(month) && 'bg-page/30 text-muted',
                    d === day && 'bg-hover/60 ring-2 ring-inset ring-brand',
                  )}
                >
                  <span className={clsx('mb-1 w-fit rounded px-1 text-xs font-semibold', d === today && 'bg-brand text-on-brand')}>{Number(d.slice(8))}</span>
                  <span className="block w-full space-y-1">
                    {posts.map((p) => (
                      <span key={p.id} title={p.title} className="block truncate rounded px-1.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: colorOf(p, '#f58220') }}>{p.title}</span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <DayOverview day={day} posts={byDay[day] || []} words={words} />
    </div>
  )
}

const views = [
  { id: 'list', label: 'List', icon: List, component: ListView },
  { id: 'gallery', label: 'Gallery', icon: Images, component: GalleryView },
  { id: 'table', label: 'Table', icon: Table2, component: TableView },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, component: CalendarView },
]

const wording = {
  Published: { on: 'published on', emptyDay: 'Nothing was published on this day.', empty: 'Nothing has been published yet.' },
  Scheduled: { on: 'scheduled for', emptyDay: 'Nothing is scheduled for this day.', empty: 'Nothing is scheduled right now.' },
  Draft: { on: 'in draft for', emptyDay: 'No drafts on this day.', empty: 'There are no drafts right now.' },
}

// Every post with one status, whoever made it. Published has the latest month at
// the top; Scheduled and Draft start with what comes first. The bar on top (search,
// dates, platform) applies to every view.
//   server     posts from the server (hooks/useServerPosts.js)
//   orderKey   where the order of the view buttons is saved
//   editPages  where a draft or scheduled post from each source is opened, e.g. { poster: '/ai/poster' }
export default function PostList({ status, server, orderKey, editPages = {} }) {
  const published = status === 'Published'
  const words = wording[status]
  const key = `posts.${status}`
  const company = useCompanyStore((s) => s.company)
  const planner = useCompanyPosts()
  const [removing, setRemoving] = useState(null) // post whose "Remove" box is open
  const [view, setView] = usePageState('posts.view', 'list', (v) => views.some((x) => x.id === v))
  const [query, setQuery] = usePageState(`${key}.search`, '', (v) => typeof v === 'string')
  const [channel, setChannel] = usePageState(`${key}.channel`, 'all', (v) => v === 'all' || channels.some((c) => c.id === v))
  const isDay = (v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v)
  const [from, setFrom] = usePageState(`${key}.from`, '', isDay)
  const [to, setTo] = usePageState(`${key}.to`, '', isDay)

  const all = useMemo(() => {
    // Sent with "Post now": shown as the live post, not as the planned one too
    const sent = plannedGone({ posts: server.posts, removedPlanned: server.removedPlanned })
    return postsWith(status, planner.filter((p) => !sent.has(plannedKey(p))), server.posts, company).map((p) => (published || p.to ? p : { ...p, to: editPages[p.source] && `${editPages[p.source]}?post=${p.serverId}` }))
  }, [status, published, planner, server.posts, server.removedPlanned, company, editPages])
  const items = filterPosts(all, { query, channel, from, to, themeName: (id) => themeById[id]?.name })
  const View = views.find((v) => v.id === view).component
  const empty = 'rounded-2xl border border-line bg-card px-5 py-8 text-center text-sm text-muted'
  const lastDay = published ? todayISO() : undefined
  const platforms = [{ id: 'all', name: 'All platforms' }, ...channels]

  return (
    <div className="space-y-4 pt-2">
      <section aria-label="Find posts" className="space-y-3 rounded-2xl border border-line bg-card p-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex w-full items-center gap-2 rounded-ui border border-line bg-page px-3 py-2.5 sm:w-auto sm:min-w-48 sm:flex-1">
            <Search size={14} className="shrink-0 text-muted" />
            <input type="search" aria-label="Search posts" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search posts…" className="w-full min-w-0 bg-transparent text-sm outline-none" />
          </label>
          <div className="min-w-0 flex-1 sm:w-48 sm:flex-none"><DatePicker label="Start date" placeholder="Any date" value={from} max={to || lastDay} onChange={setFrom} /></div>
          <div className="min-w-0 flex-1 sm:w-48 sm:flex-none"><DatePicker label="End date" placeholder="Any date" value={to} min={from || undefined} max={lastDay} onChange={setTo} /></div>
          {(from || to) && <button type="button" onClick={() => { setFrom(''); setTo('') }} className="py-3 text-xs font-bold text-brand hover:underline">Clear dates</button>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div role="radiogroup" aria-label="Platform" className="flex flex-wrap gap-1">
            {platforms.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={channel === c.id}
                onClick={() => setChannel(c.id)}
                className={clsx('flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition', channel === c.id ? 'bg-hover text-text' : 'text-muted hover:text-text')}
              >
                {c.id === 'all' ? <LayoutGrid size={16} /> : <BrandLogo id={c.id} size={16} />}
                {c.name}
              </button>
            ))}
          </div>
          <ViewSwitcher views={views} value={view} onChange={setView} orderKey={orderKey} showLabels="sm" />
        </div>
      </section>

      <div className="anim-tab space-y-3">
        {server.error && <p role="alert" className="text-sm font-semibold text-danger">Some posts could not be loaded. {server.error}</p>}
        {status === 'Draft' && server.hiddenDrafts > 0 && (
          <p className="flex items-center gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
            <Lock size={15} className="shrink-0" />
            <span><b className="text-text">{server.hiddenDrafts} private draft{server.hiddenDrafts === 1 ? '' : 's'}</b> by other people, across all companies. You can read them once they are sent for approval.</span>
          </p>
        )}
        {/* Waits for the server's posts, so rows never jump when they join the planner's */}
        {server.loading ? (
          <p role="status" className={empty}>Loading posts…</p>
        ) : items.length > 0 ? (
          <AskRemove value={setRemoving}><View key={`${company}|${from}|${to}`} items={items} latestFirst={published} words={words} saveAs={`${key}.day.${company}|${from}|${to}`} /></AskRemove>
        ) : all.length > 0 ? (
          <p className={empty}>No posts match your search, dates or platform.</p>
        ) : (
          !server.error && <p className={empty}>{words.empty}</p>
        )}
      </div>
      {removing && <RemovePostDialog post={removing} onRemoved={server.removed} onClose={() => setRemoving(null)} />}
    </div>
  )
}

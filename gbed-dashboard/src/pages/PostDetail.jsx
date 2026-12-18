import clsx from 'clsx'
import { ArrowLeft, Bookmark, CalendarClock, ChevronLeft, ChevronRight, Clock, Eye, Heart, MessageCircle, MousePointerClick, Percent, Share2, Sparkles, Timer, Users, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import ApprovalPanel from '../components/posts/ApprovalPanel'
import PostCover from '../components/posts/PostCover'
import PostNowDialog, { LivePanel } from '../components/posts/PostNowDialog'
import Breadcrumbs from '../components/ui/Breadcrumbs'
import Sparkline from '../components/charts/Sparkline'
import { Card, CardHeader } from '../components/ui/Card'
import { ChannelChip, StatusBadge } from '../components/ui/Chip'
import SampleNote from '../components/ui/SampleNote'
import { DEMO } from '../config/demo'
import { metricLabel } from '../config/socialApis'
import { themeById } from '../data/planner'
import useCompanyPosts from '../hooks/useCompanyPosts'
import useServerPosts from '../hooks/useServerPosts'
import { enrich, fmt, isWaiting, pctText, slugFor, sortForStatus, statusBySlug, statusLabel } from '../services/postInsights'
import { plannedGone } from '../services/postList'
import { plannedKey } from '../services/postNow'
import { useAuthStore } from '../store/authStore'
import { dayLabel } from '../utils/date'

// Every number has its own icon and colour, the same in the tiles and the table,
// so it is recognised without reading the label
const looks = {
  views: [Eye, 'bg-warn', 'text-warn', 'bg-warn/10 border-warn/30'],
  engagements: [Sparkles, 'bg-info', 'text-info', 'bg-info/10 border-info/30'],
  rate: [Percent, 'bg-good', 'text-good', 'bg-good/10 border-good/30'],
  clicks: [MousePointerClick, 'bg-brand', 'text-brand', 'bg-brand/10 border-brand/30'],
  likes: [Heart, 'bg-[#d6336c]', 'text-[#d6336c]'],
  comments: [MessageCircle, 'bg-[#1971c2]', 'text-[#1971c2]'],
  shares: [Share2, 'bg-[#0c8577]', 'text-[#0c8577]'],
  saves: [Bookmark, 'bg-[#7048c6]', 'text-[#7048c6]'],
  reach: [Users],
  watch: [Timer],
}

// The four headline numbers
function BigTile({ look, label, value, sub }) {
  const [Icon, solid, text, soft] = looks[look]
  return (
    <div className={clsx('rounded-2xl border p-4', soft)}>
      <div className="flex items-center gap-2.5">
        <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-xl text-white', solid)}><Icon size={19} strokeWidth={2.4} aria-hidden /></span>
        <p className="text-sm font-bold leading-tight">{label}</p>
      </div>
      <p className={clsx('mt-3 break-words text-4xl font-extrabold leading-none tracking-tight tabular-nums', value === '—' ? 'text-muted' : text)}>{value}</p>
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </div>
  )
}

// One kind of engagement; the bar is its part of all engagements
function PartTile({ look, label, count, total, sub }) {
  const [Icon, solid, text] = looks[look]
  const part = count && total ? Math.round((count / total) * 100) : 0
  return (
    <div className="rounded-2xl border border-line bg-page p-4">
      <div className="flex items-center gap-3">
        <Icon size={26} strokeWidth={2.4} className={clsx('shrink-0', count == null ? 'text-muted/50' : text)} aria-hidden />
        <p className={clsx('text-3xl font-extrabold leading-none tabular-nums', count == null && 'text-muted')}>{fmt(count)}</p>
      </div>
      <p className="mt-2 flex justify-between gap-2 text-sm"><span className="font-bold">{label}</span>{count != null && <span className="text-muted">{part}%</span>}</p>
      {count != null && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-hover"><span className={clsx('block h-full rounded-full', solid)} style={{ width: `${part}%` }} /></span>}
      {sub && <p className="mt-1.5 text-xs text-muted">{sub}</p>}
    </div>
  )
}

// "LinkedIn, Facebook only" when not every channel of the post gives a number
const onlyFrom = (list, total) => (list.length && list.length < total ? `${list.join(', ')} only` : undefined)

function Engagement({ eng }) {
  const cols = [['Views', 'views'], ['Reach', 'reach'], ['Likes', 'likes'], ['Comments', 'comments'], ['Shares', 'shares'], ['Saves', 'saves'], ['Clicks', 'clicks']]
  if (eng.watch != null) cols.push(['Watch time', 'watch'])
  const n = eng.channels.length
  // Platform names that differ from ours, e.g. LinkedIn "Impressions"
  const renamed = eng.channels.flatMap((c) => cols
    .map(([h, k]) => [h, metricLabel(c.channel, k)])
    .filter(([h, own]) => own && own !== h && h !== 'Watch time')
    .map(([h, own]) => `${c.name} ${h.toLowerCase()} = ${own.toLowerCase()}`))
  const cell = (c, k) => {
    if (c[k] == null) return <span className="text-muted" title={`${c.name}'s API doesn't give this`}>—</span>
    return k === 'watch' ? `${fmt(Math.round(c[k] / 60))} h` : fmt(c[k])
  }
  return (
    <>
      <Card>
        <CardHeader title="Engagement overview" note={`${n} channel${n === 1 ? '' : 's'}, totals since posting`} />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <BigTile look="views" label="Views" value={fmt(eng.views)} sub="all channels added up" />
          <BigTile look="engagements" label="Engagements" value={fmt(eng.interactions)} sub="everything in the row below" />
          <BigTile look="rate" label="Engagement rate" value={pctText(eng.rate)} sub="engagements per 100 views" />
          <BigTile look="clicks" label="Clicks" value={fmt(eng.clicks)} sub={eng.clicks == null ? 'not given for these channels' : onlyFrom(eng.from.clicks, n)} />
          <PartTile look="likes" label="Likes" count={eng.likes} total={eng.interactions} />
          <PartTile look="comments" label="Comments" count={eng.comments} total={eng.interactions} />
          <PartTile look="shares" label="Shares" count={eng.shares} total={eng.interactions} />
          <PartTile look="saves" label="Saves" count={eng.saves} total={eng.interactions} sub={eng.saves == null ? 'not given for these channels' : onlyFrom(eng.from.saves, n)} />
        </div>
        <div className="mt-5">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold">Engagements in the first 7 days</span>
            {eng.daily.length > 1 && <span className="text-muted">{Math.round((eng.daily[0] / Math.max(1, eng.daily.reduce((a, b) => a + b, 0))) * 100)}% on day 1</span>}
          </div>
          {eng.daily.length > 1 ? (
            <>
              <Sparkline data={eng.daily} tone="good" height={70} />
              <div className="flex justify-between font-mono text-[10px] text-muted">
                {eng.daily.map((_, i) => <span key={i}>Day {i + 1}</span>)}
              </div>
            </>
          ) : (
            <p className="rounded-ui bg-hover/60 px-3 py-4 text-center text-xs text-muted">
              {eng.pending ? 'Posted today. Platforms report a full day once it’s over, so the first numbers arrive tomorrow.' : 'The day-by-day chart appears after the second day.'}
            </p>
          )}
          <p className="mt-2 text-[11px] text-muted">Platforms give a post’s running total, so our system saves it once a day to draw this.</p>
        </div>
      </Card>

      <Card>
        <CardHeader title="By channel" note={`Best: ${eng.best.name} at ${pctText(eng.best.rate)}`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 text-left font-normal">Channel</th>
                {cols.map(([h, k]) => {
                  const [Icon, , text] = looks[k]
                  return <th key={h} className="py-2 text-right font-normal"><span className="inline-flex items-center gap-1.5"><Icon size={15} strokeWidth={2.4} className={text} aria-hidden />{h}</span></th>
                })}
                <th className="py-2 text-right font-normal"><span className="inline-flex items-center gap-1.5"><Percent size={15} strokeWidth={2.4} className="text-good" aria-hidden />Rate</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {eng.channels.map((c) => (
                <tr key={c.channel}>
                  <td className="py-2.5"><ChannelChip id={c.channel} showName /></td>
                  {cols.map(([h, k]) => <td key={h} className="py-3 text-right text-base font-bold tabular-nums">{cell(c, k)}</td>)}
                  <td className={clsx('py-3 text-right text-base font-extrabold tabular-nums', c === eng.best ? 'text-good' : '')}>{pctText(c.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-muted">
          “—” means that platform’s API doesn’t give the number.{renamed.length > 0 && ` Names on the platforms: ${[...new Set(renamed)].join(' · ')}.`}
        </p>
      </Card>
    </>
  )
}

// Panel for posts that are not live yet. `onPostNow`: given to admins on scheduled posts
function StatusPanel({ post, onPostNow }) {
  const planner = `/planner?status=${encodeURIComponent(post.status)}`
  const rows = {
    Scheduled: [[CalendarClock, post.timing, `${dayLabel(post.date)} at ${post.time}, posted automatically`]],
    Draft: [[Clock, post.timing, isWaiting(post) ? 'It is scheduled once the approver says yes' : 'Finish it, then send it for approval']],
  }[post.status] || []
  return (
    <Card>
      <CardHeader title="Status" />
      <ul className="space-y-3">
        {rows.map(([Icon, title, sub]) => (
          <li key={title} className="flex items-start gap-3">
            <Icon size={18} className="mt-0.5 shrink-0 text-brand" />
            <span><span className="block text-sm font-bold">{title}</span><span className="text-xs text-muted">{sub}</span></span>
          </li>
        ))}
      </ul>
      {onPostNow && (
        <button type="button" onClick={onPostNow} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand transition hover:bg-brand-hover">
          <Zap size={16} /> Post now
        </button>
      )}
      <p className="mt-4 text-xs text-muted">Engagement numbers appear here once the post is published.</p>
      <Link to={planner} className="mt-3 inline-block text-sm font-bold text-brand hover:underline">Open in Planner →</Link>
    </Card>
  )
}

// One post: preview, status, engagement, and previous / next within the same list.
export default function PostDetail() {
  const { status: slug, postId } = useParams()
  const def = statusBySlug[slug]
  const all = useCompanyPosts()
  const navigate = useNavigate()
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin')
  const [postingId, setPostingId] = useState(null) // post whose "Post now" box is open

  const { posts: serverPosts, removedPlanned } = useServerPosts()

  // The same posts as the list, so Previous / Next never open one that isn't on it
  const list = useMemo(() => {
    if (!def) return []
    const gone = plannedGone({ posts: serverPosts, removedPlanned })
    return sortForStatus(all.filter((p) => p.status === def.status && (String(p.id) === postId || !gone.has(plannedKey(p)))), def.status)
  }, [all, def, serverPosts, removedPlanned, postId])
  const index = list.findIndex((p) => String(p.id) === postId)
  const post = index >= 0 ? enrich(list[index]) : null
  const prev = list[index - 1]
  const next = list[index + 1]
  const back = `/posts/${slug}`

  // ← and → keys move between posts, Esc goes back to the list
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return // browser shortcuts, e.g. Cmd + ← for Back
      if (e.key === 'Escape' && document.querySelector('[aria-expanded="true"]')) return // closes the open menu
      if (e.target?.closest?.('input, textarea, select') || document.querySelector('[role="dialog"]')) return
      if (e.key === 'ArrowLeft' && prev) navigate(`${back}/${prev.id}`)
      if (e.key === 'ArrowRight' && next) navigate(`${back}/${next.id}`)
      if (e.key === 'Escape') navigate(back)
    }
    // Capture: runs before an open dialog closes itself on Esc
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [prev, next, back, navigate])

  // The post changed status (approved, sent back...): follow it to its new list
  const moved = !post && all.find((p) => String(p.id) === postId)
  if (moved) return <Navigate to={`/posts/${slugFor(moved.status)}/${moved.id}`} replace />
  // Already on the way to another page (a notification about another company's post)
  if (!post && !window.location.pathname.endsWith(`/${postId}`)) return null
  // Unknown post (e.g. company switched): go back to the list
  if (!def || !post) return <Navigate to={def ? back : '/'} replace />
  const showApproval = post.status === 'Draft' || post.decision
  const live = post.decision?.live // sent with "Post now"
  const theme = themeById[post.theme]
  const navBtn = 'flex items-center gap-1.5 rounded-ui border border-line px-3 py-2 text-sm font-semibold transition hover:border-brand'

  return (
    <div className="space-y-5 px-4 pb-10 pt-6 md:px-8">
      <Breadcrumbs trail={[['Dashboard', '/'], ['Content calendar', '/posts'], [def.status, back], [post.title, null]]} />

      {/* Navigation bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Link to={back} className={navBtn}><ArrowLeft size={15} /> All {def.status.toLowerCase()} posts</Link>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted">{index + 1} of {list.length}</span>
          {prev ? (
            <Link to={`${back}/${prev.id}`} title={prev.title} className={navBtn}><ChevronLeft size={15} /> Previous</Link>
          ) : (
            <span className={clsx(navBtn, 'pointer-events-none opacity-40')}><ChevronLeft size={15} /> Previous</span>
          )}
          {next ? (
            <Link to={`${back}/${next.id}`} title={next.title} className={navBtn}>Next <ChevronRight size={15} /></Link>
          ) : (
            <span className={clsx(navBtn, 'pointer-events-none opacity-40')}>Next <ChevronRight size={15} /></span>
          )}
        </div>
      </div>

      <header>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[1.75rem] font-extrabold tracking-tight">{post.title}</h1>
          <StatusBadge status={statusLabel(post)} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span>{dayLabel(post.date)} · {post.time}</span>
          {theme && <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: theme.color }} />{theme.name}</span>}
          <span>{post.timing}</span>
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* Preview of the post */}
        <Card className="h-fit overflow-hidden p-0">
          <PostCover post={post} className="aspect-square" big />
          <div className="space-y-3 p-5">
            <p className="whitespace-pre-line text-sm leading-relaxed">{live?.text || post.caption}</p>
            <div className="flex flex-wrap gap-1.5">{post.channels.map((c) => <ChannelChip key={c} id={c} showName />)}</div>
            <p className="text-[11px] text-muted">{live ? 'The text is what was posted. The picture is a placeholder and was not sent.' : 'Picture and caption are placeholders until posts store their real image and text.'}</p>
          </div>
        </Card>

        <div className="space-y-5">
          {showApproval && <ApprovalPanel key={post.id} post={post} />}
          {live ? <LivePanel live={live} /> : post.eng ? <Engagement eng={post.eng} /> : (
            <StatusPanel post={post} onPostNow={isAdmin && post.status === 'Scheduled' ? () => setPostingId(post.id) : undefined} />
          )}
          {DEMO && post.eng && !live && <SampleNote>Sample numbers, limited to what each platform’s API really gives. They fill in with real data once the accounts are connected.</SampleNote>}
          <p className="text-xs text-muted">Tip: use the ← and → keys to move between posts, and Esc to go back to the list.</p>
        </div>
      </div>
      {postingId === post.id && post.status === 'Scheduled' && <PostNowDialog post={post} onClose={() => setPostingId(null)} />}
    </div>
  )
}

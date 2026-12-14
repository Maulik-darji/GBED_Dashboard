import clsx from 'clsx'
import { ArrowLeft, CalendarClock, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import ApprovalPanel from '../components/posts/ApprovalPanel'
import PostCover from '../components/posts/PostCover'
import Breadcrumbs from '../components/ui/Breadcrumbs'
import Sparkline from '../components/charts/Sparkline'
import { Card, CardHeader } from '../components/ui/Card'
import { ChannelChip, StatusBadge } from '../components/ui/Chip'
import SampleNote from '../components/ui/SampleNote'
import { metricLabel } from '../config/socialApis'
import { themeById } from '../data/planner'
import useCompanyPosts from '../hooks/useCompanyPosts'
import { enrich, fmt, isWaiting, pctText, slugFor, sortForStatus, statusBySlug, statusLabel } from '../services/postInsights'
import { dayLabel } from '../utils/date'

function Tile({ label, value, tone, sub }) {
  return (
    <div className="rounded-ui border border-line bg-page px-3 py-2.5">
      <p className={clsx('text-xl font-extrabold', tone)}>{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-muted/80">{sub}</p>}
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
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Tile label="Views" value={fmt(eng.views)} sub="all channels added up" />
          <Tile label="Engagements" value={fmt(eng.interactions)} sub="likes, comments, shares, saves" />
          <Tile label="Engagement rate" value={pctText(eng.rate)} tone="text-good" sub="engagements per 100 views" />
          <Tile label="Clicks" value={fmt(eng.clicks)} sub={eng.clicks == null ? 'not given for these channels' : onlyFrom(eng.from.clicks, n)} />
          <Tile label="Likes" value={fmt(eng.likes)} />
          <Tile label="Comments" value={fmt(eng.comments)} />
          <Tile label="Shares" value={fmt(eng.shares)} />
          <Tile label="Saves" value={fmt(eng.saves)} sub={eng.saves == null ? 'not given for these channels' : onlyFrom(eng.from.saves, n)} />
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
          <table className="w-full min-w-[620px] text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 text-left font-normal">Channel</th>
                {cols.map(([h]) => <th key={h} className="py-2 text-right font-normal">{h}</th>)}
                <th className="py-2 text-right font-normal">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {eng.channels.map((c) => (
                <tr key={c.channel}>
                  <td className="py-2.5"><ChannelChip id={c.channel} showName /></td>
                  {cols.map(([h, k]) => <td key={h} className="py-2.5 text-right">{cell(c, k)}</td>)}
                  <td className={clsx('py-2.5 text-right font-bold', c === eng.best ? 'text-good' : '')}>{pctText(c.rate)}</td>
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

// Panel for posts that are not live yet
function StatusPanel({ post }) {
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

  const list = useMemo(() => (def ? sortForStatus(all.filter((p) => p.status === def.status), def.status) : []), [all, def])
  const index = list.findIndex((p) => String(p.id) === postId)
  const post = index >= 0 ? enrich(list[index]) : null
  const prev = list[index - 1]
  const next = list[index + 1]
  const back = `/posts/${slug}`

  // ← and → keys move between posts, Esc goes back to the list
  useEffect(() => {
    const onKey = (e) => {
      if (e.target?.closest?.('input, textarea, select')) return
      if (e.key === 'ArrowLeft' && prev) navigate(`${back}/${prev.id}`)
      if (e.key === 'ArrowRight' && next) navigate(`${back}/${next.id}`)
      if (e.key === 'Escape') navigate(back)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next, back, navigate])

  // The post changed status (approved, sent back...): follow it to its new list
  const moved = !post && all.find((p) => String(p.id) === postId)
  if (moved) return <Navigate to={`/posts/${slugFor(moved.status)}/${moved.id}`} replace />
  // Unknown post (e.g. company switched): go back to the list
  if (!def || !post) return <Navigate to={def ? back : '/'} replace />
  const showApproval = post.status === 'Draft' || post.decision
  const theme = themeById[post.theme]
  const navBtn = 'flex items-center gap-1.5 rounded-ui border border-line px-3 py-2 text-sm font-semibold transition hover:border-brand'

  return (
    <div className="space-y-5 px-8 pb-10 pt-6">
      <Breadcrumbs trail={[['Dashboard', '/'], ['Posts', '/posts'], [`${def.status} posts`, back], [post.title, null]]} />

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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
        {/* Preview of the post */}
        <Card className="h-fit overflow-hidden p-0">
          <PostCover post={post} className="aspect-square" big />
          <div className="space-y-3 p-5">
            <p className="text-sm leading-relaxed">{post.caption}</p>
            <div className="flex flex-wrap gap-1.5">{post.channels.map((c) => <ChannelChip key={c} id={c} showName />)}</div>
            <p className="text-[11px] text-muted">Picture and caption are placeholders until posts store their real image and text.</p>
          </div>
        </Card>

        <div className="space-y-5">
          {showApproval && <ApprovalPanel post={post} />}
          {post.eng ? <Engagement eng={post.eng} /> : <StatusPanel post={post} />}
          {post.eng && <SampleNote>Sample numbers, limited to what each platform’s API really gives. They fill in with real data once the accounts are connected.</SampleNote>}
          <p className="text-xs text-muted">Tip: use the ← and → keys to move between posts, and Esc to go back to the list.</p>
        </div>
      </div>
    </div>
  )
}

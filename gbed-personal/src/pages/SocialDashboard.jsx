import clsx from 'clsx'
import { ArrowLeft, ArrowRight, CalendarClock, ClipboardCheck, Eye, FilePen, Heart, Info, Percent, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import TrendChart from '../components/charts/TrendChart'
import { Change, KpiTile, Segmented, SectionTitle } from '../components/dashboard/DashboardBits'
import KpiInsights from '../components/dashboard/KpiInsights'
import PeriodPicker from '../components/dashboard/PeriodPicker'
import ApiCosts from '../components/dashboard/ApiCosts'
import DataSources from '../components/dashboard/DataSources'
import PostCover from '../components/posts/PostCover'
import BrandLogo from '../components/ui/BrandLogo'
import { Card } from '../components/ui/Card'
import { companyById, groupCompanies } from '../config/companies'
import { channelById } from '../config/platforms'
import { apiInfo, xMonthlyCost } from '../config/socialApis'
import { useApprovalQueue } from '../hooks/useApprovals'
import { useAllPosts } from '../hooks/useCompanyPosts'
import { fmt, isWaiting, pctText, slugFor } from '../services/postInsights'
import { periodFor, periodOptions } from '../services/periods'
import { change, dataThrough, socialOverview } from '../services/socialAnalytics'
import { useCompanyStore } from '../store/companyStore'
import { dayLabel, fromISODate, todayISO } from '../utils/date'
import usePageState from '../hooks/usePageState'

const PERIOD_KEY = 'gbed-personal-dashboard-period'
const groupIds = groupCompanies.map((c) => c.id)
// Older versions saved a company/group choice and a 7/28/90-day choice here
localStorage.removeItem('gbed-personal-dashboard-scope')
localStorage.removeItem('gbed-personal-dashboard-days')

// The week, month or year picked last time; this month if none, or if it has no data any more
function savedPeriod() {
  try {
    const { kind, key } = JSON.parse(localStorage.getItem(PERIOD_KEY))
    if (periodOptions(kind).some((o) => o.value === key)) return { kind, key }
    // Weeks end on another day every morning: keep "Week", on the newest one
    if (kind === 'week') return { kind, key: periodOptions('week')[0].value }
  } catch { /* nothing saved yet */ }
  return { kind: 'month', key: periodOptions('month')[0].value }
}
const trendMetrics = [
  { value: 'views', label: 'Views', tone: 'brand', note: 'Times our posts were seen' },
  { value: 'engagements', label: 'Engagements', tone: 'good', note: 'Likes, comments, shares and saves' },
  { value: 'followers', label: 'New followers', tone: 'info', note: 'Followers gained minus those who left' },
]
// Whole-number percentages that add up to exactly 100 (largest remainder)
function shares(values) {
  const total = values.reduce((a, b) => a + b, 0)
  if (!total) return values.map(() => 0) // nothing to split (no data yet)
  const raw = values.map((v) => (v / total) * 100)
  const out = raw.map(Math.floor)
  const order = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0])
  const missing = 100 - out.reduce((a, b) => a + b, 0)
  for (let k = 0; k < missing; k++) out[order[k % order.length][1]] += 1
  return out
}
const full = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-IN'))
const longDate = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function CompanyBadge({ id, className }) {
  const c = companyById[id]
  return <span className={clsx('flex h-6 min-w-9 shrink-0 items-center justify-center rounded-md bg-hover px-1.5 font-mono text-[9px] font-bold', className)}>{c?.short}</span>
}

// Publishing, for the whole group: what went out, what's coming, and the few
// things someone should act on (our own data, not the platforms' APIs).
function Publishing({ posts, published, publishedPrev, periodLabel, openCompanyPosts }) {
  const today = todayISO()
  const queue = useApprovalQueue()
  const scheduled = posts.filter((p) => p.status === 'Scheduled' && p.date >= today)
  const upcomingDrafts = posts.filter((p) => p.status === 'Draft' && p.date >= today)
  const waiting = upcomingDrafts.filter(isWaiting)
  const notSent = upcomingDrafts.filter((p) => !isWaiting(p))
  const next = [...scheduled].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
  const notSentBy = Object.entries(notSent.reduce((m, p) => ({ ...m, [p.company]: (m[p.company] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])

  const stat = 'rounded-xl border border-line bg-page/50 px-4 py-3'
  const row = 'flex items-center gap-3 px-1 py-3'
  return (
    <Card className="flex flex-col">
      <SectionTitle
        title="Publishing"
        sub="All companies · what went out, what’s next, what needs you"
        action={<Link to="/posts" className="flex items-center gap-1 text-xs font-bold text-brand hover:underline">Content calendar <ArrowRight size={13} /></Link>}
      />

      <div className="grid grid-cols-3 gap-3">
        <div className={stat}>
          <p className="text-xs font-semibold text-muted">Published</p>
          <p className="mt-1 text-2xl font-extrabold">{published}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-muted">{periodLabel} <Change value={change(published, publishedPrev)} /></p>
        </div>
        <div className={stat}>
          <p className="text-xs font-semibold text-muted">Scheduled</p>
          <p className="mt-1 text-2xl font-extrabold text-info">{scheduled.length}</p>
          <p className="mt-1 text-[11px] text-muted">approved, going out</p>
        </div>
        <div className={stat}>
          <p className="text-xs font-semibold text-muted">In draft</p>
          <p className="mt-1 text-2xl font-extrabold text-warn">{upcomingDrafts.length}</p>
          <p className="mt-1 text-[11px] text-muted">{waiting.length} sent for approval</p>
        </div>
      </div>

      <p className="mb-1 mt-5 font-mono text-[10px] uppercase tracking-wider text-muted">Needs attention</p>
      <ul className="divide-y divide-line">
        <li>
          <Link to="/approvals" className={clsx(row, 'group')}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warn/12 text-warn"><ClipboardCheck size={17} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{queue.length ? `${queue.length} post${queue.length === 1 ? '' : 's'} waiting for your approval` : 'No posts waiting for you'}</span>
              <span className="block text-xs text-muted">{queue.length ? 'Approve or ask for changes' : 'New requests show up here'}</span>
            </span>
            <ArrowRight size={15} className="text-muted transition group-hover:text-brand" />
          </Link>
        </li>
        <li className={row}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><FilePen size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{notSent.length ? `${notSent.length} draft${notSent.length === 1 ? '' : 's'} not sent for approval` : 'Every draft is sent for approval'}</span>
            {notSent.length > 0 ? (
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                {notSentBy.slice(0, 3).map(([c, n]) => (
                  <button key={c} type="button" onClick={() => openCompanyPosts(c, 'draft')} className="font-semibold text-brand hover:underline">{companyById[c].brand} · {n}</button>
                ))}
                {notSentBy.length > 3 && <span className="text-muted">+{notSentBy.length - 3} more</span>}
              </span>
            ) : <span className="block text-xs text-muted">Nothing left to write</span>}
          </span>
        </li>
        <li>
          <button type="button" disabled={!next} onClick={() => next && openCompanyPosts(next.company, 'scheduled', next.id)} className={clsx(row, 'group w-full text-left')}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info/12 text-info"><CalendarClock size={17} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{next ? next.title : 'Nothing scheduled'}</span>
              <span className="block text-xs text-muted">{next ? `Next post · ${dayLabel(next.date)} at ${next.time} · ${companyById[next.company].name}` : 'Plan posts in the Planner'}</span>
            </span>
            {next && <ArrowRight size={15} className="text-muted transition group-hover:text-brand" />}
          </button>
        </li>
      </ul>
    </Card>
  )
}

// One row per platform
function PlatformTable({ rows, periodLabel }) {
  const th = 'px-3 py-2.5 text-right font-normal'
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
          <tr>
            <th className="py-2.5 pr-3 text-left font-normal">Platform</th>
            <th className={th}>Followers</th>
            <th className={th}>New followers</th>
            <th className={th}>Views</th>
            <th className={th}>Engagements</th>
            <th className={th}>Eng. rate</th>
            <th className={th}>Clicks</th>
            <th className={th}>Posts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => {
            const extra = r.watch != null ? `${full(r.watch / 60)} watch hours` : null
            return (
              <tr key={r.id}>
                <td className="py-3 pr-3">
                  <span className="flex items-center gap-2.5">
                    <BrandLogo id={r.id} size={20} />
                    <span>
                      <span className="block font-semibold">{channelById[r.id].name}</span>
                      {extra && <span className="block text-[11px] text-muted">{extra}</span>}
                    </span>
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-semibold">{full(r.followers)}</td>
                <td className="px-3 py-3 text-right text-good">+{full(r.net)}</td>
                <td className="px-3 py-3 text-right">
                  <span className="block font-semibold">{fmt(r.views)}</span>
                  <span className="text-[11px]"><Change value={change(r.views, r.prev.views)} /></span>
                </td>
                <td className="px-3 py-3 text-right">{fmt(r.engagements)}</td>
                <td className="px-3 py-3 text-right font-semibold">{pctText(r.rate)}</td>
                <td className="px-3 py-3 text-right" title={r.clicks == null ? `${channelById[r.id].name}'s API doesn't give clicks` : undefined}>
                  {r.clicks == null ? <span className="text-muted">—</span> : fmt(r.clicks)}
                </td>
                <td className="px-3 py-3 text-right">{r.published}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] text-muted">
        LinkedIn calls views “impressions”. “—” means that platform’s API doesn’t give the number. “Posts” counts a post once on every platform it went to. Totals for {periodLabel}.
      </p>
    </div>
  )
}

// One row per company; a click opens that company's published posts
function CompanyTable({ rows, onOpen }) {
  const max = Math.max(...rows.map((r) => r.views), 1)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-muted">
          <tr>
            <th className="py-2.5 pr-3 text-left font-normal">Company</th>
            <th className="px-3 py-2.5 text-left font-normal">On</th>
            <th className="px-3 py-2.5 text-right font-normal">Followers</th>
            <th className="w-[22%] px-3 py-2.5 text-left font-normal">Views</th>
            <th className="px-3 py-2.5 text-right font-normal">Eng. rate</th>
            <th className="px-3 py-2.5 text-right font-normal">Posts</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id} onClick={() => onOpen(r.id)} className="cursor-pointer transition hover:bg-hover/50">
              <td className="py-3 pr-3">
                <span className="flex items-center gap-2.5 font-semibold">
                  <CompanyBadge id={r.id} className={r.id === 'pil' ? 'bg-brand/15 text-brand' : ''} />
                  {companyById[r.id].name}
                </span>
              </td>
              <td className="px-3 py-3">
                <span className="flex gap-1">{r.channels.map((c) => <BrandLogo key={c} id={c} size={15} />)}</span>
              </td>
              <td className="px-3 py-3 text-right">{full(r.followers)}</td>
              <td className="px-3 py-3">
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover"><span className="block h-full rounded-full bg-brand" style={{ width: `${(r.views / max) * 100}%` }} /></span>
                  <span className="w-12 text-right font-semibold">{fmt(r.views)}</span>
                </span>
              </td>
              <td className="px-3 py-3 text-right">{pctText(r.rate)}</td>
              <td className="px-3 py-3 text-right">{r.published}</td>
              <td className="py-3 text-right text-muted"><ArrowRight size={15} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Best posts in the period, with the real per-post numbers
// Rows are one fixed height, and the list keeps room for `rows` posts, so it is
// the same size whichever period is picked
const POST_ROW = 73 // px: 48px cover + padding + divider
function TopPosts({ posts, onOpen, rows = 5 }) {
  if (!posts.length) return <p className="flex items-center justify-center text-sm text-muted" style={{ minHeight: rows * POST_ROW }}>No posts published in this period.</p>
  return (
    <ol className="divide-y divide-line" style={{ minHeight: rows * POST_ROW }}>
      {posts.map((p, i) => (
        <li key={p.id}>
          <button type="button" onClick={() => onOpen(p)} className="flex w-full items-center gap-4 py-3 text-left transition hover:bg-hover/40">
            <span className="w-4 text-center text-sm font-bold text-muted">{i + 1}</span>
            <span className="w-16 shrink-0 overflow-hidden rounded-lg"><PostCover post={p} className="aspect-[4/3] [&_p]:hidden" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{p.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                {p.channels.map((c) => <BrandLogo key={c} id={c} size={13} />)}
                <span className="truncate" title={companyById[p.company].name}>{dayLabel(p.date)} · {companyById[p.company].brand}</span>
              </span>
            </span>
            <span className="hidden w-16 shrink-0 text-right tabular-nums sm:block">
              <span className="block text-sm font-semibold">{fmt(p.eng.views)}</span>
              <span className="text-[11px] text-muted">views</span>
            </span>
            <span className="w-20 shrink-0 text-right tabular-nums">
              <span className="block text-sm font-semibold">{fmt(p.eng.interactions)}</span>
              <span className="text-[11px] text-muted">engagements</span>
            </span>
            <span className="w-14 shrink-0 text-right tabular-nums">
              <span className="block text-sm font-bold text-good">{pctText(p.eng.rate)}</span>
              <span className="text-[11px] text-muted">rate</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

// Social media dashboard for the whole Patel group (every company together).
// Shows only numbers the platforms' official APIs give (see config/socialApis.js).
export default function SocialDashboard() {
  const allPosts = useAllPosts()
  const setCompany = useCompanyStore((s) => s.setCompany)
  const navigate = useNavigate()
  const [picked, setPicked] = useState(savedPeriod)
  const [metric, setMetric] = usePageState('dashboard.metric', 'views', (v) => typeof v === 'string')
  const [sources, setSources] = useState(false)
  const [insight, setInsight] = useState(null) // which card's insights are open

  const setPeriod = (kind, key) => { localStorage.setItem(PERIOD_KEY, JSON.stringify({ kind, key })); setPicked({ kind, key }) }
  const period = useMemo(() => periodFor(picked.kind, picked.key), [picked])
  const data = useMemo(() => socialOverview({ companyIds: groupIds, posts: allPosts, period }), [allPosts, period])
  // API cost is a monthly estimate from the last 30 days, the same whatever period is picked
  const recent = useMemo(() => socialOverview({ companyIds: groupIds, posts: allPosts, days: 30 }), [allPosts])

  const openCompanyPosts = (id, slug, postId) => { setCompany(id); navigate(`/posts/${slug}${postId ? `/${postId}` : ''}`) }
  const openPost = (p) => openCompanyPosts(p.company, slugFor(p.status), p.id)

  const t = data.totals
  const xRow = recent.byChannel.find((r) => r.id === 'x')
  const xCost = xRow ? xMonthlyCost({ accounts: xRow.accounts, posts: xRow.published }).total : 0
  const vs = `vs ${period.prevLabel}`
  const freeApis = Object.values(apiInfo).filter((a) => !a.cost.paid.length).length
  const per = period.step === 'month' ? 'each month' : 'each day'
  // Small charts on the four cards, from the same trend as the big chart
  const startFollowers = t.followers - t.net // followers at the start of the period
  const cards = {
    followers: data.trend.map((_, i) => startFollowers + data.trend.slice(0, i + 1).reduce((s, d) => s + d.followers, 0)),
    views: data.trend.map((d) => d.views),
    engagements: data.trend.map((d) => d.engagements),
    rate: data.trend.map((d) => (d.views ? d.engagements / d.views : 0)),
  }
  const metricDef = trendMetrics.find((m) => m.value === metric)

  return (
    <div className="space-y-5 p-4 md:p-6">
      <Link to="/master" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand">
        <ArrowLeft size={14} /> Master Home
      </Link>

      {/* Title, the period everything below follows, and where the numbers come from */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-[1.75rem] font-extrabold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Patel group · {data.byCompany.length} companies · {data.accountCount} accounts ·
            {' '}data up to {longDate(dataThrough())}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => document.getElementById('api-costs')?.scrollIntoView({ behavior: 'smooth' })}
            title="Free limits and pay-per-use prices of each platform's API"
            className="flex items-center gap-2 rounded-ui border border-line bg-card px-3 py-2 text-xs font-semibold text-muted transition hover:border-brand hover:text-text"
          >
            <span className="flex items-center gap-1">{Object.keys(apiInfo).map((id) => <BrandLogo key={id} id={id} size={13} />)}</span>
            API cost <b className="text-text">{freeApis} free · X ≈ ${xCost.toFixed(2)}/mo</b>
          </button>
          <button type="button" onClick={() => setSources(true)} className="flex items-center gap-1.5 rounded-ui border border-line bg-card px-3 py-2 text-xs font-semibold text-muted transition hover:border-brand hover:text-text">
            <Info size={14} /> Data sources
          </button>
          <PeriodPicker kind={picked.kind} value={picked.key} onChange={setPeriod} />
        </div>
      </header>

      {/* The four numbers that matter */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <KpiTile icon={Users} label="Followers" tone="brand" filled value={fmt(t.followers)} change={change(t.followers, t.prev.followers)}
          compare={`Change ${vs}`} note={`+${full(t.net)} new in ${period.kind === 'week' ? 'these 7 days' : period.label.replace(' so far', '')}.`} caption={`total followers, ${period.label}`} onOpen={() => setInsight('followers')} trend={cards.followers}
          help="People following our accounts. Someone who follows us on two platforms counts twice." />
        <KpiTile icon={Eye} label="Views" tone="warn" value={fmt(t.views)} change={change(t.views, t.prev.views)}
          compare={`Change ${vs}`} note="Times our posts were seen." caption={`views ${per}, ${period.label}`} onOpen={() => setInsight('views')} trend={cards.views}
          help="Times our posts were seen, old posts included. Repeat views count." />
        <KpiTile icon={Heart} label="Engagements" tone="info" value={fmt(t.engagements)} change={change(t.engagements, t.prev.engagements)}
          compare={`Change ${vs}`} note="Likes, comments, shares, saves." caption={`engagements ${per}, ${period.label}`} onOpen={() => setInsight('engagements')} trend={cards.engagements}
          help="Likes, comments, shares and saves people gave our posts." />
        <KpiTile icon={Percent} label="Engagement rate" tone="good" value={pctText(t.rate)} change={t.rate - t.prev.rate} points
          compare={`Change ${vs}, in percentage points`} note="Engagements per 100 views." caption={`rate ${per}, ${period.label}`} onOpen={() => setInsight('rate')} trend={cards.rate}
          help="Engagements for every 100 views. Shows how interesting posts are, whatever the audience size." />
      </div>

      {/* Trend + where followers are */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <SectionTitle
            title={`${metricDef.label} over time`}
            sub={`${metricDef.note} · ${period.step === 'month' ? 'per month' : 'per day'} · ${period.label}`}
            action={<Segmented label="Chart shows" options={trendMetrics} value={metric} onChange={setMetric} />}
          />
          <TrendChart data={data.trend} series={[{ key: metric, label: metricDef.label, tone: metricDef.tone }]} height={240} />
        </Card>
        <Card>
          <SectionTitle title="Followers by platform" sub="Where our audience is" />
          <ul className="space-y-3.5">
            {(() => {
              const list = [...data.byChannel].sort((a, b) => b.followers - a.followers)
              const pct = shares(list.map((c) => c.followers))
              return list.map((c, i) => (
              <li key={c.id}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold"><BrandLogo id={c.id} size={16} /> {channelById[c.id].name}</span>
                  <span className="text-muted"><b className="text-text">{fmt(c.followers)}</b> · {pct[i]}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-hover">
                  <div className="h-full rounded-full" style={{ width: `${(c.followers / Math.max(1, t.followers)) * 100}%`, background: channelById[c.id].color }} />
                </div>
              </li>
              ))
            })()}
          </ul>
        </Card>
      </div>

      {/* Publishing and the best posts, side by side */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Publishing posts={allPosts} published={t.published} publishedPrev={t.publishedPrev} periodLabel={period.label} openCompanyPosts={openCompanyPosts} />
        <Card>
          <SectionTitle title="Best posts" sub={`Published in ${period.label}, most engagements first`} />
          <TopPosts posts={data.topPosts} onOpen={openPost} />
        </Card>
      </div>

      <Card>
        <SectionTitle title="How each platform is doing" sub={`${period.label}, all companies together`} />
        <PlatformTable rows={data.byChannel} periodLabel={period.label} />
      </Card>

      <Card>
        <SectionTitle title="Companies" sub="Click a company to see its published posts" />
        <CompanyTable rows={data.byCompany} onOpen={(id) => openCompanyPosts(id, 'published')} />
      </Card>

      <Card id="api-costs" className="scroll-mt-6">
        <SectionTitle
          title="What the APIs cost"
          sub={`Free usage, pay-per-use prices, and our own monthly cost for all Patel companies`}
        />
        <ApiCosts rows={recent.byChannel} days={30} />
      </Card>

      <p className="flex flex-wrap items-center gap-x-1.5 pb-2 text-xs text-muted">
        Platforms report a day once it’s over. {Object.entries(apiInfo).filter(([, a]) => /hour|day/.test(a.delay) && !/within a day/.test(a.delay)).map(([id, a]) => `${channelById[id].name}: ${a.delay.toLowerCase()}`).join(' · ')}.
        <button type="button" onClick={() => setSources(true)} className="font-semibold text-brand hover:underline">How we get these numbers</button>
      </p>

      {sources && <DataSources onClose={() => setSources(false)} />}

      {insight && (
        <KpiInsights
          metric={insight}
          onMetric={setInsight}
          data={data}
          period={period}
          picker={<PeriodPicker kind={picked.kind} value={picked.key} onChange={setPeriod} />}
          onClose={() => setInsight(null)}
          onOpenCompany={(id) => { setInsight(null); openCompanyPosts(id, 'published') }}
          postsSlot={insight === 'followers' ? null : <TopPosts rows={3} posts={data.topPosts.slice(0, 3)} onOpen={(p) => { setInsight(null); openPost(p) }} />}
        />
      )}
    </div>
  )
}

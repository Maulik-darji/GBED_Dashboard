import clsx from 'clsx'
import { ArrowLeft, ArrowRight, CalendarClock, ClipboardCheck, Eye, FilePen, FileText, Heart, Percent, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import TrendChart from '../components/charts/TrendChart'
import { Change, KpiTile, Segmented, SectionTitle } from '../components/dashboard/DashboardBits'
import ApiCosts from '../components/dashboard/ApiCosts'
import DataSources from '../components/dashboard/DataSources'
import PostCover from '../components/posts/PostCover'
import BrandLogo from '../components/ui/BrandLogo'
import { Card } from '../components/ui/Card'
import { toneVar } from '../components/ui/tones'
import Dropdown from '../components/ui/Dropdown'
import { companyById, groupCompanies } from '../config/companies'
import { channelById } from '../config/platforms'
import { apiInfo, xMonthlyCost } from '../config/socialApis'
import { useApprovalQueue } from '../hooks/useApprovals'
import { useAllPosts } from '../hooks/useCompanyPosts'
import { fmt, isWaiting, pctText, postStatuses, slugFor } from '../services/postInsights'
import { change, socialOverview } from '../services/socialAnalytics'
import { useCompanyStore } from '../store/companyStore'
import { dayLabel, fromISODate, todayISO } from '../utils/date'

const SCOPE_KEY = 'gbed-dashboard-scope'
const DAYS_KEY = 'gbed-dashboard-days'
const periods = [{ value: 7, label: '7 days' }, { value: 28, label: '28 days' }, { value: 90, label: '90 days' }]
const trendMetrics = [
  { value: 'views', label: 'Views', tone: 'brand', note: 'Times our posts were seen' },
  { value: 'engagements', label: 'Engagements', tone: 'good', note: 'Likes, comments, shares and saves' },
  { value: 'followers', label: 'New followers', tone: 'info', note: 'Followers gained minus those who left' },
]
// Whole-number percentages that add up to exactly 100 (largest remainder)
function shares(values) {
  const total = values.reduce((a, b) => a + b, 0) || 1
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
  return <span className={clsx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-hover font-mono text-[9px] font-bold', className)}>{c?.short}</span>
}

// "Needs attention": the few things someone should act on today (our own data, not the APIs)
function Attention({ posts, companyIds, isGroup, openCompanyPosts }) {
  const queue = useApprovalQueue().filter((p) => companyIds.includes(p.company))
  // Drafts planned from today on that nobody has sent for approval yet
  const drafts = posts.filter((p) => p.status === 'Draft' && !isWaiting(p) && p.date >= todayISO())
  const next = posts
    .filter((p) => p.status === 'Scheduled' && p.date >= todayISO())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
  const draftsBy = Object.entries(drafts.reduce((m, p) => ({ ...m, [p.company]: (m[p.company] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])

  const box = 'flex items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left transition hover:border-brand'
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Link to="/approvals" className={box}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warn/12 text-warn"><ClipboardCheck size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{queue.length ? `${queue.length} post${queue.length === 1 ? '' : 's'} waiting for your approval` : 'No posts waiting for you'}</span>
          <span className="block text-xs text-muted">{queue.length ? 'Approve or ask for changes' : 'New requests show up here'}</span>
        </span>
        <ArrowRight size={16} className="text-muted" />
      </Link>

      <div className={clsx(box, 'hover:border-line')}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><FilePen size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{drafts.length ? `${drafts.length} draft${drafts.length === 1 ? '' : 's'} not sent for approval` : 'Every draft is sent for approval'}</span>
          {drafts.length > 0 ? (
            <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
              {isGroup
                ? draftsBy.slice(0, 3).map(([c, n]) => (
                    <button key={c} type="button" onClick={() => openCompanyPosts(c, 'draft')} className="font-semibold text-brand hover:underline">
                      {companyById[c].name.split(' ').slice(0, 2).join(' ')} · {n}
                    </button>
                  ))
                : <button type="button" onClick={() => openCompanyPosts(companyIds[0], 'draft')} className="font-semibold text-brand hover:underline">Finish and send them</button>}
            </span>
          ) : <span className="block text-xs text-muted">Nothing left to write</span>}
        </span>
      </div>

      <button type="button" disabled={!next} onClick={() => next && openCompanyPosts(next.company, 'scheduled', next.id)} className={clsx(box, 'disabled:hover:border-line')}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info/12 text-info"><CalendarClock size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{next ? next.title : 'Nothing scheduled'}</span>
          <span className="block text-xs text-muted">{next ? `Next post · ${dayLabel(next.date)} at ${next.time}${isGroup ? ` · ${companyById[next.company].name}` : ''}` : 'Plan posts in the Planner'}</span>
        </span>
        {next && <ArrowRight size={16} className="text-muted" />}
      </button>
    </div>
  )
}

// Shortcuts to the Posts pages (they show one company at a time)
function PostsRow({ posts, company }) {
  const count = (s) => posts.filter((p) => p.company === company && p.status === s.status).length
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card px-4 py-3">
      <span className="mr-1 flex items-center gap-2 text-sm font-bold"><FileText size={16} className="text-brand" /> Posts</span>
      <span className="mr-auto text-xs text-muted">{companyById[company].name}</span>
      {postStatuses.map((s) => (
        <Link key={s.slug} to={`/posts/${s.slug}`} className="flex items-center gap-2 rounded-ui border border-line px-3 py-1.5 text-sm font-semibold transition hover:border-brand">
          <span className="h-2 w-2 rounded-full" style={{ background: toneVar[s.tone] }} />
          {s.status}
          <span className="text-xs font-bold text-muted">{count(s)}</span>
        </Link>
      ))}
      <Link to="/planner" className="flex items-center gap-1 px-2 text-xs font-bold text-brand hover:underline">Planner <ArrowRight size={13} /></Link>
    </div>
  )
}

// One row per platform
function PlatformTable({ rows, days }) {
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
        LinkedIn calls views “impressions”. “—” means that platform’s API doesn’t give the number. “Posts” counts a post once on every platform it went to. Totals for the last {days} days.
      </p>
    </div>
  )
}

// One row per company (whole-group view only)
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
function TopPosts({ posts, isGroup, onOpen }) {
  if (!posts.length) return <p className="py-8 text-center text-sm text-muted">No posts published in this period.</p>
  return (
    <ol className="divide-y divide-line">
      {posts.map((p, i) => (
        <li key={p.id}>
          <button type="button" onClick={() => onOpen(p)} className="flex w-full items-center gap-4 py-3 text-left transition hover:bg-hover/40">
            <span className="w-4 text-center text-sm font-bold text-muted">{i + 1}</span>
            <span className="w-16 shrink-0 overflow-hidden rounded-lg"><PostCover post={p} className="aspect-[4/3] [&_p]:hidden" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{p.title}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {p.channels.map((c) => <BrandLogo key={c} id={c} size={13} />)}
                <span>{dayLabel(p.date)}{isGroup && ` · ${companyById[p.company].name}`}</span>
              </span>
            </span>
            <span className="hidden text-right sm:block">
              <span className="block text-sm font-semibold">{fmt(p.eng.views)}</span>
              <span className="text-[11px] text-muted">views</span>
            </span>
            <span className="text-right">
              <span className="block text-sm font-semibold">{fmt(p.eng.interactions)}</span>
              <span className="text-[11px] text-muted">engagements</span>
            </span>
            <span className="w-14 text-right">
              <span className="block text-sm font-bold text-good">{pctText(p.eng.rate)}</span>
              <span className="text-[11px] text-muted">rate</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

// Social media dashboard for the whole Patel group or one company.
// Shows only numbers the platforms' official APIs give (see config/socialApis.js).
export default function SocialDashboard() {
  const allPosts = useAllPosts()
  const { company, setCompany } = useCompanyStore()
  const navigate = useNavigate()
  const [scope, setScopeState] = useState(() => localStorage.getItem(SCOPE_KEY) || 'all')
  const [days, setDaysState] = useState(() => Number(localStorage.getItem(DAYS_KEY)) || 28)
  const [metric, setMetric] = useState('views')
  const [sources, setSources] = useState(false)

  const setScope = (v) => { localStorage.setItem(SCOPE_KEY, v); setScopeState(v) }
  const setDays = (v) => { localStorage.setItem(DAYS_KEY, String(v)); setDaysState(v) }
  const isGroup = scope === 'all'
  const companyIds = useMemo(() => (isGroup ? groupCompanies.map((c) => c.id) : [company]), [isGroup, company])
  const data = useMemo(() => socialOverview({ companyIds, posts: allPosts, days }), [companyIds, allPosts, days])
  const scopedPosts = useMemo(() => allPosts.filter((p) => companyIds.includes(p.company)), [allPosts, companyIds])

  const pickScope = (v) => {
    if (v === 'all') return setScope('all')
    setCompany(v)
    setScope('company')
  }
  const openCompany = (id) => { setCompany(id); setScope('company'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const openCompanyPosts = (id, slug, postId) => { setCompany(id); navigate(`/posts/${slug}${postId ? `/${postId}` : ''}`) }
  const openPost = (p) => openCompanyPosts(p.company, slugFor(p.status), p.id)

  const t = data.totals
  const xRow = data.byChannel.find((r) => r.id === 'x')
  const xCost = xRow ? xMonthlyCost({ accounts: xRow.accounts, posts: Math.round((xRow.published * 30) / days) }).total : 0
  const vs = `vs previous ${days} days`
  const metricDef = trendMetrics.find((m) => m.value === metric)
  const scopeOptions = [
    { value: 'all', label: 'All Patel companies', icon: <CompanyBadge id="pil" className="bg-brand/15 text-brand" /> },
    ...groupCompanies.map((c) => ({ value: c.id, label: c.name, icon: <CompanyBadge id={c.id} /> })),
  ]

  return (
    <div className="space-y-5 p-4 md:p-6">
      <Link to="/master" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand">
        <ArrowLeft size={14} /> Master Home
      </Link>

      {/* Title and the two controls everything below follows */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] tracking-tight">Social media <span className="font-extrabold">dashboard</span></h1>
          <p className="mt-1 text-sm text-muted">
            {isGroup ? `Patel group · ${data.byCompany.length} companies` : companyById[company].name} · {data.accountCount} accounts ·
            {' '}data up to {longDate(data.range.end)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dropdown label="Showing" value={isGroup ? 'all' : company} options={scopeOptions} onChange={pickScope} className="w-64" menuWidth="w-72" />
          <Segmented label="Period" options={periods} value={days} onChange={setDays} />
        </div>
      </header>

      {/* What the APIs cost, at a glance */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-ui border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">
        <b>API costs:</b>
        {Object.entries(apiInfo).map(([id, a]) => (
          <span key={id} className="flex items-center gap-1">
            <BrandLogo id={id} size={12} /> {channelById[id].name}
            <b className={a.cost.paid.length ? 'text-warn' : 'text-good'}>{a.cost.paid.length ? `≈ $${xCost.toFixed(2)}/mo` : 'Free'}</b>
          </span>
        ))}
        <span className="ml-auto flex gap-3">
          <button type="button" onClick={() => document.getElementById('api-costs')?.scrollIntoView({ behavior: 'smooth' })} className="font-bold underline-offset-2 hover:underline">
            Free limits and prices ↓
          </button>
          <button type="button" onClick={() => setSources(true)} className="font-bold underline-offset-2 hover:underline">Where these numbers come from →</button>
        </span>
      </div>

      <PostsRow posts={allPosts} company={company} />

      <Attention posts={scopedPosts} companyIds={companyIds} isGroup={isGroup} openCompanyPosts={openCompanyPosts} />

      {/* The four numbers that matter */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile icon={Users} label="Followers" value={fmt(t.followers)} change={change(t.followers, t.prev.followers)}
          compare={`+${full(t.net)} new in ${days} days`}
          help="People following our accounts. Someone who follows us on two platforms counts twice." />
        <KpiTile icon={Eye} label="Views" value={fmt(t.views)} change={change(t.views, t.prev.views)} compare={vs}
          help="Times our posts were seen, old posts included. Repeat views count." />
        <KpiTile icon={Heart} label="Engagements" value={fmt(t.engagements)} change={change(t.engagements, t.prev.engagements)} compare={vs}
          help="Likes, comments, shares and saves people gave our posts." />
        <KpiTile icon={Percent} label="Engagement rate" value={pctText(t.rate)} change={t.rate - t.prev.rate} points compare={vs}
          help="Engagements for every 100 views. Shows how interesting posts are, whatever the audience size." />
      </div>

      {/* Trend + where followers are */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <SectionTitle
            title={`${metricDef.label} over time`}
            sub={`${metricDef.note} · ${days > 28 ? 'per week' : 'per day'}`}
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
          <p className="mt-5 border-t border-line pt-3 text-xs text-muted">
            {t.published} posts published in the last {days} days <Change value={change(t.published, t.publishedPrev)} />
          </p>
        </Card>
      </div>

      <Card>
        <SectionTitle title="How each platform is doing" sub={`Last ${days} days${isGroup ? ', all companies together' : ''}`} />
        <PlatformTable rows={data.byChannel} days={days} />
      </Card>

      {isGroup && (
        <Card>
          <SectionTitle title="Companies" sub="Click a company to see only its numbers" />
          <CompanyTable rows={data.byCompany} onOpen={openCompany} />
        </Card>
      )}

      <Card>
        <SectionTitle title="Best posts" sub={`Published in the last ${days} days, most engagements first`} />
        <TopPosts posts={data.topPosts} isGroup={isGroup} onOpen={openPost} />
      </Card>

      <Card id="api-costs" className="scroll-mt-6">
        <SectionTitle
          title="What the APIs cost"
          sub={`Free usage, pay-per-use prices, and our own monthly cost for ${isGroup ? 'all Patel companies' : companyById[company].name}`}
        />
        <ApiCosts rows={data.byChannel} days={days} />
      </Card>

      <p className="flex flex-wrap items-center gap-x-1.5 pb-2 text-xs text-muted">
        Platforms report a day once it’s over. {Object.entries(apiInfo).filter(([, a]) => /hour|day/.test(a.delay) && !/within a day/.test(a.delay)).map(([id, a]) => `${channelById[id].name}: ${a.delay.toLowerCase()}`).join(' · ')}.
        <button type="button" onClick={() => setSources(true)} className="font-semibold text-brand hover:underline">How we get these numbers</button>
      </p>

      {sources && <DataSources onClose={() => setSources(false)} />}
    </div>
  )
}

import { ArrowLeft } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Donut from '../components/charts/Donut'
import BucketDialog from '../components/home/BucketDialog'
import TrendChart from '../components/charts/TrendChart'
import { Card, CardHeader } from '../components/ui/Card'
import { ChannelChip, StatusBadge } from '../components/ui/Chip'
import StatCard from '../components/ui/StatCard'
import { toneVar } from '../components/ui/tones'
import { DEMO } from '../config/demo'
import { homeData } from '../data/home'
import { auditHistory, auditStats } from '../services/homeStats'
import { useCompanyStore } from '../store/companyStore'
import { daysBetween, todayISO } from '../utils/date'
import { safeUrl } from '../utils/safeUrl'

function ListCard({ block, render }) {
  return (
    <Card>
      <CardHeader title={block.title} link={block.link} />
      {block.items.length ? (
        <ul className="divide-y divide-line">{block.items.map(render)}</ul>
      ) : (
        <p className="py-8 text-center text-sm text-muted">{block.empty}</p>
      )}
    </Card>
  )
}

function dueText(due, today) {
  const d = daysBetween(today, due)
  if (d < 0) return `Overdue ${-d}d`
  if (d === 0) return 'Due today'
  return `Due in ${d}d`
}

// Audit overview (the Social Media dashboard is SocialDashboard.jsx)
export default function AuditHome() {
  const base = homeData.audit
  const company = useCompanyStore((s) => s.company)
  const [open, setOpen] = useState(null) // the audit bucket whose list is showing
  const openBucket = (b) => setOpen(b) // shows the findings / checks behind a number

  // Real counts from this company's audit data, laid over the sample text.
  const data = useMemo(() => {
    const today = todayISO()
    const stats = auditStats(company)
    const past = DEMO ? auditHistory(company, stats) : null
    const kpis = stats.buckets.map((b, i) => ({ ...b, trend: past?.kpis[i] || [] }))
    const more = past ? past.opened.at(-1) - past.opened.at(-2) : 0
    const plural = (n) => `${n} new finding${n === 1 ? '' : 's'}`
    const severityRank = { Critical: 0, High: 1, Medium: 2, Low: 3 }
    return {
      ...base,
      kpis,
      trend: {
        ...base.trend,
        ...(past && {
          summary: `${plural(past.opened.at(-1))} this week`,
          delta: more ? `${Math.abs(more)} ${more > 0 ? 'more' : 'fewer'} than last week` : 'Same as last week',
          deltaTone: more > 0 ? 'danger' : 'good',
          data: base.trend.data.map((d, i) => ({ ...d, opened: past.opened[i], open: past.open[i], closed: past.closed[i] })),
        }),
      },
      breakdown: { ...base.breakdown, items: stats.breakdown, total: stats.total },
      upcoming: { title: 'Due soonest', items: stats.openItems.slice(0, 6).map((f) => ({ title: f.title, meta: `${dueText(f.due, today)} · ${f.audit}`, badge: f.severity })), empty: 'Nothing coming up.' },
      feed: {
        title: 'Fix these first',
        empty: 'No open findings.',
        items: [...stats.openItems]
          .sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.raised.localeCompare(b.raised))
          .slice(0, 6)
          .map((f) => ({ tag: `${Math.max(1, daysBetween(f.raised, today))} days`, title: f.title, meta: `${f.severity} · ${f.audit}` })),
      },
    }
  }, [base, company])

  return (
    <div className="space-y-4 p-4 md:p-6">
      <Link to="/master" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand">
        <ArrowLeft size={14} /> Patel Digital Dashboard
      </Link>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map(({ key: bucket, ...k }) => <StatCard key={k.label} {...k} onClick={() => openBucket({ key: bucket, ...k })} />)}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader title={data.breakdown.title} note="this cycle" />
          <Donut {...data.breakdown} onSelect={openBucket} />
        </Card>
        <Card>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold">{data.trend.title}</h3>
            <div className="flex gap-3">
              {data.trend.series.map((s) => (
                <span key={s.key} className="flex items-center gap-1.5 text-xs text-muted">
                  <span className="h-0.5 w-3 rounded" style={{ background: toneVar[s.tone] }} />
                  {s.label}
                </span>
              ))}
            </div>
          </div>
          <p className="mb-3 text-xs text-muted">
            <span className="font-bold text-text">{data.trend.summary}</span>
            {data.trend.delta && (
              <span className={`ml-2 rounded px-1.5 py-0.5 font-bold ${data.trend.deltaTone === 'danger' ? 'bg-danger-bg text-danger' : 'bg-good/15 text-good'}`}>
                {data.trend.delta}
              </span>
            )}
          </p>
          <TrendChart data={data.trend.data} series={data.trend.series} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard
          block={data.upcoming}
          render={(it) => (
            <li key={it.title} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{it.title}</p>
                <p className="text-xs text-muted">{it.meta}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                {it.channels?.map((c) => <ChannelChip key={c} id={c} />)}
                {it.badge && <StatusBadge status={it.badge} />}
              </div>
            </li>
          )}
        />
        <ListCard
          block={data.feed}
          render={(it) => (
            <li key={it.title} className="flex items-start gap-3 py-3">
              <span className="mt-0.5 min-w-16 rounded-md bg-brand/12 px-1.5 py-1 text-center text-[10px] font-bold uppercase text-brand">
                {it.tag}
              </span>
              <div className="min-w-0 flex-1">
                {it.url ? (
                  <a href={safeUrl(it.url)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold hover:text-brand hover:underline">{it.title}</a>
                ) : (
                  <p className="text-sm font-semibold">{it.title}</p>
                )}
                <p className="text-xs text-muted">{it.meta}</p>
              </div>
            </li>
          )}
        />
      </div>

      {open && <BucketDialog bucket={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

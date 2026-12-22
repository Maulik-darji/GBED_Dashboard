import clsx from 'clsx'
import { ArrowDownRight, ArrowUpRight, Lightbulb, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { companyById } from '../../config/companies'
import { channelById } from '../../config/platforms'
import TrendChart from '../charts/TrendChart'
import BrandLogo from '../ui/BrandLogo'
import { toneText } from '../ui/tones'
import { Change } from './DashboardBits'
import { kpiById, kpiMetrics } from './kpiMetrics'

const CLOSE_MS = 220 // matches .anim-drawer-out in index.css
const cap = 'font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted'
const toneSoft = { brand: 'bg-brand/12', good: 'bg-good/12', info: 'bg-info/12', warn: 'bg-warn/12' }
const toneBar = { brand: 'bg-brand', good: 'bg-good', info: 'bg-info', warn: 'bg-warn' }

// The headline number glides from the value shown to the new one (from 0 when
// the panel opens), so switching period or number never makes it jump
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function useCountUp(target, ms = 600) {
  const [value, setValue] = useState(target)
  const shown = useRef(0)
  useEffect(() => {
    if (reduced()) return undefined
    let raf
    const from = shown.current
    const t0 = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms)
      shown.current = from + (target - from) * (1 - (1 - k) ** 3)
      setValue(shown.current)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return reduced() ? target : value
}

// No accounts yet: the totals are empty, so show 0
const zeros = (r) => ({ ...r, followers: r.followers ?? 0, net: r.net ?? 0, views: r.views ?? 0, engagements: r.engagements ?? 0 })

const fine = (m) => m.fine || m.show

// "+12%" / "−0.4 pts" as words, for the takeaways
function moved(m, d) {
  if (d == null) return null
  const n = Math.abs(d * 100)
  return m.points ? `${n.toFixed(1)} pts` : `${n < 10 ? n.toFixed(1) : Math.round(n)}%`
}

// Plain-language takeaways worked out from the numbers
function takeaways(m, data, period, best, worst, per) {
  const out = []
  const t = data.totals
  const d = m.delta(t)
  const what = m.label.toLowerCase()
  if (d != null) {
    out.push(Math.abs(d) < 0.0005
      ? `${m.label} held steady against ${period.prevLabel}.`
      : `${m.label} ${d > 0 ? 'rose' : 'fell'} ${moved(m, d)} against ${period.prevLabel} (${fine(m)(m.prev(t))} → ${fine(m)(m.get(t))}).`)
  }
  const channels = [...data.byChannel].sort((a, b) => m.get(b) - m.get(a))
  if (channels[0]) {
    const c = channels[0]
    out.push(m.points
      ? `${channelById[c.id].name} has the highest rate, ${fine(m)(m.get(c))}; ${channelById[channels.at(-1).id].name} the lowest, ${fine(m)(m.get(channels.at(-1)))}.`
      : `${channelById[c.id].name} brings the most ${what}: ${Math.round((m.get(c) / Math.max(1, m.get(t))) * 100)}% of the total.`)
  }
  const companies = data.byCompany.filter((r) => m.delta(r) != null).sort((a, b) => m.delta(b) - m.delta(a))
  const [up, down] = companies.length > 1 ? [companies[0], companies.at(-1)] : [] // only when there is something to compare
  if (up && m.delta(up) > 0) out.push(`${companyById[up.id].brand} grew fastest, up ${moved(m, m.delta(up))}.`)
  if (down && down !== up && m.delta(down) < 0) out.push(`${companyById[down.id].brand} dropped the most, down ${moved(m, m.delta(down))}. Worth a look at what it posted.`)
  // Always four, so the box keeps its size whatever the period
  if (best) out.push(`Best ${per}: ${best.week}, with ${fine(m)(best.value)}.`)
  if (worst) out.push(`Quietest ${per}: ${worst.week}, with ${fine(m)(worst.value)}.`)
  return out.slice(0, 4)
}

// Ranked list with a bar per row: platforms or companies
function Breakdown({ title, rows, m, total, onOpen }) {
  const max = Math.max(...rows.map((r) => m.get(r.row)), 0) || 1
  return (
    <section>
      <p className={clsx(cap, 'mb-2')}>{title}</p>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
        {rows.map(({ key, icon, name, row }) => {
          const value = m.get(row)
          const Tag = onOpen ? 'button' : 'div'
          return (
            <li key={key}>
              <Tag
                {...(onOpen ? { type: 'button', onClick: () => onOpen(key), title: `See ${name}'s published posts` } : {})}
                className={clsx('grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left', onOpen && 'transition hover:bg-hover/50')}
              >
                <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">{icon}<span className="truncate">{name}</span></span>
                <span className="flex items-center gap-2 text-sm">
                  <b className="w-20 text-right tabular-nums">{m.show(value)}</b>
                  {!m.points && total > 0 && <span className="w-9 text-right text-xs text-muted">{Math.round((value / total) * 100)}%</span>}
                  <span className="w-[4.5rem] text-right"><Change value={m.delta(row)} points={m.points} /></span>
                </span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-hover">
                  <span className={clsx('anim-bar block h-full rounded-full transition-[width] duration-500 ease-out', toneBar[m.tone])} style={{ width: `${(value / max) * 100}%` }} />
                </span>
              </Tag>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// Slide-over panel with everything behind one headline number: how it moved,
// its chart, each platform, each company, and what to take from it.
export default function KpiInsights({ metric, onMetric, data: numbers, period, picker, onClose, onOpenCompany, postsSlot }) {
  const m = kpiById[metric]
  const data = { ...numbers, totals: { ...zeros(numbers.totals), prev: zeros(numbers.totals.prev) } }
  const t = data.totals
  const [closing, setClosing] = useState(false)
  const [switched, setSwitched] = useState(false) // switched number since opening
  const closeBtn = useRef(null)
  const timer = useRef(null)

  const close = () => {
    if (closing) return
    setClosing(true)
    timer.current = setTimeout(onClose, CLOSE_MS)
  }

  // Escape closes; focus goes to the panel, and back to the card afterwards
  useEffect(() => {
    const before = document.activeElement
    closeBtn.current?.focus()
    return () => { clearTimeout(timer.current); before?.focus?.() }
  }, [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const shown = useCountUp(m.get(t))
  const per = period.step === 'month' ? 'month' : 'day'
  const prevName = period.prevLabel[0].toUpperCase() + period.prevLabel.slice(1)
  const where = [period.label, period.label === period.range ? null : period.range, 'all companies'].filter(Boolean).join(' · ')
  // Same array between renders, so the chart draws in once instead of restarting while the number counts up
  const points = useMemo(() => numbers.trend.map((d) => ({ week: d.week, value: m.point(d) })), [numbers.trend, m])
  const values = points.map((p) => p.value)
  const best = points[values.indexOf(Math.max(...values))]
  const worst = points[values.indexOf(Math.min(...values))]
  const avg = values.reduce((a, b) => a + b, 0) / Math.max(1, values.length)
  const totalNow = m.points ? 0 : m.get(t)

  const stats = [
    { label: prevName, value: fine(m)(m.prev(t)) },
    m.id === 'followers'
      ? { label: 'New followers', value: `${t.net >= 0 ? '+' : ''}${m.show(t.net)}`, note: `≈ ${m.show(avg)} a ${per}` }
      : m.points
        ? { label: 'How it is worked out', value: fine(m)(t.engagements / Math.max(1, t.views)), note: `${t.engagements.toLocaleString('en-IN')} ÷ ${t.views.toLocaleString('en-IN')} views` }
        : { label: `Average a ${per}`, value: m.show(avg) },
    { label: `Best ${per}`, value: fine(m)(best?.value), note: best?.week, up: true },
    { label: `Lowest ${per}`, value: fine(m)(worst?.value), note: worst?.week, down: true },
  ]

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className={clsx('absolute inset-0 bg-black/40 backdrop-blur-[2px]', closing ? 'anim-fade-out' : 'anim-fade')} onMouseDown={close} />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${m.label} insights`}
        className={clsx('relative flex h-full w-full max-w-[640px] flex-col overflow-hidden border-l border-line bg-page shadow-2xl', closing ? 'anim-drawer-out' : 'anim-drawer')}
      >
        {/* Header: which number, switch to another, the period */}
        <header className="border-b border-line bg-card px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={clsx(cap, '!text-brand')}>Insights</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight">{m.label}</h2>
            </div>
            <button ref={closeBtn} type="button" onClick={close} aria-label="Close insights" className="rounded-xl p-2 text-muted transition hover:rotate-90 hover:bg-hover hover:text-text">
              <X size={20} />
            </button>
          </div>
          <div className="mt-4 space-y-3">
            <div role="tablist" aria-label="Number" className="flex flex-wrap gap-1.5">
              {kpiMetrics.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="tab"
                  aria-selected={k.id === metric}
                  onClick={() => { setSwitched(true); onMetric(k.id) }}
                  className={clsx(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition',
                    k.id === metric ? 'border-text bg-text text-page' : 'border-line bg-card text-muted hover:border-text/40 hover:text-text',
                  )}
                >
                  <k.icon size={13} /> {k.label}
                </button>
              ))}
            </div>
            {picker}
          </div>
        </header>

        {/* key: everything below plays its entrance again when the number or period changes */}
        {/* Rises in when the panel opens; switching number only fades, and switching
            period updates in place, so nothing jumps */}
        <div key={metric} className={clsx('flex-1 space-y-6 overflow-y-auto px-6 py-6 [scrollbar-gutter:stable]', switched ? 'anim-fade' : 'anim-stagger')}>
          <section className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <span className={clsx('flex h-14 w-14 items-center justify-center rounded-2xl', toneSoft[m.tone], toneText[m.tone])}>
                <m.icon size={26} />
              </span>
              <div className="min-w-0">
                <p className={clsx('text-5xl font-extrabold leading-none tracking-tight tabular-nums', toneText[m.tone])}>{m.show(shown)}</p>
                <p className="mt-2 truncate text-sm text-muted" title={where}>{where}</p>
              </div>
            </div>
            <div className="w-36 text-right">
              <Change value={m.delta(t)} points={m.points} />
              <p className="mt-1 truncate text-xs text-muted" title={`vs ${period.prevLabel}`}>vs {period.prevLabel}</p>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-line bg-card px-3.5 py-3">
                <p className="text-[11px] font-semibold text-muted">{s.label}</p>
                <p className="mt-1 flex items-center gap-1 text-lg font-extrabold tabular-nums">
                  {s.up && <ArrowUpRight size={15} className="text-good" />}
                  {s.down && <ArrowDownRight size={15} className="text-danger" />}
                  {s.value}
                </p>
                {s.note && <p title={s.note} className="truncate text-[11px] text-muted">{s.note}</p>}
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-line bg-card p-4">
            <p className={clsx(cap, 'mb-3')}>{m.pointLabel} each {per}</p>
            <TrendChart
              data={points}
              series={[{ key: 'value', label: m.pointLabel, tone: m.tone }]}
              height={200}
              format={m.points ? fine(m) : undefined}
              fit={m.points}
              animate
            />
          </section>

          {(() => {
            const list = takeaways(m, data, period, best, worst, per)
            return (
              <section className="rounded-2xl border border-brand/25 bg-brand/[0.06] p-4">
                <p className="flex items-center gap-1.5 text-sm font-bold"><Lightbulb size={15} className="text-brand" /> What this tells us</p>
                {/* Four fixed-size notes: the box is the same height for every period */}
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {list.map((line, i) => (
                    <li key={i} title={line} className="flex h-[4.75rem] gap-2 overflow-hidden rounded-xl bg-card/80 px-3 py-2.5 text-[13px] leading-snug">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      <span className="line-clamp-3">{line}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })()}

          <Breakdown
            title="By platform"
            m={m}
            total={totalNow}
            rows={[...data.byChannel].sort((a, b) => m.get(b) - m.get(a)).map((r) => ({
              key: r.id, name: channelById[r.id].name, row: r, icon: <BrandLogo id={r.id} size={16} />,
            }))}
          />

          {data.byCompany.length > 1 && (
            <Breakdown
              title="By company · click one to see its posts"
              m={m}
              total={totalNow}
              onOpen={onOpenCompany}
              rows={[...data.byCompany].sort((a, b) => m.get(b) - m.get(a)).map((r) => ({
                key: r.id, name: companyById[r.id].brand, row: r,
                icon: <span className="flex h-6 min-w-11 shrink-0 items-center justify-center rounded-md bg-hover px-1.5 font-mono text-[9px] font-bold">{companyById[r.id].short}</span>,
              }))}
            />
          )}

          {postsSlot && (
            <section>
              <p className={clsx(cap, 'mb-2')}>Posts behind these numbers</p>
              <div className="rounded-2xl border border-line bg-card p-4">{postsSlot}</div>
            </section>
          )}

          <p className="border-t border-line pt-4 text-xs text-muted"><b className="text-text">What this counts.</b> {m.what}</p>
        </div>
      </aside>
    </div>
  )
}

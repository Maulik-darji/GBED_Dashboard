import clsx from 'clsx'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

// "▲ 12%" in green or "▼ 4%" in red. `points`: show a change in percentage points (for rates).
export function Change({ value, points = false }) {
  if (value == null || !Number.isFinite(value)) return <span className="text-xs text-muted">no earlier data</span>
  const flat = Math.abs(value) < 0.0005
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  // Small changes keep one decimal, so +0.5% doesn't read as +1%
  const pct = Math.abs(value * 100)
  const text = points ? `${pct.toFixed(1)} pts` : `${pct < 10 ? pct.toFixed(1).replace(/\.0$/, '') : Math.round(pct)}%`
  return (
    <span className={clsx(
      'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-bold',
      flat ? 'bg-hover text-muted' : value > 0 ? 'bg-good/12 text-good' : 'bg-danger-bg text-danger',
    )}>
      <Icon size={13} strokeWidth={2.5} /> {text}
    </span>
  )
}

// One headline number: what it is, how it moved, and one plain sentence on what it means
export function KpiTile({ icon: Icon, label, value, change, points, compare, help }) {
  return (
    <section className="flex flex-col rounded-2xl border border-line bg-card p-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-muted">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 text-brand"><Icon size={15} /></span>
        {label}
      </p>
      <p className="mt-3 text-[2rem] font-extrabold leading-none tracking-tight">{value}</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Change value={change} points={points} /> {compare}
      </p>
      <div className="min-h-4 flex-1" />
      <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">{help}</p>
    </section>
  )
}

// Small button group, e.g. 7 days | 28 days | 90 days
export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-ui border border-line bg-card p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded-lg px-3 py-1.5 text-xs font-bold transition',
            value === o.value ? 'bg-text text-page' : 'text-muted hover:text-text',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Section title with a one-line explanation under it
export function SectionTitle({ title, sub, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-bold">{title}</h2>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

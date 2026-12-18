import clsx from 'clsx'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from 'lucide-react'
import Sparkline from '../charts/Sparkline'
import { toneText } from '../ui/tones'

// "▲ 12%" in green or "▼ 4%" in red. `points`: show a change in percentage points (for rates).
// `inverse`: white pill for a filled (coloured) card.
export function Change({ value, points = false, inverse = false, title }) {
  if (value == null || !Number.isFinite(value)) return <span className="inline-flex h-5 items-center text-xs text-muted">no earlier data</span>
  const flat = Math.abs(value) < 0.0005
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  // Small changes keep one decimal, so +0.5% doesn't read as +1%
  const pct = Math.abs(value * 100)
  const text = points ? `${pct.toFixed(1)} pts` : `${pct < 10 ? pct.toFixed(1).replace(/\.0$/, '') : Math.round(pct)}%`
  return (
    <span title={title} className={clsx(
      'inline-flex h-5 items-center gap-0.5 whitespace-nowrap rounded-md px-1.5 text-xs font-bold tabular-nums',
      inverse ? 'bg-white/20 text-white' : flat ? 'bg-hover text-muted' : value > 0 ? 'bg-good/12 text-good' : 'bg-danger-bg text-danger',
    )}>
      <Icon size={13} strokeWidth={2.5} /> {text}
    </span>
  )
}

// Soft background for a card's icon box, one per tone
const toneSoft = { brand: 'bg-brand/12', good: 'bg-good/12', info: 'bg-info/12', warn: 'bg-warn/12', danger: 'bg-danger/12' }
// Border a clickable card gets on hover
const toneHover = { brand: 'hover:border-brand/45', good: 'hover:border-good/45', info: 'hover:border-info/45', warn: 'hover:border-warn/45', danger: 'hover:border-danger/45' }

// One headline number: icon and name, how it moved (pill), the number in the
// card's colour, a short note, and a small chart of the period along the bottom.
// `filled`: the card is solid colour (used for the first, most important number).
// `onOpen`: the whole card is clickable (opens its insights); it lifts on hover.
export function KpiTile({ icon: Icon, label, value, change, points, compare, note, caption, trend, tone = 'brand', filled = false, help, onOpen }) {
  return (
    <section
      title={help}
      className={clsx(
        'group relative flex min-h-[208px] flex-col overflow-hidden rounded-2xl border p-5 pb-16',
        filled ? 'border-transparent bg-[linear-gradient(135deg,var(--brand),#b9520c)] text-white shadow-lg shadow-brand/20' : 'border-line bg-card',
        onOpen && clsx(
          'cursor-pointer transition-[translate,box-shadow,border-color,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 has-[button:active]:scale-[0.985] has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-brand has-[button:focus-visible]:ring-offset-2 has-[button:focus-visible]:ring-offset-page',
          filled ? 'hover:shadow-2xl hover:shadow-brand/35' : clsx('hover:shadow-xl hover:shadow-black/[0.07]', toneHover[tone]),
        ),
      )}
    >
      {/* One button over the whole card, so the card keeps its headings and is still one click target */}
      {onOpen && <button type="button" onClick={onOpen} aria-label={`${label}: see detailed insights`} className="no-press absolute inset-0 z-[2] rounded-2xl outline-none" />}
      <div className="flex items-center gap-3">
        <span className={clsx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ease-out',
          onOpen && 'group-hover:-rotate-6 group-hover:scale-110',
          filled ? 'bg-white/20 text-white' : clsx(toneSoft[tone], toneText[tone]),
        )}>
          <Icon size={19} />
        </span>
        <h3 className="min-w-0 flex-1 font-bold leading-tight">{label}</h3>
        <Change value={change} points={points} inverse={filled} title={compare} />
      </div>

      {/* The note sits beside the number, or under it when the card is narrow */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <p className={clsx('text-[2.75rem] font-extrabold leading-none tracking-tight', !filled && toneText[tone])}>{value}</p>
        {note && <p className={clsx('ml-auto max-w-[15rem] pb-1 text-right text-sm', filled ? 'text-white/85' : 'text-muted')}>{note}</p>}
      </div>
      {caption && <p className={clsx('mt-3 text-right text-xs', filled ? 'text-white/75' : 'text-muted')}>{caption}</p>}

      {trend?.length > 1 && (
        <div className={clsx('pointer-events-none absolute inset-x-0 bottom-0 origin-bottom transition-transform duration-500 ease-out', onOpen && 'group-hover:scale-y-[1.18]')}>
          <Sparkline data={trend} tone={tone} color={filled ? '#ffffff' : undefined} height={56} fit />
        </div>
      )}

      {/* Slides in on hover: says the card opens */}
      {onOpen && (
        <span className={clsx(
          'pointer-events-none absolute bottom-3 left-5 z-[1] flex translate-y-2 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold opacity-0 shadow-sm transition duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100',
          filled ? 'bg-white text-brand' : 'border border-line bg-card text-text',
        )}>
          View insights <ArrowRight size={12} className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      )}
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

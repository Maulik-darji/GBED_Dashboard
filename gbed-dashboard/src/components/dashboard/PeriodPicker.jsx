import clsx from 'clsx'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { firstYear, periodFor, periodKinds, periodOptions } from '../../services/periods'
import usePopover from '../ui/usePopover'
import { Segmented } from './DashboardBits'

const monthsShort = Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1).toLocaleDateString('en-IN', { month: 'short' }))
const arrow = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-ui border border-line bg-card text-muted transition enabled:hover:border-brand enabled:hover:text-text disabled:opacity-35'

// Week | Month | Year, then ‹ the period › with a chooser:
// weeks as a list, months as a grid per year, years as a list.
// onChange(kind, key): key is a week's last day, "YYYY-MM" or "YYYY" (services/periods.js).
export default function PeriodPicker({ kind, value, onChange }) {
  const { open, setOpen, toggle, ref } = usePopover()
  const options = periodOptions(kind)
  const at = options.findIndex((o) => o.value === value)
  const older = options[at + 1]
  const newer = options[at - 1]
  const period = periodFor(kind, value)
  const [year, setYear] = useState(Number(value.slice(0, 4)))
  const lastYear = Number(options[0].value.slice(0, 4))
  const available = new Set(options.map((o) => o.value))

  const pick = (key) => { onChange(kind, key); setOpen(false) }
  const openMenu = () => { setYear(Number(value.slice(0, 4))); toggle() }

  return (
    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
      <Segmented label="Period type" options={periodKinds} value={kind} onChange={(k) => onChange(k, periodOptions(k)[0].value)} />

      <div ref={ref} className="relative flex w-full items-center gap-1.5 sm:w-auto">
        <button type="button" onClick={() => older && onChange(kind, older.value)} disabled={!older} aria-label={`Previous ${kind}`} className={arrow}><ChevronLeft size={16} /></button>
        <button
          type="button"
          onClick={openMenu}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Showing ${period.label}. Choose another ${kind}`}
          className="flex h-9 min-w-0 flex-1 items-center sm:w-60 sm:flex-none gap-2 rounded-ui border border-line bg-card px-3 text-sm font-bold transition hover:border-brand"
        >
          <CalendarDays size={15} className="shrink-0 text-brand" />
          <span className="min-w-0 flex-1 truncate text-left">{kind === 'week' ? period.range : period.label.replace(' so far', '')}</span>
          {period.partial && <span className="shrink-0 rounded bg-brand/12 px-1.5 py-0.5 text-[10px] font-bold leading-none text-brand">so far</span>}
          <ChevronDown size={15} className={clsx('shrink-0 text-muted transition', open && 'rotate-180')} />
        </button>
        <button type="button" onClick={() => newer && onChange(kind, newer.value)} disabled={!newer} aria-label={`Next ${kind}`} className={arrow}><ChevronRight size={16} /></button>

        {open && (
          <div role="dialog" aria-label={`Choose a ${kind}`} className="anim-pop absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-line bg-card p-3 shadow-xl">
            {kind === 'month' ? (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <button type="button" onClick={() => setYear((y) => y - 1)} disabled={year <= firstYear()} aria-label="Previous year" className={clsx(arrow, 'h-8 w-8')}><ChevronLeft size={15} /></button>
                  <p className="text-sm font-extrabold">{year}</p>
                  <button type="button" onClick={() => setYear((y) => y + 1)} disabled={year >= lastYear} aria-label="Next year" className={clsx(arrow, 'h-8 w-8')}><ChevronRight size={15} /></button>
                </div>
                <div key={year} className="anim-fade grid grid-cols-3 gap-1.5">
                  {monthsShort.map((name, m) => {
                    const key = `${year}-${String(m + 1).padStart(2, '0')}`
                    const ok = available.has(key)
                    const selected = key === value
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!ok}
                        onClick={() => pick(key)}
                        aria-pressed={selected}
                        className={clsx(
                          'relative rounded-lg py-2.5 text-sm font-semibold transition',
                          selected ? 'bg-text text-page' : ok ? 'hover:bg-hover' : 'cursor-not-allowed text-muted/45',
                        )}
                      >
                        {name}
                        {key === options[0].value && !selected && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brand" />}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2.5 text-[11px] text-muted">Months with data: January {firstYear()} to now. The orange dot is this month.</p>
              </>
            ) : (
              <ul className="max-h-80 space-y-0.5 overflow-y-auto">
                {options.map((o) => (
                  <li key={o.value}>
                    <button
                      type="button"
                      onClick={() => pick(o.value)}
                      aria-pressed={o.value === value}
                      className={clsx('w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition', o.value === value ? 'bg-text text-page' : 'hover:bg-hover')}
                    >
                      {o.label}
                      {kind === 'year' && o === options[0] && <span className={clsx('ml-2 text-xs font-medium', o.value === value ? 'text-page/70' : 'text-muted')}>so far</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

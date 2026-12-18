import clsx from 'clsx'
import { ArrowLeft, ArrowRight, CalendarDays, Clock } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fromISODate, timeLabel, toISODate, todayISO } from '../../utils/date'
import usePopover from './usePopover'

// The site's date & time picker: a calendar with month / year pickers, and a
// list of times every 15 minutes (India time). Three ways to use it:
//   <DatePicker value="2026-12-18" onChange={...} />
//   <TimePicker value="16:00" onChange={...} />
//   <DateTimePicker date="2026-12-18" time="16:00" onChange={({ date, time }) => ...} />
// Values are plain strings: dates "YYYY-MM-DD", times "HH:MM" (24-hour).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const pad = (n) => String(n).padStart(2, '0')

const dateLabel = (iso) => fromISODate(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`)

function Calendar({ value, onPick, min, max }) {
  const start = value || (min && min > todayISO() ? min : todayISO())
  const [view, setView] = useState(() => { const d = fromISODate(start); return { y: d.getFullYear(), m: d.getMonth() } })
  const shift = (n) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const first = new Date(view.y, view.m, 1)
  const days = Array.from({ length: 42 }, (_, i) => new Date(view.y, view.m, 1 - first.getDay() + i))
  const weeks = days[35].getMonth() === view.m ? 6 : 5 // skip an empty last row
  const years = Array.from({ length: 11 }, (_, i) => view.y - 5 + i) // 5 years either side of the one shown
  const select = 'appearance-none rounded-xl border border-line bg-card py-2 pl-3 pr-7 text-sm font-medium outline-none focus:border-brand'
  const caret = 'pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] leading-[7px] text-muted'

  return (
    <div className="w-[300px]">
      <div className="flex items-center gap-2 border-b border-line bg-hover/70 px-3 py-3">
        <button type="button" onClick={() => shift(-1)} aria-label="Previous month" title="Previous month" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-card"><ArrowLeft size={17} /></button>
        <label className="relative flex-1">
          <select aria-label="Year" value={view.y} onChange={(e) => setView((v) => ({ ...v, y: Number(e.target.value) }))} className={clsx(select, 'w-full')}>
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
          <span className={caret}>▲<br />▼</span>
        </label>
        <label className="relative flex-1">
          <select aria-label="Month" value={view.m} onChange={(e) => setView((v) => ({ ...v, m: Number(e.target.value) }))} className={clsx(select, 'w-full')}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <span className={caret}>▲<br />▼</span>
        </label>
        <button type="button" onClick={() => shift(1)} aria-label="Next month" title="Next month" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-card"><ArrowRight size={17} /></button>
      </div>
      <div className="p-3">
        <div className="grid grid-cols-7 pb-1 text-center font-mono text-[11px] font-bold text-muted">
          {WEEK.map((d) => <span key={d} className="py-1">{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {days.slice(0, weeks * 7).map((d) => {
            const iso = toISODate(d)
            const outside = d.getMonth() !== view.m
            const disabled = (min && iso < min) || (max && iso > max)
            const picked = iso === value
            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                onClick={() => onPick(iso)}
                aria-label={dateLabel(iso)}
                aria-pressed={picked}
                className={clsx(
                  'mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sm transition',
                  picked ? 'bg-text font-bold text-page' : 'hover:bg-hover',
                  !picked && outside && 'text-muted/60',
                  !picked && iso === todayISO() && 'font-bold text-brand',
                  disabled && 'pointer-events-none opacity-25',
                )}
              >
                {d.getDate()}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function TimeList({ value, onPick, className }) {
  const list = useRef(null)
  const times = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES
  useEffect(() => {
    const el = list.current?.querySelector('[aria-pressed="true"]') || list.current?.querySelector('[data-t="09:00"]')
    if (el) list.current.scrollTop = el.offsetTop - 8
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- only when it opens
  return (
    <div className={clsx('flex w-full min-w-44 flex-col sm:w-44', className)}>
      <div className="border-b border-line bg-hover/70 px-4 py-3">
        <p className="text-sm font-bold">Time</p>
        <p className="text-xs text-muted">India time</p>
      </div>
      <div ref={list} className="relative max-h-40 flex-1 sm:max-h-[290px] overflow-y-auto py-1.5">
        {times.map((t) => (
          <button key={t} type="button" data-t={t} onClick={() => onPick(t)} aria-pressed={t === value}
            className={clsx('block w-full px-4 py-2 text-left text-sm transition', t === value ? 'bg-text font-bold text-page' : 'hover:bg-hover')}>
            {timeLabel(t)}
          </button>
        ))}
      </div>
    </div>
  )
}

// Field + popup. The popup is fixed-positioned so dialogs with scrolling don't cut it off.
function Picker({ label, text, placeholder, icon: Icon, compact, children }) {
  const { open, setOpen, ref } = usePopover()
  const field = useRef(null)
  const [pos, setPos] = useState(null)

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = field.current.getBoundingClientRect()
      const below = window.innerHeight - r.bottom
      const up = below < 400 && r.top > below
      setPos({
        left: Math.max(8, Math.min(r.left, window.innerWidth - 500)),
        maxHeight: (up ? r.top : below) - 14,
        ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place) }
  }, [open])

  return (
    <div ref={ref} className="relative">
      {label && <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-wider text-muted">{label}</span>}
      <button
        ref={field}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={clsx(
          'flex w-full items-center gap-2 border bg-card text-left transition',
          compact ? 'rounded-md px-2 py-1 text-xs' : 'rounded-ui px-3 py-2.5 text-sm',
          open ? 'border-text ring-1 ring-text' : 'border-line hover:border-muted',
        )}
      >
        <Icon size={compact ? 12 : 15} className="shrink-0 text-muted" />
        <span className={clsx('flex-1 truncate', !text && 'text-muted')}>{text || placeholder}</span>
      </button>
      {open && pos && (
        <div role="dialog" aria-label={label || placeholder} style={{ position: 'fixed', zIndex: 60, ...pos }}
          className="anim-pop flex flex-col overflow-y-auto overflow-x-hidden rounded-2xl sm:flex-row border border-line bg-card shadow-2xl">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function DatePicker({ value, onChange, min, max, label, placeholder = 'Pick a date' }) {
  return (
    <Picker label={label} text={value && dateLabel(value)} placeholder={placeholder} icon={CalendarDays}>
      {(close) => <Calendar value={value} min={min} max={max} onPick={(d) => { onChange(d); close() }} />}
    </Picker>
  )
}

export function TimePicker({ value, onChange, label, placeholder = 'Pick a time', compact }) {
  return (
    <Picker label={label} text={timeLabel(value)} placeholder={placeholder} icon={Clock} compact={compact}>
      {(close) => <TimeList value={value} onPick={(t) => { onChange(t); close() }} />}
    </Picker>
  )
}

// Pick a day, then a time; the change is saved once, when the time is picked
function DateTimeBody({ date, time, min, onDone }) {
  const [day, setDay] = useState(date)
  return (
    <>
      <Calendar value={day} min={min} onPick={setDay} />
      <TimeList value={time} className="border-t border-line sm:border-l sm:border-t-0" onPick={(t) => onDone({ date: day || todayISO(), time: t })} />
    </>
  )
}

export function DateTimePicker({ date, time, onChange, min, label, placeholder = 'Pick date and time' }) {
  const text = date && `${dateLabel(date)}${time ? ` · ${timeLabel(time)}` : ''}`
  return (
    <Picker label={label} text={text} placeholder={placeholder} icon={CalendarDays}>
      {(close) => <DateTimeBody date={date} time={time} min={min} onDone={(when) => { onChange(when); close() }} />}
    </Picker>
  )
}

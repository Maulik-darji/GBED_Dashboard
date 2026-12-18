import clsx from 'clsx'
import { Check, ChevronDown } from 'lucide-react'
import usePopover from './usePopover'

// A labelled dropdown. options: [{ value, label, icon?, count?, note? }]
export default function Dropdown({ label, value, options, onChange, className, menuWidth = 'w-72' }) {
  const { open, setOpen, toggle, ref } = usePopover()
  const current = options.find((o) => o.value === value) || options[0]

  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        className="flex w-full items-center gap-2.5 rounded-ui border border-line bg-card px-3 py-2 text-left transition hover:border-brand"
      >
        {current.icon}
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[9px] uppercase tracking-wider text-muted">{label}</span>
          <span className="block truncate text-sm font-semibold leading-tight">{current.label}</span>
        </span>
        {current.count != null && <span className="text-xs text-muted">{current.count}</span>}
        <ChevronDown size={16} className={clsx('shrink-0 text-muted transition', open && 'rotate-180')} />
      </button>

      {open && (
        <ul role="listbox" className={clsx('anim-pop absolute left-0 z-30 mt-1.5 max-h-[60vh] overflow-y-auto rounded-ui border border-line bg-card p-1 shadow-xl', menuWidth)}>
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => { onChange(o.value); setOpen(false) }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-hover"
              >
                {o.icon}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{o.label}</span>
                  {o.note && <span className="block text-[11px] text-muted">{o.note}</span>}
                </span>
                {o.count != null && <span className="text-xs text-muted">{o.count}</span>}
                {o.value === value && <Check size={15} className="text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import clsx from 'clsx'
import { Check, ChevronsUpDown } from 'lucide-react'
import { platforms } from '../../config/platforms'
import { usePlatformStore } from '../../store/platformStore'
import usePopover from '../ui/usePopover'

// "All companies"-style box at the top of the sidebar. Picks 1 of the 4 platforms.
export default function PlatformSelector({ collapsed }) {
  const { platform, setPlatform } = usePlatformStore()
  const { open, setOpen, toggle, ref } = usePopover()
  const current = platforms.find((p) => p.id === platform)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={collapsed ? current.name : undefined}
        className={clsx(
          'flex w-full items-center gap-2.5 rounded-ui border border-line text-left transition hover:bg-hover',
          collapsed ? 'justify-center p-1.5' : 'px-2 py-2',
        )}
      >
        <span className="flex h-7 min-w-9 items-center justify-center rounded-md bg-hover px-1.5 font-mono text-[11px] font-semibold">
          {current.short}
        </span>
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-sm font-semibold">{current.name}</span>
            <ChevronsUpDown size={15} className="text-muted" />
          </>
        )}
      </button>

      {open && (
        <ul
          role="listbox"
          className={clsx(
            'anim-pop absolute z-30 mt-1.5 w-60 overflow-hidden rounded-ui border border-line bg-card p-1 shadow-xl',
            collapsed ? 'left-full top-0 ml-2 mt-0' : 'left-0',
          )}
        >
          <li className="px-2.5 pb-1 pt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">Platform</li>
          {platforms.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={p.id === platform}
                disabled={!p.enabled}
                onClick={() => { setPlatform(p.id); setOpen(false) }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition enabled:hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="flex h-6 min-w-8 items-center justify-center rounded-md bg-hover px-1 font-mono text-[10px] font-semibold">
                  {p.short}
                </span>
                <span className="flex-1">{p.name}</span>
                {!p.enabled && <span className="text-[11px] text-muted">Coming soon</span>}
                {p.id === platform && <Check size={15} className="text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

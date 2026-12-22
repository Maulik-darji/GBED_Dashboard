import clsx from 'clsx'
import { Check, ChevronDown } from 'lucide-react'
import { channels } from '../../config/platforms'
import BrandLogo from '../ui/BrandLogo'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'

// The platforms the next post is written for. The button shows only the ones
// picked; the menu lists them all, and stays open so several can be ticked.
export default function PlatformMenu({ picked, onToggle, disabled, className }) {
  const { open, setOpen, toggle, ref } = usePopover()
  const place = useMenuPlace(open, ref, 'never')
  const chosen = channels.filter((c) => picked.includes(c.id))
  const names = chosen.map((c) => c.name).join(', ')

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Post to: ${names || 'no platform picked'}`}
        title={names ? `Post to ${names}` : 'Pick where to post'}
        className={clsx('flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-semibold transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-60', open && 'bg-hover', className)}
      >
        {chosen.length ? (
          <span className="flex items-center gap-1">
            {chosen.map((c) => <BrandLogo key={c.id} id={c.id} size={16} title={c.name} />)}
          </span>
        ) : (
          <span className="px-1 text-danger">Pick platforms</span>
        )}
        <ChevronDown size={13} className={clsx('shrink-0 text-muted transition', open && 'rotate-180 text-brand')} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Post to"
          aria-multiselectable="true"
          style={place}
          className="anim-pop z-[60] w-56 overflow-y-auto rounded-xl border border-line bg-card/95 p-1 shadow-[0_16px_40px_-12px_rgba(22,19,15,0.35)] backdrop-blur-md"
        >
          <li className="px-3 pb-1 pt-1.5 font-mono text-[9px] uppercase tracking-wider text-muted" role="presentation">Post to</li>
          {channels.map((c) => {
            const on = picked.includes(c.id)
            return (
              <li key={c.id} role="option" aria-selected={on}>
                <button
                  type="button"
                  onClick={() => onToggle(c.id)}
                  onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey && c === channels.at(-1)) setOpen(false) }}
                  className={clsx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-brand/12 focus-visible:bg-brand/12 focus-visible:outline-none', on && 'font-semibold')}
                >
                  <BrandLogo id={c.id} size={16} title="" />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className={clsx('flex h-4 w-4 shrink-0 items-center justify-center rounded border', on ? 'border-brand bg-brand text-on-brand' : 'border-line')}>
                    {on && <Check size={11} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

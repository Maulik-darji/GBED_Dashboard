import clsx from 'clsx'
import { ChevronsUpDown } from 'lucide-react'
import { platforms } from '../../config/platforms'
import { usePlatformStore } from '../../store/platformStore'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'
import CodeBadge from './CodeBadge'
import { menuRow, menuShell, triggerBox } from './selectorStyles'

// "All companies"-style box at the top of the sidebar. Picks 1 of the 4 platforms.
export default function PlatformSelector({ collapsed }) {
  const { platform, setPlatform } = usePlatformStore()
  const { open, setOpen, toggle, ref } = usePopover()
  const place = useMenuPlace(open, ref, collapsed ? 'always' : 'never')
  const current = platforms.find((p) => p.id === platform)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={collapsed ? current.name : undefined}
        className={triggerBox(open, collapsed)}
      >
        <CodeBadge code={current.short} />
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-sm font-semibold">{current.name}</span>
            <ChevronsUpDown size={15} className="shrink-0 text-muted" />
          </>
        )}
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Platform"
          style={place} className={clsx(menuShell, 'w-64')}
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
                className={menuRow(p.id === platform)}
              >
                <CodeBadge code={p.short} selected={p.id === platform} />
                <span className="flex-1">{p.name}</span>
                {!p.enabled && <span className="text-[11px] text-muted">Coming soon</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

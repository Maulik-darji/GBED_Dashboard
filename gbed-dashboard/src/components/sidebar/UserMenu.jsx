import clsx from 'clsx'
import { ChevronsUpDown, LayoutList, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useSidebarLayout } from '../../store/sidebarLayoutStore'
import { useThemeStore } from '../../store/themeStore'
import usePopover from '../ui/usePopover'

const appearance = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
]

function Avatar({ name }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-hover text-sm font-bold">
      {name?.[0]?.toUpperCase()}
    </span>
  )
}

// Card at the bottom of the sidebar. Opens upward: appearance + sign out.
export default function UserMenu({ collapsed }) {
  const { user, logout } = useAuthStore()
  const { theme, setTheme } = useThemeStore()
  const { open, toggle, ref } = usePopover()
  const setEditing = useSidebarLayout((s) => s.setEditing)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        title={collapsed ? user.name : undefined}
        className={clsx(
          'flex w-full items-center gap-2.5 rounded-ui p-1.5 text-left transition hover:bg-hover',
          collapsed && 'justify-center',
        )}
      >
        <Avatar name={user.name} />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{user.name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <ChevronsUpDown size={15} className="text-muted" />
          </>
        )}
      </button>

      {open && (
        <div className={clsx(
          // phones: open upward inside the sidebar; desktop: open to the right of it
          'anim-pop absolute bottom-full left-0 z-30 mb-2 w-full rounded-ui border border-line bg-card p-2 shadow-xl',
          'lg:bottom-0 lg:left-full lg:mb-0 lg:w-64',
          collapsed ? 'lg:ml-2' : 'lg:ml-3',
        )}>
          <div className="flex items-center gap-2.5 p-2">
            <Avatar name={user.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{user.name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <span className="rounded-md bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">
              {user.role}
            </span>
          </div>

          <div className="my-1 border-t border-line" />
          <p className="px-2 pb-1.5 pt-1 font-mono text-[10px] uppercase tracking-wider text-muted">Appearance</p>
          <div className="mx-1 mb-2 grid grid-cols-3 gap-1 rounded-lg bg-page p-1">
            {appearance.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={clsx(
                  'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition',
                  theme === id ? 'bg-hover text-text' : 'text-muted hover:text-text',
                )}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          <div className="my-1 border-t border-line" />
          <button
            type="button"
            onClick={() => {
              toggle()
              setEditing(true)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-hover"
          >
            <LayoutList size={15} /> Rearrange sidebar
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-danger hover:bg-danger-bg"
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

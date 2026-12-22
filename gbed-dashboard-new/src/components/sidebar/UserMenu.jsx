import clsx from 'clsx'
import { ChevronsUpDown, LogOut, PencilLine, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { isRearranged, useSidebarLayout } from '../../store/sidebarLayoutStore'
import ChangeNameDialog from '../settings/ChangeNameDialog'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'

function Avatar({ name }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-hover text-sm font-bold">
      {name?.[0]?.toUpperCase()}
    </span>
  )
}

// Card at the bottom of the sidebar. Opens upward: change name, sidebar back to its first order, sign out.
export default function UserMenu({ collapsed }) {
  const { user, logout } = useAuthStore()
  const { open, toggle, ref } = usePopover()
  const place = useMenuPlace(open, ref, 'desktop')
  const [renaming, setRenaming] = useState(false)
  const { layout, reset } = useSidebarLayout()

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
        <div data-menu style={place} className="anim-pop z-30 overflow-y-auto rounded-ui border border-line bg-card p-2 shadow-xl lg:w-64">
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
          <button
            type="button"
            onClick={() => {
              toggle()
              setRenaming(true)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-hover"
          >
            <PencilLine size={15} /> Change name
          </button>
          {isRearranged(layout) && (
            <button
              type="button"
              onClick={() => {
                toggle()
                reset()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-hover"
            >
              <RotateCcw size={15} /> Reset sidebar order
            </button>
          )}
          <button
            type="button"
            onClick={async () => { const r = await logout(); if (!r.ok) window.alert(r.error) }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-danger hover:bg-danger-bg"
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
      {renaming && <ChangeNameDialog onClose={() => setRenaming(false)} />}
    </div>
  )
}

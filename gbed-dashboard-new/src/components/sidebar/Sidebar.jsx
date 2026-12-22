import clsx from 'clsx'
import { ChevronLeft, Plus, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink } from 'react-router-dom'
import logo from '../../assets/patel-logo-dark.png'
import { navItems } from '../../config/navigation'
import { useApprovalQueue } from '../../hooks/useApprovals'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useAuthStore } from '../../store/authStore'
import { usePermissionStore } from '../../store/permissionStore'
import { isFixed, stepped, useSidebarLayout } from '../../store/sidebarLayoutStore'
import Notifications from './Notifications'
import CompanySelector from './CompanySelector'
import PlatformSelector from './PlatformSelector'
import UserMenu from './UserMenu'
import useHoldToMove from './useHoldToMove'

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const user = useAuthStore((s) => s.user)
  const canOpen = useAuthStore((s) => s.canOpen)
  useAuthStore((s) => s.user?.pages) // re-render when access changes

  const asideRef = useRef(null)
  const { layout: saved, setLayout } = useSidebarLayout()
  // Press and hold an item, then drag it up or down
  const { drag, ghostRef, start } = useHoldToMove({ layout: saved, asideRef, onDrop: setLayout })
  const layout = drag?.layout ?? saved
  const approvalCount = useApprovalQueue().length
  // Admins: new accounts waiting for approval, shown next to Settings
  const isAdmin = user?.role === 'admin'
  const loadPeople = usePermissionStore((s) => s.load)
  const requestCount = usePermissionStore((s) => s.people.filter((p) => p.status === 'pending').length)
  useEffect(() => {
    if (!isAdmin) return undefined
    loadPeople()
    const t = setInterval(() => document.visibilityState === 'visible' && loadPeople(), 60_000)
    return () => clearInterval(t)
  }, [isAdmin, loadPeople])
  // On phones the menu slides over the page at full width, so it always shows names
  const wide = useMediaQuery('(min-width: 1024px)')
  const narrow = collapsed && wide
  const pad = narrow ? 'px-4 lg:px-3' : 'px-4'

  // One part of the sidebar, as it normally looks. Null when the user may not see it.
  const renderPart = (id, first) => {
    if (id === 'platform') return <PlatformSelector collapsed={narrow} />
    if (id === 'company') return <CompanySelector collapsed={narrow} />
    if (id === 'notifications') return <Notifications collapsed={narrow} onGo={onCloseMobile} />
    if (id === 'user') return <UserMenu collapsed={narrow} />
    if (id === 'gap') return <div className="h-3" />
    if (id === 'title:ai') {
      return (
        <div className={first ? '' : 'pt-3'}>
          {narrow && <div className="mx-2 mb-2 hidden border-t border-line lg:block" />}
          <p className={clsx('mb-0.5 px-3 font-mono text-[10px] uppercase tracking-wider text-muted', narrow && 'lg:hidden')}>AI Center</p>
        </div>
      )
    }
    if (id === 'create') {
      if (!canOpen('poster')) return null
      return (
        <Link
          to="/ai/poster"
          state={{ fresh: true }}
          onClick={onCloseMobile}
          title={narrow ? 'Create post' : undefined}
          className="my-1 flex h-11 items-center justify-center gap-2 rounded-ui bg-brand text-[13px] font-bold text-on-brand transition hover:bg-brand-hover"
        >
          <Plus size={16} />
          <span className={clsx(narrow && 'lg:hidden')}>Create post</span>
        </Link>
      )
    }
    const page = navItems.find((i) => i.key === id)
    if (!page || !canOpen(id)) return null
    const { label, to, icon: Icon } = page
    return (
      <NavLink
        to={to}
        end={to === '/'}
        onClick={onCloseMobile}
        title={narrow ? label : undefined}
        className={({ isActive }) => clsx(
          'group flex h-10 items-center gap-3 rounded-ui px-3 text-[14.5px] transition',
          narrow && 'lg:justify-center lg:px-0',
          isActive ? 'bg-hover font-bold text-text' : 'font-medium text-muted hover:bg-hover/60 hover:text-text',
        )}
      >
        {({ isActive }) => (
          <>
            <Icon size={17} className={isActive ? 'text-brand' : ''} />
            <span className={clsx('flex-1', narrow && 'lg:hidden')}>{label}</span>
            {id === 'approvals' && approvalCount > 0 && (
              <span className={clsx('rounded-full bg-warn px-1.5 text-[11px] font-bold text-white', narrow && 'lg:hidden')}>{approvalCount}</span>
            )}
            {id === 'settings' && isAdmin && requestCount > 0 && (
              <span title={`${requestCount} access request${requestCount === 1 ? '' : 's'}`} className={clsx('rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand', narrow && 'lg:hidden')}>{requestCount}</span>
            )}
          </>
        )}
      </NavLink>
    )
  }

  const zone = (id) =>
    layout[id].map((part) => [part, renderPart(part, part === layout[id][0])]).filter(([, el]) => el)
  // One item with what makes it movable. Alt + up / down does the same from the keyboard.
  const row = ([part, el]) => isFixed(part) ? <div key={part}>{el}</div> : (
    <div
      key={part}
      data-part={part}
      onPointerDown={(e) => start(e, part)}
      onDragStart={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
        e.preventDefault()
        setLayout(stepped(saved, part, e.key === 'ArrowUp' ? -1 : 1, (p) => renderPart(p)))
        requestAnimationFrame(() => asideRef.current?.querySelector(`[data-part="${part}"] :is(a, button)`)?.focus())
      }}
      className={clsx('select-none rounded-ui [-webkit-touch-callout:none]', drag?.part === part && 'bg-brand/10 outline-1 outline-dashed outline-brand/50 *:invisible')}
    >
      {el}
    </div>
  )
  const top = zone('top')
  const bottom = zone('bottom')

  return (
    <aside
      ref={asideRef}
      className={clsx(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line bg-sidebar py-4 transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
        narrow ? 'w-[248px] lg:w-[72px]' : 'w-[248px] lg:w-[248px]',
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
      )}
    >
      {/* Logo + collapse button */}
      <div className={clsx('relative mb-5 flex h-9 items-center', narrow ? 'lg:justify-center lg:px-0' : '', 'px-5')}>
        <Link to="/" className="flex items-center" onClick={onCloseMobile}>
          {narrow ? (
            <>
              <img src={logo} alt="Patel" className="h-6 w-auto lg:hidden" />
              <span className="hidden h-9 w-9 items-center justify-center rounded-lg bg-hover text-sm font-extrabold lg:flex">P</span>
            </>
          ) : (
            <img src={logo} alt="Patel" className="h-6 w-auto" />
          )}
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Show menu names' : 'Hide menu names'}
          className="absolute -right-3 top-1.5 hidden h-6 w-6 items-center justify-center rounded-full border border-line bg-sidebar text-muted transition hover:text-text lg:flex"
        >
          <ChevronLeft size={14} className={clsx('transition', collapsed && 'rotate-180')} />
        </button>
        <button type="button" onClick={onCloseMobile} aria-label="Close menu" className="ml-auto text-muted lg:hidden">
          <X size={20} />
        </button>
      </div>

      {top.length > 0 && <div className={clsx('mb-5 space-y-2', pad)}>{top.map(row)}</div>}

      {/* Menu: scrolls and takes the free space */}
      <nav className={clsx('flex-1 space-y-1 overflow-y-auto overscroll-y-none', pad)}>{zone('middle').map(row)}</nav>

      {bottom.length > 0 && <div className={clsx('mt-3 space-y-1 border-t border-line pt-3', pad)}>{bottom.map(row)}</div>}

      {/* The item being moved, under the pointer */}
      {drag && createPortal(
        <div aria-hidden="true" className={clsx('fixed inset-0 z-50', drag.moved ? 'cursor-grabbing' : 'pointer-events-none')}>
          <div ref={ghostRef} inert style={drag.box} className="pointer-events-none absolute rounded-ui bg-card shadow-xl ring-1 ring-brand/40">
            {renderPart(drag.part)}
          </div>
        </div>,
        document.body,
      )}
    </aside>
  )
}

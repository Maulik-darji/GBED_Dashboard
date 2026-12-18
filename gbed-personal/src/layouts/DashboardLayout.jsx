import { Menu } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import Sidebar from '../components/sidebar/Sidebar'
import { DEMO } from '../config/demo'
import { useAuthStore } from '../store/authStore'

const KEY = 'gbed-personal-sidebar-collapsed'

// The page on screen, and whether it opened where it was last scrolled. Kept
// outside React so running the effect twice (dev mode) is harmless.
let current = { page: null, restore: true }

// Published, Scheduled and Draft are tabs of one page: switching between them
// keeps the page in place instead of opening it again.
const pageOf = (pathname) => pathname.replace(/^\/posts\/(published|scheduled|draft)$/, '/posts')

// Sidebar on the left, the current page on the right.
export default function DashboardLayout() {
  // Opening another page starts at the top. After a refresh, going back, or
  // returning from a post to its list, the page is put where it was scrolled
  // (remembered per page for this browser tab).
  const page = pageOf(useLocation().pathname)
  const goingBack = useNavigationType() === 'POP'
  // Layout effect: stops listening before the old page's shrinking can save a wrong place
  useLayoutEffect(() => {
    const key = `gbed-personal-scroll:${page}`
    const save = () => sessionStorage.setItem(key, String(Math.round(window.scrollY)))
    let frame
    if (page !== current.page) {
      const fromInside = current.page?.startsWith(`${page}/`) && page !== '/'
      current = { page, restore: current.page === null || goingBack || fromInside }
    }
    if (current.restore) {
      // Pages load in pieces, so keep trying for a moment until it is tall enough.
      const y = Number(sessionStorage.getItem(key)) || 0
      const started = Date.now()
      const restore = () => {
        if (document.documentElement.scrollHeight - window.innerHeight >= y || Date.now() - started > 2500) window.scrollTo(0, y)
        else frame = requestAnimationFrame(restore)
      }
      if (y) restore()
      else window.scrollTo(0, 0)
    } else {
      window.scrollTo(0, 0)
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', save)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new page moves the scroll, not a change of `goingBack`
  }, [page])

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === '1')
  const canOpen = useAuthStore((s) => s.canOpen)
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? '0' : '1')
    setCollapsed(!collapsed)
  }

  return (
    <div className="flex min-h-screen bg-page text-text">
      <Sidebar
        collapsed={collapsed}
        onToggle={toggle}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* dark overlay behind the sidebar on phones */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-page/90 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className="rounded-lg p-1.5 hover:bg-hover">
            <Menu size={20} />
          </button>
          <span className="font-bold">GBED Personal</span>
        </div>
        {DEMO && (
          <div className="border-b border-warn/30 bg-warn/10 px-4 py-1.5 text-center text-xs text-warn">
            Demo data is on: sample posts and numbers are mixed in.{' '}
            {canOpen('settings') && <Link to="/settings" className="font-bold underline">Turn off in Settings</Link>}
          </div>
        )}
        {/* Each page fades in when you open it */}
        <div key={page} className="anim-page">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

import { Menu } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/sidebar/Sidebar'

const KEY = 'gbed-sidebar-collapsed'

// Sidebar on the left, the current page on the right.
export default function DashboardLayout() {
  // Start every new page at the top (not where the last page was scrolled to)
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === '1')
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
          <span className="font-bold">GBED Dashboard</span>
        </div>
        {/* Each page fades in when you open it */}
        <div key={pathname} className="anim-page">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

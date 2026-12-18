import { Navigate } from 'react-router-dom'
import { navItems } from '../config/navigation'
import { useAuthStore } from '../store/authStore'

// Wraps a page. If this person can't open it (role rule + their own exceptions,
// decided by the server), send them to the first page they can.
export default function RequirePermission({ page, children }) {
  const canOpen = useAuthStore((s) => s.canOpen)
  useAuthStore((s) => s.user?.pages) // re-render when the admin changes access

  const logout = useAuthStore((s) => s.logout)
  const fallback = navItems.find((i) => i.key !== 'master' && canOpen(i.key))
  if (canOpen(page)) return children
  if (fallback) return <Navigate to={fallback.to} replace />

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-8 text-center">
      <p className="text-lg font-bold">No pages available</p>
      <p className="mt-1 text-sm text-muted">Ask the admin to give you access.</p>
      <button type="button" onClick={async () => { const r = await logout(); if (!r.ok) window.alert(r.error) }} className="mt-4 rounded-ui border border-line px-4 py-2 text-sm font-bold hover:bg-hover">Sign out</button>
    </div>
  )
}

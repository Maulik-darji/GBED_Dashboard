import { Navigate } from 'react-router-dom'
import { navItems } from '../config/navigation'
import { useAuthStore } from '../store/authStore'
import { usePermissionStore } from '../store/permissionStore'

// Wraps a page. If the user's role can't open it, send them to the first page they can.
export default function RequirePermission({ page, children }) {
  const user = useAuthStore((s) => s.user)
  const can = usePermissionStore((s) => s.can)
  usePermissionStore((s) => s.permissions)

  if (can(user.role, page)) return children

  const fallback = navItems.find((i) => can(user.role, i.key))
  if (fallback) return <Navigate to={fallback.to} replace />

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-8 text-center">
      <p className="text-lg font-bold">No pages available</p>
      <p className="mt-1 text-sm text-muted">Ask the admin to give your role access.</p>
    </div>
  )
}

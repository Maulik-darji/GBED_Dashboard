import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import SplashScreen from './ui/SplashScreen'

export default function ProtectedRoute({ roles }) {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const location = useLocation()

  // Wait for the server to say who is signed in before showing anything
  if (status === 'loading') return <SplashScreen />

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Signed in with a temporary password: choosing their own comes first
  if (user.mustChangePassword && location.pathname !== '/set-password') {
    return <Navigate to="/set-password" replace />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

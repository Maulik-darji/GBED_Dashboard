import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import RequirePermission from './components/RequirePermission'
import DashboardLayout from './layouts/DashboardLayout'
import Login from './pages/Login'

// Each page downloads only when it is first opened, so sign-in loads fast.
const Home = lazy(() => import('./pages/Home'))
const MasterHome = lazy(() => import('./pages/MasterHome'))
const Planner = lazy(() => import('./pages/Planner'))
const Approvals = lazy(() => import('./pages/Approvals'))
const PostDetail = lazy(() => import('./pages/PostDetail'))
const PostsPage = lazy(() => import('./pages/PostsPage'))
const Settings = lazy(() => import('./pages/Settings'))
const MediaCollector = lazy(() => import('./pages/ai/MediaCollector'))
const Poster = lazy(() => import('./pages/ai/Poster'))
const Researcher = lazy(() => import('./pages/ai/Researcher'))
const Publisher = lazy(() => import('./pages/Publisher'))

// `page` matches a key in src/config/navigation.js (used for RBAC).
const guarded = (page, element) => (
  <RequirePermission page={page}>
    <Suspense fallback={<PageLoading />}>{element}</Suspense>
  </RequirePermission>
)

function PageLoading() {
  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center">
      <span className="splash-bar" aria-hidden="true" />
      <span className="sr-only">Loading page</span>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Everything below needs a signed-in user */}
      <Route element={<ProtectedRoute />}>
        {/* Master Home is a full page of its own, without the sidebar */}
        <Route path="/master" element={guarded('master', <MasterHome />)} />
        <Route element={<DashboardLayout />}>
          <Route path="/" element={guarded('home', <Home />)} />
          <Route path="/posts" element={<Navigate to="/posts/scheduled" replace />} />
          <Route path="/posts/:status" element={guarded('posts', <PostsPage />)} />
          <Route path="/posts/:status/:postId" element={guarded('posts', <PostDetail />)} />
          <Route path="/ai/researcher" element={guarded('researcher', <Researcher />)} />
          <Route path="/ai/poster" element={guarded('poster', <Poster />)} />
          <Route path="/ai/media" element={guarded('media', <MediaCollector />)} />
          {/* Personal copy: real posting to your own accounts */}
          <Route path="/publisher" element={guarded('publisher', <Publisher />)} />
          <Route path="/approvals" element={guarded('approvals', <Approvals />)} />
          {/* Old address of the content calendar */}
          <Route path="/calendar" element={<Navigate to="/posts" replace />} />
          <Route path="/planner" element={guarded('planner', <Planner />)} />
          <Route path="/settings" element={guarded('settings', <Settings />)} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

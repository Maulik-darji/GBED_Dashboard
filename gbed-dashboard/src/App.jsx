import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import RequirePermission from './components/RequirePermission'
import DashboardLayout from './layouts/DashboardLayout'
import Home from './pages/Home'
import MasterHome from './pages/MasterHome'
import Login from './pages/Login'
import Planner from './pages/Planner'
import Approvals from './pages/Approvals'
import PostDetail from './pages/PostDetail'
import PostsPage from './pages/PostsPage'
import Settings from './pages/Settings'
import MediaCollector from './pages/ai/MediaCollector'
import Poster from './pages/ai/Poster'
import Researcher from './pages/ai/Researcher'

// `page` matches a key in src/config/navigation.js (used for RBAC).
const guarded = (page, element) => <RequirePermission page={page}>{element}</RequirePermission>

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
          <Route path="/approvals" element={guarded('approvals', <Approvals />)} />
          <Route path="/planner" element={guarded('planner', <Planner />)} />
          <Route path="/settings" element={guarded('settings', <Settings />)} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/*
 * Vector RMS — App.jsx
 * Author: J. Fuentes
 * Created: 2026-06-18  |  Last updated: 2026-06-19  |  v5.1
 *
 * Root component — AuthProvider, route definitions, role-based Guards.
 */

import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext.jsx'
import Sidebar from './components/Sidebar.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Programs from './pages/Programs.jsx'
import ProgramDetail from './pages/ProgramDetail.jsx'
import Resources from './pages/Resources.jsx'
import ResourceProfile from './pages/ResourceProfile.jsx'
import Teams from './pages/Teams.jsx'
import Insights from './pages/Insights.jsx'
import ImportExport from './pages/ImportExport.jsx'
import MyTasks from './pages/MyTasks.jsx'
import AccessControl from './pages/AccessControl.jsx'

// Role helpers
const can = (user, ...roles) => user && roles.includes(user.role)
const isAdmin    = u => can(u, 'admin')
const isManager  = u => can(u, 'admin', 'manager')
const isPM       = u => can(u, 'admin', 'manager', 'project_manager')
const isAny      = u => can(u, 'admin', 'manager', 'project_manager', 'engineer')

// Route guard: redirect to / if role not allowed
function Guard({ allow, children }) {
  const { user } = useAuth()
  if (!allow(user)) return <Navigate to="/" replace />
  return children
}

function ProtectedLayout() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#0D1117', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24"
            fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            style={{ animation: 'spin 1.5s linear infinite' }}>
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
          </svg>
          <span style={{ fontFamily: 'monospace', fontSize: 13, color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>
            VECTOR RMS
          </span>
          <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
        </div>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" state={{ from: location }} replace />

  return (
    <div className="flex min-h-screen bg-canvas text-ink font-sans">
      <Sidebar />
      <main className="flex-1 min-w-0 px-6 py-6 overflow-x-hidden">
        <Routes>
          {/* All roles */}
          <Route path="/"         element={<Dashboard />} />
          <Route path="/my-tasks" element={<MyTasks />} />
          <Route path="/programs" element={<Programs />} />
          <Route path="/programs/:id" element={<ProgramDetail />} />

          {/* Manager + Admin only */}
          <Route path="/resources"     element={<Guard allow={isManager}><Resources /></Guard>} />
          <Route path="/resources/:id" element={<Guard allow={isManager}><ResourceProfile /></Guard>} />
          <Route path="/teams"         element={<Guard allow={isManager}><Teams /></Guard>} />
          <Route path="/insights"      element={<Guard allow={isManager}><Insights /></Guard>} />

          {/* Admin only */}
          <Route path="/import-export"  element={<Guard allow={isAdmin}><ImportExport /></Guard>} />
          <Route path="/access-control" element={<Guard allow={isAdmin}><AccessControl /></Guard>} />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function LoginRoute() {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) return <Navigate to="/" replace />
  return <Login />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/*"     element={<ProtectedLayout />} />
      </Routes>
    </AuthProvider>
  )
}

/*
 * Vector RMS — Sidebar.jsx
 * Author: J. Fuentes
 * Created: 2026-06-18  |  Last updated: 2026-06-19  |  v5.1
 *
 * Main navigation sidebar. Nav items filtered by user role.
 */

import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import {
  Gauge, LayoutDashboard, FolderKanban, Users, UsersRound,
  Lightbulb, ArrowLeftRight, ChevronLeft, ChevronRight,
  LogOut, ClipboardList, Shield,
} from 'lucide-react'

// Role-based nav visibility
// manager is above project_manager in hierarchy
const NAV_ITEMS = [
  { to: '/',              label: 'Dashboard',       icon: LayoutDashboard, end: true,  roles: ['admin','manager','project_manager','engineer'] },
  { to: '/my-tasks',      label: 'My Tasks',        icon: ClipboardList,               roles: ['admin','manager','project_manager','engineer'] },
  { to: '/programs',      label: 'Programs',        icon: FolderKanban,                roles: ['admin','manager','project_manager','engineer'] },
  { to: '/resources',     label: 'Resources',       icon: Users,                       roles: ['admin','manager'] },
  { to: '/teams',         label: 'Teams',           icon: UsersRound,                  roles: ['admin','manager'] },
  { to: '/insights',      label: 'Intelligence',    icon: Lightbulb,                   roles: ['admin','manager'] },
  { to: '/import-export', label: 'Import / Export', icon: ArrowLeftRight,              roles: ['admin'] },
  { to: '/access-control',label: 'Access Control',  icon: Shield,                      roles: ['admin'] },
]

const APP_VERSION = 'v5.1'
const AUTHOR      = 'J. Fuentes'

const ROLE_COLOR = {
  admin:           '#60A5FA',
  manager:         '#C084FC',
  project_manager: '#4ADE80',
  engineer:        '#F97316',
}
const ROLE_LABEL = {
  admin:           'Admin',
  manager:         'Manager',
  project_manager: 'Prog. Manager',
  engineer:        'Engineer',
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const { user, logout }          = useAuth()
  const navigate                  = useNavigate()

  function handleLogout() { logout(); navigate('/login', { replace: true }) }

  // Filter nav items by role
  const visibleNav = NAV_ITEMS.filter(item =>
    !user || item.roles.includes(user.role)
  )

  return (
    <aside
      className={`shrink-0 bg-structural text-white flex flex-col transition-all duration-200 relative ${collapsed ? 'w-[56px]' : 'w-64'}`}
      style={{ height: '100vh', position: 'sticky', top: 0, overflowY: 'auto', overflowX: 'hidden' }}>

      {/* Collapse toggle */}
      <button onClick={() => setCollapsed(c => !c)}
        className="absolute -right-3 top-6 z-10 w-6 h-6 rounded-full bg-structural border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:border-white/40 transition-colors"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>

      {/* Logo */}
      <div className={`border-b border-white/10 shrink-0 ${collapsed ? 'px-3 py-4' : 'px-5 py-4'}`}>
        <div className="flex items-center gap-2.5 mb-1">
          <Gauge className="w-6 h-6 text-accent shrink-0" strokeWidth={2.5} />
          {!collapsed && <span className="font-mono text-xl font-bold tracking-[0.22em] text-white">VECTOR</span>}
        </div>
        {!collapsed && (
          <p className="text-[10px] font-mono tracking-[0.12em] text-white/40 pl-[34px] uppercase leading-snug">
            Resource Management System
          </p>
        )}
      </div>

      {/* Nav */}
      <nav className={`flex-1 py-4 flex flex-col gap-1 ${collapsed ? 'px-2' : 'px-3'}`}>
        {visibleNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md font-medium transition-colors ${
                collapsed ? 'px-2 py-2 justify-center' : 'px-3 py-2 text-sm'
              } ${isActive ? 'bg-accent text-white' : 'text-white/65 hover:bg-white/5 hover:text-white'}`
            }
            title={collapsed ? label : undefined}>
            <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
            {!collapsed && label}
          </NavLink>
        ))}
      </nav>

      {/* User section — sticky at bottom */}
      <div className="shrink-0 border-t border-white/10">
        {user && (
          collapsed ? (
            <div className="flex flex-col items-center gap-2 py-3">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                style={{ background: ROLE_COLOR[user.role] || '#3FA0D6' }}
                title={`${user.name} (${ROLE_LABEL[user.role] || user.role})`}>
                {(user.initials || user.name || '?').slice(0,2).toUpperCase()}
              </div>
              <button onClick={handleLogout} title="Sign out"
                className="p-1 rounded text-white/30 hover:text-white/70 hover:bg-white/10 transition-colors">
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                  style={{ background: ROLE_COLOR[user.role] || '#3FA0D6' }}>
                  {(user.initials || user.name || '?').slice(0,2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white/85 truncate">{user.name}</p>
                  <p className="text-[10px] font-semibold mt-0.5"
                    style={{ color: ROLE_COLOR[user.role] || '#9CA3AF' }}>
                    {ROLE_LABEL[user.role] || user.role}
                  </p>
                </div>
                <button onClick={handleLogout} title="Sign out"
                  className="shrink-0 p-1.5 rounded-md text-white/30 hover:text-white/80 hover:bg-white/10 transition-colors">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )
        )}
        {!collapsed && (
          <div className="px-5 pb-3 border-t border-white/5">
            <p className="text-[10px] font-mono text-white/20 mt-2">{APP_VERSION} · {AUTHOR}</p>
          </div>
        )}
      </div>
    </aside>
  )
}

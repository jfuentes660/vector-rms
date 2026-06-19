/*
 * Vector RMS — AccessControl.jsx
 * Author: J. Fuentes
 * Created: 2026-06-19  |  Last updated: 2026-06-19  |  v5.1
 *
 * Access Control — admin-only user management (create, edit, deactivate, delete).
 */

import { useEffect, useState, useMemo } from 'react'
import {
  UserPlus, Pencil, Trash2, Check, X, Shield,
  User, RefreshCw, Eye, EyeOff, AlertTriangle,
} from 'lucide-react'
import api from '../api.js'
import { useAuth } from '../AuthContext.jsx'
import { Card, LoadingState, inputClass } from '../components/ui.jsx'

// ── Constants ─────────────────────────────────────────────────────────────────

const ROLES = [
  { value: 'admin',           label: 'Admin',                       color: '#60A5FA', desc: 'Full access + user management' },
  { value: 'manager',         label: 'Manager / Director',          color: '#C084FC', desc: 'Read programs, full intelligence, workforce analytics' },
  { value: 'project_manager', label: 'Program Manager / Project Eng', color: '#4ADE80', desc: 'Write assigned programs, no resources page' },
  { value: 'engineer',        label: 'Engineer',                    color: '#F97316', desc: 'Own tasks only' },
]

const ROLE_MAP = Object.fromEntries(ROLES.map(r => [r.value, r]))

const EMPTY_FORM = {
  username: '', password: '', role: 'engineer', resource_id: '',
}

// ── Role badge ────────────────────────────────────────────────────────────────

function RoleBadge({ role }) {
  const r = ROLE_MAP[role]
  if (!r) return <span className="text-[11px] text-muted font-mono">{role}</span>
  return (
    <span className="text-[11px] px-2 py-0.5 rounded-full font-medium"
      style={{ background: `${r.color}18`, color: r.color, border: `0.5px solid ${r.color}40` }}>
      {r.label}
    </span>
  )
}

// ── User form (create or edit) ────────────────────────────────────────────────

function UserForm({ initial, resources, onSave, onCancel, saving, isEdit, currentUserId }) {
  const [form, setForm]       = useState(initial || EMPTY_FORM)
  const [showPw, setShowPw]   = useState(false)
  const [error, setError]     = useState(null)

  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }))

  async function handleSubmit() {
    setError(null)
    if (!form.username.trim()) return setError('Username is required')
    if (!isEdit && form.password.length < 6) return setError('Password must be at least 6 characters')
    if (isEdit && form.password && form.password.length < 6) return setError('Password must be at least 6 characters')
    await onSave(form)
  }

  const isSelf = isEdit && initial?.id === currentUserId

  return (
    <div className="bg-surface border border-accent/30 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">{isEdit ? 'Edit User' : 'Add New User'}</h3>
        <button onClick={onCancel} className="text-muted hover:text-ink"><X className="w-4 h-4" /></button>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-status-red/10 border border-status-red/30 rounded-lg px-3 py-2">
          <AlertTriangle className="w-3.5 h-3.5 text-status-red shrink-0" />
          <span className="text-xs text-status-red">{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Username */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] uppercase tracking-wide text-muted">Username *</label>
          <input value={form.username} onChange={set('username')}
            disabled={isEdit}
            placeholder="firstname.lastname"
            className={`${inputClass} text-sm ${isEdit ? 'opacity-60 cursor-not-allowed' : ''}`} />
          {isEdit && <p className="text-[10px] text-faint">Username cannot be changed after creation</p>}
        </div>

        {/* Password */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] uppercase tracking-wide text-muted">
            {isEdit ? 'New Password (leave blank to keep current)' : 'Password *'}
          </label>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              placeholder={isEdit ? 'Enter new password…' : 'Min 6 characters'}
              className={`${inputClass} text-sm pr-8`} />
            <button type="button" onClick={() => setShowPw(v => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
              {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Role */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] uppercase tracking-wide text-muted">Role *</label>
          <select value={form.role} onChange={set('role')}
            disabled={isSelf}
            className={`${inputClass} text-sm ${isSelf ? 'opacity-60 cursor-not-allowed' : ''}`}>
            {ROLES.map(r => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          {form.role && ROLE_MAP[form.role] && (
            <p className="text-[10px] text-faint">{ROLE_MAP[form.role].desc}</p>
          )}
          {isSelf && <p className="text-[10px] text-status-amber">Cannot change your own role</p>}
        </div>

        {/* Resource link */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] uppercase tracking-wide text-muted">
            Linked Engineer Profile
          </label>
          <select value={form.resource_id || ''} onChange={set('resource_id')} className={`${inputClass} text-sm`}>
            <option value="">No profile link</option>
            {resources.map(r => (
              <option key={r.id} value={r.id}>{r.name} — {r.title}</option>
            ))}
          </select>
          <p className="text-[10px] text-faint">Links this account to an engineer profile for My Tasks</p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
        <button onClick={onCancel} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">
          Cancel
        </button>
        <button onClick={handleSubmit} disabled={saving}
          className="flex items-center gap-1.5 text-xs font-medium px-4 py-1.5 rounded-md bg-accent text-white disabled:opacity-50 hover:bg-accent/90">
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create User'}
        </button>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AccessControl() {
  const { user: currentUser } = useAuth()
  const [users, setUsers]       = useState([])
  const [resources, setResources] = useState([])
  const [loading, setLoading]   = useState(true)
  const [showAdd, setShowAdd]   = useState(false)
  const [editingUser, setEditingUser] = useState(null)   // full user object
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState(null)
  const [success, setSuccess]   = useState(null)
  const [filterRole, setFilterRole] = useState('all')
  const [search, setSearch]     = useState('')

  const load = async () => {
    const [ur, rr] = await Promise.all([api.get('/users'), api.get('/resources')])
    setUsers(ur.data)
    setResources(rr.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function flash(msg, isError = false) {
    if (isError) { setError(msg); setTimeout(() => setError(null), 4000) }
    else { setSuccess(msg); setTimeout(() => setSuccess(null), 3000) }
  }

  async function handleCreate(form) {
    setSaving(true)
    try {
      await api.post('/users', {
        username:    form.username.trim().toLowerCase(),
        password:    form.password,
        role:        form.role,
        resource_id: form.resource_id || null,
      })
      await load()
      setShowAdd(false)
      flash('User created successfully')
    } catch (e) {
      flash(e.response?.data?.detail || 'Failed to create user', true)
    } finally { setSaving(false) }
  }

  async function handleEdit(form) {
    setSaving(true)
    try {
      const patch = { role: form.role, resource_id: form.resource_id || null }
      if (form.password) patch.password = form.password
      await api.patch(`/users/${editingUser.id}`, patch)
      await load()
      setEditingUser(null)
      flash('User updated')
    } catch (e) {
      flash(e.response?.data?.detail || 'Failed to update user', true)
    } finally { setSaving(false) }
  }

  async function handleToggleActive(u) {
    if (u.id === currentUser.id) return flash('Cannot deactivate your own account', true)
    try {
      await api.patch(`/users/${u.id}`, { is_active: !u.is_active })
      await load()
      flash(`User ${u.is_active ? 'deactivated' : 'activated'}`)
    } catch (e) {
      flash(e.response?.data?.detail || 'Failed to update', true)
    }
  }

  async function handleDelete(u) {
    if (u.id === currentUser.id) return flash('Cannot delete your own account', true)
    if (!window.confirm(`Delete user "${u.username}"? This cannot be undone.`)) return
    try {
      await api.delete(`/users/${u.id}`)
      await load()
      flash('User deleted')
    } catch (e) {
      flash(e.response?.data?.detail || 'Failed to delete', true)
    }
  }

  const filtered = useMemo(() => users.filter(u => {
    if (filterRole !== 'all' && u.role !== filterRole) return false
    if (search) {
      const q = search.toLowerCase()
      return u.username.includes(q) || (u.resource_name || '').toLowerCase().includes(q)
    }
    return true
  }), [users, filterRole, search])

  const counts = useMemo(() => {
    const c = {}
    ROLES.forEach(r => { c[r.value] = users.filter(u => u.role === r.value).length })
    return c
  }, [users])

  if (loading) return <LoadingState message="Loading users…" />

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink flex items-center gap-2">
            <Shield className="w-5 h-5 text-accent" />Access Control
          </h1>
          <p className="text-sm text-muted mt-1">{users.length} users · Admin only</p>
        </div>
        <button onClick={() => { setShowAdd(true); setEditingUser(null) }}
          disabled={showAdd}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-50">
          <UserPlus className="w-3.5 h-3.5" /> Add User
        </button>
      </div>

      {/* Flash messages */}
      {error && (
        <div className="flex items-center gap-2 bg-status-red/10 border border-status-red/30 rounded-lg px-4 py-2.5">
          <AlertTriangle className="w-4 h-4 text-status-red shrink-0" />
          <span className="text-sm text-status-red">{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 bg-status-green/10 border border-status-green/30 rounded-lg px-4 py-2.5">
          <Check className="w-4 h-4 text-status-green shrink-0" />
          <span className="text-sm text-status-green">{success}</span>
        </div>
      )}

      {/* Add form */}
      {showAdd && !editingUser && (
        <UserForm
          resources={resources}
          onSave={handleCreate}
          onCancel={() => setShowAdd(false)}
          saving={saving}
          isEdit={false}
          currentUserId={currentUser.id}
        />
      )}

      {/* Role summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {ROLES.map(r => (
          <button key={r.value} onClick={() => setFilterRole(v => v === r.value ? 'all' : r.value)}
            className={`text-left bg-surface border rounded-xl p-3 transition-colors ${filterRole === r.value ? 'border-accent/50 bg-accent/5' : 'border-line hover:border-line/80'}`}>
            <p className="font-mono text-2xl font-bold" style={{ color: r.color }}>{counts[r.value] || 0}</p>
            <p className="text-xs font-medium text-ink mt-0.5">{r.label}</p>
            <p className="text-[10px] text-muted mt-0.5 leading-tight">{r.desc}</p>
          </button>
        ))}
      </div>

      {/* Search + filter */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <User className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search users…"
            className={`${inputClass} pl-7 text-sm w-full`} />
        </div>
        {filterRole !== 'all' && (
          <button onClick={() => setFilterRole('all')} className="text-xs text-accent hover:underline">
            Clear filter
          </button>
        )}
        <span className="text-xs text-muted ml-auto">{filtered.length} shown</span>
      </div>

      {/* User table */}
      <Card>
        <div className="overflow-x-auto -mx-4">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 text-left text-[11px] uppercase tracking-wide text-muted font-medium">User</th>
                <th className="px-4 py-2.5 text-left text-[11px] uppercase tracking-wide text-muted font-medium">Role</th>
                <th className="px-4 py-2.5 text-left text-[11px] uppercase tracking-wide text-muted font-medium">Linked Profile</th>
                <th className="px-4 py-2.5 text-left text-[11px] uppercase tracking-wide text-muted font-medium">Status</th>
                <th className="px-4 py-2.5 text-left text-[11px] uppercase tracking-wide text-muted font-medium">Created</th>
                <th className="px-4 py-2.5 w-28" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => {
                const isSelf = u.id === currentUser?.id
                const roleInfo = ROLE_MAP[u.role]
                return (
                  <tr key={u.id} className={`border-b border-line transition-colors hover:bg-surface/40 ${!u.is_active ? 'opacity-50' : ''}`}>
                    {/* User */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                          style={{ background: roleInfo?.color || '#3FA0D6' }}>
                          {u.username.slice(0,2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-ink text-xs flex items-center gap-1.5">
                            {u.username}
                            {isSelf && <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent">you</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    {/* Role */}
                    <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                    {/* Linked profile */}
                    <td className="px-4 py-3">
                      {u.resource_name ? (
                        <div>
                          <p className="text-xs text-ink">{u.resource_name}</p>
                          <p className="text-[11px] text-muted">{u.resource_title}</p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-faint">No profile linked</span>
                      )}
                    </td>
                    {/* Status */}
                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${u.is_active ? 'bg-status-green/15 text-status-green' : 'bg-line text-muted'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {/* Created */}
                    <td className="px-4 py-3 text-[11px] text-muted font-mono">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '—'}
                    </td>
                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        {/* Edit */}
                        <button onClick={() => { setEditingUser(u); setShowAdd(false) }}
                          className="p-1.5 rounded-md text-muted hover:text-accent hover:bg-accent/10 transition-colors"
                          title="Edit user">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {/* Toggle active */}
                        {!isSelf && (
                          <button onClick={() => handleToggleActive(u)}
                            className={`p-1.5 rounded-md transition-colors ${u.is_active ? 'text-muted hover:text-status-amber hover:bg-status-amber/10' : 'text-muted hover:text-status-green hover:bg-status-green/10'}`}
                            title={u.is_active ? 'Deactivate' : 'Activate'}>
                            {u.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {/* Delete */}
                        {!isSelf && (
                          <button onClick={() => handleDelete(u)}
                            className="p-1.5 rounded-md text-muted hover:text-status-red hover:bg-status-red/10 transition-colors"
                            title="Delete user">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted">
                    No users match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit form — shown below table */}
      {editingUser && (
        <UserForm
          initial={{ ...editingUser, password: '' }}
          resources={resources}
          onSave={handleEdit}
          onCancel={() => setEditingUser(null)}
          saving={saving}
          isEdit={true}
          currentUserId={currentUser.id}
        />
      )}
    </div>
  )
}

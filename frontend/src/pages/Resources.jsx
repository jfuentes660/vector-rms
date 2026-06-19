/*
 * Vector RMS — Resources.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Resources list page — People, Engineering Types/Rates, Skills Matrix, General tabs.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, Pencil, Trash2, Check, X, UserPlus , Brain } from 'lucide-react'
import api from '../api.js'
import WorkforceIntelligencePanel from '../components/WorkforceIntelligencePanel.jsx'
import { Avatar, Card, EmptyState, inputClass, LoadGauge, LoadingState, Modal } from '../components/ui.jsx'

const MANAGER_TITLES = ['Engineering Manager', 'Sr. Engineering Manager', 'Engineering Director', 'Director']
const TABS = ['People', 'Engineering Types / Rates', 'Skills Matrix', 'General']

// ── Engineering Rates Manager ────────────────────────────────────────────────

const EMPTY_RATE = { name: '', cost_per_hour: '', description: '' }

function RatesManager({ onRatesChange }) {
  const [rates, setRates] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_RATE)
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [saving, setSaving] = useState(false)

  const refresh = async () => {
    const r = await api.get('/engineering-rates')
    setRates(r.data)
    if (onRatesChange) onRatesChange(r.data)
  }
  useEffect(() => { refresh() }, [])

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const setE = (field) => (e) => setEditForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleCreate() {
    setSaving(true)
    try {
      await api.post('/engineering-rates', { ...form, cost_per_hour: Number(form.cost_per_hour) })
      setForm(EMPTY_RATE); setShowForm(false); await refresh()
    } finally { setSaving(false) }
  }

  async function handleUpdate(id) {
    setSaving(true)
    try {
      await api.patch(`/engineering-rates/${id}`, { ...editForm, cost_per_hour: Number(editForm.cost_per_hour) })
      setEditingId(null); await refresh()
    } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this engineering type? This will be blocked if resources or demands still reference it.')) return
    try {
      await api.delete(`/engineering-rates/${id}`)
      await refresh()
    } catch (err) {
      const msg = err.response?.data?.detail || 'Could not delete engineering type.'
      window.alert(msg)
    }
  }

  if (!rates) return <LoadingState message="Loading types…" />

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Engineering types drive the available titles when adding resources and set the fully-loaded labour rate for cost planning.</p>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90">
          <Plus className="w-3.5 h-3.5" /> Add Type
        </button>
      </div>

      {showForm && (
        <div className="bg-surface border border-line rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Title / Type name *</label>
            <input value={form.name} onChange={set('name')} placeholder="e.g. Senior Systems Engineer" className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Cost (USD / hr) *</label>
            <input type="number" min="0" step="5" value={form.cost_per_hour} onChange={set('cost_per_hour')} placeholder="150" className={`${inputClass} font-mono`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Description</label>
            <input value={form.description} onChange={set('description')} placeholder="Optional" className={inputClass} />
          </div>
          <div className="md:col-span-3 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.name || !form.cost_per_hour}
              className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Type'}
            </button>
          </div>
        </div>
      )}

      <div className="border border-line rounded-lg overflow-hidden">
        <div className="flex items-center gap-4 px-4 py-2 bg-surface text-xs uppercase tracking-wide text-muted border-b border-line">
          <span className="flex-1">Type / Title</span>
          <span className="w-32 text-right">Cost (USD/hr)</span>
          <span className="flex-1 hidden md:block">Description</span>
          <span className="w-16" />
        </div>
        {rates.length === 0 && <p className="text-sm text-muted text-center py-8">No engineering types yet.</p>}
        {rates.map((r) => (
          <div key={r.id} className="flex items-center gap-4 px-4 py-3 border-b border-line last:border-0 hover:bg-surface/50">
            {editingId === r.id ? (
              <>
                <input value={editForm.name} onChange={setE('name')} className={`${inputClass} flex-1 text-xs`} />
                <input type="number" value={editForm.cost_per_hour} onChange={setE('cost_per_hour')} className={`${inputClass} w-32 font-mono text-xs text-right`} />
                <input value={editForm.description || ''} onChange={setE('description')} className={`${inputClass} flex-1 text-xs hidden md:block`} />
                <div className="flex gap-2 w-16 justify-end">
                  <button onClick={() => handleUpdate(r.id)} disabled={saving} className="text-status-green"><Check className="w-4 h-4" /></button>
                  <button onClick={() => setEditingId(null)} className="text-muted hover:text-ink"><X className="w-4 h-4" /></button>
                </div>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm font-medium text-ink">{r.name}</span>
                <span className="w-32 text-right font-mono text-sm text-accent">${r.cost_per_hour.toFixed(0)}/hr</span>
                <span className="flex-1 text-xs text-muted hidden md:block">{r.description || ''}</span>
                <div className="flex gap-2 w-16 justify-end">
                  <button onClick={() => { setEditingId(r.id); setEditForm({ name: r.name, cost_per_hour: r.cost_per_hour, description: r.description || '' }) }}
                    className="text-muted hover:text-accent"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDelete(r.id)} className="text-muted hover:text-status-red"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Add Resource Form ────────────────────────────────────────────────────────

const EMPTY_RESOURCE = {
  name: '', title: '', email: '', department: '', location: 'Phoenix, AZ',
  years_experience: 0, manager_id: null, weekly_capacity_hrs: 40,
}

function AddResourceModal({ onClose, onCreated, rates, allResources, sites }) {
  const EMPTY = { name: '', title: '', email: '', department: '', location: '', years_experience: 0, manager_id: null, weekly_capacity_hrs: 40, color: '#3FA0D6' }
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const managerCandidates = allResources.filter((r) => MANAGER_TITLES.some((t) => r.title?.includes(t)))

  const COLOR_PRESETS = ['#3FA0D6','#27C28A','#E0A23E','#E2584A','#9D7BD8','#5FCBC3','#6B9BD2','#E8A838','#4BC0A4','#D96B6B']

  async function handleCreate() {
    setSaving(true); setError(null)
    try {
      await api.post('/resources', { ...form, years_experience: Number(form.years_experience) || 0, weekly_capacity_hrs: Number(form.weekly_capacity_hrs) || 40, manager_id: form.manager_id ? Number(form.manager_id) : null })
      onCreated()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create resource.')
    } finally { setSaving(false) }
  }

  return (
    <Modal title="Add Resource" onClose={onClose}
      footer={<>
        <button onClick={onClose} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
        <button onClick={handleCreate} disabled={saving || !form.name || !form.title}
          className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
          {saving ? 'Adding…' : 'Add Resource'}
        </button>
      </>}>
      {error && <p className="text-xs text-status-red mb-3">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
          <label className="text-xs text-muted">Full Name *</label>
          <input value={form.name} onChange={set('name')} className={inputClass} placeholder="Jane Smith" />
        </div>
        <div className="flex flex-col gap-1 col-span-2 md:col-span-1">
          <label className="text-xs text-muted">Engineering Type (Title) *</label>
          <select value={form.title} onChange={set('title')} className={inputClass}>
            <option value="">Select type…</option>
            {rates.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Email</label>
          <input type="email" value={form.email} onChange={set('email')} className={inputClass} placeholder="jane@example.com" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Department</label>
          <input value={form.department} onChange={set('department')} className={inputClass} placeholder="Systems Engineering" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Site / Location</label>
          <select value={form.location} onChange={set('location')} className={inputClass}>
            <option value="">Select site…</option>
            {(sites || []).map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Manager (mgr/director only)</label>
          <select value={form.manager_id || ''} onChange={(e) => setForm((f) => ({ ...f, manager_id: e.target.value || null }))} className={inputClass}>
            <option value="">None</option>
            {managerCandidates.map((r) => <option key={r.id} value={r.id}>{r.name} — {r.title}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Years Experience</label>
          <input type="number" min="0" step="1" value={form.years_experience} onChange={set('years_experience')} className={`${inputClass} font-mono`} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted">Weekly Capacity (hrs)</label>
          <input type="number" min="1" max="60" step="1" value={form.weekly_capacity_hrs} onChange={set('weekly_capacity_hrs')} className={`${inputClass} font-mono`} />
        </div>
        <div className="flex flex-col gap-1 col-span-2">
          <label className="text-xs text-muted">Icon Color</label>
          <div className="flex items-center gap-2 flex-wrap">
            {COLOR_PRESETS.map((col) => (
              <button key={col} onClick={() => setForm((f) => ({ ...f, color: col }))}
                className={`w-6 h-6 rounded-full border-2 transition-all ${form.color === col ? 'border-white scale-110' : 'border-transparent'}`}
                style={{ background: col }} title={col} />
            ))}
            <input type="color" value={form.color} onChange={set('color')} className="w-6 h-6 rounded cursor-pointer bg-transparent border border-line" title="Custom color" />
          </div>
        </div>
      </div>
    </Modal>
  )
}


// ── Sites Manager ────────────────────────────────────────────────────────────────

function SitesManager({ sites, onRefresh }) {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', code: '', country: '' })
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [saving, setSaving] = useState(false)

  async function handleCreate() {
    setSaving(true)
    try { await api.post('/sites', form); setForm({ name: '', code: '', country: '' }); setShowForm(false); await onRefresh() }
    finally { setSaving(false) }
  }
  async function handleUpdate(id) {
    setSaving(true)
    try { await api.patch(`/sites/${id}`, editForm); setEditingId(null); await onRefresh() }
    finally { setSaving(false) }
  }
  async function handleDelete(id) {
    if (!window.confirm('Delete this site? Resources with this location will keep their existing value.')) return
    await api.delete(`/sites/${id}`); await onRefresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Define office sites available when creating resources. These drive the site dropdown everywhere in the app.</p>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90">
          <Plus className="w-3.5 h-3.5" /> Add Site
        </button>
      </div>

      {showForm && (
        <div className="bg-surface border border-line rounded-lg p-4 grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Site Name *</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} placeholder="Phoenix, AZ" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Code</label>
            <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className={`${inputClass} font-mono`} placeholder="PHX" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Country</label>
            <input value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} className={inputClass} placeholder="United States" />
          </div>
          <div className="col-span-3 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.name} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Site'}</button>
          </div>
        </div>
      )}

      <div className="border border-line rounded-lg overflow-hidden">
        <div className="flex items-center gap-4 px-4 py-2 bg-surface text-xs uppercase tracking-wide text-muted border-b border-line">
          <span className="flex-1">Name</span><span className="w-16">Code</span><span className="flex-1">Country</span><span className="w-16" />
        </div>
        {(sites || []).length === 0 && <p className="text-sm text-muted text-center py-8">No sites configured yet.</p>}
        {(sites || []).map((s) => (
          <div key={s.id} className="flex items-center gap-4 px-4 py-3 border-b border-line last:border-0 hover:bg-surface/50">
            {editingId === s.id ? (
              <>
                <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className={`${inputClass} flex-1 text-xs`} />
                <input value={editForm.code || ''} onChange={(e) => setEditForm((f) => ({ ...f, code: e.target.value }))} className={`${inputClass} w-16 text-xs font-mono`} />
                <input value={editForm.country || ''} onChange={(e) => setEditForm((f) => ({ ...f, country: e.target.value }))} className={`${inputClass} flex-1 text-xs`} />
                <div className="flex gap-2 w-16 justify-end">
                  <button onClick={() => handleUpdate(s.id)} className="text-status-green"><Check className="w-4 h-4" /></button>
                  <button onClick={() => setEditingId(null)} className="text-muted"><X className="w-4 h-4" /></button>
                </div>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm text-ink">{s.name}</span>
                <span className="w-16 font-mono text-xs text-muted">{s.code}</span>
                <span className="flex-1 text-xs text-muted">{s.country}</span>
                <div className="flex gap-2 w-16 justify-end">
                  <button onClick={() => { setEditingId(s.id); setEditForm({ name: s.name, code: s.code || '', country: s.country || '' }) }} className="text-muted hover:text-accent"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDelete(s.id)} className="text-muted hover:text-status-red"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Skills Matrix Manager ─────────────────────────────────────────────────────

function SkillsMatrix() {
  const [skills, setSkills] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', category: '' })
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [saving, setSaving] = useState(false)

  const refresh = () => api.get('/skills').then((r) => setSkills(r.data))
  useEffect(() => { refresh() }, [])

  async function handleCreate() {
    setSaving(true)
    try { await api.post('/skills', form); setForm({ name: '', category: '' }); setShowForm(false); await refresh() }
    finally { setSaving(false) }
  }
  async function handleUpdate(id) {
    setSaving(true)
    try { await api.patch(`/skills/${id}`, editForm); setEditingId(null); await refresh() }
    finally { setSaving(false) }
  }
  async function handleDelete(id) {
    if (!window.confirm('Delete this skill? This will be blocked if any resources or demands still use it.')) return
    try {
      await api.delete(`/skills/${id}`)
      await refresh()
    } catch (err) {
      const msg = err.response?.data?.detail || 'Could not delete skill.'
      window.alert(msg)
    }
  }

  const categories = skills ? [...new Set(skills.map((s) => s.category))].sort() : []

  if (!skills) return <LoadingState message="Loading skills…" />

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Define the organisation skill catalogue. Resources can then be tagged with skills and competency scores (1–10) on their profile.</p>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90">
          <Plus className="w-3.5 h-3.5" /> Add Skill
        </button>
      </div>

      {showForm && (
        <div className="bg-surface border border-line rounded-lg p-4 grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Skill Name *</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} placeholder="e.g. GNC Algorithms" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted">Category *</label>
            <input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={inputClass} placeholder="e.g. Software, Systems, Mechanical" list="cat-suggestions" />
            <datalist id="cat-suggestions">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="col-span-2 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.name || !form.category}
              className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Skill'}
            </button>
          </div>
        </div>
      )}

      <div className="border border-line rounded-lg overflow-hidden">
        <div className="flex items-center gap-4 px-4 py-2 bg-surface text-xs uppercase tracking-wide text-muted border-b border-line">
          <span className="flex-1">Skill Name</span><span className="w-48 shrink-0">Category</span><span className="w-16" />
        </div>
        {categories.map((cat) => (
          <div key={cat}>
            <div className="px-4 py-1.5 bg-canvas border-b border-line">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-muted">{cat}</p>
            </div>
            {skills.filter((s) => s.category === cat).map((s) => (
              <div key={s.id} className="flex items-center gap-4 px-4 py-2.5 border-b border-line last:border-0 hover:bg-surface/50">
                {editingId === s.id ? (
                  <>
                    <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className={`${inputClass} flex-1 text-xs`} />
                    <input value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))} className={`${inputClass} w-48 text-xs`} />
                    <div className="flex gap-2 w-16 justify-end">
                      <button onClick={() => handleUpdate(s.id)} className="text-status-green"><Check className="w-4 h-4" /></button>
                      <button onClick={() => setEditingId(null)} className="text-muted"><X className="w-4 h-4" /></button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm text-ink">{s.name}</span>
                    <span className="w-48 shrink-0 text-xs text-muted">{s.category}</span>
                    <div className="flex gap-2 w-16 justify-end">
                      <button onClick={() => { setEditingId(s.id); setEditForm({ name: s.name, category: s.category }) }} className="text-muted hover:text-accent"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(s.id)} className="text-muted hover:text-status-red"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        ))}
        {skills.length === 0 && <p className="text-sm text-muted text-center py-8">No skills defined yet.</p>}
      </div>
    </div>
  )
}

// ── People List ──────────────────────────────────────────────────────────────

export default function Resources() {
  const [resources, setResources] = useState(null)
  const [skills, setSkills] = useState([])
  const [rates, setRates] = useState([])
  const [query, setQuery] = useState('')
  const [siteFilter, setSiteFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [tab, setTab] = useState('People')
  const [showAdd, setShowAdd] = useState(false)
  const [sites, setSites] = useState([])
  const [editingResourceId, setEditingResourceId] = useState(null)
  const [intelOpen, setIntelOpen] = useState(false)
  const [editResourceForm, setEditResourceForm] = useState(null)

  const loadResources = () => api.get('/resources').then((r) => setResources(r.data))
  const loadRates = (data) => { if (data) setRates(data) }

  useEffect(() => {
    loadResources()
    api.get('/skills').then((r) => setSkills(r.data))
    api.get('/engineering-rates').then((r) => setRates(r.data))
    api.get('/sites').then((r) => setSites(r.data))
  }, [])

  async function handleDelete(id) {
    if (!window.confirm('Remove this resource? All their assignments will also be deleted.')) return
    await api.delete(`/resources/${id}`)
    await loadResources()
  }

  async function handleEditResource(id) {
    const r = resources.find((res) => res.id === id)
    if (!r) return
    setEditResourceForm({ name: r.name, title: r.title, department: r.department || '', location: r.location || '', years_experience: r.years_experience || 0, weekly_capacity_hrs: r.weekly_capacity_hrs || 40, color: r.color || '#3FA0D6', manager_id: r.manager_id || '' })
    setEditingResourceId(id)
  }

  async function handleSaveResource() {
    await api.patch(`/resources/${editingResourceId}`, { ...editResourceForm, years_experience: Number(editResourceForm.years_experience), weekly_capacity_hrs: Number(editResourceForm.weekly_capacity_hrs), manager_id: editResourceForm.manager_id ? Number(editResourceForm.manager_id) : null })
    setEditingResourceId(null)
    await loadResources()
  }

  const siteOptions = useMemo(() => {
    // Use API-sourced sites if loaded, otherwise fall back to unique locations from resources
    if (sites && sites.length > 0) return sites.map((s) => s.name)
    if (!resources) return []
    return [...new Set(resources.map((r) => r.location).filter(Boolean))].sort()
  }, [resources, sites])

  const types = useMemo(() => {
    if (!resources) return []
    return [...new Set(resources.map((r) => r.title).filter(Boolean))].sort()
  }, [resources])

  const filtered = useMemo(() => {
    if (!resources) return []
    return resources.filter((r) => {
      if (siteFilter !== 'all' && r.location !== siteFilter) return false
      if (typeFilter !== 'all' && r.title !== typeFilter) return false
      if (query) {
        const q = query.toLowerCase()
        return r.name.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || (r.department || '').toLowerCase().includes(q)
      }
      return true
    })
  }, [resources, query, siteFilter, typeFilter])

  return (
    <div className="flex gap-0 items-start">
    <div className={`flex flex-col gap-6 transition-all duration-200 min-w-0 ${intelOpen ? 'flex-1' : 'w-full'}`}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">Resources</h1>
          <p className="text-sm text-muted mt-1">{resources ? `${resources.length} engineers across the organization` : 'Loading…'}</p>
        </div>
        <button onClick={() => setIntelOpen(o => !o)}
          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors border ${intelOpen ? 'bg-accent text-white border-accent' : 'text-muted border-line hover:text-accent hover:border-accent/40'}`}>
          <Brain className="w-3.5 h-3.5" /> Intelligence
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Skills Matrix' && (
        <Card title="Skills Matrix">
          <SkillsMatrix />
        </Card>
      )}

      {tab === 'Engineering Types / Rates' && (
        <Card title="Engineering Types & Rates">
          <RatesManager onRatesChange={loadRates} />
        </Card>
      )}

      {tab === 'General' && (
        <Card title="Site Configuration">
          <SitesManager sites={sites} onRefresh={() => api.get('/sites').then((r) => setSites(r.data))} />
        </Card>
      )}

      {tab === 'People' && (
        <>
          {/* Filters + Add */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or title"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-line bg-surface focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent" />
            </div>

            {/* Site filter */}
            <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)}
              className="text-sm rounded-md border border-line bg-surface py-2 px-3 focus:outline-none focus:ring-2 focus:ring-accent/30">
              <option value="all">All sites</option>
              {siteOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>

            {/* Type filter */}
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
              className="text-sm rounded-md border border-line bg-surface py-2 px-3 focus:outline-none focus:ring-2 focus:ring-accent/30">
              <option value="all">All types</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>

            <button onClick={() => setShowAdd(true)}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-md bg-accent text-white hover:bg-accent/90 ml-auto shrink-0">
              <UserPlus className="w-3.5 h-3.5" /> Add Resource
            </button>
          </div>

          {editingResourceId && editResourceForm && (
            <Modal title="Edit Resource" onClose={() => setEditingResourceId(null)}
              footer={<>
                <button onClick={() => setEditingResourceId(null)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
                <button onClick={handleSaveResource} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white">Save</button>
              </>}>
              <div className="grid grid-cols-2 gap-3">
                {[['Full Name','name','text'],['Department','department','text'],['Years Experience','years_experience','number'],['Weekly Capacity (hrs)','weekly_capacity_hrs','number']].map(([label, field, type]) => (
                  <div key={field} className="flex flex-col gap-1">
                    <label className="text-xs text-muted">{label}</label>
                    <input type={type} value={editResourceForm[field] ?? ''} onChange={(e) => setEditResourceForm((f) => ({ ...f, [field]: e.target.value }))} className={inputClass} />
                  </div>
                ))}
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-muted">Engineering Type</label>
                  <select value={editResourceForm.title} onChange={(e) => setEditResourceForm((f) => ({ ...f, title: e.target.value }))} className={inputClass}>
                    {rates.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-muted">Site</label>
                  <select value={editResourceForm.location} onChange={(e) => setEditResourceForm((f) => ({ ...f, location: e.target.value }))} className={inputClass}>
                    <option value="">Select site…</option>
                    {sites.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1 col-span-2">
                  <label className="text-xs text-muted">Icon Color</label>
                  <div className="flex flex-wrap gap-2">
                    {['#3FA0D6','#27C28A','#E0A23E','#E2584A','#9D7BD8','#5FCBC3','#6B9BD2','#E8A838'].map((col) => (
                      <button key={col} onClick={() => setEditResourceForm((f) => ({ ...f, color: col }))}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${editResourceForm.color === col ? 'border-white scale-110' : 'border-transparent'}`}
                        style={{ background: col }} />
                    ))}
                    <input type="color" value={editResourceForm.color} onChange={(e) => setEditResourceForm((f) => ({ ...f, color: e.target.value }))} className="w-6 h-6 rounded cursor-pointer" />
                  </div>
                </div>
              </div>
            </Modal>
          )}

          {showAdd && (
            <AddResourceModal
              onClose={() => setShowAdd(false)}
              onCreated={() => { setShowAdd(false); loadResources() }}
              rates={rates}
              allResources={resources || []}
              sites={sites}
            />
          )}

          {/* Column headers */}
          <div className="flex items-center gap-4 px-4 py-2 text-xs uppercase tracking-wide text-muted border-b border-line">
            <span className="w-8 shrink-0" />
            <span className="w-48 shrink-0">Name</span>
            <span className="w-44 shrink-0 hidden md:block">Type / Title</span>
            <span className="w-32 shrink-0 hidden lg:block">Site</span>
            <span className="flex-1 hidden xl:block">Manager</span>
            <span className="w-40 shrink-0 hidden md:block">Allocation</span>
            <span className="w-16 shrink-0" />
          </div>

          {!resources ? <LoadingState message="Loading resources…" /> : (
            <div className="flex flex-col divide-y divide-line">
              {filtered.map((r) => (
                <div key={r.id} className="flex items-center gap-4 px-4 py-2.5 hover:bg-surface transition-colors group">
                  <Link to={`/resources/${r.id}`} className="w-8 shrink-0">
                    <Avatar initials={r.initials} color={r.color} size="sm" />
                  </Link>
                  <div className="w-48 shrink-0 min-w-0">
                    <Link to={`/resources/${r.id}`} className="text-sm font-medium text-ink hover:text-accent truncate block">{r.name}</Link>
                    <p className="text-xs text-muted truncate">{r.department}</p>
                  </div>
                  <span className="w-44 shrink-0 hidden md:block text-xs text-muted truncate">{r.title}</span>
                  <span className="w-32 shrink-0 hidden lg:block text-xs text-muted truncate">{r.location}</span>
                  <span className="flex-1 hidden xl:block text-xs text-muted truncate">{r.manager_name || '—'}</span>
                  <div className="w-40 shrink-0 hidden md:flex items-center gap-2">
                    <LoadGauge value={r.allocation_pct} mode="allocation" size="sm" showValue={false} />
                    <span className="font-mono text-xs text-ink w-10 text-right">{r.allocation_pct}%</span>
                  </div>
                  <div className="flex gap-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleEditResource(r.id)} className="text-muted hover:text-accent transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDelete(r.id)} className="text-muted hover:text-status-red transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && <EmptyState message="No engineers match these filters." />}
            </div>
          )}
        </>
      )}
    </div>
    {/* Workforce Intelligence panel */}
    {intelOpen && (
      <div className="shrink-0 sticky top-4 self-start" style={{ width: 340, maxHeight: 'calc(100vh - 2rem)', overflow: 'hidden' }}>
        <WorkforceIntelligencePanel onClose={() => setIntelOpen(false)} />
      </div>
    )}
    </div>
  )
}
/*
 * Vector RMS — ResourceProfile.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Engineer profile — allocation breakdown, skills, recognitions, goals, ratings, intelligence.
 */

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  PieChart, Pie, Cell, LineChart, Line, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import { Mail, Briefcase, Plus, Pencil, Trash2, Check, X, Target, Brain } from 'lucide-react'
import api from '../api.js'
import ResourceIntelligencePanel from '../components/ResourceIntelligencePanel.jsx'
import { Avatar, Card, EmptyState, inputClass, LoadGauge, LoadingState, StatusPill } from '../components/ui.jsx'
import {
  CHART_GRID, CHART_AXIS, TOOLTIP_STYLE,
  CHART_ACCENT, CHART_GREEN, CHART_AMBER, CHART_RED, CHART_ACCENT_GOLD,
  CHART_PURPLE, CHART_TEAL, CHART_NEUTRAL,
} from '../theme.js'

const PIE_COLORS = [CHART_ACCENT, CHART_GREEN, CHART_ACCENT_GOLD, CHART_RED, CHART_PURPLE, CHART_TEAL]
const AVAILABLE_COLOR = CHART_NEUTRAL

const RECOGNITION_CATEGORIES = [
  'Behaviors', 'Results', 'Above & Beyond', 'Leadership',
  'Technical Excellence', 'Collaboration', 'Innovation', 'Mentorship',
]

const GOAL_STATUSES = ['Not Started', 'In Progress', 'At Risk', 'Complete']
const GOAL_STATUS_COLORS = {
  'Not Started': CHART_NEUTRAL, 'In Progress': CHART_ACCENT,
  'At Risk': CHART_AMBER, Complete: CHART_GREEN,
}

const RATING_TYPES = ['manager', 'peer', 'self']
const RATING_DIMENSIONS = ['technical_score', 'delivery_score', 'collaboration_score', 'leadership_score', 'innovation_score']
const RATING_LABELS = { technical_score: 'Technical', delivery_score: 'Delivery', collaboration_score: 'Collaboration', leadership_score: 'Leadership', innovation_score: 'Innovation' }

function ScoreBadge({ score }) {
  if (score == null) return <span className="text-faint font-mono text-xs">—</span>
  const color = score >= 8 ? 'text-status-green' : score >= 6 ? 'text-status-amber' : 'text-status-red'
  return <span className={`font-mono text-sm font-semibold ${color}`}>{score.toFixed(1)}</span>
}

function StarRating({ value, max = 10 }) {
  const pct = Math.round((value / max) * 10)
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className={`w-2 h-2 rounded-full ${i < pct ? 'bg-accent' : 'bg-line'}`} />
      ))}
      <span className="ml-1 font-mono text-xs text-muted">{value}/10</span>
    </div>
  )
}

// ── Skills Panel ─────────────────────────────────────────────────────────────

function SkillsPanel({ resourceId }) {
  const [resourceSkills, setResourceSkills] = useState([])
  const [allSkills, setAllSkills] = useState([])
  const [adding, setAdding] = useState(false)
  const [addForm, setAddForm] = useState({ skill_id: '', proficiency: 7 })
  const [saving, setSaving] = useState(false)

  const load = async () => {
    const [r, s] = await Promise.all([api.get(`/resources/${resourceId}`), api.get('/skills')])
    setResourceSkills(r.data.skills || [])
    setAllSkills(s.data)
  }
  useEffect(() => { load() }, [resourceId])

  async function handleAdd() {
    setSaving(true)
    try {
      await api.put(`/resources/${resourceId}/skills`, { skill_id: Number(addForm.skill_id), proficiency: Number(addForm.proficiency) })
      setAdding(false); setAddForm({ skill_id: '', proficiency: 7 }); await load()
    } finally { setSaving(false) }
  }

  async function handleRemove(skillId) {
    await api.delete(`/resources/${resourceId}/skills/${skillId}`)
    await load()
  }

  async function handleUpdateProficiency(skillId, prof) {
    await api.put(`/resources/${resourceId}/skills`, { skill_id: skillId, proficiency: Number(prof) })
    await load()
  }

  const unassigned = allSkills.filter((s) => !resourceSkills.find((rs) => rs.skill_id === s.id))

  return (
    <Card title="Skills & Competency" action={
      <button onClick={() => setAdding(true)} className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
        <Plus className="w-3.5 h-3.5" /> Add Skill
      </button>
    }>
      {adding && (
        <div className="flex items-end gap-2 mb-3 p-3 bg-canvas border border-line rounded-lg">
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-[11px] text-muted">Skill</label>
            <select value={addForm.skill_id} onChange={(e) => setAddForm((f) => ({ ...f, skill_id: e.target.value }))} className={`${inputClass} text-xs`}>
              <option value="">Select skill…</option>
              {unassigned.map((s) => <option key={s.id} value={s.id}>{s.category} / {s.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 w-28">
            <label className="text-[11px] text-muted">Competency (1–10)</label>
            <input type="number" min="1" max="10" value={addForm.proficiency} onChange={(e) => setAddForm((f) => ({ ...f, proficiency: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
          </div>
          <button onClick={handleAdd} disabled={saving || !addForm.skill_id} className="text-status-green hover:text-status-green/80 disabled:opacity-40"><Check className="w-4 h-4" /></button>
          <button onClick={() => setAdding(false)} className="text-muted hover:text-ink"><X className="w-4 h-4" /></button>
        </div>
      )}
      {resourceSkills.length === 0 ? (
        <EmptyState message="No skills assigned. Use 'Add Skill' to tag skills from the Skills Matrix." />
      ) : (
        <div className="flex flex-col gap-2">
          {resourceSkills.map((s) => (
            <div key={s.skill_id} className="flex items-center gap-3 group">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-medium text-ink truncate">{s.name}</span>
                  <span className="text-[11px] text-muted">{s.category}</span>
                </div>
                <StarRating value={s.proficiency} />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <input type="number" min="1" max="10" defaultValue={s.proficiency}
                  onBlur={(e) => { if (Number(e.target.value) !== s.proficiency) handleUpdateProficiency(s.skill_id, e.target.value) }}
                  className="w-12 bg-canvas border border-line rounded px-1.5 py-0.5 font-mono text-xs text-center focus:outline-none focus:ring-1 focus:ring-accent/40" />
                <button onClick={() => handleRemove(s.skill_id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-status-red">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// ── Recognitions Panel ────────────────────────────────────────────────────────

function RecognitionsPanel({ resourceId }) {
  const [recs, setRecs] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ category: 'Results', title: '', detail: '', awarded_by: '', awarded_date: '' })
  const [saving, setSaving] = useState(false)

  const load = () => api.get(`/resources/${resourceId}/recognitions`).then((r) => setRecs(r.data))
  useEffect(() => { load() }, [resourceId])

  async function handleCreate() {
    setSaving(true)
    try {
      await api.post(`/resources/${resourceId}/recognitions`, { ...form, awarded_date: form.awarded_date || null })
      setForm({ category: 'Results', title: '', detail: '', awarded_by: '', awarded_date: '' })
      setShowForm(false); await load()
    } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    await api.delete(`/recognitions/${id}`); await load()
  }

  const CATEGORY_COLORS = {
    'Behaviors': CHART_ACCENT, 'Results': CHART_GREEN, 'Above & Beyond': CHART_ACCENT_GOLD,
    'Leadership': CHART_PURPLE, 'Technical Excellence': CHART_TEAL,
    'Collaboration': CHART_GREEN, 'Innovation': CHART_AMBER, 'Mentorship': CHART_RED,
  }

  return (
    <Card title="Recognitions" action={
      <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
        <Plus className="w-3.5 h-3.5" /> Add Recognition
      </button>
    }>
      {showForm && (
        <div className="bg-canvas border border-line rounded-lg p-3 mb-3 grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Category</label>
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={`${inputClass} text-xs`}>
              {RECOGNITION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Title *</label>
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={`${inputClass} text-xs`} placeholder="Brief recognition title" />
          </div>
          <div className="flex flex-col gap-1 col-span-2">
            <label className="text-[11px] text-muted">Detail</label>
            <textarea value={form.detail} onChange={(e) => setForm((f) => ({ ...f, detail: e.target.value }))} rows={2} className={`${inputClass} text-xs resize-none`} placeholder="Description of what was recognized…" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Awarded by</label>
            <input value={form.awarded_by} onChange={(e) => setForm((f) => ({ ...f, awarded_by: e.target.value }))} className={`${inputClass} text-xs`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Date</label>
            <input type="date" value={form.awarded_date} onChange={(e) => setForm((f) => ({ ...f, awarded_date: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="col-span-2 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.title} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      )}
      {recs.length === 0 ? (
        <EmptyState message="No recognitions yet. Add one to build this engineer's recognition history." />
      ) : (
        <div className="flex flex-col gap-2">
          {recs.map((r) => (
            <div key={r.id} className="flex items-start gap-3 p-3 bg-canvas border border-line rounded-lg group">
              <span className="mt-0.5 text-xs font-semibold px-2 py-0.5 rounded-full text-white shrink-0"
                style={{ background: CATEGORY_COLORS[r.category] || CHART_NEUTRAL }}>
                {r.category}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink">{r.title}</p>
                {r.detail && <p className="text-xs text-muted mt-0.5">{r.detail}</p>}
                <p className="text-[11px] text-faint mt-1">
                  {r.awarded_by && `By ${r.awarded_by}`}{r.awarded_by && r.awarded_date && ' · '}
                  {r.awarded_date}
                </p>
              </div>
              <button onClick={() => handleDelete(r.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-status-red shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// ── Goals & Objectives Panel ──────────────────────────────────────────────────

function GoalsPanel({ resourceId }) {
  const [goals, setGoals] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', target_date: '', status: 'Not Started', pct_complete: 0, weight: 25, score: '' })
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = () => api.get(`/resources/${resourceId}/goals`).then((r) => setGoals(r.data))
  useEffect(() => { load() }, [resourceId])

  async function handleCreate() {
    setSaving(true)
    try {
      await api.post(`/resources/${resourceId}/goals`, { ...form, pct_complete: Number(form.pct_complete) || 0, weight: Number(form.weight) || 25, score: form.score !== '' ? Number(form.score) : null, target_date: form.target_date || null })
      setForm({ title: '', description: '', target_date: '', status: 'Not Started', pct_complete: 0, weight: 25, score: '' })
      setShowForm(false); await load()
    } finally { setSaving(false) }
  }

  async function handleUpdate(id) {
    setSaving(true)
    try {
      await api.patch(`/goals/${id}`, { ...editForm, pct_complete: Number(editForm.pct_complete), weight: Number(editForm.weight), score: editForm.score !== '' ? Number(editForm.score) : null, target_date: editForm.target_date || null })
      setEditingId(null); await load()
    } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    await api.delete(`/goals/${id}`); await load()
  }

  const totalWeight = goals.reduce((s, g) => s + (g.weight || 0), 0)
  const weightedScore = goals.length ? goals.reduce((s, g) => s + (g.score != null ? g.score * (g.weight / 100) : 0), 0) : null

  return (
    <Card title="Goals & Objectives" action={
      <div className="flex items-center gap-3">
        {weightedScore != null && (
          <span className="text-xs text-muted">Weighted score: <ScoreBadge score={weightedScore} /></span>
        )}
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
          <Plus className="w-3.5 h-3.5" /> Add Goal
        </button>
      </div>
    }>
      {showForm && (
        <div className="bg-canvas border border-line rounded-lg p-3 mb-3 grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1 col-span-2 md:col-span-4">
            <label className="text-[11px] text-muted">Goal Title *</label>
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={`${inputClass} text-xs`} placeholder="e.g. Complete PDR design deliverable" />
          </div>
          <div className="flex flex-col gap-1 col-span-2">
            <label className="text-[11px] text-muted">Description</label>
            <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} className={`${inputClass} text-xs resize-none`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Target Date</label>
            <input type="date" value={form.target_date} onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Status</label>
            <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className={`${inputClass} text-xs`}>
              {GOAL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">% Complete</label>
            <input type="number" min="0" max="100" value={form.pct_complete} onChange={(e) => setForm((f) => ({ ...f, pct_complete: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Weight % (of perf score)</label>
            <input type="number" min="0" max="100" value={form.weight} onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Score (0–10, manager)</label>
            <input type="number" min="0" max="10" step="0.5" value={form.score} onChange={(e) => setForm((f) => ({ ...f, score: e.target.value }))} className={`${inputClass} text-xs font-mono`} placeholder="—" />
          </div>
          <div className="col-span-2 md:col-span-4 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.title} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Goal'}</button>
          </div>
        </div>
      )}
      {goals.length === 0 ? (
        <EmptyState message="No goals set. Add objectives to track performance and build a weighted score." />
      ) : (
        <div className="flex flex-col gap-0">
          {totalWeight !== 100 && (
            <p className="text-xs text-status-amber mb-2 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-status-amber inline-block" />
              Goal weights sum to {totalWeight}% (target: 100%)
            </p>
          )}
          {goals.map((g) => (
            <div key={g.id} className="py-3 border-b border-line last:border-0 group">
              {editingId === g.id ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="flex flex-col gap-1 col-span-2 md:col-span-4">
                    <input value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} className={`${inputClass} text-xs`} />
                  </div>
                  {[['status','Status'],['pct_complete','% Complete'],['weight','Weight %'],['score','Score 0–10']].map(([field, label]) => (
                    <div key={field} className="flex flex-col gap-1">
                      <label className="text-[11px] text-muted">{label}</label>
                      {field === 'status'
                        ? <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))} className={`${inputClass} text-xs`}>{GOAL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                        : <input type="number" value={editForm[field] ?? ''} onChange={(e) => setEditForm((f) => ({ ...f, [field]: e.target.value }))} className={`${inputClass} text-xs font-mono`} />
                      }
                    </div>
                  ))}
                  <div className="col-span-2 md:col-span-4 flex gap-2">
                    <button onClick={() => handleUpdate(g.id)} className="text-xs font-medium px-3 py-1 rounded-md bg-accent text-white">{saving ? 'Saving…' : 'Save'}</button>
                    <button onClick={() => setEditingId(null)} className="text-xs text-muted px-2 py-1 rounded-md hover:bg-white/5">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: GOAL_STATUS_COLORS[g.status] || CHART_NEUTRAL }} />
                      <p className="text-sm font-medium text-ink truncate">{g.title}</p>
                      <span className="text-[11px] text-muted shrink-0">{g.status}</span>
                    </div>
                    {g.description && <p className="text-xs text-muted truncate mb-1">{g.description}</p>}
                    <div className="flex items-center gap-4 text-[11px] text-muted">
                      <span className="font-mono">Weight: {g.weight}%</span>
                      {g.target_date && <span>Due: {g.target_date}</span>}
                      {g.score != null && <span className="flex items-center gap-1">Score: <ScoreBadge score={g.score} /></span>}
                    </div>
                    <div className="mt-1.5 w-full max-w-xs">
                      <LoadGauge value={g.pct_complete} mode="progress" size="sm" />
                    </div>
                  </div>
                  <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button onClick={() => { setEditingId(g.id); setEditForm({ ...g, score: g.score ?? '' }) }} className="text-muted hover:text-accent"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDelete(g.id)} className="text-muted hover:text-status-red"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// ── Ratings Panel ─────────────────────────────────────────────────────────────

function RatingsPanel({ resourceId }) {
  const [ratings, setRatings] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ rater_name: '', rating_type: 'manager', period: '2026-H1', technical_score: '', delivery_score: '', collaboration_score: '', leadership_score: '', innovation_score: '', notes: '' })
  const [saving, setSaving] = useState(false)

  const load = () => api.get(`/resources/${resourceId}/ratings`).then((r) => setRatings(r.data))
  useEffect(() => { load() }, [resourceId])

  async function handleCreate() {
    setSaving(true)
    try {
      const data = { ...form }
      RATING_DIMENSIONS.forEach((d) => { data[d] = data[d] !== '' ? Number(data[d]) : null })
      await api.post(`/resources/${resourceId}/ratings`, data)
      setForm({ rater_name: '', rating_type: 'manager', period: '2026-H1', technical_score: '', delivery_score: '', collaboration_score: '', leadership_score: '', innovation_score: '', notes: '' })
      setShowForm(false); await load()
    } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    await api.delete(`/ratings/${id}`); await load()
  }

  // Build radar data from most recent manager rating
  const managerRating = [...ratings].filter((r) => r.rating_type === 'manager').sort((a, b) => b.id - a.id)[0]
  const radarData = managerRating ? RATING_DIMENSIONS.map((d) => ({
    dimension: RATING_LABELS[d],
    score: managerRating[d] || 0,
    fullMark: 10,
  })) : []

  const avgComposite = ratings.length
    ? (ratings.reduce((s, r) => s + (r.composite_score || 0), 0) / ratings.length).toFixed(1)
    : null

  return (
    <Card title="Performance Ratings" action={
      <div className="flex items-center gap-3">
        {avgComposite && <span className="text-xs text-muted">Avg composite: <ScoreBadge score={Number(avgComposite)} /></span>}
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
          <Plus className="w-3.5 h-3.5" /> Add Rating
        </button>
      </div>
    }>
      {showForm && (
        <div className="bg-canvas border border-line rounded-lg p-3 mb-4 grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Rater Name *</label>
            <input value={form.rater_name} onChange={(e) => setForm((f) => ({ ...f, rater_name: e.target.value }))} className={`${inputClass} text-xs`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Rating Type</label>
            <select value={form.rating_type} onChange={(e) => setForm((f) => ({ ...f, rating_type: e.target.value }))} className={`${inputClass} text-xs`}>
              {RATING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">Period</label>
            <input value={form.period} onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))} className={`${inputClass} text-xs font-mono`} placeholder="2026-H1" />
          </div>
          {RATING_DIMENSIONS.map((d) => (
            <div key={d} className="flex flex-col gap-1">
              <label className="text-[11px] text-muted">{RATING_LABELS[d]} (1–10)</label>
              <input type="number" min="1" max="10" step="0.5" value={form[d]} onChange={(e) => setForm((f) => ({ ...f, [d]: e.target.value }))} className={`${inputClass} text-xs font-mono`} placeholder="—" />
            </div>
          ))}
          <div className="flex flex-col gap-1 col-span-2 md:col-span-3">
            <label className="text-[11px] text-muted">Notes</label>
            <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className={`${inputClass} text-xs resize-none`} />
          </div>
          <div className="col-span-2 md:col-span-3 flex justify-end gap-2">
            <button onClick={() => setShowForm(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !form.rater_name} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Rating'}</button>
          </div>
        </div>
      )}

      {radarData.length > 0 && (
        <div className="mb-4">
          <p className="text-xs uppercase tracking-wide text-muted mb-2">Competency Radar (latest manager rating)</p>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData}>
              <PolarGrid stroke={CHART_GRID} />
              <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11, fill: CHART_AXIS }} />
              <Radar name="Score" dataKey="score" stroke={CHART_ACCENT} fill={CHART_ACCENT} fillOpacity={0.25} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${v}/10`]} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}

      {ratings.length === 0 ? (
        <EmptyState message="No ratings yet. Add manager, peer, or self ratings to build a performance picture." />
      ) : (
        <div className="flex flex-col gap-2">
          {ratings.map((r) => (
            <div key={r.id} className="flex items-start gap-3 p-3 bg-canvas border border-line rounded-lg group">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-ink capitalize">{r.rating_type}</span>
                  <span className="text-[11px] text-muted">by {r.rater_name}</span>
                  <span className="font-mono text-[11px] text-faint">{r.period}</span>
                  {r.composite_score != null && <><span className="text-muted">·</span><ScoreBadge score={r.composite_score} /></>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {RATING_DIMENSIONS.filter((d) => r[d] != null).map((d) => (
                    <span key={d} className="text-[11px] text-muted">{RATING_LABELS[d]}: <span className="font-mono text-ink">{r[d]}</span></span>
                  ))}
                </div>
                {r.notes && <p className="text-xs text-muted mt-1 italic">{r.notes}</p>}
              </div>
              <button onClick={() => handleDelete(r.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-status-red shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// ── Performance Score Summary ─────────────────────────────────────────────────

function PerformanceSummary({ resourceId }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    Promise.all([
      api.get(`/resources/${resourceId}/goals`),
      api.get(`/resources/${resourceId}/ratings`),
      api.get(`/resources/${resourceId}/recognitions`),
      api.get(`/resources/${resourceId}`),
    ]).then(([goalsRes, ratingsRes, recsRes, resourceRes]) => {
      const goals = goalsRes.data
      const ratings = ratingsRes.data
      const recs = recsRes.data
      const resource = resourceRes.data

      const goalScore = goals.length
        ? goals.reduce((s, g) => s + (g.score != null ? g.score * (g.weight / 100) : 0), 0)
        : null

      const ratingScore = ratings.length
        ? ratings.reduce((s, r) => s + (r.composite_score || 0), 0) / ratings.length
        : null

      const skillScore = resource.skills.length
        ? resource.skills.reduce((s, sk) => s + sk.proficiency, 0) / resource.skills.length
        : null

      const recScore = Math.min(10, recs.length * 1.5)  // up to 10 pts for recognitions

      const dimensions = [
        { label: 'Skills', score: skillScore, weight: 0.25, hint: 'Avg competency across tagged skills' },
        { label: 'Goals', score: goalScore, weight: 0.35, hint: 'Weighted goal score from manager ratings' },
        { label: 'Ratings', score: ratingScore, weight: 0.30, hint: 'Avg composite from manager/peer/self' },
        { label: 'Recognitions', score: recScore, weight: 0.10, hint: `${recs.length} recognitions (capped at 10)` },
      ]

      const composite = dimensions.every((d) => d.score != null)
        ? dimensions.reduce((s, d) => s + d.score * d.weight, 0)
        : null

      setData({ dimensions, composite })
    })
  }, [resourceId])

  if (!data) return null

  return (
    <Card title="Overall Performance Score">
      <div className="flex items-start gap-6">
        <div className="text-center shrink-0">
          <p className="text-[11px] text-muted uppercase tracking-wide mb-1">Composite</p>
          <p className={`font-mono text-4xl font-bold ${data.composite == null ? 'text-faint' : data.composite >= 7 ? 'text-status-green' : data.composite >= 5 ? 'text-status-amber' : 'text-status-red'}`}>
            {data.composite != null ? data.composite.toFixed(1) : '—'}
          </p>
          <p className="text-[11px] text-muted">/10</p>
        </div>
        <div className="flex-1 flex flex-col gap-2">
          {data.dimensions.map((d) => (
            <div key={d.label} className="flex items-center gap-3">
              <span className="text-xs text-muted w-24 shrink-0">{d.label} <span className="text-faint">({Math.round(d.weight * 100)}%)</span></span>
              <div className="flex-1 bg-canvas border border-line rounded-full h-2 overflow-hidden">
                {d.score != null && (
                  <div className="h-full rounded-full transition-all" style={{ width: `${d.score * 10}%`, background: d.score >= 7 ? CHART_GREEN : d.score >= 5 ? CHART_AMBER : CHART_RED }} />
                )}
              </div>
              {d.score != null
                ? <span className="font-mono text-xs text-ink w-12 text-right">{d.score.toFixed(1)}/10</span>
                : <span className="text-xs text-faint w-12 text-right">no data</span>
              }
            </div>
          ))}
        </div>
      </div>
      {data.composite == null && (
        <p className="text-xs text-muted mt-3">Complete Skills, Goals, and Ratings sections to generate a composite score.</p>
      )}
    </Card>
  )
}

// ── Main ResourceProfile ──────────────────────────────────────────────────────

export default function ResourceProfile() {
  const { id } = useParams()
  const [resource, setResource] = useState(null)
  const [intelOpen, setIntelOpen] = useState(false)

  useEffect(() => {
    setResource(null)
    api.get(`/resources/${id}`).then((res) => setResource(res.data))
  }, [id])

  if (!resource) return <LoadingState message="Loading profile…" />

  const programTotals = {}
  resource.assignments.forEach((a) => {
    if (a.program_code) programTotals[a.program_code] = (programTotals[a.program_code] || 0) + a.allocation_pct
  })
  const pieData = Object.entries(programTotals).map(([code, value]) => ({ name: code, value }))
  const available = Math.max(0, 100 - resource.allocation_pct)
  if (available > 0) pieData.push({ name: 'Available', value: available })

  const trendData = Array.isArray(resource.allocation_trend)
    ? resource.allocation_trend.map((v, i) => ({
        week: i === (resource.allocation_trend.length - 1) ? 'Now' : `W-${resource.allocation_trend.length - 1 - i}`,
        allocation: v,
      }))
    : []

  return (
    <div className="flex gap-0 items-start">
    <div className={`flex flex-col gap-6 transition-all duration-200 min-w-0 ${intelOpen ? 'flex-1' : 'w-full'}`}>
      <div className="flex items-center justify-between">
        <Link to="/resources" className="text-xs text-muted hover:text-accent">&larr; Resources</Link>
        <button onClick={() => setIntelOpen(o => !o)}
          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors border ${intelOpen ? 'bg-accent text-white border-accent' : 'text-muted border-line hover:text-accent hover:border-accent/40'}`}>
          <Brain className="w-3.5 h-3.5" /> Intelligence
        </button>
      </div>

      {/* Header card */}
      <div className="bg-surface border border-line rounded-lg p-5 flex flex-col md:flex-row md:items-center gap-5">
        <Avatar initials={resource.initials} color={resource.color} size="lg" />
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold text-ink">{resource.name}</h1>
          <p className="text-sm text-muted">{resource.title}</p>
          <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-muted">
            <span className="flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />{resource.department}</span>
            <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{resource.email}</span>
            {resource.location && <span>{resource.location}</span>}
            {resource.manager_name && <span>Manager: {resource.manager_name}</span>}
            <span className="font-mono">{resource.weekly_capacity_hrs} hrs/wk</span>
            {resource.years_experience != null && <span>{resource.years_experience} yrs exp</span>}
          </div>
        </div>
        <div className="w-full md:w-64 shrink-0">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>Current allocation</span>
            <StatusPill status={resource.status}>
              {resource.status === 'red' ? 'Over-Allocated' : resource.status === 'amber' ? 'At Risk' : 'Available'}
            </StatusPill>
          </div>
          <LoadGauge value={resource.allocation_pct} mode="allocation" />
        </div>
      </div>

      {/* Performance summary at top */}
      <PerformanceSummary resourceId={id} />

      {/* Assignments + pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Current Assignments" className="lg:col-span-2">
          {resource.assignments.length === 0 ? <EmptyState message="No active assignments." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted uppercase tracking-wide border-b border-line">
                    <th className="py-2 pr-4 font-medium">Program</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium text-right">Allocation</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.assignments.map((a) => (
                    <tr key={a.assignment_id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-4">
                        <Link to={`/programs/${a.program_id}`} className="hover:text-accent">
                          <span className="font-mono text-xs text-muted mr-1">{a.program_code}</span>{a.program_name}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 text-muted">{a.role}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">{a.allocation_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Allocation by Program">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>
                {pieData.map((entry, i) => <Cell key={entry.name} fill={entry.name === 'Available' ? AVAILABLE_COLOR : PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v, n) => [`${v}%`, n]} contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 12, color: CHART_AXIS }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Allocation trend */}
      {trendData.length > 0 && (
        <Card title="Allocation Trend" action={<span className="text-xs text-muted">Last 8 weeks</span>}>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={trendData} margin={{ left: -16, right: 16, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: CHART_AXIS }} />
              <YAxis tick={{ fontSize: 11, fill: CHART_AXIS }} domain={[0, 140]} />
              <Tooltip formatter={(v) => [`${v}%`, 'Allocation']} contentStyle={TOOLTIP_STYLE} />
              <ReferenceLine y={85} stroke={CHART_AMBER} strokeDasharray="4 4" />
              <ReferenceLine y={100} stroke={CHART_RED} strokeDasharray="4 4" />
              <Line type="monotone" dataKey="allocation" stroke={CHART_ACCENT} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* 4 performance panels */}
      <SkillsPanel resourceId={id} />
      <RecognitionsPanel resourceId={id} />
      <GoalsPanel resourceId={id} />
      <RatingsPanel resourceId={id} />
    </div>
    {/* Vector Intelligence side panel */}
    {intelOpen && (
      <div className="shrink-0 sticky top-4 self-start" style={{ width: 320, maxHeight: 'calc(100vh - 2rem)', overflow: 'hidden' }}>
        <ResourceIntelligencePanel
          resourceId={id}
          resourceName={resource.name}
          onClose={() => setIntelOpen(false)}
        />
      </div>
    )}
    </div>
  )
}

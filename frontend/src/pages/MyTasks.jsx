/*
 * Vector RMS — MyTasks.jsx
 * Author: J. Fuentes
 * Created: 2026-06-16  |  Last updated: 2026-06-19  |  v5.1
 *
 * My Tasks — engineer view (own tasks) or manager view (action items + workforce intel).
 */

import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, Clock,
  ChevronDown, ChevronRight, Save, RefreshCw, Brain,
} from 'lucide-react'
import api from '../api.js'
import WorkforceIntelligencePanel from '../components/WorkforceIntelligencePanel.jsx'
import { useAuth } from '../AuthContext.jsx'
import { Card, LoadingState, EmptyState, inputClass } from '../components/ui.jsx'
import { CHART_RED, CHART_AMBER, CHART_GREEN, CHART_NEUTRAL, CHART_ACCENT } from '../theme.js'

const STATUS_COLORS = {
  'Not Started': CHART_NEUTRAL, 'In Progress': CHART_ACCENT,
  'Blocked':     CHART_RED,     'Waiting':     CHART_AMBER,
  'Complete':    CHART_GREEN,   'Cancelled':   CHART_NEUTRAL,
}
const STATUS_CYCLE = {
  'Not Started': 'In Progress', 'In Progress': 'Complete',
  'Complete': 'Not Started', 'Blocked': 'In Progress', 'Waiting': 'In Progress', 'Cancelled': 'Not Started',
}

// ── Engineer view ─────────────────────────────────────────────────────────────

function EngineerTasks({ resourceId }) {
  const [tasks, setTasks]     = useState([])
  const [loading, setLoading] = useState(true)
  const [edits, setEdits]     = useState({})   // taskId → { actual_hours, pct_complete }
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [collapsed, setCollapsed] = useState(new Set())

  const load = async () => {
    setLoading(true)
    const res = await api.get(`/resources/${resourceId}/tasks`)
    setTasks(res.data)
    setLoading(false)
  }
  useEffect(() => { load() }, [resourceId])

  // Group by program → milestone
  const grouped = useMemo(() => {
    const map = {}
    tasks.forEach(t => {
      const pk = `${t.program_id}`
      if (!map[pk]) map[pk] = { program_id: t.program_id, program_code: t.program_code || `Program ${t.program_id}`, milestones: {} }
      const mk = `${t.milestone_id}`
      if (!map[pk].milestones[mk]) map[pk].milestones[mk] = { milestone_id: t.milestone_id, milestone_name: '', tasks: [] }
      map[pk].milestones[mk].tasks.push(t)
    })
    return Object.values(map)
  }, [tasks])

  async function handleSaveAll() {
    if (!Object.keys(edits).length) return
    setSaving(true)
    try {
      await Promise.all(Object.entries(edits).map(([id, patch]) =>
        api.patch(`/tasks/${id}`, patch)
      ))
      setEdits({})
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      await load()
    } finally { setSaving(false) }
  }

  async function cycleStatus(task) {
    const next = STATUS_CYCLE[task.status] || 'Not Started'
    await api.patch(`/tasks/${task.id}`, { status: next })
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: next } : t))
  }

  const totalActive  = tasks.filter(t => t.status === 'In Progress').length
  const totalBlocked = tasks.filter(t => t.blocker_flag).length
  const totalDone    = tasks.filter(t => t.status === 'Complete').length
  const hasEdits     = Object.keys(edits).length > 0

  if (loading) return <LoadingState message="Loading your tasks…" />

  if (!tasks.length) return (
    <EmptyState message="No tasks assigned to you yet. Your program manager will assign tasks as work begins." />
  )

  return (
    <div className="flex flex-col gap-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Assigned Tasks', val: tasks.length, color: '' },
          { label: 'In Progress', val: totalActive, color: 'text-accent' },
          { label: 'Blocked', val: totalBlocked, color: totalBlocked ? 'text-status-red' : '' },
          { label: 'Complete', val: totalDone, color: 'text-status-green' },
        ].map(k => (
          <div key={k.label} className="bg-surface border border-line rounded-lg p-3">
            <p className="text-[11px] uppercase tracking-wide text-muted">{k.label}</p>
            <p className={`font-mono text-2xl font-semibold mt-1 ${k.color || 'text-ink'}`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Save bar */}
      {(hasEdits || saved) && (
        <div className="flex items-center justify-between bg-accent/10 border border-accent/30 rounded-lg px-4 py-2.5">
          <span className="text-xs text-accent">
            {saved ? '✓ Updates saved' : `${Object.keys(edits).length} unsaved update(s)`}
          </span>
          <button onClick={handleSaveAll} disabled={saving || !hasEdits}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving…' : 'Save all updates'}
          </button>
        </div>
      )}

      {/* Task groups */}
      {grouped.map(({ program_id, program_code, milestones }) => (
        <Card key={program_id}
          title={<Link to={`/programs/${program_id}`} className="hover:text-accent transition-colors">{program_code}</Link>}>
          <div className="flex flex-col gap-0 -mx-4">
            {Object.values(milestones).map(({ milestone_id, tasks: msTasks }) => {
              const msKey = `${program_id}-${milestone_id}`
              const isColl = collapsed.has(msKey)
              const msDone = msTasks.filter(t => t.status === 'Complete').length
              const msBlocked = msTasks.filter(t => t.blocker_flag).length

              return (
                <div key={milestone_id} className="border-t border-line first:border-0">
                  {/* Milestone header row */}
                  <button onClick={() => setCollapsed(s => { const n = new Set(s); n.has(msKey) ? n.delete(msKey) : n.add(msKey); return n })}
                    className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-surface/40 transition-colors text-left">
                    {isColl ? <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />}
                    <p className="text-xs font-semibold text-ink flex-1 truncate">
                      Milestone #{milestone_id}
                    </p>
                    <span className="text-[11px] text-muted">{msDone}/{msTasks.length}</span>
                    {msBlocked > 0 && <span className="flex items-center gap-1 text-[11px] text-status-red"><AlertTriangle className="w-3 h-3" />{msBlocked}</span>}
                  </button>

                  {/* Task rows */}
                  {!isColl && msTasks.map(task => {
                    const sc = STATUS_COLORS[task.status] || CHART_NEUTRAL
                    const edit = edits[task.id] || {}
                    const actHrs = edit.actual_hours !== undefined ? edit.actual_hours : task.actual_hours
                    const pct    = edit.pct_complete  !== undefined ? edit.pct_complete  : task.pct_complete

                    return (
                      <div key={task.id}
                        className={`flex items-center gap-3 px-4 py-3 border-t border-line hover:bg-surface/20 transition-colors ${task.blocker_flag ? 'border-l-2 border-l-status-red' : ''}`}>

                        {/* Status dot — click to cycle */}
                        <button onClick={() => cycleStatus(task)} title={`${task.status} → click to advance`}
                          className="w-3 h-3 rounded-full shrink-0 hover:ring-2 hover:ring-white/20 transition-all mt-0.5"
                          style={{ background: sc }} />

                        {/* Task name + blocker */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-sm text-ink truncate">{task.name}</p>
                            {task.blocker_flag && <AlertTriangle className="w-3.5 h-3.5 text-status-red shrink-0" title={task.blocker_description} />}
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 text-[11px] text-muted flex-wrap">
                            <span style={{ color: sc }}>{task.status}</span>
                            {task.planned_finish && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Due {task.planned_finish}</span>}
                            {task.discipline && <span className="px-1 py-0.5 rounded bg-line text-[10px]">{task.discipline}</span>}
                          </div>
                          {task.blocker_description && (
                            <p className="text-[11px] text-status-red mt-0.5 truncate">{task.blocker_description}</p>
                          )}
                        </div>

                        {/* Inline editable: Actual hrs */}
                        <div className="flex flex-col items-center shrink-0">
                          <label className="text-[10px] text-faint mb-0.5">Act Hrs</label>
                          <input type="number" min="0" step="0.5" value={actHrs || ''}
                            onChange={e => setEdits(p => ({ ...p, [task.id]: { ...p[task.id], actual_hours: Number(e.target.value) } }))}
                            className={`${inputClass} text-xs py-1 w-14 font-mono text-center`} placeholder="0"
                            style={{ borderColor: edit.actual_hours !== undefined ? CHART_ACCENT : undefined }} />
                        </div>

                        {/* Inline editable: % complete */}
                        <div className="flex flex-col items-center shrink-0">
                          <label className="text-[10px] text-faint mb-0.5">% Done</label>
                          <div className="flex items-center gap-1">
                            <input type="number" min="0" max="100" step="5" value={pct || ''}
                              onChange={e => setEdits(p => ({ ...p, [task.id]: { ...p[task.id], pct_complete: Number(e.target.value) } }))}
                              className={`${inputClass} text-xs py-1 w-12 font-mono text-center`} placeholder="0"
                              style={{ borderColor: edit.pct_complete !== undefined ? CHART_ACCENT : undefined }} />
                            <span className="text-[11px] text-faint">%</span>
                          </div>
                        </div>

                        {/* Budget ref */}
                        <div className="shrink-0 text-right hidden md:block">
                          <p className="text-[10px] text-faint">Budget</p>
                          <p className="font-mono text-xs text-muted">{task.budgeted_hours}h</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </Card>
      ))}

      <p className="text-[11px] text-faint text-center">
        Click a status dot to advance it · Edit hours and % then hit Save all updates
      </p>
    </div>
  )
}

// ── PM / Admin view ───────────────────────────────────────────────────────────

function ManagerTasks() {
  const [programs, setPrograms] = useState([])
  const [intel, setIntel]       = useState({})
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    api.get('/programs').then(async r => {
      setPrograms(r.data)
      // Load intelligence for each program
      const results = await Promise.all(
        r.data.map(p => api.get(`/programs/${p.id}/intelligence`).then(res => [p.id, res.data]).catch(() => [p.id, null]))
      )
      const map = {}; results.forEach(([id, d]) => { if (d) map[id] = d })
      setIntel(map)
      setLoading(false)
    })
  }, [])

  if (loading) return <LoadingState message="Analysing programs…" />
  if (!programs.length) return <EmptyState message="No programs found." />

  // Flatten all critical/high findings across programs
  const allFindings = []
  programs.forEach(p => {
    const d = intel[p.id]
    if (!d) return
    ;(d.findings || []).filter(f => ['Critical','High'].includes(f.severity)).forEach(f => {
      allFindings.push({ ...f, program_id: p.id, program_code: p.code, program_name: p.name, health: d.health_score })
    })
  })
  allFindings.sort((a,b) => ['Critical','High'].indexOf(a.severity) - ['Critical','High'].indexOf(b.severity))

  return (
    <div className="flex flex-col gap-6">
      {/* Program health summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {programs.map(p => {
          const d = intel[p.id]
          const score = d?.health_score ?? null
          const color = score == null ? 'text-muted' : score >= 75 ? 'text-status-green' : score >= 50 ? 'text-status-amber' : 'text-status-red'
          const border = score == null ? 'border-line' : score >= 75 ? 'border-status-green/30' : score >= 50 ? 'border-status-amber/30' : 'border-status-red/30'
          return (
            <Link key={p.id} to={`/programs/${p.id}`}
              className={`bg-surface border ${border} rounded-xl p-4 hover:bg-canvas transition-colors group`}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs text-muted">{p.code}</span>
                {score != null && <span className={`font-mono text-lg font-bold ${color}`}>{Math.round(score)}</span>}
              </div>
              <p className="text-xs font-medium text-ink truncate group-hover:text-accent">{p.name}</p>
              {d && (
                <div className="flex items-center gap-2 mt-2 text-[10px] flex-wrap">
                  {d.blockers?.length > 0 && <span className="text-status-red flex items-center gap-0.5"><AlertTriangle className="w-3 h-3" />{d.blockers.length} blocked</span>}
                  {(d.findings_by_severity?.critical?.length || 0) > 0 && <span className="text-status-red font-medium">{d.findings_by_severity.critical.length} critical</span>}
                  {d.task_stats && <span className="text-muted">{d.task_stats.complete}/{d.task_stats.total} tasks done</span>}
                </div>
              )}
            </Link>
          )
        })}
      </div>

      {/* Action items: critical + high findings */}
      {allFindings.length > 0 ? (
        <Card title="Action Items — Requires Attention">
          <div className="flex flex-col gap-2">
            {allFindings.slice(0, 20).map((f, i) => {
              const isC = f.severity === 'Critical'
              const color = isC ? CHART_RED : CHART_AMBER
              return (
                <div key={i} className="flex items-start gap-3 bg-canvas border border-line rounded-lg p-3 hover:border-accent/30 transition-colors">
                  <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: color }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-[10px] font-semibold uppercase" style={{ color }}>{f.severity}</span>
                      <Link to={`/programs/${f.program_id}`} className="text-[10px] font-mono text-accent/80 hover:text-accent">{f.program_code}</Link>
                      <span className="text-[10px] text-faint">{f.type?.replace(/_/g,' ')}</span>
                    </div>
                    <p className="text-xs text-ink">{f.description}</p>
                    {f.recommendation && (
                      <p className="text-[11px] text-accent mt-1 flex items-center gap-1">
                        → {f.recommendation}
                      </p>
                    )}
                  </div>
                  <Link to={`/programs/${f.program_id}`}
                    className="shrink-0 text-[11px] text-muted hover:text-accent px-2 py-1 rounded border border-line hover:border-accent/30 transition-colors whitespace-nowrap">
                    Open →
                  </Link>
                </div>
              )
            })}
          </div>
        </Card>
      ) : (
        <div className="flex items-center gap-2 bg-status-green/10 border border-status-green/30 rounded-xl p-4">
          <CheckCircle2 className="w-5 h-5 text-status-green" />
          <p className="text-sm text-status-green font-medium">No critical or high-priority issues across all programs.</p>
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function MyTasks() {
  const { user } = useAuth()
  const [intelOpen, setIntelOpen] = useState(false)
  if (!user) return <LoadingState message="Loading…" />

  const isEngineer = user.role === 'engineer'
  const isManager  = ['admin', 'project_manager'].includes(user.role)

  return (
    <div className="flex gap-0 items-start">
    <div className={`flex flex-col gap-6 transition-all duration-200 min-w-0 ${intelOpen ? 'flex-1' : 'w-full'}`}>
      <div>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-ink">
            {isEngineer ? 'My Tasks' : 'Action Items'}
          </h1>
          {!isEngineer && (
            <button onClick={() => setIntelOpen(o => !o)}
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors border ${intelOpen ? 'bg-accent text-white border-accent' : 'text-muted border-line hover:text-accent hover:border-accent/40'}`}>
              <Brain className="w-3.5 h-3.5" /> Intelligence
            </button>
          )}
        </div>
        <p className="text-sm text-muted mt-1">
          {isEngineer
            ? `Tasks assigned to you across all programs. Update hours and progress here.`
            : `Program health overview and items requiring your attention.`}
        </p>
      </div>

      {isEngineer && user.resource_id
        ? <EngineerTasks resourceId={user.resource_id} />
        : isEngineer && !user.resource_id
          ? <EmptyState message="Your account isn't linked to a resource record yet. Ask your admin to link your user account to your engineer profile." />
          : <ManagerTasks />
      }
    </div>
    {/* Workforce Intelligence panel — managers/admins only (org-level, not program-specific) */}
    {intelOpen && !isEngineer && (
      <div className="shrink-0 sticky top-4 self-start" style={{ width: 340, maxHeight: 'calc(100vh - 2rem)', overflow: 'hidden' }}>
        <WorkforceIntelligencePanel onClose={() => setIntelOpen(false)} />
      </div>
    )}
    </div>
  )
}
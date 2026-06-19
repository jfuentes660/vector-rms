/*
 * Vector RMS — ProgramDetail.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Program detail — Demand Profile, Planner (Gantt), Cost Profile, Risks/Opps tabs.
 */

import { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  User, Plus, Pencil, Trash2,
  Check, X, Search, Save, ChevronRight, ChevronDown, AlertTriangle, Brain, MessageSquare, Send,
} from 'lucide-react'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Cell,
} from 'recharts'
import api from '../api.js'
import VectorIntelligencePanel from '../components/IntelligencePanel.jsx'
import {
  Avatar, Card, EmptyState, inputClass,
  LoadingState, Modal, StatusPill,
} from '../components/ui.jsx'
import { formatCurrency, HEALTH_LABEL } from '../format.js'
import { ProgramFormFields } from '../components/ProgramForm.jsx'
import {
  CHART_GRID, CHART_AXIS, CHART_ACCENT, CHART_ACCENT_GOLD,
  CHART_RED, CHART_GREEN, CHART_AMBER, TOOLTIP_STYLE, CHART_NEUTRAL,
  CHART_PURPLE, CHART_TEAL,
} from '../theme.js'

// ── Constants ────────────────────────────────────────────────────────────────

const TABS = ['Demand Profile', 'Planner', 'Cost Profile', 'Risks / Opps']
const MS_STATUS_OPTIONS = ['Planned', 'At Risk', 'Delayed', 'Complete']
const MS_CATEGORY_LABELS = { 1: 'CAT-1 · Company', 2: 'CAT-2 · Program', 3: 'CAT-3 · Engineering' }
const MS_CAT_SHORT = { 1: 'CAT-1·Co', 2: 'CAT-2·Pg', 3: 'CAT-3·Eng' }
const MS_COLORS = { 1: CHART_RED, 2: CHART_ACCENT, 3: CHART_GREEN }
const MS_STATUS_COLORS = {
  Planned: CHART_ACCENT, 'At Risk': CHART_AMBER, Delayed: CHART_RED, Complete: CHART_GREEN,
}
// A palette of colors for stacked resource bars
const BAR_PALETTE = [CHART_ACCENT, CHART_GREEN, CHART_ACCENT_GOLD, CHART_PURPLE, CHART_TEAL, CHART_RED]
// Two-tone bars: translucent fill + solid border
const twoTone = (color) => ({ fill: `${color}40`, stroke: color, strokeWidth: 1 })

// ── Helpers ──────────────────────────────────────────────────────────────────

function monthsBetween(startStr, endStr) {
  const months = []
  const [sy, sm] = startStr.split('-').map(Number)
  const [ey, em] = endStr.split('-').map(Number)
  let y = sy, m = sm
  while (y < ey || (y === ey && m <= em)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`)
    m++; if (m > 12) { m = 1; y++ }
  }
  return months
}

function monthLabel(mk) {
  if (!mk) return ''
  const [y, m] = mk.split('-')
  return new Date(Number(y), Number(m) - 1).toLocaleString('default', { month: 'short', year: '2-digit' })
}

function fmtDate(d) { return d ? String(d).slice(0, 10) : '' }

// ── Demand Profile Tab ────────────────────────────────────────────────────────

/**
 * Each skill row is a "parent" that can have multiple resource sub-rows.
 * Dragging a resource onto a skill row creates an assignment with skill_id set.
 * The chart shows stacked bars per resource (colored by resource index).
 */
// REPLACEMENT for DemandProfileTab — Engineering-Type-based demand
// Row key = rateId (Engineering Type). Site is metadata shown in the row.
// Max 8 rows per program. Skills are secondary attributes only.

// ── ZoomBar — shared chart zoom / date-range control ─────────────────────────
function ZoomBar({ data, onFiltered }) {
  const [preset, setPreset] = useState('All')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const PRESETS = ['3M','6M','1Y','2Y','All']

  const applyPreset = (p, d) => {
    const src = d ?? data
    setPreset(p); setCustomFrom(''); setCustomTo('')
    if (!src?.length || p === 'All') { onFiltered(src); return }
    const months = p === '3M' ? 3 : p === '6M' ? 6 : p === '1Y' ? 12 : 24
    const todayMk = `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`
    let ci = src.findIndex(pt => (pt.month || pt.date || '').slice(0,7) >= todayMk)
    if (ci < 0) ci = Math.floor(src.length / 2)
    const half = Math.floor(months / 2)
    onFiltered(src.slice(Math.max(0, ci - half), Math.min(src.length, ci + half + 1)))
  }

  useEffect(() => { applyPreset(preset, data) }, [data])

  return (
    <div className="flex flex-wrap items-center gap-2 pb-2 mb-2 border-b border-line">
      <span className="text-[11px] text-muted uppercase tracking-wide">Zoom:</span>
      <div className="flex items-center gap-0.5 bg-surface border border-line rounded-lg p-0.5">
        {PRESETS.map(p => (
          <button key={p} onClick={() => applyPreset(p, data)}
            className={`px-2 py-0.5 text-[11px] rounded font-medium transition-colors ${
              preset === p && !customFrom ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}>{p}</button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <input type="month" value={customFrom} onChange={e => { setCustomFrom(e.target.value); setPreset('custom') }}
          className="text-[11px] font-mono bg-canvas border border-line rounded px-2 py-0.5 text-muted focus:outline-none focus:border-accent/40 w-[128px]" />
        <span className="text-[11px] text-faint">→</span>
        <input type="month" value={customTo} onChange={e => { setCustomTo(e.target.value); setPreset('custom') }}
          className="text-[11px] font-mono bg-canvas border border-line rounded px-2 py-0.5 text-muted focus:outline-none focus:border-accent/40 w-[128px]" />
        {(customFrom || customTo) && (
          <button onClick={() => { setCustomFrom(''); setCustomTo(''); applyPreset('All', data) }}
            className="text-[11px] text-muted hover:text-status-red px-1">✕</button>
        )}
      </div>
    </div>
  )
}


function DemandProfileTab({ program, skills, rates, milestones }) {
  const months = useMemo(() => monthsBetween(program.start_date, program.end_date), [program])

  // ── State ─────────────────────────────────────────────────────────────────
  const [cells,             setCells]             = useState({})   // { "rateId:site": { "YYYY-MM": fte } }
  const [dirty,             setDirty]             = useState(false)
  const [saving,            setSaving]            = useState(false)
  const [zoomedChartData,   setZoomedChartData]   = useState(null)
  const [activeRows,        setActiveRows]        = useState([])   // [{ rateId, site }]
  const [resourceFillRows,  setResourceFillRows]  = useState([])   // flat: [{ resourceId, assignmentId, name, initials, color, cells }]
  const [resourceFillDirty, setResourceFillDirty] = useState(false)
  const [savingFill,        setSavingFill]        = useState(false)
  const [assignments,       setAssignments]       = useState([])   // for "Assigned Engineers" panel
  const [allResources,      setAllResources]      = useState([])
  const [resourceFilter,    setResourceFilter]    = useState('')
  const [dropping,          setDropping]          = useState(false)
  const [rowDragTarget,     setRowDragTarget]     = useState(null)
  const [filterSite,        setFilterSite]        = useState('all')
  const [filterType,        setFilterType]        = useState('all')
  const [filterGaps,        setFilterGaps]        = useState(false)
  const [msVisibility,      setMsVisibility]      = useState({ 1: true, 2: true, 3: true })
  const [addWizard,         setAddWizard]         = useState({ site: '', rateId: '' })
  // Fill-all per-row: controlled state (fix Bug 6 - no getElementById)
  const [fillAllValues,     setFillAllValues]     = useState({})   // { rk: string }
  // Collapse state: Set of rk strings that are EXPANDED (default: all collapsed)
  const [expandedFill,      setExpandedFill]      = useState(new Set())

  const rowKey = (rateId, site) => `${rateId}:${site || ''}`

  // ── Load data ──────────────────────────────────────────────────────────────
  const loadAssignments = useCallback(async () => {
    const res = await api.get(`/programs/${program.id}/assignments`)
    setAssignments(res.data)
    // Build flat resource fill rows from assignment extra_data
    const rows = res.data.map((a) => ({
      resourceId:    a.resource_id,
      assignmentId:  a.id,
      name:          a.resource_name,
      initials:      a.initials,
      color:         a.color,
      allocation_pct: a.allocation_pct,
      cells:         a.extra_data?.fill_cells || {},
    }))
    setResourceFillRows(rows)
    // Auto-expand all demand rows so fill is visible by default when engineers exist
    if (rows.length > 0) {
      setExpandedFill(prev => {
        // Expand all currently active rows
        const n = new Set(prev)
        // We don't have activeRows here, so expand marker = 'all'
        n.add('__all__')
        return n
      })
    }
  }, [program.id])

  useEffect(() => {
    api.get(`/programs/${program.id}/rate-demand`).then((res) => {
      const data = res.data
      const newCells = {}, newRows = []
      Object.entries(data).forEach(([rateId, monthMap]) => {
        const hasData = Object.values(monthMap).some((v) => v.fte > 0)
        if (!hasData) return
        const rk = rowKey(rateId, '')
        newCells[rk] = {}
        Object.entries(monthMap).forEach(([mk, { fte }]) => { newCells[rk][mk] = fte })
        if (!newRows.find((r) => r.rateId === rateId && r.site === ''))
          newRows.push({ rateId, site: '' })
      })
      setCells(newCells)
      setActiveRows(newRows)
      setDirty(false)
    })
    loadAssignments()
    if (!allResources.length) api.get('/resources').then((r) => setAllResources(r.data))
  }, [program.id, loadAssignments])

  // ── Cell helpers ───────────────────────────────────────────────────────────
  const getCell = (rk, mk) => cells[rk]?.[mk] || 0

  function setCell(rk, mk, fte) {
    setCells((p) => ({ ...p, [rk]: { ...(p[rk] || {}), [mk]: Number(fte) || 0 } }))
    setDirty(true)
  }

  function fillRowAll(rk, fte) {
    const patch = {}
    months.forEach((mk) => { patch[mk] = Number(fte) || 0 })
    setCells((p) => ({ ...p, [rk]: patch }))
    setDirty(true)
  }

  // ── Save (unified) ────────────────────────────────────────────────────────
  const hasAnyChanges = dirty || resourceFillDirty

  async function handleSaveAll() {
    setSaving(true); setSavingFill(true)
    try {
      const ops = []
      // Save demand
      if (dirty) {
        const payload = []
        activeRows.forEach(({ rateId, site }) => {
          const rk = rowKey(rateId, site)
          months.forEach((mk) => {
            const fte = Number(getCell(rk, mk)) || 0
            if (fte > 0) payload.push({ rate_id: Number(rateId), month_key: mk, fte })
          })
        })
        ops.push(api.put(`/programs/${program.id}/rate-demand`, { cells: payload }))
      }
      // Save fill — also recompute allocation_pct from average monthly FTE
      if (resourceFillDirty) {
        resourceFillRows
          .filter((res) => res.assignmentId)
          .forEach((res) => {
            const fteCells = {}
            months.forEach((mk) => { fteCells[mk] = Number(res.cells?.[mk] || 0) })
            // Compute average monthly FTE → allocation_pct
            const filledMonths = months.filter(mk => fteCells[mk] > 0)
            const avgFte = filledMonths.length
              ? filledMonths.reduce((s, mk) => s + fteCells[mk], 0) / filledMonths.length
              : 0
            // FTE * 40 = hrs/week; hrs/week / capacity = allocation %
            const capacityHrs = 40  // default; backend will use resource's actual capacity
            const allocPct = Math.round(Math.min(200, avgFte * 40 / capacityHrs * 100))
            ops.push(api.patch(`/assignments/${res.assignmentId}`, {
              extra_data:     { fill_cells: fteCells },
              allocation_pct: allocPct > 0 ? allocPct : res.allocation_pct,
            }))
          })
      }
      await Promise.all(ops)
      setDirty(false)
      setResourceFillDirty(false)
      // Re-fetch demand from server to sync with what actually saved
      const refreshed = await api.get(`/programs/${program.id}/rate-demand`)
      const newCells = {}, newRows = []
      Object.entries(refreshed.data).forEach(([rateId, monthMap]) => {
        const rk = rowKey(rateId, '')
        newCells[rk] = {}
        Object.entries(monthMap).forEach(([mk, { fte }]) => { newCells[rk][mk] = fte })
        if (!newRows.find(r => r.rateId === rateId && r.site === ''))
          newRows.push({ rateId, site: '' })
      })
      setCells(newCells)
      setActiveRows(prev => {
        // Keep rows user added that aren't in server response yet
        const serverKeys = new Set(newRows.map(r => rowKey(r.rateId, r.site)))
        const extras = prev.filter(r => !serverKeys.has(rowKey(r.rateId, r.site)))
        return [...newRows, ...extras]
      })
      // Reload fill rows to get updated allocation_pct
      await loadAssignments()
    } finally { setSaving(false); setSavingFill(false) }
  }

  // ── Drop handlers ─────────────────────────────────────────────────────────
  async function handleRowDrop(e, rk, rateId) {
    e.preventDefault(); setRowDragTarget(null)
    const raw = e.dataTransfer.getData('application/json')
    if (!raw) return
    let payload; try { payload = JSON.parse(raw) } catch { return }
    if (!payload.resourceId) return
    // Skip if already assigned
    if (resourceFillRows.find((r) => r.resourceId === payload.resourceId)) return
    setDropping(true)
    try {
      const res = await api.post('/assignments', {
        resource_id: payload.resourceId, program_id: program.id,
        skill_id: null, allocation_pct: 100, role: payload.title || 'Engineer',
        start_date: program.start_date, end_date: program.end_date,
      })
      // Reload assignments to get real assignmentId
      await loadAssignments()
      // Auto-expand this row so user can immediately enter fill
      setExpandedFill((prev) => { const n = new Set(prev); n.add(rk); return n })
    } finally { setDropping(false) }
  }

  async function removeResourceFromRow(rk, assignmentId) {
    if (!assignmentId) return
    setDropping(true)
    try {
      await api.delete(`/assignments/${assignmentId}`)
      setResourceFillRows((prev) => prev.filter((r) => r.assignmentId !== assignmentId))
    } finally { setDropping(false) }
  }

  function autofillResourceRow(resourceId, fte) {
    setResourceFillRows((prev) =>
      prev.map((r) =>
        r.resourceId === resourceId
          ? { ...r, cells: Object.fromEntries(months.map((mk) => [mk, Number(fte) || 0])) }
          : r
      )
    )
    setResourceFillDirty(true)
  }

  function updateFillCell(resourceId, mk, val) {
    setResourceFillRows((prev) =>
      prev.map((r) =>
        r.resourceId === resourceId
          ? { ...r, cells: { ...r.cells, [mk]: Number(val) || 0 } }
          : r
      )
    )
    setResourceFillDirty(true)
  }

  // ── Chart data ────────────────────────────────────────────────────────────
  const chartData = useMemo(() => months.map((mk) => {
    const demandFte = parseFloat(
      activeRows.reduce((s, { rateId, site }) => s + (Number(getCell(rowKey(rateId, site), mk)) || 0), 0).toFixed(2)
    )
    const fillFte = parseFloat(
      resourceFillRows.reduce((s, res) => s + (Number(res.cells?.[mk] || 0)), 0).toFixed(2)
    )
    return {
      month: monthLabel(mk),
      demand_fte: demandFte,
      assigned_fte: fillFte,
      gap_fte: parseFloat(Math.max(0, demandFte - fillFte).toFixed(2)),
    }
  }), [months, activeRows, cells, resourceFillRows])

  const msLines = milestones
    .filter((ms) => msVisibility[ms.category])
    .map((ms) => ({
      month: monthLabel(fmtDate(ms.scheduled_date).slice(0, 7)),
      color: MS_COLORS[ms.category] || CHART_ACCENT,
      label: ms.name.length > 10 ? ms.name.slice(0, 9) + '…' : ms.name,
    }))

  // ── Derived lists ─────────────────────────────────────────────────────────
  const allSites        = useMemo(() => [...new Set(allResources.map((r) => r.location).filter(Boolean))].sort(), [allResources])
  const filteredResources = useMemo(() =>
    allResources.filter((r) => !resourceFilter || r.name.toLowerCase().includes(resourceFilter.toLowerCase())),
    [allResources, resourceFilter]
  )
  const activeSites   = [...new Set(activeRows.map((r) => r.site).filter(Boolean))]
  const activeRateIds = [...new Set(activeRows.map((r) => r.rateId))]
  const usedRateKeys  = new Set(activeRows.map((r) => rowKey(r.rateId, r.site)))
  const availableRates = rates.filter((r) => !usedRateKeys.has(rowKey(r.id, addWizard.site)))

  // Fix Bug 7: per-month gap check
  const visibleRows = useMemo(() => {
    return activeRows.filter(({ rateId, site }) => {
      if (filterSite !== 'all' && site !== filterSite) return false
      if (filterType !== 'all' && String(rateId) !== filterType) return false
      if (filterGaps) {
        const rk = rowKey(rateId, site)
        // Check if ANY month has demand > fill (not just totals)
        const hasGap = months.some((mk) => {
          const demand = Number(getCell(rk, mk)) || 0
          const fill = resourceFillRows.reduce((s, res) => s + (Number(res.cells?.[mk] || 0)), 0)
          return demand > fill + 0.01
        })
        if (!hasGap) return false
      }
      return true
    })
  }, [activeRows, filterSite, filterType, filterGaps, cells, resourceFillRows, months])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <div className="lg:col-span-3 flex flex-col gap-6">
        {/* KPI strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Budget', val: formatCurrency(program.budget) },
            { label: 'Schedule', val: `${program.start_date} → ${program.end_date}`, mono: true },
            { label: 'Program Manager', val: program.pm_name || '—' },
            { label: 'Project Engineer', val: program.pe_name || '—' },
          ].map((k) => (
            <div key={k.label} className="bg-surface border border-line rounded-lg p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted">{k.label}</p>
              <p className={`text-sm font-semibold text-ink mt-1 truncate ${k.mono ? 'font-mono text-xs' : ''}`}>{k.val}</p>
            </div>
          ))}
        </div>

        {/* Chart */}
        <Card title="Demand vs. Resource Fill (FTE / month)">
          {dropping && (
            <div className="flex items-center gap-2 text-xs text-accent mb-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />Updating…
            </div>
          )}
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: `${CHART_ACCENT}50`, border: `1px solid ${CHART_ACCENT}` }} />Assigned</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: `${CHART_RED}50`, border: `1px solid ${CHART_RED}` }} />Unfilled Gap</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#E0A23E]" />Total Demand</span>
            <div className="ml-auto flex items-center gap-3">
              <span className="text-faint">Milestones:</span>
              {[1, 2, 3].map((cat) => (
                <label key={cat} className="flex items-center gap-1 cursor-pointer select-none">
                  <input type="checkbox" checked={msVisibility[cat]}
                    onChange={(e) => setMsVisibility((v) => ({ ...v, [cat]: e.target.checked }))}
                    className="accent-accent w-3 h-3" />
                  <span className="text-[11px] font-medium" style={{ color: MS_COLORS[cat] }}>{MS_CAT_SHORT[cat]}</span>
                </label>
              ))}
            </div>
          </div>
          <ZoomBar data={chartData} onFiltered={setZoomedChartData} />
          <ResponsiveContainer width="100%" height={230}>
            <ComposedChart data={zoomedChartData ?? chartData} margin={{ left: -8, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: CHART_AXIS }} axisLine={false} tickLine={false} width={28} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [`${v} FTE`, n]} />
              <Bar dataKey="assigned_fte" name="Assigned" stackId="s"
                fill={`${CHART_ACCENT}50`} stroke={CHART_ACCENT} strokeWidth={1} />
              <Bar dataKey="gap_fte" name="Unfilled Gap" stackId="s"
                fill={`${CHART_RED}50`} stroke={CHART_RED} strokeWidth={1} />
              <Line type="monotone" dataKey="demand_fte" name="Total Demand"
                stroke={CHART_ACCENT_GOLD} strokeWidth={2} dot={false} />
              <ReferenceLine
                x={monthLabel(`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`)}
                stroke="#FFFFFF" strokeWidth={2}
                label={{ value: 'TODAY', fill: '#FFFFFF', fontSize: 9, position: 'insideTopLeft', fontWeight: 700 }} />
              {msLines.map((ms, i) => (
                <ReferenceLine key={i} x={ms.month} stroke={ms.color} strokeDasharray="4 3"
                  label={{ value: ms.label, fill: ms.color, fontSize: 9, angle: -90, position: 'insideTopRight' }} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </Card>

        {/* Demand Table */}
        <Card title="Monthly Resource Demand"
          action={
            <div className="flex items-center gap-3">
              {hasAnyChanges && (
                <button onClick={handleSaveAll} disabled={saving || savingFill}
                  className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50 hover:bg-accent/90">
                  <Save className="w-3.5 h-3.5" />{saving || savingFill ? 'Saving…' : 'Save all changes'}
                </button>
              )}
            </div>
          }>
          {/* Filter bar */}
          <div className="flex flex-wrap items-center gap-2 mb-3 pb-3 border-b border-line">
            <span className="text-[11px] text-muted uppercase tracking-wide font-medium">Filter:</span>
            <select value={filterSite} onChange={(e) => setFilterSite(e.target.value)} className={`${inputClass} text-xs py-0.5`}>
              <option value="all">All sites</option>
              {activeSites.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className={`${inputClass} text-xs py-0.5`}>
              <option value="all">All types</option>
              {activeRateIds.map((rid) => {
                const r = rates.find((r) => String(r.id) === String(rid))
                return r ? <option key={rid} value={String(rid)}>{r.name}</option> : null
              })}
            </select>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
              <input type="checkbox" checked={filterGaps} onChange={(e) => setFilterGaps(e.target.checked)} className="accent-accent w-3 h-3" />
              <span className="text-muted">Gaps only</span>
            </label>
            {(filterSite !== 'all' || filterType !== 'all' || filterGaps) && (
              <button onClick={() => { setFilterSite('all'); setFilterType('all'); setFilterGaps(false) }}
                className="text-[11px] text-accent hover:underline ml-auto">Clear</button>
            )}
            {/* Expand/collapse all fill rows */}
            {resourceFillRows.length > 0 && (
              <button
                onClick={() => {
                  if (expandedFill.has('__all__') || expandedFill.size >= visibleRows.length) {
                    setExpandedFill(new Set())
                  } else {
                    const n = new Set(visibleRows.map(({ rateId, site }) => rowKey(rateId, site)))
                    n.add('__all__')
                    setExpandedFill(n)
                  }
                }}
                className="ml-auto flex items-center gap-1 text-[11px] text-muted hover:text-ink border border-line rounded px-2 py-0.5">
                {(expandedFill.has('__all__') || expandedFill.size >= visibleRows.length)
                  ? <><ChevronDown className="w-3 h-3" />Collapse fill</>
                  : <><ChevronRight className="w-3 h-3" />Expand fill</>}
              </button>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto -mx-4">
            <table className="text-xs border-collapse w-full">
              <thead>
                <tr className="border-b border-line bg-surface/50">
                  <th className="sticky left-0 bg-surface px-4 py-2 text-left font-medium text-muted w-52 min-w-[208px]">Engineering Type</th>
                  <th className="px-2 py-2 text-left font-medium text-muted w-24">Site</th>
                  <th className="px-2 py-2 text-left font-medium text-muted w-20">Demand</th>
                  {months.map((mk) => (
                    <th key={mk} className="px-1 py-2 text-center font-medium text-muted min-w-[72px]">{monthLabel(mk)}</th>
                  ))}
                  <th className="px-2 py-2 w-16 text-center font-medium text-muted">Fill</th>
                  <th className="px-2 py-2 w-8" />
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ rateId, site }) => {
                  const rk           = rowKey(rateId, site)
                  const rate         = rates.find((r) => String(r.id) === String(rateId))
                  const isDragTarget = rowDragTarget === rk
                  const isExpanded   = expandedFill.has(rk) || expandedFill.has('__all__')
                  const demandTotal  = months.reduce((s, mk) => s + (Number(getCell(rk, mk)) || 0), 0)
                  const fillTotal    = resourceFillRows.reduce((s, res) =>
                    s + months.reduce((sm, mk) => sm + (Number(res.cells?.[mk] || 0)), 0), 0)
                  // Per-month gap check (Bug 7 fix)
                  const hasGap = months.some((mk) => {
                    const demand = Number(getCell(rk, mk)) || 0
                    const fill   = resourceFillRows.reduce((s, res) => s + (Number(res.cells?.[mk] || 0)), 0)
                    return demand > fill + 0.01
                  })

                  return [
                    /* ── Demand row ─────────────────────────────────────── */
                    <tr key={`row-${rk}`}
                      className={`border-b border-line transition-colors ${isDragTarget ? 'bg-accent/10 ring-1 ring-inset ring-accent/40' : 'hover:bg-surface/30'}`}
                      onDragOver={(e) => { e.preventDefault(); setRowDragTarget(rk) }}
                      onDragLeave={() => setRowDragTarget(null)}
                      onDrop={(e) => handleRowDrop(e, rk, rateId)}>

                      {/* Name + expand toggle */}
                      <td className="sticky left-0 bg-canvas border-r border-line px-3 py-2 min-w-[208px]">
                        <div className="flex items-center gap-1.5">
                          {hasGap && <span className="w-1.5 h-1.5 rounded-full bg-status-red shrink-0 mt-0.5" title="Unfilled gap" />}
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-xs text-ink truncate">{rate?.name || `Rate ${rateId}`}</p>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="font-mono text-[10px] text-muted">{demandTotal.toFixed(1)} FTE·mo</span>
                              {fillTotal > 0 && (
                                <span className={`font-mono text-[10px] ${hasGap ? 'text-status-amber' : 'text-status-green'}`}>
                                  {fillTotal.toFixed(1)} filled
                                </span>
                              )}
                              {resourceFillRows.length > 0 && (
                                <span className="text-[10px] text-faint">{resourceFillRows.length} eng.</span>
                              )}
                            </div>
                          </div>
                        </div>
                        {isDragTarget && <span className="text-[11px] text-accent block mt-1">↓ Drop to assign</span>}
                      </td>

                      {/* Site */}
                      <td className="px-2 py-2 border-r border-line text-[11px] text-muted">
                        {site
                          ? <span className="px-1.5 py-0.5 rounded bg-accent/15 text-accent text-[10px] font-medium">{site.split(',')[0]}</span>
                          : <span className="text-faint">All</span>}
                      </td>

                      {/* Demand total label */}
                      <td className="px-2 py-2 border-r border-line text-[10px] font-mono text-muted text-center">
                        {demandTotal > 0 ? demandTotal.toFixed(1) : '—'}
                      </td>

                      {/* Month cells: demand input */}
                      {months.map((mk) => {
                        const fillForMonth = resourceFillRows.reduce((s, res) => s + (Number(res.cells?.[mk] || 0)), 0)
                        const demand       = Number(getCell(rk, mk)) || 0
                        const isMonthGap   = demand > 0 && fillForMonth < demand - 0.01
                        return (
                          <td key={mk} className={`px-1 py-1.5 border-r border-line last:border-r-0 ${isMonthGap ? 'bg-status-red/5' : ''}`}>
                            <input type="number" min="0" step="0.1"
                              value={getCell(rk, mk) || ''}
                              onChange={(e) => setCell(rk, mk, e.target.value)}
                              className={`${inputClass} text-xs py-1 w-16 font-mono text-center`} placeholder="—" />
                            {isExpanded && fillForMonth > 0 && (
                              <p className="text-[10px] font-mono text-center mt-0.5 text-status-green">{fillForMonth.toFixed(1)} ✓</p>
                            )}
                          </td>
                        )
                      })}

                      {/* Expand/collapse fill toggle */}
                      <td className="px-2 py-2 border-l border-line text-center">
                        <button
                          onClick={() => setExpandedFill((prev) => {
                            const n = new Set(prev)
                            const wasExpanded = n.has(rk) || n.has('__all__')
                            if (wasExpanded) {
                              // Collapse: remove __all__, explicitly mark all others open except rk
                              n.delete('__all__')
                              visibleRows.forEach(({ rateId: rid, site: si }) => {
                                const ork = rowKey(rid, si)
                                if (ork !== rk) n.add(ork)
                              })
                              n.delete(rk)
                            } else {
                              n.add(rk)
                            }
                            return n
                          })}
                          title={isExpanded ? 'Collapse fill rows' : 'Expand fill rows'}
                          className="text-muted hover:text-accent transition-colors">
                          {isExpanded
                            ? <ChevronDown className="w-3.5 h-3.5" />
                            : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </td>

                      {/* Delete row */}
                      <td className="px-2 py-2 text-center">
                        <button onClick={() => {
                          setActiveRows((p) => p.filter((r) => !(r.rateId === rateId && r.site === site)))
                          setCells((p) => { const n = { ...p }; delete n[rk]; return n })
                          setDirty(true)
                        }} className="text-muted hover:text-status-red"><X className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>,

                    /* ── Fill sub-rows (only when expanded) ─────────────── */
                    ...(isExpanded ? resourceFillRows.map((res) => (
                      <tr key={`fill-${rk}-${res.resourceId}`} className="border-b border-line/50 bg-canvas/30">
                        {/* Engineer name — spans name + site + demand cols */}
                        <td className="sticky left-0 bg-canvas/60 border-r border-line pl-6 pr-3 py-1.5 min-w-[208px]">
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: res.color || CHART_ACCENT }} />
                            <Link to={`/resources/${res.resourceId}`}
                              className="text-[11px] font-medium text-ink hover:text-accent truncate">{res.name}</Link>
                            <span className="text-[10px] text-faint shrink-0">{res.allocation_pct}%</span>
                          </div>
                        </td>
                        {/* Autofill cell — spans site + demand cols. Load button fills all months */}
                        <td className="px-2 py-1 border-r border-line" colSpan={2}>
                          <div className="flex items-center gap-1">
                            <input
                              type="number" min="0" step="0.1" placeholder="FTE"
                              className={`${inputClass} text-[10px] py-0.5 w-14 font-mono`}
                              value={fillAllValues[`${rk}-${res.resourceId}`] || ''}
                              onChange={(e) => setFillAllValues((p) => ({ ...p, [`${rk}-${res.resourceId}`]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && e.target.value !== '') {
                                  autofillResourceRow(res.resourceId, e.target.value)
                                  setFillAllValues((p) => { const n = {...p}; delete n[`${rk}-${res.resourceId}`]; return n })
                                }
                              }}
                              title="Enter FTE and click Load or press Enter to fill all months"
                            />
                            <button
                              onClick={() => {
                                const val = fillAllValues[`${rk}-${res.resourceId}`]
                                if (val !== '' && val != null) {
                                  autofillResourceRow(res.resourceId, val)
                                  setFillAllValues((p) => { const n = {...p}; delete n[`${rk}-${res.resourceId}`]; return n })
                                }
                              }}
                              disabled={!fillAllValues[`${rk}-${res.resourceId}`]}
                              className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-accent/20 text-accent border border-accent/30 hover:bg-accent/30 disabled:opacity-30 whitespace-nowrap transition-colors"
                              title="Load FTE value into all months">
                              Load
                            </button>
                          </div>
                          <p className="text-[9px] text-faint mt-0.5 leading-tight">FTE/mo · Enter+Load</p>
                        </td>
                        {/* Per-month fill inputs */}
                        {months.map((mk) => (
                          <td key={mk} className="px-1 py-1 border-r border-line last:border-r-0">
                            <input type="number" min="0" step="0.1"
                              value={res.cells?.[mk] ?? ''}
                              onChange={(e) => updateFillCell(res.resourceId, mk, e.target.value)}
                              className={`${inputClass} text-[11px] py-0.5 w-16 font-mono text-center`} placeholder="—" />
                          </td>
                        ))}
                        {/* Remove */}
                        <td className="px-2 py-1 border-l border-line text-center" colSpan={2}>
                          <button onClick={() => removeResourceFromRow(rk, res.assignmentId)}
                            disabled={dropping}
                            className="text-muted hover:text-status-red disabled:opacity-40">
                            <X className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    )) : []),
                  ]
                })}
                {activeRows.length === 0 && (
                  <tr>
                    <td colSpan={months.length + 5} className="px-4 py-8 text-center text-muted text-xs">
                      No demand rows yet. Add Engineering Type rows below, then drag engineers onto rows to assign fill.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Add row wizard */}
          {activeRows.length < 8 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-[11px] uppercase tracking-wide text-muted mb-2 font-medium">Add Demand Row ({activeRows.length}/8)</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted">Site (optional)</label>
                  <select value={addWizard.site}
                    onChange={(e) => setAddWizard((w) => ({ ...w, site: e.target.value, rateId: '' }))}
                    className={`${inputClass} text-xs w-36`}>
                    <option value="">All sites</option>
                    {allSites.map((s) => <option key={s} value={s}>{s.split(',')[0]}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted">Engineering Type *</label>
                  <select value={addWizard.rateId}
                    onChange={(e) => setAddWizard((w) => ({ ...w, rateId: e.target.value }))}
                    className={`${inputClass} text-xs w-52`}>
                    <option value="">Select type…</option>
                    {availableRates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <button disabled={!addWizard.rateId}
                  onClick={() => {
                    setActiveRows((p) => [...p, { rateId: addWizard.rateId, site: addWizard.site }])
                    setAddWizard((w) => ({ ...w, rateId: '' }))
                    setDirty(true)
                  }}
                  className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-40 self-end">
                  + Add Row
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Right panel */}
      <div className="lg:col-span-1 flex flex-col gap-4">
        <Card title="Assigned Engineers">
          <p className="text-[11px] text-muted mb-3">Drag from Resource Pool onto a demand row to assign.</p>
          {assignments.length === 0 ? (
            <p className="text-xs text-muted text-center py-6">No engineers assigned yet.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {assignments.map((a) => (
                <Link key={a.id} to={`/resources/${a.resource_id}`}
                  className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-canvas transition-colors group">
                  <Avatar initials={a.initials} color={a.color} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-ink truncate group-hover:text-accent">{a.resource_name}</p>
                    <p className="text-[11px] text-muted truncate">{a.role}</p>
                  </div>
                  <span className={`font-mono text-[11px] shrink-0 ${a.allocation_pct > 100 ? 'text-status-red' : a.allocation_pct > 85 ? 'text-status-amber' : 'text-muted'}`}>
                    {a.allocation_pct}%
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card title="Resource Pool">
          <div className="relative mb-2">
            <Search className="w-3 h-3 text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input value={resourceFilter} onChange={(e) => setResourceFilter(e.target.value)}
              placeholder="Filter…" className={`${inputClass} pl-6 w-full text-xs`} />
          </div>
          <div className="flex flex-col gap-1 max-h-[50vh] overflow-y-auto">
            {filteredResources.map((r) => (
              <div key={r.id} draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/json', JSON.stringify({
                    resourceId: r.id, title: r.title, name: r.name,
                    initials: r.initials, color: r.color,
                  }))
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md border border-line bg-canvas cursor-grab hover:border-accent/40 active:cursor-grabbing transition-colors">
                <Avatar initials={r.initials} color={r.color} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-ink truncate">{r.name}</p>
                  <p className="text-[11px] text-muted truncate">{r.title}</p>
                </div>
                <span className="font-mono text-[11px] text-muted shrink-0">{r.allocation_pct}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

// ── Milestone Schedule Tab ────────────────────────────────────────────────────
// Simple, flat approach: build tree in JS, render with CSS indent + SVG lines.
// No recursive components, no complex prop drilling.

const EMPTY_MS = {
  parent_id: null, name: '', description: '', category: 2,
  baseline_date: '', margin_days: 10, status: 'Planned',
  budget_forecast: 0, pct_complete_actual: 0, budget_actual: 0,
}

function MsForm({ value, onChange, onSave, onCancel, saving, cat1Options, cat2Options }) {
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value })
  const num = (field) => (e) => onChange({ ...value, [field]: e.target.value === '' ? 0 : Number(e.target.value) })
  return (
    <div className="flex flex-wrap gap-3 p-4 bg-canvas border border-line rounded-lg">
      <div className="flex flex-col gap-1 w-28">
        <label className="text-[11px] text-muted">Category</label>
        <select value={value.category} onChange={set('category')} className={`${inputClass} text-xs`}>
          <option value={1}>CAT-1 · Company</option>
          <option value={2}>CAT-2 · Program</option>
          <option value={3}>CAT-3 · Engineering</option>
        </select>
      </div>
      {Number(value.category) === 2 && (
        <div className="flex flex-col gap-1 w-48">
          <label className="text-[11px] text-muted">Parent CAT-1</label>
          <select value={value.parent_id ?? ''} onChange={(e) => onChange({ ...value, parent_id: e.target.value ? Number(e.target.value) : null })} className={`${inputClass} text-xs`}>
            <option value="">None</option>
            {cat1Options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}
      {Number(value.category) === 3 && (
        <div className="flex flex-col gap-1 w-48">
          <label className="text-[11px] text-muted">Parent CAT-2</label>
          <select value={value.parent_id ?? ''} onChange={(e) => onChange({ ...value, parent_id: e.target.value ? Number(e.target.value) : null })} className={`${inputClass} text-xs`}>
            <option value="">None</option>
            {cat2Options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
        <label className="text-[11px] text-muted">Name *</label>
        <input value={value.name} onChange={set('name')} className={`${inputClass} text-xs`} placeholder="e.g. PDR" />
      </div>
      <div className="flex flex-col gap-1 w-32">
        <label className="text-[11px] text-muted">Baseline (hard)</label>
        <input type="date" value={value.baseline_date} onChange={set('baseline_date')} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
      </div>
      <div className="flex flex-col gap-1 w-24">
        <label className="text-[11px] text-muted">Margin (days)</label>
        <input type="number" min="0" step="1" value={value.margin_days === 0 ? '' : (value.margin_days || '')} onChange={(e) => onChange({ ...value, margin_days: e.target.value === '' ? 0 : Number(e.target.value) })} className={`${inputClass} text-xs font-mono`} placeholder="10" />
      </div>
      <div className="flex flex-col gap-1 w-28">
        <label className="text-[11px] text-muted">Status</label>
        <select value={value.status} onChange={set('status')} className={`${inputClass} text-xs`}>
          {['Planned','At Risk','Delayed','Complete'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
        <label className="text-[11px] text-muted">Description</label>
        <input value={value.description || ''} onChange={set('description')} className={`${inputClass} text-xs`} />
      </div>
      <div className="w-full grid grid-cols-2 md:grid-cols-3 gap-3 border-t border-line pt-3">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted">% Complete (Actual)</label>
          <input type="number" min="0" max="100"
            value={value.pct_complete_actual === 0 ? '' : (value.pct_complete_actual || '')}
            onChange={num('pct_complete_actual')}
            className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted">Budget Forecast ($)</label>
          <input type="number" min="0" step="1000"
            value={value.budget_forecast === 0 ? '' : (value.budget_forecast || '')}
            onChange={num('budget_forecast')}
            className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted">Budget Actual ($)</label>
          <input type="number" min="0" step="1000"
            value={value.budget_actual === 0 ? '' : (value.budget_actual || '')}
            onChange={num('budget_actual')}
            className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
      </div>
      <div className="flex items-end gap-2 w-full justify-end">
        <button onClick={onCancel} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
        <button onClick={onSave} disabled={saving || !value.name || !value.baseline_date}
          className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

// ── Planner Tab — unified Milestone + Task Gantt ───────────────────────────
//
// Hierarchy: Program → CAT-1 Milestone → CAT-2 → CAT-3 → Tasks
// Layout mirrors Milestone Schedule: fixed left panel + scrollable Gantt right.
// Milestone rows: thick bars (22/18/14px by category depth).
// Task rows: thin bars (8px), shown when parent milestone is expanded.
// Blockers surfaced with red flag icon inline.

// ── Planner constants ────────────────────────────────────────────────────────

const MS_COLORS_P = { 1: CHART_RED, 2: CHART_ACCENT, 3: CHART_GREEN }
const MS_STATUS_COLORS_P = {
  Planned: CHART_ACCENT, 'At Risk': CHART_AMBER, Delayed: CHART_RED, Complete: CHART_GREEN,
}

const TASK_STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Waiting', 'Complete', 'Cancelled']
const TASK_STATUS_COLORS = {
  'Not Started': CHART_NEUTRAL, 'In Progress': CHART_ACCENT,
  'Blocked':     CHART_RED,     'Waiting':     CHART_AMBER,
  'Complete':    CHART_GREEN,   'Cancelled':   CHART_NEUTRAL,
}
const TASK_PRIORITIES = ['Low', 'Normal', 'High', 'Critical']
const TASK_DISCIPLINES = ['Software', 'Systems', 'V&V', 'Hardware', 'Program', 'Other']

// Status cycle on click: NS → IP → Complete → NS  (Blocked/Waiting/Cancelled via modal)
const STATUS_CYCLE = {
  'Not Started': 'In Progress',
  'In Progress': 'Complete',
  'Complete':    'Not Started',
  'Blocked':     'In Progress',
  'Waiting':     'In Progress',
  'Cancelled':   'Not Started',
}

const EMPTY_MS_P = {
  parent_id: null, name: '', description: '', category: 2,
  baseline_date: '', scheduled_date: '', margin_days: 10, status: 'Planned',
  budget_forecast: 0, pct_complete_actual: 0, budget_actual: 0,
}

const EMPTY_TASK_P = {
  name: '', milestone_id: null, assignee_id: null,
  discipline: 'Software', priority: 'Normal',
  planned_start: '', planned_finish: '',
  budgeted_hours: '', status: 'Not Started',
}

// ── Milestone form (compact slide-in) ────────────────────────────────────────

function MsFormP({ value, onChange, onSave, onCancel, saving, cat1Options, cat2Options }) {
  const set = f => e => onChange({ ...value, [f]: e.target.value })
  const num = f => e => onChange({ ...value, [f]: e.target.value === '' ? 0 : Number(e.target.value) })
  return (
    <div className="flex flex-wrap gap-3 p-4 bg-canvas border border-accent/20 rounded-lg shadow-lg">
      {/* Row 1: Category + Parent + Name + Baseline + Margin + Status */}
      <div className="flex flex-col gap-1 w-32">
        <label className="text-[11px] text-muted uppercase tracking-wide">Category</label>
        <select value={value.category} onChange={set('category')} className={`${inputClass} text-xs`}>
          <option value={1}>CAT-1 · Company</option>
          <option value={2}>CAT-2 · Program</option>
          <option value={3}>CAT-3 · Engineering</option>
        </select>
      </div>
      {Number(value.category) === 2 && (
        <div className="flex flex-col gap-1 w-44">
          <label className="text-[11px] text-muted uppercase tracking-wide">Parent CAT-1</label>
          <select value={value.parent_id ?? ''} onChange={e => onChange({ ...value, parent_id: e.target.value ? Number(e.target.value) : null })} className={`${inputClass} text-xs`}>
            <option value="">None</option>
            {cat1Options.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}
      {Number(value.category) === 3 && (
        <div className="flex flex-col gap-1 w-44">
          <label className="text-[11px] text-muted uppercase tracking-wide">Parent CAT-2</label>
          <select value={value.parent_id ?? ''} onChange={e => onChange({ ...value, parent_id: e.target.value ? Number(e.target.value) : null })} className={`${inputClass} text-xs`}>
            <option value="">None</option>
            {cat2Options.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
        <label className="text-[11px] text-muted uppercase tracking-wide">Name *</label>
        <input value={value.name} onChange={set('name')} className={`${inputClass} text-xs`} placeholder="Milestone name" autoFocus />
      </div>
      <div className="flex flex-col gap-1 w-36">
        <label className="text-[11px] text-muted uppercase tracking-wide">Baseline Date *</label>
        <input type="date" value={value.baseline_date} onChange={set('baseline_date')} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
      </div>
      <div className="flex flex-col gap-1 w-36">
        <label className="text-[11px] text-muted uppercase tracking-wide">Scheduled Date</label>
        <input type="date" value={value.scheduled_date || ''} onChange={set('scheduled_date')} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
      </div>
      <div className="flex flex-col gap-1 w-24">
        <label className="text-[11px] text-muted uppercase tracking-wide">Status</label>
        <select value={value.status || 'Planned'} onChange={set('status')} className={`${inputClass} text-xs`}>
          {['Planned','In Progress','At Risk','Delayed','Complete'].map(s => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1 w-20">
        <label className="text-[11px] text-muted uppercase tracking-wide">Margin (d)</label>
        <input type="number" min="0" value={value.margin_days || ''} onChange={e => onChange({ ...value, margin_days: Number(e.target.value) || 0 })} className={`${inputClass} text-xs font-mono`} placeholder="10" />
      </div>
      {/* Row 2: Description + budget fields */}
      <div className="flex flex-col gap-1 w-full">
        <label className="text-[11px] text-muted uppercase tracking-wide">Description</label>
        <input value={value.description || ''} onChange={set('description')} className={`${inputClass} text-xs`} placeholder="Optional milestone description" />
      </div>
      <div className="w-full grid grid-cols-3 gap-3 border-t border-line pt-3">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted uppercase tracking-wide">% Complete</label>
          <input type="number" min="0" max="100" value={value.pct_complete_actual === 0 ? '' : (value.pct_complete_actual || '')} onChange={num('pct_complete_actual')} className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted uppercase tracking-wide">Budget Forecast ($)</label>
          <input type="number" min="0" step="1000" value={value.budget_forecast === 0 ? '' : (value.budget_forecast || '')} onChange={num('budget_forecast')} className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-muted uppercase tracking-wide">Budget Actual ($)</label>
          <input type="number" min="0" step="1000" value={value.budget_actual === 0 ? '' : (value.budget_actual || '')} onChange={num('budget_actual')} className={`${inputClass} text-xs font-mono`} placeholder="0" />
        </div>
      </div>
      <div className="flex items-end gap-2 w-full border-t border-line pt-3 justify-end">
        <button onClick={onCancel} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
        <button onClick={onSave} disabled={saving || !value.name || !value.baseline_date}
          className="text-xs font-medium px-4 py-1.5 rounded-md bg-accent text-white disabled:opacity-50 hover:bg-accent/90">
          {saving ? 'Saving…' : 'Save Milestone'}
        </button>
      </div>
    </div>
  )
}

// ── Task detail modal ────────────────────────────────────────────────────────

function TaskDetailModal({ task, milestones, resources, onSave, onClose, saving }) {
  const [tab, setTab] = useState('details')
  const [form, setForm] = useState({ ...task })
  const [comments, setComments] = useState(task.comments || [])
  const [newComment, setNewComment] = useState('')
  const [commentAuthor, setCommentAuthor] = useState('User')
  const [postingComment, setPostingComment] = useState(false)

  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }))
  const num = f => e => setForm(p => ({ ...p, [f]: e.target.value === '' ? '' : Number(e.target.value) }))
  const etc = form.etc_hours != null ? Number(form.etc_hours) : Math.max(0, (Number(form.budgeted_hours)||0) - (Number(form.actual_hours)||0))
  const eac = (Number(form.actual_hours)||0) + etc

  async function submitComment() {
    if (!newComment.trim()) return
    setPostingComment(true)
    try {
      const res = await api.post(`/tasks/${task.id}/comments`, {
        text: newComment.trim(), author: commentAuthor || 'User'
      })
      setComments(prev => [...prev, res.data])
      setNewComment('')
    } finally { setPostingComment(false) }
  }

  async function deleteComment(commentId) {
    await api.delete(`/tasks/${task.id}/comments/${commentId}`)
    setComments(prev => prev.filter(c => c.id !== commentId))
  }

  const MODAL_TABS = ['details', 'comments']

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-canvas border-l border-line shadow-2xl w-full max-w-md h-full flex flex-col animate-slide-in-right">
        {/* Header */}
        <div className="flex items-start justify-between px-5 pt-4 pb-0 border-b border-line bg-canvas shrink-0">
          <div className="flex-1 min-w-0 pb-3">
            <p className="text-[11px] text-muted uppercase tracking-wide">Task</p>
            <h3 className="text-sm font-semibold text-ink truncate">{form.name}</h3>
            {form.charge_number && (
              <p className="font-mono text-[11px] text-accent mt-0.5">Charge: {form.charge_number}</p>
            )}
          </div>
          <button onClick={onClose} className="text-muted hover:text-ink ml-4 mt-1 shrink-0"><X className="w-4 h-4" /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-line bg-canvas shrink-0 px-5">
          {[['details','Details'],['comments',`Comments (${comments.length})`]].map(([t,l]) => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${tab===t?'border-accent text-accent':'border-transparent text-muted hover:text-ink'}`}>
              {l}
            </button>
          ))}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">

          {/* ── Details tab ── */}
          {tab === 'details' && (
            <div className="p-5 flex flex-col gap-4">
              {/* Name + Milestone + Charge */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Task Name *</label>
                  <input value={form.name} onChange={set('name')} className={`${inputClass} text-sm`} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Milestone</label>
                  <select value={form.milestone_id || ''} onChange={e => setForm(p => ({ ...p, milestone_id: Number(e.target.value) }))} className={`${inputClass} text-xs`}>
                    {milestones.map(ms => <option key={ms.id} value={ms.id}>{ms.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Charge number + Assignee + Discipline + Priority */}
              <div className="grid grid-cols-4 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Charge Number</label>
                  <input value={form.charge_number || ''} onChange={set('charge_number')}
                    className={`${inputClass} text-xs font-mono`} placeholder="e.g. 4500-001" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Assignee</label>
                  <select value={form.assignee_id || ''} onChange={e => setForm(p => ({ ...p, assignee_id: e.target.value ? Number(e.target.value) : null }))} className={`${inputClass} text-xs`}>
                    <option value="">Unassigned</option>
                    {resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Discipline</label>
                  <select value={form.discipline || ''} onChange={set('discipline')} className={`${inputClass} text-xs`}>
                    {TASK_DISCIPLINES.map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Priority</label>
                  <select value={form.priority} onChange={set('priority')} className={`${inputClass} text-xs`}>
                    {TASK_PRIORITIES.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              {/* Status + % */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Status</label>
                  <select value={form.status} onChange={set('status')} className={`${inputClass} text-xs`}>
                    {TASK_STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">% Complete</label>
                  <input type="number" min="0" max="100" value={form.pct_complete ?? 0} onChange={num('pct_complete')} className={`${inputClass} text-xs font-mono`} />
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-t border-line pt-3">
                {[['planned_start','Planned Start'],['planned_finish','Planned Finish'],['forecast_finish','Forecast Finish'],['actual_finish','Actual Finish']].map(([f,l]) => (
                  <div key={f} className="flex flex-col gap-1">
                    <label className="text-[11px] text-muted uppercase tracking-wide">{l}</label>
                    <input type="date" value={form[f] ? fmtDate(form[f]) : ''} onChange={set(f)} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
                  </div>
                ))}
              </div>

              {/* Hours */}
              <div className="grid grid-cols-4 gap-3 border-t border-line pt-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Budget Hrs</label>
                  <input type="number" min="0" value={form.budgeted_hours ?? ''} onChange={num('budgeted_hours')} className={`${inputClass} text-xs font-mono`} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">Actual Hrs</label>
                  <input type="number" min="0" value={form.actual_hours ?? ''} onChange={num('actual_hours')} className={`${inputClass} text-xs font-mono`} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">ETC Hrs</label>
                  <input type="number" min="0" value={form.etc_hours ?? ''} onChange={num('etc_hours')} className={`${inputClass} text-xs font-mono`} placeholder="auto" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-muted uppercase tracking-wide">EAC (calc)</label>
                  <p className="font-mono text-sm text-ink bg-surface border border-line rounded-md px-2 py-1.5">{eac.toFixed(1)}</p>
                </div>
              </div>

              {/* Blocker + Notes + Acceptance Criteria */}
              <div className="flex flex-col gap-3 border-t border-line pt-3">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" checked={form.blocker_flag || false} onChange={e => setForm(p => ({ ...p, blocker_flag: e.target.checked }))} className="accent-status-red w-3.5 h-3.5" />
                    <span className="text-xs font-medium text-status-red">Blocker</span>
                  </label>
                  {form.blocker_flag && (
                    <input value={form.blocker_description || ''} onChange={set('blocker_description')}
                      className={`${inputClass} text-xs flex-1`} placeholder="Describe the blocker…" />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-muted uppercase tracking-wide">Notes</label>
                    <textarea value={form.notes || ''} onChange={set('notes')} rows={3} className={`${inputClass} text-xs resize-none`} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-muted uppercase tracking-wide">Acceptance Criteria</label>
                    <textarea value={form.acceptance_criteria || ''} onChange={set('acceptance_criteria')} rows={3} className={`${inputClass} text-xs resize-none`} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Comments tab ── */}
          {tab === 'comments' && (
            <div className="p-5 flex flex-col gap-4">
              {/* Comment list */}
              <div className="flex flex-col gap-2">
                {comments.length === 0 ? (
                  <div className="text-center py-8 text-muted text-sm flex flex-col items-center gap-2">
                    <MessageSquare className="w-8 h-8 text-line" />
                    No comments yet. Add the first update below.
                  </div>
                ) : (
                  comments.map(c => (
                    <div key={c.id} className="flex items-start gap-3 group">
                      {/* Author avatar */}
                      <div className="w-7 h-7 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-[10px] font-bold text-accent shrink-0 mt-0.5">
                        {(c.author || 'U').slice(0,2).toUpperCase()}
                      </div>
                      <div className="flex-1 bg-surface border border-line rounded-lg px-3 py-2">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-ink">{c.author}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-faint">
                              {c.created_at ? new Date(c.created_at).toLocaleString('en-US', {
                                month:'short', day:'numeric', year:'numeric',
                                hour:'2-digit', minute:'2-digit'
                              }) : ''}
                            </span>
                            <button onClick={() => deleteComment(c.id)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-status-red">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-ink leading-relaxed whitespace-pre-wrap">{c.text}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* New comment composer */}
              <div className="border-t border-line pt-3">
                <div className="flex items-center gap-2 mb-2">
                  <label className="text-[11px] text-muted uppercase tracking-wide shrink-0">Author</label>
                  <input value={commentAuthor} onChange={e => setCommentAuthor(e.target.value)}
                    className={`${inputClass} text-xs w-36`} placeholder="Your name" />
                </div>
                <div className="flex gap-2">
                  <textarea value={newComment} onChange={e => setNewComment(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submitComment() }}
                    placeholder="Add a comment… (Ctrl+Enter to submit)"
                    rows={3} className={`${inputClass} text-xs resize-none flex-1`} />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <p className="text-[10px] text-faint">Comments are included in Vector Intelligence summaries.</p>
                  <button onClick={submitComment} disabled={!newComment.trim() || postingComment}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50 hover:bg-accent/90">
                    <Send className="w-3 h-3" />{postingComment ? 'Posting…' : 'Post Comment'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer — only show Save on details tab */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-line bg-canvas shrink-0">
          <div className="text-[10px] text-faint">
            {task.updated_at ? `Last updated ${new Date(task.updated_at).toLocaleDateString()}` : ''}
            {task.charge_number ? ` · Charge: ${task.charge_number}` : ''}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Close</button>
            {tab === 'details' && (
              <button onClick={() => onSave(form)} disabled={saving}
                className="text-xs font-medium px-4 py-1.5 rounded-md bg-accent text-white disabled:opacity-50 hover:bg-accent/90">
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── PlannerTab ──────────────────────────────────────────────────────────────

function PlannerTab({ program }) {
  const [milestones, setMilestones] = useState([])
  const [tasks, setTasks] = useState([])
  const [resources, setResources] = useState([])
  const [cd, setCd] = useState(null)

  // Collapse state: milestones collapsed, tasks hidden
  const [collapsedMs, setCollapsedMs] = useState(new Set())   // milestone children hidden
  const [hiddenTasks, setHiddenTasks] = useState(new Set())
  const [ganttZoom, setGanttZoom] = useState(100)   // px per month col (default 100)
  const [catFilter, setCatFilter] = useState('all')  // fidelity chart CAT filter

  // Add milestone form
  const [addingMs, setAddingMs] = useState(false)
  const [msForm, setMsForm] = useState(EMPTY_MS_P)
  const [editingMsId, setEditingMsId] = useState(null)
  const [editMsForm, setEditMsForm] = useState(null)

  // Inline quick-add task: { milestoneId, form }
  const [inlineAdd, setInlineAdd] = useState(null)

  // Task detail modal
  const [modalTask, setModalTask] = useState(null)

  const [saving, setSaving] = useState(false)
  const [patchingId, setPatchingId] = useState(null)  // task id being quick-patched

  // loadAll: parallel fetch — resources cached in ref to avoid refetching on tab switch
  const resourcesCacheRef = useRef(null)
  const loadAll = useCallback(async () => {
    const [msRes, taskRes, cdRes] = await Promise.all([
      api.get(`/programs/${program.id}/milestones`),
      api.get(`/programs/${program.id}/tasks`),
      api.get(`/programs/${program.id}/control-data`),
    ])
    setMilestones(msRes.data)
    setTasks(taskRes.data)
    setCd(cdRes.data)
    // Only fetch resources if not already cached for this session
    if (!resourcesCacheRef.current) {
      const resRes = await api.get('/resources')
      resourcesCacheRef.current = resRes.data
      setResources(resRes.data)
    }
  }, [program.id])
  useEffect(() => { loadAll() }, [program.id])

  // ── Milestone CRUD ──────────────────────────────────────────────────────────
  async function createMs() {
    if (!msForm.name?.trim()) { alert('Name is required.'); return }
    if (!msForm.baseline_date) { alert('Baseline date is required.'); return }
    setSaving(true)
    try {
      const p = { ...msForm, category: Number(msForm.category), parent_id: msForm.parent_id ? Number(msForm.parent_id) : null,
        scheduled_date: msForm.scheduled_date || msForm.baseline_date || null }
      await api.post(`/programs/${program.id}/milestones`, p)
      setMsForm(EMPTY_MS_P); setAddingMs(false); await loadAll()
    } catch (e) { alert(e?.response?.data?.detail || 'Failed to save.') }
    finally { setSaving(false) }
  }

  async function updateMs(id, patch) {
    await api.patch(`/milestones/${id}`, patch); await loadAll()
  }

  async function deleteMs(id) {
    if (!window.confirm('Delete milestone and all its tasks?')) return
    await api.delete(`/milestones/${id}`); await loadAll()
  }

  // ── Task CRUD ───────────────────────────────────────────────────────────────
  async function createTask(msId, form) {
    if (!form.name?.trim()) { alert('Task name is required.'); return }
    setSaving(true)
    try {
      await api.post(`/programs/${program.id}/tasks`, {
        milestone_id:    msId,
        name:            form.name.trim(),
        assignee_id:     form.assignee_id ? Number(form.assignee_id) : null,
        discipline:      form.discipline || 'Software',
        priority:        form.priority || 'Normal',
        planned_start:   form.planned_start || null,
        planned_finish:  form.planned_finish || null,
        budgeted_hours:  Number(form.budgeted_hours) || 0,
        actual_hours:    0,
        pct_complete:    0,
        status:          'Not Started',
        blocker_flag:    false,
      })
      setInlineAdd(null); await loadAll()
      // Auto-expand tasks for this milestone
      setHiddenTasks(prev => { const n = new Set(prev); n.delete(msId); return n })
    } catch (e) {
      const d = e?.response?.data?.detail
      alert(Array.isArray(d) ? d.map(x => x.msg||JSON.stringify(x)).join(', ') : (d || 'Failed to save task.'))
    } finally { setSaving(false) }
  }

  async function saveTaskModal(form) {
    if (!form.name?.trim()) { alert('Task name is required.'); return }
    setSaving(true)
    try {
      const d = v => (v && String(v).trim()) ? v : null
      const n = (v, def=0) => (v !== '' && v != null) ? Number(v) : def
      await api.patch(`/tasks/${form.id}`, {
        name:                form.name.trim(),
        description:         d(form.description),
        discipline:          form.discipline || null,
        task_type:           d(form.task_type),
        priority:            form.priority || null,
        planned_start:       d(form.planned_start),
        planned_finish:      d(form.planned_finish),
        forecast_finish:     d(form.forecast_finish),
        actual_start:        d(form.actual_start),
        actual_finish:       d(form.actual_finish),
        budgeted_hours:      n(form.budgeted_hours),
        actual_hours:        n(form.actual_hours),
        etc_hours:           form.etc_hours !== '' && form.etc_hours != null ? Number(form.etc_hours) : null,
        status:              form.status,
        pct_complete:        n(form.pct_complete),
        assignee_id:         form.assignee_id ? Number(form.assignee_id) : null,
        blocker_flag:        Boolean(form.blocker_flag),
        blocker_description: d(form.blocker_description),
        notes:               d(form.notes),
        acceptance_criteria: d(form.acceptance_criteria),
        charge_number:       d(form.charge_number),
        milestone_id:        form.milestone_id,
      })
      setModalTask(null); await loadAll()
    } catch (e) {
      const det = e?.response?.data?.detail
      alert(Array.isArray(det) ? det.map(x => x.msg||JSON.stringify(x)).join(', ') : (det || 'Failed to save.'))
    } finally { setSaving(false) }
  }

  async function quickPatch(taskId, patch) {
    setPatchingId(taskId)
    try {
      await api.patch(`/tasks/${taskId}`, patch)
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...patch } : t))
    } finally { setPatchingId(null) }
  }

  async function deleteTask(id) {
    if (!window.confirm('Delete this task?')) return
    await api.delete(`/tasks/${id}`); await loadAll()
  }

  // ── Milestone rollup from tasks ─────────────────────────────────────────────
  const msRollup = useMemo(() => {
    const r = {}
    milestones.forEach(ms => {
      const msTasks = tasks.filter(t => t.milestone_id === ms.id)
      const bgt  = msTasks.reduce((s, t) => s + (t.budgeted_hours || 0), 0)
      const act  = msTasks.reduce((s, t) => s + (t.actual_hours  || 0), 0)
      const pct  = bgt > 0
        ? msTasks.reduce((s, t) => s + (t.pct_complete || 0) * (t.budgeted_hours || 0), 0) / bgt
        : msTasks.length > 0
          ? msTasks.reduce((s, t) => s + (t.pct_complete || 0), 0) / msTasks.length
          : (ms.pct_complete_actual || 0)
      const blockers = msTasks.filter(t => t.blocker_flag).length
      r[ms.id] = { bgt, act, pct: Math.round(pct), count: msTasks.length, blockers }
    })
    return r
  }, [milestones, tasks])

  // ── Fidelity chart ──────────────────────────────────────────────────────────
  // Milestone-based fidelity: each point = one milestone, filter by CAT
  // forecast_pct = cumulative planned progress (assumes even spread if no budget weight)
  // pct_complete = actual milestone completion
  // trend_pct = linear regression over actual data points
  const fidelityData = useMemo(() => {
    const catMap = { 'all': [1,2,3], 'cat1': [1], 'cat2': [2], 'cat3': [3] }
    const allowed = catMap[catFilter] || [1,2,3]
    const filtered = milestones
      .filter(m => allowed.includes(m.category) && m.scheduled_date)
      .sort((a,b) => a.scheduled_date > b.scheduled_date ? 1 : -1)
    if (!filtered.length) return []
    const n = filtered.length
    // Forecast: equal weight unless budget provided
    const totalBgt = filtered.reduce((s,m) => s + (m.budget_forecast || 0), 0)
    const useWeight = totalBgt > 0
    let cumF = 0
    const pts = filtered.map((m, i) => {
      const w = useWeight ? (m.budget_forecast || 0) / totalBgt : 1/n
      cumF += w * 100
      return {
        label:         m.name.length > 14 ? m.name.slice(0,13)+'…' : m.name,
        date:          m.scheduled_date,
        baseline_date: m.baseline_date,
        category:      `CAT-${m.category}`,
        pct_complete:  m.pct_complete_actual || 0,
        forecast_pct:  parseFloat(cumF.toFixed(1)),
        status:        m.status,
      }
    })
    // Trend line: linear regression over actual (pct_complete) data points
    const withActual = pts.filter(p => p.pct_complete > 0)
    if (withActual.length >= 2) {
      const xs = withActual.map((_,i) => i)
      const ys = withActual.map(p => p.pct_complete)
      const n2 = xs.length
      const sx = xs.reduce((a,x)=>a+x,0), sy = ys.reduce((a,y)=>a+y,0)
      const sxy = xs.reduce((a,x,i)=>a+x*ys[i],0), sx2 = xs.reduce((a,x)=>a+x*x,0)
      const denom = n2*sx2 - sx*sx
      if (denom !== 0) {
        const slope = (n2*sxy - sx*sy)/denom
        const intc  = (sy - slope*sx)/n2
        pts.forEach((p, i) => {
          p.trend_pct = parseFloat(Math.max(0, Math.min(100, slope*i + intc)).toFixed(1))
        })
      }
    }
    return pts
  }, [milestones, catFilter])

  // ── Build ordered row list ──────────────────────────────────────────────────
  const cat1s   = milestones.filter(m => m.category === 1).sort((a,b) => a.scheduled_date > b.scheduled_date ? 1:-1)
  const cat2sOf = pid => milestones.filter(m => m.category === 2 && m.parent_id === pid).sort((a,b) => a.scheduled_date > b.scheduled_date ? 1:-1)
  const cat3sOf = pid => milestones.filter(m => m.category === 3 && m.parent_id === pid).sort((a,b) => a.scheduled_date > b.scheduled_date ? 1:-1)
  const tasksOf = msId => tasks.filter(t => t.milestone_id === msId).sort((a,b) => (a.planned_start||'') > (b.planned_start||'') ? 1:-1)

  const rows = []
  const pushMs = (ms, depth) => {
    rows.push({ type: 'ms', item: ms, depth })
    if (collapsedMs.has(ms.id)) return
    const children = depth === 0 ? cat2sOf(ms.id) : depth === 1 ? cat3sOf(ms.id) : []
    children.forEach(c => pushMs(c, depth+1))
    const msTasks = tasksOf(ms.id)
    if (!hiddenTasks.has(ms.id)) {
      msTasks.forEach(t => rows.push({ type: 'task', item: t, depth: depth+1 }))
    }
    // Inline add row
    if (inlineAdd?.milestoneId === ms.id) {
      rows.push({ type: 'inline-add', milestoneId: ms.id, depth: depth+1 })
    }
  }
  cat1s.forEach(ms => pushMs(ms, 0))

  const cat1Options = cat1s
  const cat2Options = milestones.filter(m => m.category === 2)
  const resMap = Object.fromEntries(resources.map(r => [r.id, r]))

  // ── Timeline geometry ───────────────────────────────────────────────────────
  const tlStart = new Date(program.start_date); tlStart.setDate(1)
  const tlEnd   = new Date(program.end_date);   tlEnd.setMonth(tlEnd.getMonth()+1, 0)
  const totalDays = Math.max(1, (tlEnd - tlStart) / 86400000)
  const pct = d => d ? Math.max(0, Math.min(100, ((new Date(d)-tlStart)/86400000)/totalDays*100)) : null
  const todayPct = pct(new Date())

  const monthCols = []
  let mcur = new Date(tlStart)
  while (mcur <= tlEnd) { monthCols.push(new Date(mcur)); mcur = new Date(mcur.getFullYear(), mcur.getMonth()+1, 1) }

  // Column layout
  const COL_NAME   = 240
  const COL_ASGN   = 80    // assignee
  const COL_BGT    = 56    // budget hrs (read-only)
  const COL_ACT    = 60    // actual hrs (editable)
  const COL_PCT    = 56    // % complete (editable)
  const COL_STATUS = 24    // status dot
  const LEFT_W     = COL_NAME + COL_ASGN + COL_BGT + COL_ACT + COL_PCT + COL_STATUS
  const INDENT     = 16



  // ── EV summary ──────────────────────────────────────────────────────────────
  const { cpi, spi, pct_complete: evPct } = cd || {}

  return (
    <div className="flex flex-col gap-5">

      {/* ── Milestone Schedule Chart ─────────────────────────────────────────── */}
      {fidelityData.length > 0 && (
        <Card title="Schedule Execution Fidelity"
          action={
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-canvas border border-line rounded-lg p-0.5">
                {[['all','All'],['cat1','CAT-1'],['cat2','CAT-2'],['cat3','CAT-3']].map(([k,l]) => (
                  <button key={k} onClick={() => setCatFilter(k)}
                    className={`px-2 py-0.5 text-[11px] rounded font-medium transition-colors ${catFilter===k?'bg-accent text-white':'text-muted hover:text-ink'}`}>{l}</button>
                ))}
              </div>
              {cpi != null && <span className="text-[11px] text-muted">CPI <span className={`font-mono font-semibold ${cpi>=1?'text-status-green':cpi>=0.9?'text-status-amber':'text-status-red'}`}>{cpi.toFixed(2)}</span></span>}
              {spi != null && <span className="text-[11px] text-muted">SPI <span className={`font-mono font-semibold ${spi>=1?'text-status-green':spi>=0.9?'text-status-amber':'text-status-red'}`}>{spi.toFixed(2)}</span></span>}
            </div>
          }>
          <div className="flex items-center gap-5 text-[11px] text-muted mb-2 flex-wrap">
            <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 inline-block" style={{background:CHART_ACCENT}}/>Forecast</span>
            <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 inline-block" style={{background:CHART_GREEN}}/>Actual</span>
            {fidelityData.some(d=>d.trend_pct!=null) && <span className="flex items-center gap-1.5"><span className="w-5 h-px inline-block border-t-2 border-dashed" style={{borderColor:CHART_AMBER}}/>Trend</span>}
            <span className="flex items-center gap-1.5">
              <svg width="10" height="10" viewBox="0 0 10 10"><polygon points="5,0 10,5 5,10 0,5" fill={CHART_ACCENT}/></svg>
              Planned date
            </span>
            <span className="flex items-center gap-1.5">
              <svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill={CHART_GREEN}/></svg>
              Actual completion
            </span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={fidelityData} margin={{ left:-8, right:16, top:8, bottom:65 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize:9, fill:CHART_AXIS }}
                axisLine={false}
                tickLine={false}
                angle={-40}
                textAnchor="end"
                interval={0}
                height={70}
                tickFormatter={d => d ? new Date(d+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'2-digit'}) : ''}
              />
              <YAxis tick={{ fontSize:10, fill:CHART_AXIS }} axisLine={false} tickLine={false} width={28} domain={[0,100]} unit="%" />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(v,n) => v != null ? [`${v}%`, n] : null}
                labelFormatter={(d,p) => {
                  const pt = p?.[0]?.payload
                  if (!pt) return d
                  const planned = pt.date ? new Date(pt.date+'T00:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) : ''
                  const base = pt.baseline_date ? ` (baseline: ${new Date(pt.baseline_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})})` : ''
                  return `${pt.label} · ${pt.category} · ${pt.status} — ${planned}${base}`
                }}
              />
              {/* Forecast line — diamond dots at planned (scheduled) dates */}
              <Line type="monotone" dataKey="forecast_pct" name="Forecast"
                stroke={CHART_ACCENT} strokeWidth={2} strokeDasharray="5 3" connectNulls
                dot={({ cx, cy, payload }) => (
                  <g key={`fd-${payload.date}`}>
                    <polygon
                      points={`${cx},${cy-7} ${cx+6},${cy} ${cx},${cy+7} ${cx-6},${cy}`}
                      fill={CHART_ACCENT} stroke="#0D1117" strokeWidth={1.5}
                    />
                  </g>
                )}
                activeDot={{ r:6, fill:CHART_ACCENT }}
              />
              {/* Actual line — colored circles at scheduled dates, color by status */}
              <Line type="monotone" dataKey="pct_complete" name="Actual"
                stroke={CHART_GREEN} strokeWidth={2} connectNulls
                dot={({ cx, cy, payload }) => {
                  const fill = payload.status==='Complete' ? CHART_GREEN
                    : payload.status==='At Risk'  ? CHART_AMBER
                    : payload.status==='Delayed'  ? CHART_RED : CHART_ACCENT
                  return (
                    <g key={`ad-${payload.date}`}>
                      <circle cx={cx} cy={cy} r={6} fill={fill} stroke="#0D1117" strokeWidth={1.5}/>
                      {payload.status==='Complete' && (
                        <text x={cx} y={cy-10} textAnchor="middle" fill={CHART_GREEN} fontSize={8} fontWeight="700">✓</text>
                      )}
                    </g>
                  )
                }}
                activeDot={{ r:7 }}
              />
              {fidelityData.some(d=>d.trend_pct!=null) && (
                <Line type="linear" dataKey="trend_pct" name="Trend"
                  stroke={CHART_AMBER} strokeWidth={1.5} dot={false} strokeDasharray="4 4" connectNulls />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      )}

            {/* ── Toolbar ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-4 text-xs text-muted">
          {[[1,'CAT-1 · Company'],[2,'CAT-2 · Program'],[3,'CAT-3 · Engineering']].map(([cat,label]) => (
            <span key={cat} className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white" style={{ background: MS_COLORS_P[cat] }}>{cat}</span>
              {label}
            </span>
          ))}
          <span className="flex items-center gap-1.5 border-l border-line pl-3 text-muted">
            <span className="w-2 h-2 rounded-sm bg-accent/50 inline-block border border-accent/60" />Tasks
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Gantt zoom control */}
          <div className="flex items-center gap-1 bg-canvas border border-line rounded-lg p-0.5">
            <span className="text-[11px] text-muted px-1.5">Width:</span>
            {[['XS',60],['S',90],['M',120],['L',180],['XL',260]].map(([lbl,px]) => (
              <button key={lbl} onClick={() => setGanttZoom(px)}
                className={`px-1.5 py-0.5 text-[11px] rounded font-medium transition-colors ${ganttZoom===px?'bg-accent text-white':'text-muted hover:text-ink'}`}>
                {lbl}
              </button>
            ))}
          </div>
          <button onClick={() => {
            // Open inline-add on the first milestone found, or prompt to create milestone first
            const firstMs = milestones[0]
            if (!firstMs) { alert('Create a milestone first, then add tasks under it.'); return }
            setInlineAdd({ milestoneId: firstMs.id, form: { ...EMPTY_TASK_P } })
            setHiddenTasks(s => { const n = new Set(s); n.delete(firstMs.id); return n })
          }} disabled={!!inlineAdd || addingMs || milestones.length === 0}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-status-green/40 bg-status-green/10 text-status-green hover:bg-status-green/20 disabled:opacity-40">
            <Plus className="w-3.5 h-3.5" /> Add Task
          </button>
          <button onClick={() => { setAddingMs(true) }} disabled={addingMs || !!inlineAdd}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-40">
            <Plus className="w-3.5 h-3.5" /> Add Milestone
          </button>
        </div>
      </div>

      {/* ── Milestone form ──────────────────────────────────────────────────── */}
      {addingMs && (
        <MsFormP value={msForm} onChange={setMsForm}
          onSave={createMs} onCancel={() => { setAddingMs(false); setMsForm(EMPTY_MS_P) }}
          saving={saving} cat1Options={cat1Options} cat2Options={cat2Options} />
      )}
      {editingMsId && editMsForm && (
        <MsFormP value={editMsForm} onChange={setEditMsForm}
          onSave={async () => { setSaving(true); try { const p={...editMsForm,category:Number(editMsForm.category),parent_id:editMsForm.parent_id?Number(editMsForm.parent_id):null}; await api.patch(`/milestones/${editingMsId}`,p); setEditingMsId(null); await loadAll() } finally { setSaving(false) } }}
          onCancel={() => setEditingMsId(null)}
          saving={saving} cat1Options={cat1Options} cat2Options={cat2Options} />
      )}

      {/* ── Task detail modal ───────────────────────────────────────────────── */}
      {modalTask && (
        <TaskDetailModal task={modalTask} milestones={milestones} resources={resources}
          onSave={saveTaskModal} onClose={() => setModalTask(null)} saving={saving} />
      )}

      {milestones.length === 0 && !addingMs && (
        <div className="border border-line rounded-xl p-10 text-center text-muted text-sm">
          No milestones yet. Click <span className="font-medium text-ink">Add Milestone</span> to start planning.
        </div>
      )}

      {/* ── GANTT ───────────────────────────────────────────────────────────── */}
      {milestones.length > 0 && (
        <div className="border border-line rounded-xl text-xs">
          {/* Scrollable gantt wrapper */}
          <div className="overflow-x-auto">
          {/* Column headers */}
          <div className="flex border-b border-line bg-surface sticky top-0 z-20" style={{ minWidth: LEFT_W + monthCols.length * ganttZoom }}>
            <div className="shrink-0 flex border-r border-line sticky left-0 z-30 bg-surface" style={{ width: LEFT_W }}>
              <div className="flex items-center px-3 py-2 font-semibold text-muted uppercase tracking-wide text-[11px]" style={{ width: COL_NAME }}>Milestone / Task</div>
              <div className="flex items-center justify-center border-l border-line text-[10px] text-muted font-semibold uppercase" style={{ width: COL_ASGN }}>Assigned</div>
              <div className="flex items-center justify-center border-l border-line text-[10px] text-muted font-semibold uppercase" style={{ width: COL_BGT }}>Bgt h</div>
              <div className="flex items-center justify-center border-l border-line text-[10px] text-muted font-semibold uppercase" style={{ width: COL_ACT }}>Act h</div>
              <div className="flex items-center justify-center border-l border-line text-[10px] text-muted font-semibold uppercase" style={{ width: COL_PCT }}>% Done</div>
              <div className="border-l border-line" style={{ width: COL_STATUS }} />
            </div>
            <div className="flex-1 flex">
              {monthCols.map((m, i) => {
                const isNow = m.getFullYear()===new Date().getFullYear() && m.getMonth()===new Date().getMonth()
                return (
                  <div key={i} className={`shrink-0 border-r border-line last:border-0 px-1 py-2 text-center ${isNow?'bg-accent/10':''}`}
                    style={{ width: ganttZoom }}>
                    <span className={`text-[10px] font-mono ${isNow?'text-accent font-bold':'text-muted'}`}>
                      {m.toLocaleString('en-US',{month:'short'})}
                      <span className="opacity-50 ml-0.5">{String(m.getFullYear()).slice(2)}</span>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Rows */}
          {rows.map(({ type, item, depth, milestoneId }, rowIdx) => {

            // ── Milestone row ─────────────────────────────────────────────────
            if (type === 'ms') {
              const ms = item
              const catColor    = MS_COLORS_P[ms.category] || CHART_ACCENT
              const statusColor = MS_STATUS_COLORS_P[ms.status] || CHART_NEUTRAL
              const barLeft  = pct(ms.baseline_date)
              const barRight = pct(ms.scheduled_date)
              const barW     = barLeft !== null && barRight !== null ? Math.max(0.4, barRight - barLeft) : null
              const barH     = depth === 0 ? 20 : depth === 1 ? 16 : 12
              const ru       = msRollup[ms.id] || {}
              const msPct    = ru.pct ?? (ms.pct_complete_actual || 0)
              const hasCh    = (depth===0 ? cat2sOf(ms.id) : depth===1 ? cat3sOf(ms.id) : []).length > 0
              const msTasks  = tasksOf(ms.id)
              const hasTasks = msTasks.length > 0
              const isColl   = collapsedMs.has(ms.id)
              const tasksHidden = hiddenTasks.has(ms.id)

              return (
                <div key={`ms-${ms.id}`}
                  className={`flex border-b border-line group transition-colors ${depth===0?'bg-surface/60':depth===1?'bg-surface/30':'hover:bg-surface/20'}`}
                  style={{ minHeight: 40, minWidth: LEFT_W + monthCols.length * ganttZoom }}>

                  {/* Left panel */}
                  <div className="shrink-0 flex border-r border-line sticky left-0 z-10 bg-canvas" style={{ width: LEFT_W }}>
                    {/* Name cell */}
                    <div className="flex items-center gap-1.5 px-2 py-1.5 min-w-0 group/row"
                      style={{ width: COL_NAME, paddingLeft: `${6 + depth*INDENT}px` }}>
                      {/* Collapse chevron */}
                      {hasCh ? (
                        <button onClick={() => setCollapsedMs(s => { const n=new Set(s); n.has(ms.id)?n.delete(ms.id):n.add(ms.id); return n })}
                          className="shrink-0 w-4 text-muted hover:text-ink">
                          {isColl ? <ChevronRight className="w-3.5 h-3.5"/> : <ChevronDown className="w-3.5 h-3.5"/>}
                        </button>
                      ) : hasTasks ? (
                        <button onClick={() => setHiddenTasks(s => { const n=new Set(s); n.has(ms.id)?n.delete(ms.id):n.add(ms.id); return n })}
                          className="shrink-0 w-4 text-muted hover:text-status-green"
                          title={tasksHidden ? `Show ${msTasks.length} task(s)` : 'Hide tasks'}>
                          {tasksHidden ? <ChevronRight className="w-3.5 h-3.5"/> : <ChevronDown className="w-3.5 h-3.5"/>}
                        </button>
                      ) : (
                        <span className="w-4 shrink-0" />
                      )}
                      {/* Category badge */}
                      <span className={`shrink-0 rounded-full flex items-center justify-center font-bold text-white ${depth===0?'w-5 h-5 text-[9px]':'w-4 h-4 text-[8px]'}`}
                        style={{ background: catColor }}>{ms.category}</span>
                      <div className="flex-1 min-w-0">
                        <p className={`truncate font-medium ${depth===0?'text-xs text-ink':'text-[11px] text-ink/80'}`}>{ms.name}</p>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-faint">{fmtDate(ms.scheduled_date)}</span>
                          {ru.blockers > 0 && <span className="text-[10px] text-status-red flex items-center gap-0.5"><AlertTriangle className="w-2.5 h-2.5"/>{ru.blockers}</span>}
                          {hasTasks && <button onClick={() => setHiddenTasks(s=>{ const n=new Set(s); n.has(ms.id)?n.delete(ms.id):n.add(ms.id); return n })}
                            className="text-[10px] text-muted hover:text-status-green">{tasksHidden?`+${msTasks.length} tasks`:`${msTasks.length}t`}</button>}
                        </div>
                      </div>
                      {/* Edit/delete on hover */}
                      <div className="shrink-0 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingMsId(ms.id); setEditMsForm({ ...ms, baseline_date: fmtDate(ms.baseline_date), margin_days: ms.margin_days??10 }) }}
                          className="p-0.5 rounded text-muted hover:text-accent"><Pencil className="w-3 h-3"/></button>
                        <button onClick={() => deleteMs(ms.id)}
                          className="p-0.5 rounded text-muted hover:text-status-red"><Trash2 className="w-3 h-3"/></button>
                      </div>
                    </div>
                    {/* Assignee: milestone has no single owner — show task count */}
                    <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_ASGN }}>
                      {hasTasks
                        ? <span className="text-[10px] text-muted">{ru.count} task{ru.count!==1?'s':''}</span>
                        : <button onClick={() => { setInlineAdd({ milestoneId: ms.id, form: { ...EMPTY_TASK_P } }); setHiddenTasks(s=>{const n=new Set(s);n.delete(ms.id);return n}) }}
                            className="text-[10px] text-muted hover:text-status-green flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                            <Plus className="w-3 h-3"/>task
                          </button>
                      }
                    </div>
                    {/* Budget hrs rollup */}
                    <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_BGT }}>
                      <span className="font-mono text-[11px] text-muted">{ru.bgt > 0 ? ru.bgt.toFixed(0) : '—'}</span>
                    </div>
                    {/* Actual hrs rollup */}
                    <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_ACT }}>
                      <span className={`font-mono text-[11px] ${ru.act > ru.bgt && ru.bgt > 0 ? 'text-status-red font-semibold' : 'text-muted'}`}>
                        {ru.act > 0 ? ru.act.toFixed(0) : '—'}
                      </span>
                    </div>
                    {/* % rollup from tasks */}
                    <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_PCT }}>
                      <span className={`font-mono text-[11px] font-semibold ${msPct>=100?'text-status-green':msPct>0?'text-accent':'text-muted'}`}>
                        {hasTasks ? `${msPct}%` : <span className="text-faint text-[10px]">—</span>}
                      </span>
                    </div>
                    {/* Status dot (click to edit) */}
                    <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_STATUS }}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: statusColor }} title={ms.status} />
                    </div>
                  </div>

                  {/* Gantt bar */}
                  <div className="flex-1 relative" style={{ minHeight: 40 }}>
                    {/* Grid lines */}
                    <div className="absolute inset-0 flex pointer-events-none">
                      {monthCols.map((m, i) => {
                        const isNow = m.getFullYear()===new Date().getFullYear() && m.getMonth()===new Date().getMonth()
                        return <div key={i} className={`shrink-0 border-r border-line/50 last:border-0 ${isNow ? 'bg-accent/5' : ''}`} style={{ width: ganttZoom }} />
                      })}
                    </div>
                    {/* Today line */}
                    <div className="absolute top-0 bottom-0 w-px bg-white/60 z-10 pointer-events-none" style={{ left: `${todayPct}%` }} />
                    {barLeft !== null && barW !== null && (
                      <div className="absolute top-1/2 -translate-y-1/2 rounded-md overflow-hidden"
                        style={{ left:`${barLeft}%`, width:`${Math.max(barW,0.5)}%`, height:barH, minWidth:6 }}>
                        <div className="absolute inset-0 rounded-md" style={{ background:`${statusColor}25`, border:`1.5px solid ${statusColor}` }} />
                        {msPct > 0 && <div className="absolute top-0 left-0 bottom-0 rounded-l-md"
                          style={{ width:`${Math.min(100,msPct)}%`, background:`${statusColor}60` }} />}
                        {barW > 5 && <span className="absolute inset-0 flex items-center px-1.5 overflow-hidden">
                          <span className="text-[9px] font-medium text-white truncate mix-blend-screen">{ms.name}</span>
                        </span>}
                      </div>
                    )}
                    {/* Add task button in Gantt area */}
                    <button onClick={() => { setInlineAdd({ milestoneId: ms.id, form: { ...EMPTY_TASK_P } }); setHiddenTasks(s=>{const n=new Set(s);n.delete(ms.id);return n}) }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[10px] text-status-green hover:text-status-green/80 bg-canvas/80 px-1.5 py-0.5 rounded border border-status-green/30">
                      <Plus className="w-3 h-3" />task
                    </button>
                  </div>
                </div>
              )
            }

            // ── Inline add-task row ───────────────────────────────────────────
            if (type === 'inline-add') {
              const form = inlineAdd.form
              const setF = f => e => setInlineAdd(p => ({ ...p, form: { ...p.form, [f]: e.target.value } }))
              return (
                <div key="inline-add" className="flex border-b border-line bg-status-green/5"
                  style={{ minHeight: 40, paddingLeft: `${6 + depth*INDENT}px`, minWidth: LEFT_W + monthCols.length * ganttZoom }}>
                  <div className="shrink-0 flex items-center gap-2 border-r border-line px-2 py-1" style={{ width: LEFT_W - (6+depth*INDENT) }}>
                    <span className="w-4 shrink-0 flex justify-center"><span className="w-1.5 h-1.5 rounded-sm bg-status-green/50 border border-status-green" /></span>
                    <input autoFocus value={form.name} onChange={setF('name')}
                      onKeyDown={e => { if (e.key==='Enter') createTask(inlineAdd.milestoneId, form); if (e.key==='Escape') setInlineAdd(null) }}
                      className={`${inputClass} text-xs flex-1 min-w-0 py-1`} placeholder="Task name… (Enter to save, Esc to cancel)" />
                    <select value={form.assignee_id || ''} onChange={e => setInlineAdd(p=>({...p,form:{...p.form,assignee_id:e.target.value?Number(e.target.value):null}}))}
                      className={`${inputClass} text-[11px] py-0.5 w-24 shrink-0`}>
                      <option value="">Assignee</option>
                      {resources.map(r => <option key={r.id} value={r.id}>{r.name.split(' ')[0]}</option>)}
                    </select>
                    <input type="number" min="0" value={form.budgeted_hours} onChange={setF('budgeted_hours')}
                      className={`${inputClass} text-[11px] py-0.5 w-14 font-mono shrink-0`} placeholder="Hrs" />
                    <input type="date" value={form.planned_finish} onChange={setF('planned_finish')}
                      className={`${inputClass} text-[11px] py-0.5 font-mono min-w-[120px] shrink-0`} placeholder="Due date" />
                    <button onClick={() => createTask(inlineAdd.milestoneId, form)} disabled={saving}
                      className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded bg-status-green text-white disabled:opacity-50">
                      {saving ? '…' : 'Add'}
                    </button>
                    <button onClick={() => setInlineAdd(null)} className="shrink-0 text-muted hover:text-ink">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 relative">{/* Grid lines */}
                    <div className="absolute inset-0 flex pointer-events-none">
                      {monthCols.map((m, i) => {
                        const isNow = m.getFullYear()===new Date().getFullYear() && m.getMonth()===new Date().getMonth()
                        return <div key={i} className={`shrink-0 border-r border-line/50 last:border-0 ${isNow ? 'bg-accent/5' : ''}`} style={{ width: ganttZoom }} />
                      })}
                    </div>{/* Today line */}
                    <div className="absolute top-0 bottom-0 w-px bg-white/60 z-10 pointer-events-none" style={{ left: `${todayPct}%` }} /></div>
                </div>
              )
            }

            // ── Task row ──────────────────────────────────────────────────────
            const task = item
            const sc  = TASK_STATUS_COLORS[task.status] || CHART_NEUTRAL
            const barLeft  = pct(task.planned_start)
            const barRight = pct(task.forecast_finish || task.planned_finish)
            const barW     = barLeft!==null && barRight!==null ? Math.max(0.3, barRight-barLeft) : null
            const res = task.assignee_id ? resMap[task.assignee_id] : null
            const isPatching = patchingId === task.id
            const overBudget = task.budgeted_hours > 0 && task.actual_hours > task.budgeted_hours

            return (
              <div key={`task-${task.id}`}
                className={`flex border-b border-line group transition-colors bg-canvas/20 hover:bg-canvas/50 cursor-pointer ${task.blocker_flag?'border-l-2 border-l-status-red':''}`}
                style={{ minHeight: 36, minWidth: LEFT_W + monthCols.length * ganttZoom }}
                onDoubleClick={() => setModalTask(task)}
                title="Double-click to open task details">

                {/* Left panel */}
                <div className="shrink-0 flex border-r border-line sticky left-0 z-10 bg-canvas" style={{ width: LEFT_W }}>
                  {/* Name cell */}
                  <div className="flex items-center gap-1.5 px-2 py-1 min-w-0"
                    style={{ width: COL_NAME, paddingLeft: `${6 + depth*INDENT}px` }}>
                    <span className="w-4 shrink-0 flex justify-center">
                      <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: 'rgba(63,160,214,0.3)', border: '1.5px solid #3FA0D6' }} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <p className="text-[11px] text-ink/90 truncate">{task.name}</p>
                        {task.blocker_flag && <AlertTriangle className="w-3 h-3 text-status-red shrink-0" title={task.blocker_description} />}
                      </div>
                      {task.discipline && <span className="text-[10px] text-faint">{task.discipline}</span>}
                    </div>
                    {/* Open detail modal on pencil */}
                    <div className="shrink-0 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setModalTask(task)} className="p-0.5 rounded text-muted hover:text-accent" title="Edit details"><Pencil className="w-3 h-3"/></button>
                      <button onClick={() => deleteTask(task.id)} className="p-0.5 rounded text-muted hover:text-status-red"><Trash2 className="w-3 h-3"/></button>
                    </div>
                  </div>

                  {/* Assignee avatar */}
                  <div className="shrink-0 border-l border-line flex items-center justify-center gap-1" style={{ width: COL_ASGN }}>
                    {res ? (
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                        style={{ background: res.color || CHART_NEUTRAL }} title={res.name}>
                        {res.initials || res.name.slice(0,2).toUpperCase()}
                      </span>
                    ) : (
                      <span className="text-[10px] text-faint">—</span>
                    )}
                  </div>

                  {/* Budget hrs — READ ONLY */}
                  <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_BGT }}>
                    <span className="font-mono text-[11px] text-muted">{task.budgeted_hours > 0 ? task.budgeted_hours.toFixed(0) : '—'}</span>
                  </div>

                  {/* Actual hrs — EDITABLE inline */}
                  <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_ACT }}>
                    <input type="number" min="0" step="0.5"
                      defaultValue={task.actual_hours || ''}
                      key={`act-${task.id}-${task.actual_hours}`}
                      onBlur={e => {
                        const v = Number(e.target.value) || 0
                        if (v !== task.actual_hours) quickPatch(task.id, { actual_hours: v })
                      }}
                      disabled={isPatching}
                      className={`font-mono text-[11px] text-center w-full bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-accent/40 rounded px-1 py-0.5 ${overBudget?'text-status-red font-semibold':'text-ink'} ${isPatching?'opacity-40':''}`}
                      placeholder="0" />
                  </div>

                  {/* % Complete — EDITABLE inline */}
                  <div className="shrink-0 border-l border-line flex items-center justify-center gap-0.5" style={{ width: COL_PCT }}>
                    <input type="number" min="0" max="100" step="5"
                      defaultValue={task.pct_complete || ''}
                      key={`pct-${task.id}-${task.pct_complete}`}
                      onBlur={e => {
                        const v = Math.min(100, Math.max(0, Number(e.target.value) || 0))
                        if (v !== task.pct_complete) quickPatch(task.id, { pct_complete: v })
                      }}
                      disabled={isPatching}
                      className={`font-mono text-[11px] text-center w-full bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-accent/40 rounded px-1 py-0.5 ${task.pct_complete>=100?'text-status-green font-semibold':task.pct_complete>0?'text-accent':'text-muted'} ${isPatching?'opacity-40':''}`}
                      placeholder="0" />
                    <span className="text-[10px] text-faint shrink-0">%</span>
                  </div>

                  {/* Status dot — click to cycle */}
                  <div className="shrink-0 border-l border-line flex items-center justify-center" style={{ width: COL_STATUS }}>
                    <button onClick={() => !isPatching && quickPatch(task.id, { status: STATUS_CYCLE[task.status] || 'Not Started' })}
                      className="w-3 h-3 rounded-full shrink-0 hover:ring-2 hover:ring-white/30 transition-all"
                      style={{ background: sc }} title={`${task.status} → click to advance`}
                      disabled={isPatching} />
                  </div>
                </div>

                {/* Gantt bar area */}
                <div className="flex-1 relative" style={{ minHeight: 36 }}>
                  {/* Grid lines */}
                    <div className="absolute inset-0 flex pointer-events-none">
                      {monthCols.map((m, i) => {
                        const isNow = m.getFullYear()===new Date().getFullYear() && m.getMonth()===new Date().getMonth()
                        return <div key={i} className={`shrink-0 border-r border-line/50 last:border-0 ${isNow ? 'bg-accent/5' : ''}`} style={{ width: ganttZoom }} />
                      })}
                    </div>
                  {/* Today line */}
                    <div className="absolute top-0 bottom-0 w-px bg-white/60 z-10 pointer-events-none" style={{ left: `${todayPct}%` }} />
                  {barLeft !== null && barW !== null && (
                    <div className="absolute top-1/2 -translate-y-1/2 rounded overflow-hidden group/bar"
                      style={{ left:`${barLeft}%`, width:`${Math.max(barW,0.3)}%`, height:10, minWidth:4 }}>
                      <div className="absolute inset-0 rounded" style={{ background:`${sc}20`, border:`1px solid ${sc}` }} />
                      {task.pct_complete > 0 && (
                        <div className="absolute top-0 left-0 bottom-0 rounded-l" style={{ width:`${Math.min(100,task.pct_complete)}%`, background:`${sc}55` }} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          </div>{/* end overflow-x-auto */}
          {/* Bottom add milestone button */}
          <button onClick={() => setAddingMs(true)} disabled={addingMs}
            className="w-full py-2.5 text-xs text-muted hover:text-ink hover:bg-surface/50 flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors border-t border-line">
            <Plus className="w-3.5 h-3.5" /> Add Milestone
          </button>
        </div>
      )}
    </div>
  )
}



function MetricRow({ label, value, source, hint, format = (v) => formatCurrency(v), tone }) {
  const color = tone === 'good' ? 'text-status-green' : tone === 'warn' ? 'text-status-amber' : tone === 'bad' ? 'text-status-red' : 'text-ink'
  return (
    <div className="flex items-center gap-4 py-2.5 border-b border-line last:border-0">
      <div className="w-52 shrink-0">
        <p className="text-sm font-medium text-ink">{label}</p>
        {hint && <p className="text-[11px] text-muted">{hint}</p>}
      </div>
      <p className={`font-mono text-sm flex-1 ${color}`}>{value != null ? format(value) : <span className="text-muted">—</span>}</p>
      {source && <p className="text-[11px] text-faint font-mono truncate max-w-[180px]" title={source}>{source}</p>}
    </div>
  )
}

function CostProfileTab({ program }) {
  const [cd, setCd] = useState(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  const load = () => api.get(`/programs/${program.id}/control-data`).then((r) => { setCd(r.data); setForm(r.data || {}) })
  useEffect(() => { load() }, [program.id])

  async function handleSave() {
    setSaving(true)
    try { await api.patch(`/programs/${program.id}/control-data`, form); setEditing(false); await load() }
    finally { setSaving(false) }
  }

  const sf = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value === '' ? null : Number(e.target.value) }))
  const ss = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value || null }))

  if (!cd) return <LoadingState message="Loading cost data…" />

  const cpi = cd.cpi; const spi = cd.spi
  const cpitone = cpi == null ? null : cpi >= 1 ? 'good' : cpi >= 0.9 ? 'warn' : 'bad'
  const spitone = spi == null ? null : spi >= 1 ? 'good' : spi >= 0.9 ? 'warn' : 'bad'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">EVM cost performance. Source fields record the originating system for future ERP/scheduling integration.</p>
        <div className="flex gap-2">
          {editing
            ? <><button onClick={() => setEditing(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
               <button onClick={handleSave} disabled={saving} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button></>
            : <button onClick={() => setEditing(true)} className="flex items-center gap-1 text-xs text-muted hover:text-accent px-3 py-1.5 rounded-md border border-line"><Pencil className="w-3.5 h-3.5" /> Edit</button>
          }
        </div>
      </div>

      {editing ? (
        <div className="bg-surface border border-line rounded-lg p-4 grid grid-cols-2 md:grid-cols-3 gap-4">
          {[['BAC — Budget at Completion','bac','bac_source'],['BCWS — Planned Value','bcws','bcws_source'],['BCWP — Earned Value','bcwp','bcwp_source'],['ACWP — Actual Cost','acwp','acwp_source'],['EAC — Est. at Completion','eac','eac_source'],['ETC — Est. to Complete','etc','etc_source']].map(([label, field, srcField]) => (
            <div key={field} className="flex flex-col gap-1">
              <label className="text-[11px] text-muted">{label}</label>
              <input type="number" min="0" step="10000" value={form[field] ?? ''} onChange={sf(field)} className={`${inputClass} text-xs font-mono`} placeholder="$" />
              <input value={form[srcField] ?? ''} onChange={ss(srcField)} className={`${inputClass} text-[11px] font-mono text-faint`} placeholder="Source system (e.g. SAP:WBS)" />
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-muted">% Physical Complete</label>
            <input type="number" min="0" max="100" step="0.1" value={form.pct_complete ?? ''} onChange={sf('pct_complete')} className={`${inputClass} text-xs font-mono`} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Budget & Cost">
            <MetricRow label="BAC — Budget at Completion" value={cd.bac} source={cd.bac_source} hint="Total approved budget" />
            <MetricRow label="BCWS — Planned Value" value={cd.bcws} source={cd.bcws_source} hint="Budgeted cost of work scheduled" />
            <MetricRow label="BCWP — Earned Value" value={cd.bcwp} source={cd.bcwp_source} hint="Budgeted cost of work performed" />
            <MetricRow label="ACWP — Actual Cost" value={cd.acwp} source={cd.acwp_source} hint="Actual cost to date" />
            <MetricRow label="EAC — Est. at Completion" value={cd.eac} source={cd.eac_source} hint="Forecast total cost" />
            <MetricRow label="ETC — Est. to Complete" value={cd.etc} source={cd.etc_source} hint="Remaining cost forecast" />
          </Card>
          <Card title="Performance Indices">
            <MetricRow label="CPI — Cost Perf. Index" value={cd.cpi} format={(v) => v.toFixed(3)} hint="BCWP / ACWP (>1 = under budget)" tone={cpitone} />
            <MetricRow label="SPI — Schedule Perf. Index" value={cd.spi} format={(v) => v.toFixed(3)} hint="BCWP / BCWS (>1 = ahead)" tone={spitone} />
            <MetricRow label="CV — Cost Variance" value={cd.cv} hint="BCWP − ACWP" tone={cd.cv != null ? (cd.cv >= 0 ? 'good' : 'bad') : null} />
            <MetricRow label="SV — Schedule Variance" value={cd.sv} hint="BCWP − BCWS" tone={cd.sv != null ? (cd.sv >= 0 ? 'good' : 'bad') : null} />
            <MetricRow label="VAC — Variance at Completion" value={cd.vac} hint="BAC − EAC" tone={cd.vac != null ? (cd.vac >= 0 ? 'good' : 'bad') : null} />
            <MetricRow label="% Physical Complete" value={cd.pct_complete} format={(v) => `${v.toFixed(1)}%`} source={cd.pct_complete_source} />
          </Card>
        </div>
      )}
    </div>
  )
}

// ── Schedule Profile Tab ──────────────────────────────────────────────────────

function ScheduleProfileTab({ program }) {
  const [cd, setCd] = useState(null)
  const [resolution, setResolution] = useState('month')  // week | month | quarter
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  const load = () => api.get(`/programs/${program.id}/control-data`)
    .then((r) => { setCd(r.data); setForm(r.data || {}) })
  useEffect(() => { load() }, [program.id])

  async function handleSave() {
    setSaving(true)
    try {
      await api.patch(`/programs/${program.id}/control-data`, {
        baseline_end_date: form.baseline_end_date || null,
        forecast_end_date: form.forecast_end_date || null,
      })
      setEditing(false); await load()
    } finally { setSaving(false) }
  }

  if (!cd) return <LoadingState message="Loading schedule data…" />

  const milestones = cd.milestone_fidelity || []

  // ── Fidelity timeseries chart data ──────────────────────────────────────
  // Sort milestones by scheduled date and compute running cumulative % complete
  // Forecast: each milestone is 100% at its scheduled_date, 0% before program start
  // Actual:   each milestone's pct_complete_actual at its scheduled_date
  //
  // We build a timeline: program_start → each milestone scheduled_date
  // and interpolate the cumulative weighted % complete (weighted by budget_forecast)

  const chartPoints = (() => {
    if (!milestones.length) return []
    const totalBudget = milestones.reduce((s, m) => s + (m.budget_forecast || 0), 0)
    if (!totalBudget) return []

    // Sort by scheduled date
    const sorted = [...milestones].sort((a, b) =>
      a.scheduled_date > b.scheduled_date ? 1 : -1
    )

    // Build cumulative series
    let cumForecast = 0
    let cumActual = 0
    const points = []

    // Program start point
    points.push({
      label: fmtDate(program.start_date),
      forecast_pct: 0,
      actual_pct: 0,
    })

    sorted.forEach((ms) => {
      const weight = (ms.budget_forecast || 0) / totalBudget
      cumForecast += weight * 100          // forecast: 100% earned at scheduled date
      cumActual += weight * (ms.pct_complete_actual || 0)
      points.push({
        label: fmtDate(ms.scheduled_date),
        name: ms.name.length > 12 ? ms.name.slice(0, 11) + '…' : ms.name,
        forecast_pct: parseFloat(cumForecast.toFixed(1)),
        actual_pct: parseFloat(cumActual.toFixed(1)),
        category: ms.category,
        status: ms.status,
      })
    })
    return points
  })()

  // Trendline: linear regression on actual points that have data (pct > 0)
  const trendPoints = (() => {
    const pts = chartPoints.filter((p, i) => i > 0 && p.actual_pct > 0)
    if (pts.length < 2) return []
    const n = pts.length
    const xs = pts.map((_, i) => i)
    const ys = pts.map((p) => p.actual_pct)
    const sumX = xs.reduce((s, x) => s + x, 0)
    const sumY = ys.reduce((s, y) => s + y, 0)
    const sumXY = xs.reduce((s, x, i) => s + x * ys[i], 0)
    const sumX2 = xs.reduce((s, x) => s + x * x, 0)
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
    const intercept = (sumY - slope * sumX) / n
    // Project trendline across all chart points
    return chartPoints.map((p, i) => {
      if (i === 0) return { ...p, trend_pct: 0 }
      const trendIdx = i - 1  // offset because we skip index 0
      const trendVal = slope * trendIdx + intercept
      return { ...p, trend_pct: parseFloat(Math.max(0, Math.min(100, trendVal)).toFixed(1)) }
    })
  })()

  const chartData = trendPoints.length ? trendPoints : chartPoints

  // EV KPIs from milestone-derived data
  const { bac, bcwp, bcws, acwp, eac, etc, cpi, spi, cv, sv, vac, pct_complete } = cd

  const tone = (v, good, warn) => v == null ? '' : v >= good ? 'text-status-green' : v >= warn ? 'text-status-amber' : 'text-status-red'
  const slip = cd.schedule_variance_days

  return (
    <div className="flex flex-col gap-6">
      {/* Header KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Baseline End', val: cd.baseline_end_date || fmtDate(program.end_date), field: 'baseline_end_date' },
          { label: 'Forecast End', val: cd.forecast_end_date || fmtDate(program.end_date), field: 'forecast_end_date', cls: slip > 0 ? 'text-status-red' : 'text-status-green' },
          { label: 'Schedule Slip', val: slip != null ? `${slip > 0 ? '+' : ''}${slip}d` : '—', cls: slip > 0 ? 'text-status-red' : slip < 0 ? 'text-status-green' : 'text-ink' },
          { label: 'SPI', val: spi != null ? spi.toFixed(3) : '—', cls: tone(spi, 1, 0.9) },
        ].map((k) => (
          <div key={k.label} className="bg-surface border border-line rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted mb-1">{k.label}</p>
            {editing && k.field
              ? <input type="date" value={form[k.field] || ''} onChange={(e) => setForm((f) => ({ ...f, [k.field]: e.target.value }))} className={`${inputClass} text-xs font-mono w-full`} />
              : <p className={`font-mono text-xl font-semibold ${k.cls || 'text-ink'}`}>{k.val}</p>
            }
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        {editing
          ? <><button onClick={() => setEditing(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
             <button onClick={handleSave} disabled={saving} className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save dates'}</button></>
          : <button onClick={() => setEditing(true)} className="flex items-center gap-1 text-xs text-muted hover:text-accent px-3 py-1.5 rounded-md border border-line"><Pencil className="w-3.5 h-3.5" /> Edit dates</button>
        }
      </div>

      {/* EVM KPI strip */}
      <Card title="EV Metrics (milestone-derived)">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-2">
          {[
            { label: 'BAC', val: formatCurrency(bac), hint: 'Budget at Completion' },
            { label: 'BCWP (EV)', val: formatCurrency(bcwp), hint: 'Earned Value', cls: 'text-accent' },
            { label: 'BCWS (PV)', val: formatCurrency(bcws), hint: 'Planned Value' },
            { label: 'ACWP (AC)', val: formatCurrency(acwp), hint: 'Actual Cost' },
            { label: 'EAC', val: formatCurrency(eac), hint: 'Est. at Completion' },
            { label: 'ETC', val: formatCurrency(etc), hint: 'Est. to Complete' },
            { label: 'CPI', val: cpi != null ? cpi.toFixed(3) : '—', hint: 'Cost Perf. Index', cls: tone(cpi, 1, 0.9) },
            { label: '% Complete', val: pct_complete != null ? `${pct_complete}%` : '—', hint: 'BCWP/BAC', cls: 'text-accent' },
          ].map((k) => (
            <div key={k.label} className="bg-canvas border border-line rounded-lg p-3">
              <p className="text-[11px] text-muted">{k.label}</p>
              <p className="text-[10px] text-faint mb-1">{k.hint}</p>
              <p className={`font-mono text-base font-semibold ${k.cls || 'text-ink'}`}>{k.val}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-6 text-xs text-muted mt-2">
          <span>CV: <span className={`font-mono font-medium ${cv >= 0 ? 'text-status-green' : 'text-status-red'}`}>{formatCurrency(cv)}</span></span>
          <span>SV: <span className={`font-mono font-medium ${sv >= 0 ? 'text-status-green' : 'text-status-red'}`}>{formatCurrency(sv)}</span></span>
          {vac != null && <span>VAC: <span className={`font-mono font-medium ${vac >= 0 ? 'text-status-green' : 'text-status-red'}`}>{formatCurrency(vac)}</span></span>}
        </div>
      </Card>

      {/* Milestone fidelity burndown chart */}
      <Card title="Milestone Execution Fidelity"
        action={
          <div className="text-xs text-muted flex items-center gap-3">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" />Forecast (100% at scheduled)</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-status-green inline-block" />Actual</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-status-amber inline-block" />Trend</span>
          </div>
        }>
        <p className="text-xs text-muted -mt-1 mb-3">Cumulative weighted % complete (weighted by milestone budget). Trend = linear regression of actual execution trajectory.</p>
        {chartData.length < 2 ? (
          <EmptyState message="Add milestones with budget forecasts and actual % complete to see the fidelity chart." />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={chartData} margin={{ left: -8, right: 16, top: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS }} axisLine={false} tickLine={false}
                interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10, fill: CHART_AXIS }} axisLine={false} tickLine={false}
                width={32} domain={[0, 100]} unit="%" />
              <Tooltip contentStyle={TOOLTIP_STYLE}
                formatter={(v, n) => [`${v}%`, n]}
                labelFormatter={(label, payload) => {
                  const p = payload?.[0]?.payload
                  return p?.name ? `${label} — ${p.name}` : label
                }} />
              {/* Forecast line (plan) */}
              <Line type="monotone" dataKey="forecast_pct" name="Forecast" stroke={CHART_ACCENT}
                strokeWidth={2} dot={{ r: 3, fill: CHART_ACCENT }} strokeDasharray="6 3" />
              {/* Actual line */}
              <Line type="monotone" dataKey="actual_pct" name="Actual" stroke={CHART_GREEN}
                strokeWidth={2.5} dot={{ r: 4, fill: CHART_GREEN }} connectNulls />
              {/* Trendline */}
              {trendPoints.length > 0 && (
                <Line type="linear" dataKey="trend_pct" name="Trend" stroke={CHART_AMBER}
                  strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  )
}


// ── Risk / Opportunity Register Tab ──────────────────────────────────────────

const RISK_CATEGORIES = ['Technical', 'Schedule', 'Cost', 'Resource', 'External', 'Supplier']
const RISK_STATUSES = ['Open', 'Mitigated', 'Closed', 'Realized']
const RISK_SCORE_COLORS = { green: CHART_GREEN, yellow: CHART_AMBER, red: CHART_RED }
const EMPTY_RISK = { risk_type: 'risk', title: '', description: '', category: 'Technical', owner: '', likelihood: 0.5, impact_usd: '', mitigation: '', status: 'Open', identified_date: '', target_close_date: '' }

function RiskEntryForm({ value, onChange, onSave, onCancel, saving }) {
  const sf = (field) => (e) => onChange({ ...value, [field]: e.target.value })
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-canvas border border-line rounded-lg">
      <div className="flex flex-col gap-1 md:col-span-2">
        <label className="text-[11px] text-muted">Title *</label>
        <input value={value.title} onChange={sf('title')} className={`${inputClass} text-xs`} placeholder="Brief description" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Type</label>
        <select value={value.risk_type} onChange={sf('risk_type')} className={`${inputClass} text-xs`}>
          <option value="risk">Risk</option>
          <option value="opportunity">Opportunity</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Category</label>
        <select value={value.category} onChange={sf('category')} className={`${inputClass} text-xs`}>
          {RISK_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1 md:col-span-4">
        <label className="text-[11px] text-muted">Description</label>
        <textarea value={value.description || ''} onChange={sf('description')} rows={2} className={`${inputClass} text-xs resize-none`} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Likelihood (0–1)</label>
        <input type="number" min="0" max="1" step="0.05" value={value.likelihood} onChange={sf('likelihood')} className={`${inputClass} text-xs font-mono`} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Impact ($)</label>
        <input type="number" min="0" step="10000"
          value={value.impact_usd === 0 ? '' : (value.impact_usd || '')}
          onChange={sf('impact_usd')} className={`${inputClass} text-xs font-mono`} placeholder="0" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Owner</label>
        <input value={value.owner || ''} onChange={sf('owner')} className={`${inputClass} text-xs`} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Status</label>
        <select value={value.status} onChange={sf('status')} className={`${inputClass} text-xs`}>
          {RISK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1 md:col-span-4">
        <label className="text-[11px] text-muted">Mitigation / Response</label>
        <textarea value={value.mitigation || ''} onChange={sf('mitigation')} rows={2} className={`${inputClass} text-xs resize-none`} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Identified Date</label>
        <input type="date" value={value.identified_date || ''} onChange={sf('identified_date')} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-[11px] text-muted">Target Close</label>
        <input type="date" value={value.target_close_date || ''} onChange={sf('target_close_date')} className={`${inputClass} text-xs font-mono min-w-[130px]`} />
      </div>
      <div className="md:col-span-2 flex items-end justify-end gap-2">
        <button onClick={onCancel} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
        <button onClick={onSave} disabled={saving || !value.title}
          className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

function RiskEntryRow({ item, onEdit, onDelete }) {
  const scoreColor = RISK_SCORE_COLORS[item.color_score] || CHART_NEUTRAL
  return (
    <div className="flex items-start gap-3 py-3 border-b border-line last:border-0 group">
      <div className="w-3 h-3 rounded-full shrink-0 mt-1" style={{ background: scoreColor }} title={`Score: ${item.color_score}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${item.risk_type === 'opportunity' ? 'bg-status-green/20 text-status-green' : 'bg-status-red/20 text-status-red'}`}>
            {item.risk_type === 'opportunity' ? 'OPP' : 'RISK'}
          </span>
          <p className="text-sm font-medium text-ink truncate">{item.title}</p>
          <span className="text-[11px] text-muted shrink-0">{item.category}</span>
        </div>
        {item.description && <p className="text-xs text-muted mt-0.5 truncate">{item.description}</p>}
        {item.mitigation && <p className="text-[11px] text-faint mt-0.5 italic truncate">Mitigation: {item.mitigation}</p>}
        <div className="flex items-center gap-4 mt-1 text-[11px] text-muted">
          <span>P: <span className="font-mono text-ink">{(item.likelihood * 100).toFixed(0)}%</span></span>
          {item.impact_usd != null && <span>Impact: <span className="font-mono text-ink">{formatCurrency(item.impact_usd)}</span></span>}
          {item.factored_risk != null && (
            <span>Factored: <span className="font-mono font-semibold" style={{ color: scoreColor }}>{formatCurrency(item.factored_risk)}</span></span>
          )}
          {item.owner && <span>Owner: {item.owner}</span>}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-[11px] px-2 py-0.5 rounded-full font-medium"
          style={{ background: `${scoreColor}20`, color: scoreColor }}>
          {item.status}
        </span>
        {item.target_close_date && <span className="font-mono text-[10px] text-faint">{item.target_close_date}</span>}
      </div>
      <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button onClick={() => onEdit(item)} className="text-muted hover:text-accent"><Pencil className="w-3.5 h-3.5" /></button>
        <button onClick={() => onDelete(item.id)} className="text-muted hover:text-status-red"><Trash2 className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  )
}

function RiskOppTab({ program }) {
  const [items, setItems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_RISK)
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [typeFilter, setTypeFilter] = useState('all')

  const load = () => api.get(`/programs/${program.id}/risks`).then((r) => setItems(r.data))
  useEffect(() => { load() }, [program.id])

  async function handleCreate() {
    setSaving(true)
    try {
      await api.post(`/programs/${program.id}/risks`, {
        ...form,
        likelihood: Number(form.likelihood),
        impact_usd: form.impact_usd !== '' ? Number(form.impact_usd) : null,
        identified_date: form.identified_date || null,
        target_close_date: form.target_close_date || null,
      })
      setForm(EMPTY_RISK); setShowForm(false); await load()
    } finally { setSaving(false) }
  }

  async function handleUpdate(id) {
    setSaving(true)
    try {
      await api.patch(`/risks/${id}`, {
        ...editForm,
        likelihood: Number(editForm.likelihood),
        impact_usd: editForm.impact_usd !== '' ? Number(editForm.impact_usd) : null,
        identified_date: editForm.identified_date || null,
        target_close_date: editForm.target_close_date || null,
      })
      setEditingId(null); await load()
    } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this entry?')) return
    await api.delete(`/risks/${id}`); await load()
  }

  function handleEditItem(item) {
    setEditingId(item.id)
    setEditForm({ ...item, impact_usd: item.impact_usd ?? '', identified_date: item.identified_date || '', target_close_date: item.target_close_date || '' })
  }

  const filtered = items.filter((r) => typeFilter === 'all' || r.risk_type === typeFilter)
  const risks = filtered.filter((r) => r.risk_type === 'risk')
  const opps = filtered.filter((r) => r.risk_type === 'opportunity')
  const totalFactored = risks.reduce((s, r) => s + (r.factored_risk || 0), 0)
  const totalOppValue = opps.reduce((s, r) => s + (r.factored_risk || 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {['all', 'risk', 'opportunity'].map((t) => (
            <button key={t} onClick={() => setTypeFilter(t)}
              className={`text-xs px-3 py-1.5 rounded-md border transition-colors ${typeFilter === t ? 'bg-accent text-white border-accent' : 'border-line text-muted hover:text-ink'}`}>
              {t === 'all' ? 'All' : t === 'risk' ? 'Risks' : 'Opportunities'}
            </button>
          ))}
        </div>
        <button onClick={() => setShowForm(true)} disabled={showForm}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-40">
          <Plus className="w-3.5 h-3.5" /> Add Entry
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-surface border border-line rounded-lg p-3">
          <p className="text-[11px] text-muted">Open Risks</p>
          <p className="font-mono text-xl font-semibold text-status-red mt-1">{risks.filter((r) => r.status === 'Open').length}</p>
        </div>
        <div className="bg-surface border border-line rounded-lg p-3">
          <p className="text-[11px] text-muted">Total Factored Risk</p>
          <p className="font-mono text-xl font-semibold text-status-amber mt-1">{formatCurrency(totalFactored)}</p>
        </div>
        <div className="bg-surface border border-line rounded-lg p-3">
          <p className="text-[11px] text-muted">Open Opportunities</p>
          <p className="font-mono text-xl font-semibold text-status-green mt-1">{opps.filter((r) => r.status === 'Open').length}</p>
        </div>
        <div className="bg-surface border border-line rounded-lg p-3">
          <p className="text-[11px] text-muted">Opportunity Value</p>
          <p className="font-mono text-xl font-semibold text-status-green mt-1">{formatCurrency(totalOppValue)}</p>
        </div>
      </div>

      {showForm && (
        <RiskEntryForm value={form} onChange={setForm} onSave={handleCreate} onCancel={() => setShowForm(false)} saving={saving} />
      )}

      {editingId && editForm && (
        <div className="border border-accent/30 rounded-lg">
          <p className="text-xs text-muted px-4 pt-3 mb-2">Editing entry</p>
          <RiskEntryForm value={editForm} onChange={setEditForm} onSave={() => handleUpdate(editingId)} onCancel={() => setEditingId(null)} saving={saving} />
        </div>
      )}

      <Card title="Risk Register">
        {risks.length === 0
          ? <EmptyState message="No risks logged." />
          : risks.map((r) => <RiskEntryRow key={r.id} item={r} onEdit={handleEditItem} onDelete={handleDelete} />)}
      </Card>

      <Card title="Opportunity Register">
        {opps.length === 0
          ? <EmptyState message="No opportunities logged." />
          : opps.map((r) => <RiskEntryRow key={r.id} item={r} onEdit={handleEditItem} onDelete={handleDelete} />)}
      </Card>
    </div>
  )
}


// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ProgramDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [program, setProgram] = useState(null)
  const [skills, setSkills] = useState([])
  const [rates, setRates] = useState([])
  const [milestones, setMilestones] = useState([])
  const [tab, setTab] = useState('Demand Profile')
  const [intelOpen, setIntelOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showDataModel, setShowDataModel] = useState(false)
  const [dataModel, setDataModel] = useState(null)
  const openDataModel = () => { setShowDataModel(true); api.get(`/programs/${id}/data-model`).then((r) => setDataModel(r.data)) }

  const refresh = useCallback(() => api.get(`/programs/${id}`).then((r) => setProgram(r.data)), [id])

  useEffect(() => {
    setProgram(null); setEditing(false); refresh()
    api.get('/skills').then((r) => setSkills(r.data))
    api.get('/engineering-rates').then((r) => setRates(r.data))
    api.get(`/programs/${id}/milestones`).then((r) => setMilestones(r.data))
  }, [id, refresh])

  if (!program) return <LoadingState message="Loading program…" />

  function startEdit() {
    setDraft({ code: program.code, keycode: program.keycode || '', name: program.name, description: program.description, status: program.status, health: program.health, start_date: program.start_date, end_date: program.end_date, budget: program.budget, capital: program.capital || '', pm_name: program.pm_name, pe_name: program.pe_name || '', milestone_margin_days: program.milestone_margin_days || 10 })
    setEditing(true)
  }

  async function saveEdit() {
    setSaving(true)
    try { await api.patch(`/programs/${id}`, { ...draft, budget: Number(draft.budget) || 0 }); setEditing(false); await refresh() }
    finally { setSaving(false) }
  }

  return (
    <div className="flex gap-0 items-start min-h-0">
    <div className={`flex flex-col gap-6 transition-all duration-200 min-w-0 ${intelOpen ? 'flex-1' : 'w-full'}`}>
      <div>
        <Link to="/programs" className="text-xs text-muted hover:text-accent">&larr; Programs</Link>
        {editing ? (
          <div className="mt-2 bg-surface border border-line rounded-lg p-4">
            <ProgramFormFields value={draft} onChange={setDraft} />
            <div className="flex justify-end gap-2 mt-3">
              <button onClick={() => setEditing(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
              <button onClick={saveEdit} disabled={saving || !draft.code || !draft.name}
                className="text-xs font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-4 mt-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted">{program.code}</span>
                {program.keycode && <span className="font-mono text-xs text-faint">{program.keycode}</span>}
              </div>
              <h1 className="text-xl font-semibold text-ink">{program.name}</h1>
              <p className="text-sm text-muted mt-1 max-w-2xl">{program.description}</p>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="flex gap-1.5">
                <StatusPill status="blue">{program.status}</StatusPill>
                <StatusPill status={program.health}>{HEALTH_LABEL[program.health] || program.health}</StatusPill>
              </div>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => setIntelOpen(o => !o)}
                  className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors border ${intelOpen ? 'bg-accent text-white border-accent' : 'text-muted border-line hover:text-accent hover:border-accent/40'}`}>
                  <Brain className="w-3.5 h-3.5" /> Intelligence
                </button>
                <button onClick={startEdit} className="flex items-center gap-1 text-xs text-muted hover:text-accent px-2 py-1 rounded-md transition-colors"><Pencil className="w-3.5 h-3.5" /> Edit</button>
                <button onClick={() => setConfirmDelete(true)} className="flex items-center gap-1 text-xs text-muted hover:text-status-red px-2 py-1 rounded-md transition-colors"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                <button onClick={openDataModel} className="flex items-center gap-1 text-xs text-muted hover:text-accent-gold px-2 py-1 rounded-md border border-line hover:border-accent-gold/40 transition-colors ml-1">{'{ }'} Data Model</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {confirmDelete && (
        <Modal title="Delete Program" onClose={() => setConfirmDelete(false)} maxWidth="max-w-md"
          footer={<><button onClick={() => setConfirmDelete(false)} className="text-xs text-muted px-3 py-1.5 rounded-md hover:bg-white/5">Cancel</button>
            <button onClick={async () => { await api.delete(`/programs/${id}`); navigate('/programs') }} className="text-xs font-medium px-3 py-1.5 rounded-md bg-status-red text-white">Delete Program</button></>}>
          <p className="text-sm text-ink">Delete <span className="font-medium">{program.code} — {program.name}</span>? This is permanent.</p>
        </Modal>
      )}

      {showDataModel && (
        <Modal title="Program Data Model" onClose={() => setShowDataModel(false)} maxWidth="max-w-3xl">
          <p className="text-xs text-muted mb-3">Read-only JSON view of the program data model as stored in Vector RMS.</p>
          <pre className="bg-canvas border border-line rounded-lg p-4 text-[11px] font-mono text-ink overflow-auto max-h-[60vh]">
            {dataModel ? JSON.stringify(dataModel, null, 2) : 'Loading…'}
          </pre>
          <button onClick={() => {
            api.get(`/programs/${id}/data-model`).then((r) => setDataModel(r.data))
          }} className="mt-2 text-xs text-accent hover:underline">Refresh</button>
        </Modal>
      )}

      <div className="flex border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Demand Profile' && <DemandProfileTab program={program} skills={skills} rates={rates} milestones={milestones} />}
      {tab === 'Planner' && <PlannerTab program={program} />}
      {tab === 'Cost Profile' && <CostProfileTab program={program} />}
      {tab === 'Risks / Opps' && <RiskOppTab program={program} />}
    </div>
    {/* ── Vector Intelligence side panel ── */}
    {intelOpen && (
      <div className="shrink-0 sticky top-4 self-start" style={{ width: 320, maxHeight: 'calc(100vh - 2rem)', overflow: 'hidden' }}>
        <VectorIntelligencePanel
          programId={program.id}
          programName={program.name}
          onClose={() => setIntelOpen(false)}
        />
      </div>
    )}
    </div>
  )
}

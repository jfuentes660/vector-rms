/*
 * Vector RMS — Dashboard.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Dashboard — KPI cards, allocation distribution, demand/fill timeseries, team load.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar, Line, ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, ReferenceLine, BarChart, Cell,
} from 'recharts'
import { Briefcase, Users, AlertTriangle, Gauge, DollarSign } from 'lucide-react'
import api from '../api.js'
import { Avatar, Card, EmptyState, KpiCard, LoadGauge, LoadingState } from '../components/ui.jsx'
import {
  CHART_GRID, CHART_AXIS, CHART_HOVER, CHART_INK, TOOLTIP_STYLE,
  CHART_ACCENT, CHART_ACCENT_GOLD, CHART_GREEN, CHART_AMBER, CHART_RED,
} from '../theme.js'

// ── Two-tone bar colors ───────────────────────────────────────────────────────
// Each bar: solid border at full opacity, lighter fill inside (30% alpha)
const BAR_ASSIGNED = { fill: `${CHART_ACCENT}40`, stroke: CHART_ACCENT, strokeWidth: 1 }
const BAR_GAP      = { fill: `${CHART_RED}40`,    stroke: CHART_RED,    strokeWidth: 1 }
const BAR_DIST_GREEN  = { fill: `${CHART_GREEN}40`,  stroke: CHART_GREEN,  strokeWidth: 1 }
const BAR_DIST_AMBER  = { fill: `${CHART_AMBER}40`,  stroke: CHART_AMBER,  strokeWidth: 1 }
const BAR_DIST_RED    = { fill: `${CHART_RED}40`,    stroke: CHART_RED,    strokeWidth: 1 }

const MS_COLORS = { 1: CHART_RED, 2: CHART_ACCENT, 3: CHART_GREEN }
const MS_CATEGORY_LABELS = { 1: 'CAT-1', 2: 'CAT-2', 3: 'CAT-3' }

const GRANULARITY_OPTIONS = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
]

function GranularityToggle({ value, onChange }) {
  return (
    <div className="flex items-center gap-0.5 bg-canvas border border-line rounded-lg p-0.5">
      {GRANULARITY_OPTIONS.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
            value === o.key
              ? 'bg-surface text-ink border border-line shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function monthLabel(mk) {
  if (!mk) return ''
  const [y, m] = mk.split('-')
  return new Date(Number(y), Number(m) - 1).toLocaleString('default', { month: 'short', year: '2-digit' })
}

// ── ZoomBar — filter chart data to a time window ─────────────────────────────
// Presets: 3M, 6M, 1Y, 2Y, All  |  Custom: month-range pickers
function ZoomBar({ data, onFiltered, defaultPreset = 'All' }) {
  const [preset, setPreset] = useState(defaultPreset)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo]     = useState('')

  const PRESETS = ['3M','6M','1Y','2Y','All']

  const applyPreset = (p, d = data) => {
    setPreset(p); setCustomFrom(''); setCustomTo('')
    if (!d?.length || p === 'All') { onFiltered(d); return }
    const months = p === '3M' ? 3 : p === '6M' ? 6 : p === '1Y' ? 12 : 24
    const todayMk = `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`
    let ci = d.findIndex(pt => pt.date && pt.date.slice(0,7) >= todayMk)
    if (ci < 0) ci = Math.floor(d.length / 2)
    const half = Math.floor(months / 2)
    onFiltered(d.slice(Math.max(0, ci - half), Math.min(d.length, ci + half + 1)))
  }

  useEffect(() => { if (preset !== 'custom') applyPreset(preset, data) }, [data])

  return (
    <div className="flex flex-wrap items-center gap-2 pb-2 mb-2 border-b border-line">
      <span className="text-[11px] text-muted uppercase tracking-wide">Zoom:</span>
      <div className="flex items-center gap-0.5 bg-canvas border border-line rounded-lg p-0.5">
        {PRESETS.map(p => (
          <button key={p} onClick={() => applyPreset(p)}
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
          <button onClick={() => {
            if (!customFrom && !customTo) return
            const f = data.filter(d => {
              const dk = d.date?.slice(0,7)||''
              if (customFrom && dk && dk < customFrom) return false
              if (customTo   && dk && dk > customTo)   return false
              return true
            })
            onFiltered(f.length ? f : data)
          }} className="text-[11px] px-2 py-0.5 rounded bg-accent/20 text-accent hover:bg-accent/30 border border-accent/20">Apply</button>
        )}
        {(customFrom || customTo) && (
          <button onClick={() => { setCustomFrom(''); setCustomTo(''); applyPreset('All') }}
            className="text-[11px] text-muted hover:text-status-red">✕</button>
        )}
      </div>
    </div>
  )
}

function DemandCapacityChart({ data, height = 280, compact = false, milestones = [] }) {
  if (!data || data.length === 0) {
    return <EmptyState message="No demand or capacity data for this period." />
  }
  const tickInterval = Math.max(0, Math.floor(data.length / (compact ? 6 : 12)))

  // Build reference lines from milestones.
  // Backend bucket labels use strftime "%b %Y" (e.g. "Jun 2026").
  // Convert milestone scheduled_date to the same format.
  const msLines = milestones.map((ms) => {
    const [y, m] = String(ms.scheduled_date).slice(0, 7).split('-').map(Number)
    const bucketLabel = new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' })
    return {
      x: bucketLabel,   // matches backend "Jun 2026" format
      color: MS_COLORS[ms.category] || CHART_ACCENT,
      label: ms.name.length > 10 ? ms.name.slice(0, 9) + '…' : ms.name,
    }
  })

  // Today label — same format as backend bucket: "Jun 2026"
  const todayLabel = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' })

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 4, right: compact ? 4 : 12, left: compact ? -20 : -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: compact ? 10 : 11, fill: CHART_AXIS }}
          interval={tickInterval}
          axisLine={{ stroke: CHART_GRID }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: compact ? 10 : 11, fill: CHART_AXIS }}
          width={compact ? 28 : 34}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [`${value} FTE`, name]} />
        {!compact && <Legend wrapperStyle={{ fontSize: 12, color: CHART_AXIS }} iconType="circle" iconSize={8} />}

        {/* Two-tone stacked bars */}
        <Bar dataKey="assigned_fte" stackId="cap" name="Assigned"
          fill={BAR_ASSIGNED.fill} stroke={BAR_ASSIGNED.stroke} strokeWidth={BAR_ASSIGNED.strokeWidth} />
        <Bar dataKey="gap_fte" stackId="cap" name="Unfilled"
          fill={BAR_GAP.fill} stroke={BAR_GAP.stroke} strokeWidth={BAR_GAP.strokeWidth} />
        <Line type="monotone" dataKey="demand_fte" name="Demand" stroke={CHART_ACCENT_GOLD} strokeWidth={2} dot={false} />

        {/* TODAY marker — bright vertical line */}
        <ReferenceLine x={todayLabel} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="0"
          label={{ value: 'TODAY', fill: '#FFFFFF', fontSize: compact ? 8 : 10, position: 'insideTopLeft', fontWeight: 700 }} />

        {/* Milestone reference lines */}
        {msLines.map((ms, i) => (
          <ReferenceLine key={i} x={ms.x} stroke={ms.color} strokeDasharray="4 3"
            label={{ value: ms.label, fill: ms.color, fontSize: 9, angle: -90, position: 'insideTopRight' }} />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

function formatCurrency(value) {
  if (value == null) return '—'
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `$${(value / 1_000).toFixed(0)}K`
  return `$${value}`
}

function UpcomingMilestonesPanel({ milestones }) {
  if (!milestones) return <LoadingState message="Loading milestones…" />
  if (milestones.length === 0) {
    return <EmptyState message="No milestones in the next 90 days." />
  }

  const STATUS_COLORS = {
    Planned: CHART_ACCENT, 'At Risk': CHART_AMBER, Delayed: CHART_RED, Complete: CHART_GREEN,
  }

  // Group by month
  const grouped = {}
  milestones.forEach((ms) => {
    const mk = String(ms.scheduled_date).slice(0, 7)
    if (!grouped[mk]) grouped[mk] = []
    grouped[mk].push(ms)
  })

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(grouped).map(([mk, items]) => (
        <div key={mk}>
          <p className="text-[11px] uppercase tracking-wider text-muted font-semibold mb-2">{monthLabel(mk)}</p>
          <div className="flex flex-col gap-2">
            {items.map((ms) => (
              <Link key={ms.id} to={`/programs/${ms.program_id}`}
                className="flex items-start gap-2.5 p-2.5 bg-canvas border border-line rounded-lg hover:border-accent/40 transition-colors group">
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 mt-0.5"
                  style={{ background: MS_COLORS[ms.category] }}>
                  {ms.category}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-ink truncate group-hover:text-accent">{ms.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-mono text-[10px] text-muted">{ms.program_code}</span>
                    <span className="text-[10px] px-1.5 py-0 rounded-full font-medium"
                      style={{ background: `${STATUS_COLORS[ms.status]}20`, color: STATUS_COLORS[ms.status] }}>
                      {ms.status}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-[10px] text-muted shrink-0">{ms.scheduled_date}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [overview, setOverview] = useState(null)
  const [teamLoad, setTeamLoad] = useState(null)
  const [granularity, setGranularity] = useState('month')
  const [zoomedData, setZoomedData] = useState(null)
  const [timeseries, setTimeseries] = useState(null)
  const [upcomingMilestones, setUpcomingMilestones] = useState(null)
  const [programMilestones, setProgramMilestones] = useState({}) // programId → milestones[]

  useEffect(() => {
    api.get('/dashboard/overview').then((res) => setOverview(res.data))
    api.get('/dashboard/team-load').then((res) => setTeamLoad(res.data))
    api.get('/dashboard/upcoming-milestones?days=120').then((res) => setUpcomingMilestones(res.data))
  }, [])

  useEffect(() => {
    api.get(`/dashboard/timeseries?granularity=${granularity}`).then((res) => {
      setTimeseries(res.data)
      // Fetch milestones for each program in timeseries
      if (res.data?.programs) {
        res.data.programs.forEach((p) => {
          api.get(`/programs/${p.id}/milestones`).then((r) => {
            setProgramMilestones((prev) => ({ ...prev, [p.id]: r.data }))
          })
        })
      }
    })
    setZoomedData(null)
  }, [granularity])

  if (!overview || !teamLoad) return <LoadingState message="Loading dashboard…" />

  const distribution = [
    { name: 'Available', count: overview.available_count, bar: BAR_DIST_GREEN },
    { name: 'At Risk', count: overview.at_risk_count, bar: BAR_DIST_AMBER },
    { name: 'Over-Allocated', count: overview.over_allocated_count, bar: BAR_DIST_RED },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Dashboard</h1>
        <p className="text-sm text-muted mt-1">
          Org-wide resourcing snapshot as of{' '}
          <span className="font-mono">{overview.reference_date}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard label="Active Programs" value={overview.active_programs} icon={Briefcase} sublabel={`${overview.total_programs} total`} />
        <KpiCard label="Engineers" value={overview.total_resources} icon={Users} />
        <KpiCard label="Over-Allocated" value={overview.over_allocated_count} icon={AlertTriangle} tone="red" />
        <KpiCard label="At Risk" value={overview.at_risk_count} icon={Gauge} tone="amber" />
        <KpiCard label="Available" value={overview.available_count} icon={Gauge} tone="green" />
        <KpiCard label="Portfolio Budget" value={formatCurrency(overview.total_budget)} icon={DollarSign} />
      </div>

      {/* Main content: charts + upcoming milestones side panel */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Left: charts column */}
        <div className="xl:col-span-3 flex flex-col gap-6">
          <Card
            title="Demand vs. Capacity"
            action={<GranularityToggle value={granularity} onChange={setGranularity} />}
          >
            <p className="text-xs text-muted -mt-1 mb-2">
              Portfolio-wide staffing demand vs. assigned capacity (FTE). Red band = unfilled demand.
            </p>
            {timeseries ? (
              <>
                <ZoomBar data={timeseries.overall} onFiltered={setZoomedData} />
                <DemandCapacityChart data={zoomedData ?? timeseries.overall} height={300}
                  milestones={upcomingMilestones || []} />
              </>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-sm text-muted">{'Loading\u2026'}</div>
            )}
          </Card>

          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">Program Demand Profiles</h2>
            {timeseries ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {timeseries.programs.map((p) => (
                  <Card key={p.id} title={
                    <Link to={`/programs/${p.id}`} className="hover:text-accent">{`${p.code} · ${p.name}`}</Link>
                  }>
                    <DemandCapacityChart
                      data={p.series}
                      height={170}
                      compact
                      milestones={programMilestones[p.id] || []}
                    />
                  </Card>
                ))}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-muted">{'Loading\u2026'}</div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card title="Team Load" className="lg:col-span-2">
              <div className="flex flex-col -my-1">
                {teamLoad.map((r) => (
                  <Link
                    key={r.resource_id}
                    to={`/resources/${r.resource_id}`}
                    className="flex items-center gap-3 py-2.5 border-b border-line last:border-0 hover:bg-canvas -mx-4 px-4 transition-colors"
                  >
                    <Avatar initials={r.initials} color={r.color} size="sm" />
                    <div className="w-44 shrink-0">
                      <p className="text-sm font-medium text-ink truncate">{r.name}</p>
                      <p className="text-xs text-muted truncate">{r.title}</p>
                    </div>
                    <div className="flex-1">
                      <LoadGauge value={r.allocation_pct} mode="allocation" />
                    </div>
                    <span className="text-xs text-muted font-mono w-16 text-right shrink-0">
                      {r.program_count} prog.
                    </span>
                  </Link>
                ))}
              </div>
            </Card>

            <Card title="Allocation Distribution">
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={distribution} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: CHART_AXIS }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: CHART_INK }} width={90} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: CHART_HOVER }} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={22}>
                    {distribution.map((d) => (
                      <Cell key={d.name} fill={d.bar.fill} stroke={d.bar.stroke} strokeWidth={d.bar.strokeWidth} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card
            title="Uncovered Demand"
            action={<span className="text-xs text-muted font-mono">{overview.uncovered_demand_count} gap{overview.uncovered_demand_count === 1 ? '' : 's'}</span>}
          >
            {overview.uncovered_demands.length === 0 ? (
              <EmptyState message="Every staffing demand is currently covered." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted uppercase tracking-wide border-b border-line">
                      <th className="py-2 pr-4 font-medium">Program</th>
                      <th className="py-2 pr-4 font-medium">Skill Needed</th>
                      <th className="py-2 pr-4 font-medium">Coverage</th>
                      <th className="py-2 pr-4 font-medium text-right">Gap (hrs/wk)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.uncovered_demands.map((d, i) => (
                      <tr key={i} className="border-b border-line last:border-0">
                        <td className="py-2.5 pr-4">
                          <Link to={`/programs/${d.program_id}`} className="hover:text-accent">
                            <span className="font-mono text-xs text-muted mr-1">{d.program_code}</span>{d.program_name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4">{d.skill_name}</td>
                        <td className="py-2.5 pr-4 w-40">
                          <LoadGauge value={d.coverage_pct} mode="coverage" size="sm" />
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono">{d.gap_hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right: upcoming milestones panel */}
        <div className="xl:col-span-1">
          <div className="sticky top-6">
            <Card title="Upcoming Milestones" action={
              <div className="flex gap-2 text-[10px]">
                {[1,2,3].map((c) => (
                  <span key={c} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ background: MS_COLORS[c] }} />
                    {MS_CATEGORY_LABELS[c]}
                  </span>
                ))}
              </div>
            }>
              <p className="text-[11px] text-muted -mt-1 mb-3">Next 120 days across all programs.</p>
              <div className="max-h-[70vh] overflow-y-auto">
                <UpcomingMilestonesPanel milestones={upcomingMilestones} />
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

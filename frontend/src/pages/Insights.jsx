/*
 * Vector RMS — Insights.jsx
 * Author: J. Fuentes
 * Created: 2026-06-15  |  Last updated: 2026-06-19  |  v5.1
 *
 * Intelligence (Insights) page — org-wide findings, skill gaps, program health grid.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, TrendingUp,
  Users, Brain, Zap, ChevronRight,
} from 'lucide-react'
import api from '../api.js'
import { Card, LoadingState, Avatar } from '../components/ui.jsx'
import {
  CHART_RED, CHART_AMBER, CHART_GREEN, CHART_NEUTRAL,
  CHART_GRID, CHART_AXIS, TOOLTIP_STYLE,
} from '../theme.js'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'

const SEV_COLOR = { Critical: CHART_RED, High: CHART_AMBER, Medium: '#8B8BF8', Low: CHART_NEUTRAL }

function HealthRing({ score, size = 64 }) {
  const color = score >= 75 ? CHART_GREEN : score >= 50 ? CHART_AMBER : CHART_RED
  const r = (size / 2) - 6
  const circ = 2 * Math.PI * r
  const cx = size / 2, cy = size / 2
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={5} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={5}
          strokeDasharray={`${circ * score / 100} ${circ}`} strokeLinecap="round" />
      </svg>
      <span className="absolute font-mono font-bold text-sm" style={{ color }}>{Math.round(score)}</span>
    </div>
  )
}

function ProgramHealthCard({ program, intel }) {
  const score = intel?.health_score ?? 0
  const color = score >= 75 ? 'border-status-green/30' : score >= 50 ? 'border-status-amber/30' : 'border-status-red/30'
  const criticalCount = intel?.findings_by_severity?.critical?.length ?? 0
  const highCount = intel?.findings_by_severity?.high?.length ?? 0

  return (
    <Link to={`/programs/${program.id}`}
      className={`flex items-center gap-4 bg-surface border ${color} rounded-xl p-4 hover:bg-canvas transition-colors group`}>
      <HealthRing score={score} size={56} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-ink group-hover:text-accent truncate">{program.code}</p>
        <p className="text-xs text-muted truncate">{program.name}</p>
        <div className="flex items-center gap-3 mt-1 text-[11px]">
          {criticalCount > 0 && <span className="text-status-red font-medium">{criticalCount} critical</span>}
          {highCount > 0 && <span className="text-status-amber">{highCount} high</span>}
          {criticalCount === 0 && highCount === 0 && <span className="text-status-green flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Healthy</span>}
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-muted group-hover:text-accent shrink-0" />
    </Link>
  )
}

export default function Insights() {
  const [programs, setPrograms] = useState([])
  const [programIntel, setProgramIntel] = useState({})   // programId → findings
  const [skillGaps, setSkillGaps] = useState([])
  const [resources, setResources] = useState([])
  const [loadingIntel, setLoadingIntel] = useState(false)
  const [allFindings, setAllFindings] = useState([])

  useEffect(() => {
    Promise.all([
      api.get('/programs'),
      api.get('/insights'),
      api.get('/resources'),
    ]).then(([progRes, insRes, resRes]) => {
      setPrograms(progRes.data)
      setSkillGaps(insRes.data.skill_gaps || [])
      setResources(resRes.data)
    })
  }, [])

  // Load intelligence for all programs
  useEffect(() => {
    if (!programs.length) return
    setLoadingIntel(true)
    Promise.all(programs.map(p =>
      api.get(`/programs/${p.id}/intelligence`).then(r => [p.id, r.data]).catch(() => [p.id, null])
    )).then(results => {
      const map = {}
      const allF = []
      results.forEach(([pid, intel]) => {
        if (intel) {
          map[pid] = intel
          ;(intel.findings || []).forEach(f => allF.push({ ...f, program_id: pid, program_code: intel.program_code }))
        }
      })
      setProgramIntel(map)
      setAllFindings(allF.sort((a,b) => ['Critical','High','Medium','Low'].indexOf(a.severity) - ['Critical','High','Medium','Low'].indexOf(b.severity)))
      setLoadingIntel(false)
    })
  }, [programs])

  // Org-level aggregate scores
  const programsWithIntel = programs.filter(p => programIntel[p.id])
  const avgHealth   = programsWithIntel.length ? programsWithIntel.reduce((s,p) => s + (programIntel[p.id]?.health_score ?? 0), 0) / programsWithIntel.length : 0
  const avgSchedule = programsWithIntel.length ? programsWithIntel.reduce((s,p) => s + (programIntel[p.id]?.scores?.schedule ?? 0), 0) / programsWithIntel.length : 0
  const avgBudget   = programsWithIntel.length ? programsWithIntel.reduce((s,p) => s + (programIntel[p.id]?.scores?.budget ?? 0), 0) / programsWithIntel.length : 0
  const avgResource = programsWithIntel.length ? programsWithIntel.reduce((s,p) => s + (programIntel[p.id]?.scores?.resources ?? 0), 0) / programsWithIntel.length : 0
  const totalBlockers = Object.values(programIntel).reduce((s, i) => s + (i?.blockers?.length ?? 0), 0)
  const criticalCount = allFindings.filter(f => f.severity === 'Critical').length
  const highCount     = allFindings.filter(f => f.severity === 'High').length

  const overloaded = resources.filter(r => (r.allocation_pct || 0) > 100)
  const atRisk     = resources.filter(r => (r.allocation_pct || 0) >= 85 && (r.allocation_pct || 0) <= 100)
  const available  = resources.filter(r => (r.allocation_pct || 0) < 85)

  // Health distribution bar chart data
  const healthBarData = programs.map(p => ({
    name: p.code,
    score: Math.round(programIntel[p.id]?.health_score ?? 0),
  })).sort((a,b) => a.score - b.score)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Vector Intelligence</h1>
        <p className="text-sm text-muted mt-1">Organization-wide program health, risk detection, and staffing analysis.</p>
      </div>

      {/* Org-wide health scorecard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Portfolio Health',  score: avgHealth,   icon: Brain },
          { label: 'Schedule Health',   score: avgSchedule, icon: TrendingUp },
          { label: 'Budget Health',     score: avgBudget,   icon: TrendingUp },
          { label: 'Resource Health',   score: avgResource, icon: Users },
        ].map(({ label, score, icon: Icon }) => {
          const color = score >= 75 ? 'text-status-green' : score >= 50 ? 'text-status-amber' : 'text-status-red'
          return (
            <div key={label} className="bg-surface border border-line rounded-xl p-4 flex items-center gap-4">
              <HealthRing score={score} size={56} />
              <div>
                <p className="text-xs text-muted">{label}</p>
                <p className={`font-mono text-xl font-bold mt-0.5 ${color}`}>{Math.round(score)}<span className="text-sm font-normal text-muted">/100</span></p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Alert strip */}
      {(criticalCount > 0 || totalBlockers > 0) && (
        <div className="flex flex-wrap gap-3">
          {criticalCount > 0 && (
            <div className="flex items-center gap-2 bg-status-red/10 border border-status-red/30 rounded-lg px-4 py-2.5">
              <AlertTriangle className="w-4 h-4 text-status-red" />
              <span className="text-sm font-semibold text-status-red">{criticalCount} critical issue{criticalCount > 1 ? 's' : ''} across portfolio</span>
            </div>
          )}
          {highCount > 0 && (
            <div className="flex items-center gap-2 bg-status-amber/10 border border-status-amber/30 rounded-lg px-4 py-2.5">
              <AlertTriangle className="w-4 h-4 text-status-amber" />
              <span className="text-sm font-semibold text-status-amber">{highCount} high-priority issues</span>
            </div>
          )}
          {totalBlockers > 0 && (
            <div className="flex items-center gap-2 bg-status-red/10 border border-status-red/20 rounded-lg px-4 py-2.5">
              <span className="text-sm font-semibold text-status-red">{totalBlockers} active blocker{totalBlockers > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: program health + findings */}
        <div className="lg:col-span-2 flex flex-col gap-6">

          {/* Program health cards */}
          <Card title="Program Health">
            {loadingIntel ? (
              <LoadingState message="Analyzing programs…" />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {programs.map(p => (
                  <ProgramHealthCard key={p.id} program={p} intel={programIntel[p.id]} />
                ))}
              </div>
            )}
          </Card>

          {/* Health distribution bar chart */}
          {healthBarData.length > 0 && (
            <Card title="Portfolio Health Scores">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={healthBarData} margin={{ left: -8, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: CHART_AXIS }} axisLine={false} tickLine={false} domain={[0,100]} width={28} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={v => [`${v}/100`, 'Health']} />
                  <Bar dataKey="score" radius={[4,4,0,0]}>
                    {healthBarData.map((d, i) => (
                      <Cell key={i} fill={d.score >= 75 ? CHART_GREEN : d.score >= 50 ? CHART_AMBER : CHART_RED} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Top findings across all programs */}
          <Card title="Top Findings — All Programs">
            {allFindings.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-status-green py-4">
                <CheckCircle2 className="w-4 h-4" />No issues detected across the portfolio.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {allFindings.slice(0, 12).map((f, i) => {
                  const color = SEV_COLOR[f.severity] || CHART_NEUTRAL
                  const prog = programs.find(p => p.id === f.program_id)
                  return (
                    <div key={i} className="flex items-start gap-3 bg-canvas border border-line rounded-lg p-3 hover:border-accent/30 transition-colors">
                      <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color }}>{f.severity}</span>
                          {f.program_code && (
                            <Link to={`/programs/${f.program_id}`}
                              className="text-[10px] font-mono text-accent/80 hover:text-accent">{f.program_code}</Link>
                          )}
                          <span className="text-[10px] text-faint">{f.type?.replace(/_/g,' ')}</span>
                        </div>
                        <p className="text-xs text-ink">{f.description}</p>
                        {f.recommendation && (
                          <p className="text-[11px] text-accent flex items-center gap-1 mt-1">
                            <Zap className="w-3 h-3 shrink-0" />{f.recommendation}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
                {allFindings.length > 12 && (
                  <p className="text-xs text-muted text-center py-2">{allFindings.length - 12} more findings — open individual programs for full details.</p>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: resource health + skill gaps */}
        <div className="flex flex-col gap-6">
          {/* Resource utilization */}
          <Card title="Resource Utilization">
            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { label: 'Over', count: overloaded.length, color: 'text-status-red', bg: 'bg-status-red/10' },
                { label: 'At Risk', count: atRisk.length, color: 'text-status-amber', bg: 'bg-status-amber/10' },
                { label: 'Available', count: available.length, color: 'text-status-green', bg: 'bg-status-green/10' },
              ].map(({ label, count, color, bg }) => (
                <div key={label} className={`${bg} rounded-lg p-2.5 text-center`}>
                  <p className={`font-mono text-xl font-bold ${color}`}>{count}</p>
                  <p className="text-[10px] text-muted mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            {overloaded.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-1">Overloaded</p>
                {overloaded.slice(0,5).map(r => (
                  <Link key={r.id} to={`/resources/${r.id}`}
                    className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-canvas transition-colors group">
                    <Avatar initials={r.initials} color={r.color} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-ink truncate group-hover:text-accent">{r.name}</p>
                      <p className="text-[11px] text-muted truncate">{r.title}</p>
                    </div>
                    <span className="font-mono text-xs text-status-red font-semibold shrink-0">{r.allocation_pct}%</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Skill gaps */}
          <Card title="Org Skill Gaps">
            {skillGaps.length === 0 ? (
              <p className="text-xs text-status-green flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />No skill gaps detected.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {skillGaps.slice(0,8).map((g, i) => {
                  const gapPct = g.demand_hrs > 0 ? Math.round((g.gap_fte / (g.demand_hrs / 40)) * 100) : 0
                  const color = gapPct > 50 ? CHART_RED : gapPct > 20 ? CHART_AMBER : CHART_NEUTRAL
                  return (
                    <div key={i} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-ink">{g.skill_name}</span>
                        <span className="font-mono text-[11px]" style={{ color }}>{g.gap_fte.toFixed(1)} FTE gap</span>
                      </div>
                      <div className="h-1.5 bg-line rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(5, 100 - gapPct)}%`, background: color }} />
                      </div>
                      <p className="text-[10px] text-faint">{g.coverage_pct}% covered · {g.program_code || ''}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Quick actions */}
          <Card title="Quick Actions">
            <div className="flex flex-col gap-2">
              {[
                { label: 'View Teams page', desc: 'Team-level intelligence & health', to: '/teams' },
                { label: 'View Resources', desc: 'Individual allocation & skills', to: '/resources' },
              ].map(({ label, desc, to }) => (
                <Link key={to} to={to}
                  className="flex items-center gap-3 p-3 rounded-lg border border-line hover:border-accent/40 hover:bg-surface/50 transition-colors group">
                  <ChevronRight className="w-4 h-4 text-muted group-hover:text-accent" />
                  <div>
                    <p className="text-xs font-medium text-ink group-hover:text-accent">{label}</p>
                    <p className="text-[11px] text-muted">{desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

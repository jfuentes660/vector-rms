/*
 * Vector RMS — Teams.jsx
 * Author: J. Fuentes
 * Created: 2026-06-15  |  Last updated: 2026-06-19  |  v5.1
 *
 * Teams page — one card per manager, allocation bar charts, team intelligence panel.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts'
import { Users, TrendingUp, AlertTriangle, CheckCircle2, MapPin, Brain } from 'lucide-react'
import TeamIntelligencePanel from '../components/TeamIntelligence.jsx'
import api from '../api.js'
import { Avatar, Card, EmptyState, LoadGauge, LoadingState } from '../components/ui.jsx'
import {
  CHART_GRID, CHART_AXIS, CHART_ACCENT, CHART_GREEN, CHART_AMBER,
  CHART_RED, CHART_TEAL, CHART_PURPLE, TOOLTIP_STYLE,
} from '../theme.js'

const ALLOC_COLORS = { green: CHART_GREEN, amber: CHART_AMBER, red: CHART_RED }

function ScoreBar({ label, value, max = 10 }) {
  const pct = (value / max) * 100
  const color = value >= 8 ? CHART_GREEN : value >= 6 ? CHART_ACCENT : CHART_AMBER
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted w-28 shrink-0 truncate">{label}</span>
      <div className="flex-1 bg-canvas border border-line rounded-full h-1.5 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="font-mono text-ink w-8 text-right">{value?.toFixed(1)}</span>
    </div>
  )
}


function GlobalTeamCard({ teams, resources, totalHeadcount, totalOver, totalAtRisk, totalAvailable, avgAlloc }) {
  const [expanded, setExpanded] = useState(true)

  // Aggregate skill coverage across all teams
  const allSkills = {}
  teams.forEach((t) => {
    t.skill_coverage.forEach((s) => {
      if (!allSkills[s.skill_id]) allSkills[s.skill_id] = { ...s, count: 0, proficiencies: [] }
      allSkills[s.skill_id].count += s.headcount
      // avg proficiency is weighted
    })
  })
  const topSkills = Object.values(allSkills).sort((a, b) => b.count - a.count).slice(0, 8)

  // Aggregate program distribution
  const allPrograms = {}
  teams.forEach((t) => {
    t.program_distribution.forEach((p) => {
      allPrograms[p.code] = (allPrograms[p.code] || 0) + p.total_pct
    })
  })
  const programDist = Object.entries(allPrograms).map(([code, total_pct]) => ({ code, total_pct: Math.round(total_pct) }))
    .sort((a, b) => b.total_pct - a.total_pct).slice(0, 6)

  // Aggregate site distribution
  const allSites = {}
  teams.forEach((t) => {
    t.site_distribution.forEach((s) => {
      allSites[s.site] = (allSites[s.site] || 0) + s.count
    })
  })
  const siteDist = Object.entries(allSites).map(([site, count]) => ({ site, count })).sort((a, b) => b.count - a.count)

  const allocColor = totalOver > 0 ? 'text-status-red' : totalAtRisk > 0 ? 'text-status-amber' : 'text-status-green'
  const siteColors = [CHART_ACCENT, CHART_GREEN, CHART_AMBER, CHART_TEAL, CHART_PURPLE]

  return (
    <div className="border-2 border-accent/30 rounded-xl overflow-hidden bg-surface">
      {/* Global header */}
      <button onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-start gap-4 p-5 hover:bg-white/3 transition-colors text-left">
        <div className="w-12 h-12 rounded-full bg-accent/20 border-2 border-accent flex items-center justify-center shrink-0">
          <Users className="w-6 h-6 text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="text-base font-semibold text-ink">Global Organization</h3>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-accent/20 text-accent">ALL TEAMS</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />{totalHeadcount} total engineers</span>
            <span className={`font-mono font-semibold ${allocColor}`}>{avgAlloc}% avg allocation</span>
            <span className="flex items-center gap-1 text-status-red"><AlertTriangle className="w-3.5 h-3.5" />{totalOver} over-allocated</span>
            <span className="flex items-center gap-1 text-status-green"><CheckCircle2 className="w-3.5 h-3.5" />{totalAvailable} available</span>
          </div>
        </div>
        {/* Summary allocation bar */}
        <div className="w-48 shrink-0 hidden md:block">
          <div className="flex justify-between text-[11px] text-muted mb-1">
            <span>Org Load</span><span className={allocColor}>{avgAlloc}%</span>
          </div>
          <LoadGauge value={Number(avgAlloc)} mode="allocation" size="sm" showValue={false} />
          <div className="flex justify-between text-[10px] text-faint mt-1">
            <span>{totalOver} over</span><span>{totalAtRisk} at risk</span><span>{totalAvailable} ok</span>
          </div>
        </div>
        <span className="text-muted text-lg mt-1">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="border-t border-line p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Team breakdown */}
          <div className="lg:col-span-1">
            <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-3">Teams ({teams.length})</p>
            <div className="flex flex-col gap-2">
              {teams.map((t) => (
                <div key={t.manager_id} className="flex items-center gap-2.5 p-2 rounded-lg bg-canvas">
                  <Avatar initials={t.manager_initials} color={t.manager_color} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-ink truncate">{t.manager_name}</p>
                    <p className="text-[11px] text-muted">{t.headcount} engineers</p>
                  </div>
                  <div className="w-20 shrink-0">
                    <LoadGauge value={t.avg_allocation_pct} mode="allocation" size="sm" showValue={false} />
                  </div>
                  <span className={`font-mono text-[11px] w-10 text-right ${
                    t.avg_allocation_pct > 100 ? 'text-status-red' : t.avg_allocation_pct > 85 ? 'text-status-amber' : 'text-status-green'
                  }`}>{t.avg_allocation_pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Org skill radar */}
          <div className="lg:col-span-1">
            <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-3">Org-Wide Skill Coverage</p>
            {topSkills.length > 2 ? (
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={topSkills.map((s) => ({ skill: s.name.length > 12 ? s.name.slice(0,11)+'…' : s.name, count: s.count, fullMark: totalHeadcount }))}>
                  <PolarGrid stroke={CHART_GRID} />
                  <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: CHART_AXIS }} />
                  <Radar name="Engineers" dataKey="count" stroke={CHART_ACCENT} fill={CHART_ACCENT} fillOpacity={0.2} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${v} engineers`]} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="Add skills to resources to see the radar." />
            )}
          </div>

          {/* Program + site distribution */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2">Program Distribution</p>
              <div className="flex flex-col gap-1.5">
                {programDist.map((p, i) => (
                  <div key={p.code} className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted w-20 shrink-0 truncate">{p.code}</span>
                    <div className="flex-1 bg-canvas border border-line rounded-full h-2 overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: `${Math.min(100, p.total_pct / totalHeadcount)}%`,
                        background: siteColors[i % siteColors.length]
                      }} />
                    </div>
                    <span className="font-mono text-[11px] text-muted w-10 text-right">{p.total_pct}%</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2">Site Distribution</p>
              <div className="flex flex-wrap gap-2">
                {siteDist.map((s, i) => (
                  <div key={s.site} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-canvas border border-line">
                    <MapPin className="w-3 h-3" style={{ color: siteColors[i % siteColors.length] }} />
                    <span className="text-[11px] text-ink">{s.site}</span>
                    <span className="font-mono text-[11px] text-muted">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Vector Intelligence — one panel per manager team */}
      <div className="border-t border-line">
        <div className="px-5 py-3">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-3.5 h-3.5 text-accent" />
            <span className="text-xs font-semibold text-ink">Team Intelligence</span>
            <span className="text-[10px] text-muted">Click a team to expand its analysis</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {teams.map(t => (
              <div key={t.manager_id} className="border border-line rounded-lg overflow-hidden bg-canvas">
                <div className="px-3 py-2 border-b border-line flex items-center gap-2">
                  <Avatar initials={t.manager_initials} color={t.manager_color} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink truncate">{t.manager_name}</p>
                    <p className="text-[10px] text-muted">{t.headcount} engineers</p>
                  </div>
                </div>
                <TeamIntelligencePanel managerId={t.manager_id} managerName={t.manager_name} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function TeamCard({ team, expanded, onToggle }) {
  const alloc = team.avg_allocation_pct
  const allocColor = alloc > 100 ? 'text-status-red' : alloc > 85 ? 'text-status-amber' : 'text-status-green'

  const radarData = team.skill_coverage.slice(0, 8).map((s) => ({
    skill: s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name,
    count: s.headcount,
    proficiency: s.avg_proficiency,
    fullMark: team.headcount,
  }))

  const siteColors = [CHART_ACCENT, CHART_GREEN, CHART_AMBER, CHART_TEAL, CHART_PURPLE]

  return (
    <div className="border border-line rounded-xl overflow-hidden bg-surface">
      {/* Team header */}
      <button onClick={onToggle}
        className="w-full flex items-start gap-4 p-5 hover:bg-white/3 transition-colors text-left">
        <Avatar initials={team.manager_initials} color={team.manager_color} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="text-base font-semibold text-ink">{team.manager_name}</h3>
            <span className="text-xs text-muted">{team.manager_title}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />{team.headcount} engineers</span>
            <span className={`font-mono font-semibold ${allocColor}`}>{alloc}% avg allocation</span>
            {team.over_allocated_count > 0 && (
              <span className="flex items-center gap-1 text-status-red">
                <AlertTriangle className="w-3.5 h-3.5" />{team.over_allocated_count} over-allocated
              </span>
            )}
            {team.available_count > 0 && (
              <span className="flex items-center gap-1 text-status-green">
                <CheckCircle2 className="w-3.5 h-3.5" />{team.available_count} available
              </span>
            )}
          </div>
        </div>
        {/* Mini allocation bar */}
        <div className="w-48 shrink-0 hidden md:block">
          <div className="flex justify-between text-[11px] text-muted mb-1">
            <span>Team Load</span>
            <span className={allocColor}>{alloc}%</span>
          </div>
          <LoadGauge value={alloc} mode="allocation" size="sm" showValue={false} />
          <div className="flex justify-between text-[10px] text-faint mt-1">
            <span>{team.over_allocated_count} over</span>
            <span>{team.at_risk_count} at risk</span>
            <span>{team.available_count} ok</span>
          </div>
        </div>
        <span className="text-muted text-lg mt-1">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="border-t border-line p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Member list */}
          <div className="lg:col-span-1">
            <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-3">Members</p>
            <div className="flex flex-col gap-2">
              {team.members.map((m) => (
                <Link key={m.resource_id} to={`/resources/${m.resource_id}`}
                  className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-canvas transition-colors group">
                  <Avatar initials={m.initials} color={m.color} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-ink truncate group-hover:text-accent">{m.name}</p>
                    <p className="text-[11px] text-muted truncate">{m.title}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 hidden sm:block">
                      <LoadGauge value={m.allocation_pct} mode="allocation" size="sm" showValue={false} />
                    </div>
                    <span className={`font-mono text-[11px] w-10 text-right ${
                      m.allocation_pct > 100 ? 'text-status-red' : m.allocation_pct > 85 ? 'text-status-amber' : 'text-status-green'
                    }`}>{m.allocation_pct}%</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Skill radar */}
          <div className="lg:col-span-1">
            <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-3">
              Skill Coverage (top {radarData.length})
            </p>
            {radarData.length > 2 ? (
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke={CHART_GRID} />
                  <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: CHART_AXIS }} />
                  <Radar name="Headcount" dataKey="count" stroke={CHART_ACCENT} fill={CHART_ACCENT} fillOpacity={0.2} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [`${v}`, n === 'count' ? 'Engineers' : n]} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState message="Add skills to team members to see the radar." />
            )}
          </div>

          {/* Program + site distribution */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2">Program Distribution</p>
              {team.program_distribution.length === 0
                ? <p className="text-xs text-muted">No active program assignments.</p>
                : (
                  <div className="flex flex-col gap-1.5">
                    {team.program_distribution.map((p, i) => (
                      <div key={p.code} className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-muted w-20 shrink-0 truncate">{p.code}</span>
                        <div className="flex-1 bg-canvas border border-line rounded-full h-2 overflow-hidden">
                          <div className="h-full rounded-full" style={{
                            width: `${Math.min(100, p.total_pct / team.headcount)}%`,
                            background: siteColors[i % siteColors.length]
                          }} />
                        </div>
                        <span className="font-mono text-[11px] text-muted w-10 text-right">{p.total_pct.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                )
              }
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2">Site Distribution</p>
              <div className="flex flex-wrap gap-2">
                {team.site_distribution.map((s, i) => (
                  <div key={s.site} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-canvas border border-line">
                    <MapPin className="w-3 h-3" style={{ color: siteColors[i % siteColors.length] }} />
                    <span className="text-[11px] text-ink">{s.site}</span>
                    <span className="font-mono text-[11px] text-muted">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Top skills list */}
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2">Top Skills by Depth</p>
              <div className="flex flex-col gap-1.5">
                {team.skill_coverage.slice(0, 5).map((s) => (
                  <ScoreBar key={s.skill_id} label={s.name} value={s.avg_proficiency} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <TeamIntelligencePanel managerId={team.manager_id} managerName={team.manager_name} />
    </div>
  )
}

export default function Teams() {
  const [teams, setTeams] = useState(null)
  const [expandedIds, setExpandedIds] = useState(new Set())

  useEffect(() => {
    api.get('/teams').then((r) => {
      setTeams(r.data)
      // Auto-expand first team
      if (r.data.length > 0) setExpandedIds(new Set([r.data[0].manager_id]))
    })
  }, [])

  if (!teams) return <LoadingState message="Loading teams…" />
  if (teams.length === 0) return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-ink">Teams</h1>
      <EmptyState message="No teams found. Add manager assignments to resources to auto-generate teams." />
    </div>
  )

  // Org-wide summary
  const totalHeadcount = teams.reduce((s, t) => s + t.headcount, 0)
  const totalOver = teams.reduce((s, t) => s + t.over_allocated_count, 0)
  const totalAtRisk = teams.reduce((s, t) => s + t.at_risk_count, 0)
  const totalAvailable = teams.reduce((s, t) => s + t.available_count, 0)
  const avgAlloc = teams.length
    ? (teams.reduce((s, t) => s + t.avg_allocation_pct * t.headcount, 0) / totalHeadcount).toFixed(1)
    : 0

  // Allocation distribution bar chart data
  const teamAllocData = teams.map((t) => ({
    name: t.manager_name.split(' ')[1] || t.manager_name,
    alloc: t.avg_allocation_pct,
    headcount: t.headcount,
  }))

  function toggleTeam(id) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">Teams</h1>
          <p className="text-sm text-muted mt-1">Auto-generated from reporting structure. {teams.length} teams, {totalHeadcount} engineers total.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setExpandedIds(new Set(teams.map((t) => t.manager_id)))}
            className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-md border border-line">Expand all</button>
          <button onClick={() => setExpandedIds(new Set())}
            className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-md border border-line">Collapse all</button>
        </div>
      </div>

      {/* Org-wide KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total Engineers', val: totalHeadcount, icon: Users, color: '' },
          { label: 'Avg Team Load', val: `${avgAlloc}%`, icon: TrendingUp, color: Number(avgAlloc) > 100 ? 'text-status-red' : Number(avgAlloc) > 85 ? 'text-status-amber' : 'text-status-green' },
          { label: 'Over-Allocated', val: totalOver, icon: AlertTriangle, color: 'text-status-red' },
          { label: 'At Risk', val: totalAtRisk, icon: TrendingUp, color: 'text-status-amber' },
          { label: 'Available', val: totalAvailable, icon: CheckCircle2, color: 'text-status-green' },
        ].map((k) => (
          <div key={k.label} className="bg-surface border border-line rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{k.label}</p>
            <p className={`font-mono text-2xl font-semibold mt-1 ${k.color || 'text-ink'}`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Team allocation chart */}
      <Card title="Team Average Allocation">
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={teamAllocData} margin={{ left: -8, right: 8, top: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_AXIS }} axisLine={false} tickLine={false} unit="%" domain={[0, 120]} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n, p) => [`${v}% avg (${p.payload.headcount} engineers)`, 'Allocation']} />
            <Bar dataKey="alloc" radius={[4, 4, 0, 0]} barSize={32}>
              {teamAllocData.map((d, i) => (
                <Cell key={i} fill={d.alloc > 100 ? `${CHART_RED}50` : d.alloc > 85 ? `${CHART_AMBER}50` : `${CHART_GREEN}50`}
                  stroke={d.alloc > 100 ? CHART_RED : d.alloc > 85 ? CHART_AMBER : CHART_GREEN} strokeWidth={1} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Global team summary — always first */}
      <GlobalTeamCard
        teams={teams}
        resources={[]}
        totalHeadcount={totalHeadcount}
        totalOver={totalOver}
        totalAtRisk={totalAtRisk}
        totalAvailable={totalAvailable}
        avgAlloc={avgAlloc}
      />

      {/* Individual team cards */}
      <div className="flex flex-col gap-4">
        {teams.map((team) => (
          <TeamCard key={team.manager_id} team={team}
            expanded={expandedIds.has(team.manager_id)}
            onToggle={() => toggleTeam(team.manager_id)} />
        ))}
      </div>
    </div>
  )
}

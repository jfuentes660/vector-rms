/*
 * Vector RMS — WorkforceIntelligencePanel.jsx
 * Author: J. Fuentes
 * Created: 2026-06-19  |  Last updated: 2026-06-19  |  v5.1
 *
 * Right-side drawer for org-level workforce intelligence on the Resources list page.
 */

import { useState, useEffect } from 'react'
import {
  X, Brain, RefreshCw, ChevronDown, ChevronRight,
  Download, Zap, CheckCircle2, Circle,
  TrendingUp, Building2,
} from 'lucide-react'
import api from '../api.js'
import { CHART_RED, CHART_AMBER, CHART_GREEN, CHART_NEUTRAL } from '../theme.js'

const SEV_COLOR = { Critical: CHART_RED, High: CHART_AMBER, Medium: '#8B8BF8', Low: CHART_NEUTRAL }
const SEV_BG    = {
  Critical: 'bg-status-red/10 border-status-red/25',
  High:     'bg-status-amber/10 border-status-amber/25',
  Medium:   'bg-accent/8 border-accent/20',
  Low:      'bg-line border-line',
}

function ScoreRing({ score }) {
  const color = score >= 75 ? CHART_GREEN : score >= 50 ? CHART_AMBER : CHART_RED
  const r = 28, stroke = 5, cx = r + stroke, dim = cx * 2
  const circ = 2 * Math.PI * r
  return (
    <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
      <svg width={dim} height={dim} className="-rotate-90">
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${circ * score / 100} ${circ}`} strokeLinecap="round" />
      </svg>
      <span className="absolute font-mono font-bold text-lg" style={{ color }}>{Math.round(score)}</span>
    </div>
  )
}

function StatPill({ label, value, color = 'text-ink' }) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[48px]">
      <span className={`font-mono text-base font-bold ${color}`}>{value}</span>
      <span className="text-[10px] text-muted text-center leading-tight">{label}</span>
    </div>
  )
}

function FindingCard({ finding }) {
  const [open, setOpen] = useState(finding.severity === 'Critical' || finding.severity === 'High')
  const color = SEV_COLOR[finding.severity] || CHART_NEUTRAL
  const bg    = SEV_BG[finding.severity] || SEV_BG.Low

  return (
    <div className={`border rounded-lg overflow-hidden ${bg}`}>
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-start gap-2 px-3 py-2 text-left">
        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: color }} />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium text-ink">
            {finding.type?.replace(/_/g, ' ')}
          </p>
          <p className="text-[10px] text-muted line-clamp-2">{finding.description}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[9px] font-semibold uppercase" style={{ color }}>{finding.severity}</span>
          {open ? <ChevronDown className="w-3 h-3 text-muted" /> : <ChevronRight className="w-3 h-3 text-muted" />}
        </div>
      </button>
      {open && (
        <div className="px-3 pb-2 border-t border-white/5 space-y-1.5">
          {finding.recommendation && (
            <p className="text-[10px] text-accent mt-1.5 flex items-start gap-1">
              <Zap className="w-3 h-3 shrink-0 mt-0.5" />{finding.recommendation}
            </p>
          )}
          {/* Engineers list */}
          {finding.engineers?.length > 0 && (
            <p className="text-[10px] text-faint">{finding.engineers.join(', ')}{finding.count > finding.engineers.length ? ` +${finding.count - finding.engineers.length} more` : ''}</p>
          )}
          {/* Skills list */}
          {finding.skills?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {finding.skills.slice(0, 5).map((s, i) => (
                <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-canvas border border-line text-muted">
                  {typeof s === 'object' ? `${s.skill || s.holder} (${s.demand_fte || ''}FTE)` : s}
                </span>
              ))}
            </div>
          )}
          {/* Programs */}
          {finding.programs?.length > 0 && (
            <p className="text-[10px] text-faint">{finding.programs.join(', ')}</p>
          )}
        </div>
      )}
    </div>
  )
}

function exportWorkforce(intel) {
  const lines = [
    'Vector Intelligence — Workforce Strategy',
    `Generated: ${new Date().toLocaleDateString()}`,
    '',
    `Workforce Health: ${Math.round(intel.health_score)}/100 (${intel.health_color?.toUpperCase()})`,
    '',
    '── HEADCOUNT ──',
    `Total: ${intel.headcount?.total}  Overloaded: ${intel.headcount?.overloaded}  Available: ${intel.headcount?.available?.length ?? intel.headcount?.available}  Unassigned: ${intel.headcount?.unassigned}`,
    `By site: ${Object.entries(intel.headcount?.by_site || {}).map(([k,v]) => `${k}: ${v}`).join(', ')}`,
    '',
    '── CAPACITY ──',
    `Total: ${intel.capacity?.total_fte} FTE  Active demand: ${intel.capacity?.active_demand_fte} FTE  Utilization: ${intel.capacity?.utilization_pct}%`,
    '',
    '── PIPELINE ──',
    `${intel.programs?.pipeline} pipeline programs: ${(intel.programs?.pipeline_names || []).join(', ')}`,
    '',
    '── STAFFING STRATEGY ──',
    intel.summary_text || 'No strategy generated.',
    '',
    '── FINDINGS ──',
    ...(intel.findings || []).map(f => `[${f.severity}] ${f.description} → ${f.recommendation || ''}`),
    '',
    `Generated by Vector RMS · Model: ${intel.llm_model || 'offline'}`,
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url
  a.download = `vector-workforce-intel-${new Date().toISOString().slice(0,10)}.txt`
  a.click(); URL.revokeObjectURL(url)
}

export default function WorkforceIntelligencePanel({ onClose }) {
  const [intel, setIntel]         = useState(null)
  const [loading, setLoading]     = useState(true)
  const [generating, setGenerating] = useState(false)
  const [expandFindings, setExpandFindings] = useState({ Critical: true, High: true, Medium: false, Low: false })

  useEffect(() => {
    api.get('/workforce/intelligence')
      .then(r => setIntel(r.data))
      .finally(() => setLoading(false))
  }, [])

  async function handleGenerate() {
    setGenerating(true)
    try {
      const r = await api.post('/workforce/intelligence/generate')
      setIntel(r.data)
    } finally { setGenerating(false) }
  }

  const health   = intel?.health_score ?? 0
  const hc       = intel?.headcount ?? {}
  const cap      = intel?.capacity ?? {}
  const prog     = intel?.programs ?? {}
  const findings = intel?.findings ?? []
  const bySeV    = {
    Critical: findings.filter(f => f.severity === 'Critical'),
    High:     findings.filter(f => f.severity === 'High'),
    Medium:   findings.filter(f => f.severity === 'Medium'),
    Low:      findings.filter(f => f.severity === 'Low'),
  }

  return (
    <div className="flex flex-col h-full bg-canvas border-l border-line overflow-hidden" style={{ width: 340 }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface shrink-0">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-accent" />
          <div>
            <span className="text-sm font-semibold text-ink">Workforce Intelligence</span>
            <p className="text-[10px] text-faint">Org-level staffing strategy</p>
          </div>
        </div>
        <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <RefreshCw className="w-5 h-5 text-muted animate-spin" />
          </div>
        ) : intel ? (
          <div className="flex flex-col gap-0">

            {/* ── Health + headcount ── */}
            <div className="px-4 py-4 border-b border-line">
              <div className="flex items-center gap-3 mb-3">
                <ScoreRing score={health} />
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted">Workforce Health</p>
                  <p className={`text-lg font-bold font-mono ${health>=75?'text-status-green':health>=50?'text-status-amber':'text-status-red'}`}>
                    {Math.round(health)}<span className="text-sm font-normal text-muted">/100</span>
                  </p>
                  <p className={`text-[11px] font-semibold uppercase tracking-wide ${health>=75?'text-status-green':health>=50?'text-status-amber':'text-status-red'}`}>
                    {health>=75?'● HEALTHY':health>=50?'● ATTENTION NEEDED':'● AT RISK'}
                  </p>
                </div>
              </div>

              {/* Headcount pills */}
              <div className="grid grid-cols-4 gap-2 mb-3">
                <StatPill label="Total" value={hc.total} />
                <StatPill label="Overloaded" value={hc.overloaded} color={hc.overloaded > 0 ? 'text-status-red' : 'text-ink'} />
                <StatPill label="Available" value={hc.available} color="text-status-green" />
                <StatPill label="Unassigned" value={hc.unassigned} color={hc.unassigned > 2 ? 'text-status-amber' : 'text-ink'} />
              </div>

              {/* Capacity bar */}
              <div className="mb-2">
                <div className="flex items-center justify-between text-[10px] text-muted mb-1">
                  <span>Capacity utilization</span>
                  <span className="font-mono font-semibold">{cap.utilization_pct}%</span>
                </div>
                <div className="h-2 bg-line rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, cap.utilization_pct)}%`,
                      background: cap.utilization_pct > 95 ? CHART_RED : cap.utilization_pct > 80 ? CHART_AMBER : CHART_GREEN
                    }} />
                </div>
                <div className="flex items-center justify-between text-[10px] text-faint mt-1">
                  <span>{cap.active_demand_fte} FTE demand</span>
                  <span>{cap.total_fte} FTE capacity</span>
                </div>
              </div>

              {/* Program counts */}
              <div className="flex items-center gap-4 pt-2 border-t border-line text-[11px]">
                <span><span className="font-mono font-semibold text-accent">{prog.active}</span> <span className="text-muted">active</span></span>
                <span><span className="font-mono font-semibold text-status-amber">{prog.pipeline}</span> <span className="text-muted">pipeline</span></span>
              </div>

              {/* By site */}
              {Object.keys(hc.by_site || {}).length > 0 && (
                <div className="pt-2 border-t border-line mt-2">
                  <p className="text-[10px] uppercase tracking-wide text-faint mb-1.5">By site</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(hc.by_site).map(([site, count]) => (
                      <span key={site} className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-surface border border-line text-muted">
                        <Building2 className="w-2.5 h-2.5" />{site}: {count}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ── Pipeline signals ── */}
            {prog.pipeline > 0 && (
              <div className="px-4 py-3 border-b border-line">
                <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-1.5 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-status-amber" />Pipeline Programs
                </p>
                <div className="flex flex-wrap gap-1">
                  {(prog.pipeline_names || []).map((name, i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-status-amber/10 border border-status-amber/25 text-status-amber">{name}</span>
                  ))}
                  {prog.pipeline > (prog.pipeline_names?.length || 0) && (
                    <span className="text-[10px] text-faint">+{prog.pipeline - (prog.pipeline_names?.length || 0)} more</span>
                  )}
                </div>
              </div>
            )}

            {/* ── Findings ── */}
            <div className="px-4 py-3 border-b border-line">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] uppercase tracking-wide text-muted font-semibold">Findings</p>
                <span className="text-[10px] text-muted">{findings.length} total</span>
              </div>
              {findings.length === 0 ? (
                <div className="flex items-center gap-2 text-[11px] text-status-green py-2">
                  <CheckCircle2 className="w-3.5 h-3.5" />No workforce issues detected
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {['Critical','High','Medium','Low'].map(sev => {
                    const items = bySeV[sev] || []
                    if (!items.length) return null
                    return (
                      <div key={sev}>
                        <button onClick={() => setExpandFindings(p => ({ ...p, [sev]: !p[sev] }))}
                          className="flex items-center gap-1.5 w-full text-left py-0.5 mb-1">
                          <span className="w-2 h-2 rounded-full" style={{ background: SEV_COLOR[sev] }} />
                          <span className="text-[11px] font-medium" style={{ color: SEV_COLOR[sev] }}>{sev}</span>
                          <span className="text-[10px] text-muted">({items.length})</span>
                          {expandFindings[sev]
                            ? <ChevronDown className="w-3 h-3 text-muted ml-auto" />
                            : <ChevronRight className="w-3 h-3 text-muted ml-auto" />}
                        </button>
                        {expandFindings[sev] && (
                          <div className="flex flex-col gap-1 mb-1">
                            {items.map((f, i) => <FindingCard key={i} finding={f} />)}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* ── Staffing Strategy ── */}
            <div className="px-4 py-3 border-b border-line">
              <p className="text-[11px] uppercase tracking-wide text-muted font-semibold mb-2 flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5 text-accent" />Staffing Strategy
              </p>
              {intel.summary_text ? (
                <div>
                  <p className="text-[11px] text-ink leading-relaxed">{intel.summary_text}</p>
                  {intel.llm_model === 'offline' && (
                    <p className="text-[10px] text-faint mt-2 flex items-center gap-1">
                      <Circle className="w-2.5 h-2.5" />Offline summary · Install Ollama for AI strategy
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] text-muted">No strategy generated yet.</p>
                  <button onClick={handleGenerate} disabled={generating}
                    className="text-xs font-medium text-accent hover:underline flex items-center gap-1 w-fit">
                    <RefreshCw className={`w-3 h-3 ${generating ? 'animate-spin' : ''}`} />Generate now
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-32">
            <p className="text-sm text-muted">Failed to load workforce data.</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-line p-3 flex flex-col gap-2">
        <button onClick={handleGenerate} disabled={generating || loading}
          className="w-full flex items-center justify-center gap-2 text-xs font-medium py-2 rounded-md bg-accent text-white hover:bg-accent/90 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Generating…' : 'Generate Strategy'}
        </button>
        {intel && (
          <button onClick={() => exportWorkforce(intel)}
            className="w-full flex items-center justify-center gap-2 text-xs text-muted py-1.5 rounded-md border border-line hover:text-ink hover:bg-surface/50">
            <Download className="w-3.5 h-3.5" />Export
          </button>
        )}
      </div>
    </div>
  )
}

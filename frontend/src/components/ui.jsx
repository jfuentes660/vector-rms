/*
 * Vector RMS — ui.jsx
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Shared UI primitives — Card, Avatar, Modal, LoadGauge, StatusPill, etc.
 */

import { X } from 'lucide-react'

/**
 * Shared UI primitives for Vector.
 *
 * LoadGauge is the signature element of the app: a horizontal capacity
 * meter with tick marks at the relevant thresholds, used wherever a
 * person's workload (or a demand's coverage) needs to be read at a
 * glance. The same component is reused across the dashboard, resource
 * cards, profiles, and program rosters.
 */

const STATUS_COLORS = {
  green: 'bg-status-green',
  amber: 'bg-status-amber',
  red: 'bg-status-red',
}

const STATUS_TEXT = {
  green: 'text-status-green',
  amber: 'text-status-amber',
  red: 'text-status-red',
}

const PILL_STYLES = {
  green: 'bg-status-green/10 text-status-green border-status-green/30',
  amber: 'bg-status-amber/10 text-status-amber border-status-amber/30',
  yellow: 'bg-status-amber/10 text-status-amber border-status-amber/30',
  red: 'bg-status-red/10 text-status-red border-status-red/30',
  blue: 'bg-accent/10 text-accent border-accent/30',
  gray: 'bg-muted/10 text-muted border-muted/30',
}

const MODE_CONFIG = {
  // Engineer / team allocation. >100% over-allocated, 85-100% at risk.
  allocation: { max: 140, ticks: [85, 100] },
  // Demand coverage. <60% badly uncovered, 60-90% partial.
  coverage: { max: 120, ticks: [60, 90] },
  // Plain progress (e.g. % complete). No status thresholds.
  progress: { max: 100, ticks: [] },
}

function statusFor(mode, value) {
  if (mode === 'coverage') {
    if (value < 60) return 'red'
    if (value < 90) return 'amber'
    return 'green'
  }
  if (mode === 'progress') return 'blue'
  if (value > 100) return 'red'
  if (value >= 85) return 'amber'
  return 'green'
}

export function LoadGauge({ value, mode = 'allocation', size = 'md', showValue = true }) {
  const { max, ticks } = MODE_CONFIG[mode]
  const status = statusFor(mode, value)
  const fillClass = status === 'blue' ? 'bg-accent' : STATUS_COLORS[status]
  const widthPct = Math.max(0, Math.min((value / max) * 100, 100))
  const height = size === 'sm' ? 'h-1.5' : 'h-2.5'

  return (
    <div className="flex items-center gap-3 w-full">
      <div className={`relative flex-1 ${height} rounded-full bg-canvas border border-line overflow-hidden`}>
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${fillClass} transition-[width] duration-700 ease-out`}
          style={{ width: `${widthPct}%` }}
        />
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute inset-y-0 w-px bg-ink/15"
            style={{ left: `${(t / max) * 100}%` }}
          />
        ))}
      </div>
      {showValue && (
        <span className={`font-mono text-xs tabular-nums w-12 text-right shrink-0 ${STATUS_TEXT[status] || 'text-ink'}`}>
          {Math.round(value)}%
        </span>
      )}
    </div>
  )
}

export function KpiCard({ label, value, sublabel, icon: Icon, tone = 'ink' }) {
  const toneClass = tone === 'ink' ? 'text-ink' : STATUS_TEXT[tone] || 'text-ink'
  return (
    <div className="bg-surface border border-line rounded-lg p-4 flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-muted font-medium">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-muted" strokeWidth={2} />}
      </div>
      <span className={`font-mono text-2xl font-semibold ${toneClass}`}>{value}</span>
      {sublabel && <span className="text-xs text-muted">{sublabel}</span>}
    </div>
  )
}

export function StatusPill({ status, children }) {
  const style = PILL_STYLES[status] || PILL_STYLES.gray
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${style} whitespace-nowrap`}>
      {children}
    </span>
  )
}

export function SkillBadge({ name, proficiency, category }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-line bg-canvas text-xs text-ink"
      title={category}
    >
      <span>{name}</span>
      {proficiency != null && (
        <span className="flex gap-0.5 items-end">
          {[1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className={`w-1 rounded-sm ${i <= proficiency ? 'bg-accent' : 'bg-line'}`}
              style={{ height: `${4 + i * 1.5}px` }}
            />
          ))}
        </span>
      )}
    </span>
  )
}

export function Avatar({ initials, color, size = 'md' }) {
  const sizeClass = size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-9 h-9 text-xs'
  return (
    <div
      className={`flex items-center justify-center rounded-full font-mono font-semibold text-white shrink-0 ${sizeClass}`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </div>
  )
}

export function Card({ title, action, children, className = '' }) {
  return (
    <div className={`bg-surface border border-line rounded-lg ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  )
}

export function EmptyState({ message }) {
  return <p className="text-sm text-muted py-6 text-center">{message}</p>
}

export function LoadingState({ message = 'Loading\u2026' }) {
  return <p className="text-sm text-muted py-6 text-center">{message}</p>
}

export function Modal({ title, onClose, children, footer, maxWidth = 'max-w-2xl' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className={`bg-surface border border-line rounded-lg shadow-lg w-full ${maxWidth} max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-line">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1 text-xs text-muted ${className}`}>
      {label}
      {children}
    </label>
  )
}

export const inputClass =
  'rounded-md border border-line bg-surface px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent'

/*
 * Vector RMS — theme.js
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Chart color tokens. These exist because Recharts SVG props and inline
 * styles can't use Tailwind classes directly — so we keep a parallel
 * set of raw hex/rgba values that match the tailwind.config.js `colors`
 * block. If you change one, change the other.
 */

export const CHART_GRID   = 'rgba(255, 255, 255, 0.07)'
export const CHART_AXIS   = '#9A9AA2'
export const CHART_HOVER  = 'rgba(255, 255, 255, 0.04)'

export const CHART_INK         = '#F2F2F4'
export const CHART_ACCENT      = '#3FA0D6'
export const CHART_ACCENT_GOLD = '#E0A23E'
export const CHART_GREEN       = '#27C28A'
export const CHART_AMBER       = '#E0A23E'
export const CHART_RED         = '#E2584A'

// extra categorical hues for charts with more series than status colors
// (e.g. one slice per program on the dashboard pie)
export const CHART_PURPLE  = '#9D7BD8'
export const CHART_TEAL    = '#5FCBC3'
export const CHART_NEUTRAL = '#3A3A42'

export const TOOLTIP_STYLE = {
  fontSize: 12,
  borderRadius: 8,
  background: '#232328',
  border: '1px solid rgba(255, 255, 255, 0.07)',
  color: CHART_INK,
}

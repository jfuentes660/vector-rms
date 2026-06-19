/*
 * Vector RMS — format.js
 * Author: J. Fuentes
 * Created: 2026-06-14  |  Last updated: 2026-06-19  |  v5.1
 *
 * Shared formatting helpers used all over the place.
 */

// $1.2M / $450K / $23 — keeps big numbers readable on tight cards
export function formatCurrency(value) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000)     return `$${(value / 1_000).toFixed(0)}K`
  return `$${value}`
}

export const HEALTH_LABEL = { green: 'On Track', yellow: 'Watch', red: 'At Risk' }

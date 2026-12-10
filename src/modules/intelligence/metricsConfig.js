import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { humanize } from '@/lib/utils'

/**
 * Additional configurable sport metrics alongside PERFORMANCE_METRICS in contracts.js.
 * Used when logging or inspecting sport-specific match and training KPIs.
 */
export const CONFIGURABLE_METRICS = Object.freeze({
  goals: { label: 'Goals', unit: 'goals', better: 'higher', sport: 'football' },
  assists: { label: 'Assists', unit: 'assists', better: 'higher', sport: 'football' },
  matches: { label: 'Matches played', unit: 'matches', better: 'higher', sport: 'football' },
  runs: { label: 'Runs scored', unit: 'runs', better: 'higher', sport: 'cricket' },
  wickets: { label: 'Wickets taken', unit: 'wickets', better: 'higher', sport: 'cricket' },
  batting_average: { label: 'Batting average', unit: 'avg', better: 'higher', sport: 'cricket' },
  match_wins: { label: 'Match wins', unit: 'wins', better: 'higher', sport: 'badminton' },
  smash_accuracy: { label: 'Smash accuracy', unit: '%', better: 'higher', sport: 'badminton' },
})

/**
 * Build a unified metric catalog combining shared contract metrics,
 * configurable sport presets, and any custom metrics present in records.
 */
export function buildMetricCatalog(records = []) {
  const catalog = { ...PERFORMANCE_METRICS, ...CONFIGURABLE_METRICS }
  for (const r of records) {
    if (!r.metric || catalog[r.metric]) continue
    catalog[r.metric] = {
      label: humanize(r.metric),
      unit: r.unit || '',
      better: r.unit === 's' ? 'lower' : 'higher',
      sport: null,
    }
  }
  return catalog
}

/**
 * Resolve metric definition safely even for custom keys.
 */
export function getMetricDef(catalog, metricKey, fallbackUnit = '') {
  if (catalog[metricKey]) return catalog[metricKey]
  return {
    label: humanize(metricKey || 'metric'),
    unit: fallbackUnit,
    better: fallbackUnit === 's' ? 'lower' : 'higher',
    sport: null,
  }
}

/**
 * Compute personal best value and record from a list of records for one metric.
 */
export function computeBestRecord(records, better = 'higher') {
  if (!records.length) return null
  return records.reduce((best, r) => {
    const val = Number(r.value)
    if (Number.isNaN(val)) return best
    if (!best) return r
    const bestVal = Number(best.value)
    const isBetter = better === 'lower' ? val < bestVal : val > bestVal
    return isBetter ? r : best
  }, null)
}

/**
 * Compute directional improvement percentage between an earlier value and a newer value.
 * Returns null if either value is missing or baseline is 0.
 */
export function computeImprovementPct(beforeVal, afterVal, better = 'higher') {
  if (beforeVal == null || afterVal == null) return null
  const a = Number(beforeVal)
  const b = Number(afterVal)
  if (Number.isNaN(a) || Number.isNaN(b) || a === 0) return null
  const rawPct = ((b - a) / Math.abs(a)) * 100
  return Math.round((better === 'lower' ? -rawPct : rawPct) * 10) / 10
}

/**
 * Format a numeric value together with its unit cleanly.
 */
export function formatMetricValue(value, unit = '') {
  if (value == null || Number.isNaN(Number(value))) return '—'
  const num = Math.round(Number(value) * 100) / 100
  if (!unit) return String(num)
  if (unit === '%' || unit === 's') return `${num}${unit}`
  return `${num} ${unit}`
}

/**
 * Filter records falling inside a [startDateStr, endDateStr] inclusive YYYY-MM-DD range.
 */
export function filterByDateRange(records, startDate, endDate) {
  return records.filter((r) => {
    const day = r.recorded_at?.slice(0, 10)
    if (!day) return false
    if (startDate && day < startDate) return false
    if (endDate && day > endDate) return false
    return true
  })
}

export function dateOffsetStr(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

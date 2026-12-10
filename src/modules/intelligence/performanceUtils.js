/**
 * Pure performance analytics (no React, no network). Relative imports so Node can test it.
 */
import { PERFORMANCE_METRICS } from '../../lib/contracts.js'
import { DAY, isAttended, weekStart } from './insightUtils.js'

const direction = (metric) => (PERFORMANCE_METRICS[metric]?.better === 'lower' ? -1 : 1)

export const round = (n, d = 2) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d)

/** Percentage change from `from` to `to`, signed so that positive always means "improved". */
export function improvement(metric, from, to) {
  if (from == null || to == null) return null
  if (from === 0) return null
  return ((to - from) / Math.abs(from)) * 100 * direction(metric)
}

/** First, latest, personal best and change for one metric. `records` need not be sorted. */
export function metricSummary(metric, records) {
  const rows = records.filter((r) => r.metric === metric).sort((a, b) => (a.recorded_at > b.recorded_at ? 1 : -1))
  if (!rows.length) return null
  const values = rows.map((r) => Number(r.value))
  const pb = direction(metric) === -1 ? Math.min(...values) : Math.max(...values)
  const first = values[0]
  const latest = values[values.length - 1]
  return { metric, tests: rows.length, first, latest, pb, change: improvement(metric, first, latest), latestAt: rows[rows.length - 1].recorded_at, isLatestPb: latest === pb }
}

/** Distinct metrics present in the records, in catalog order. */
export function metricsPresent(records) {
  const present = new Set(records.map((r) => r.metric))
  return Object.keys(PERFORMANCE_METRICS).filter((m) => present.has(m))
}

/** Mean of a metric within [from, to). Returns null when there are no values (missing data is never zero). */
export function periodMean(records, metric, from, to) {
  const values = records
    .filter((r) => r.metric === metric && new Date(r.recorded_at).getTime() >= from && new Date(r.recorded_at).getTime() < to)
    .map((r) => Number(r.value))
    .filter((v) => Number.isFinite(v))
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null
}

/**
 * Compare two periods metric by metric.
 * status: 'ok' | 'missing_a' | 'missing_b' | 'missing_both' | 'zero_baseline' (period A average is 0, so a % is meaningless)
 * `change` is signed so positive = improved (accounts for lower-is-better metrics such as sprint times).
 */
export function comparePeriods({ records, a, b }) {
  return metricsPresent(records).map((metric) => {
    const def = PERFORMANCE_METRICS[metric]
    const meanA = periodMean(records, metric, a.from, a.to)
    const meanB = periodMean(records, metric, b.from, b.to)
    let status = 'ok'
    if (meanA == null && meanB == null) status = 'missing_both'
    else if (meanA == null) status = 'missing_a'
    else if (meanB == null) status = 'missing_b'
    else if (meanA === 0) status = 'zero_baseline'
    return { id: metric, metric, label: def.label, unit: def.unit, better: def.better, a: meanA, b: meanB, change: status === 'ok' ? improvement(metric, meanA, meanB) : null, status }
  })
}

/** Preset period pairs ending now: current window vs the window just before it. */
export function presetPeriods(days, now = new Date()) {
  const end = now.getTime() + DAY // include today
  const mid = end - days * DAY
  return { a: { from: mid - days * DAY, to: mid }, b: { from: mid, to: end } }
}

/** Training consistency: per week attended vs recorded sessions for one athlete, oldest to newest. */
export function weeklyConsistency({ attendance, sessions, weeks = 8 }) {
  const start = Object.fromEntries(sessions.map((s) => [s.id, s.start_time]))
  const buckets = {}
  for (const a of attendance) {
    const at = start[a.session_id]
    if (!at) continue
    const b = (buckets[weekStart(at)] ||= { attended: 0, total: 0 })
    b.total += 1
    if (isAttended(a.status)) b.attended += 1
  }
  const rows = Object.entries(buckets)
    .map(([ts, b]) => ({ ts: Number(ts), attended: b.attended, missed: b.total - b.attended, total: b.total }))
    .sort((a, b) => a.ts - b.ts)
    .slice(-weeks)
  const attended = rows.reduce((s, r) => s + r.attended, 0)
  const total = rows.reduce((s, r) => s + r.total, 0)
  return { weeks: rows, attended, total, rate: total ? attended / total : null }
}

export const SKILL_LEVELS_ORDER = ['beginner', 'intermediate', 'advanced', 'elite']

/** Coach feedback = performance records that carry a note, newest first. */
export const coachFeedback = (records) =>
  records.filter((r) => r.notes && r.notes.trim()).sort((a, b) => (a.recorded_at < b.recorded_at ? 1 : -1))

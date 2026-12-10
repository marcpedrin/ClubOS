import { PERFORMANCE_METRICS, SPORTS } from '@/lib/contracts'

const META_STORAGE_PREFIX = 'clubos:people:meta:'

/**
 * Format a short pass code matching Operations' QrCheckInModal convention (MEM-XXXX / ATH-XXXX).
 * @param {'MEM'|'ATH'} prefix
 * @param {string} id
 * @returns {string}
 */
export function formatPassCode(prefix, id) {
  if (!id) return ''
  const tail = String(id).replace(/-/g, '').slice(-4).toUpperCase()
  return `${prefix}-${tail}`
}

/**
 * Build the QR payload encoded on an athlete's Digital Sports ID.
 * Compatible with Operations' resolveAthleteFromCheckInCode().
 * @param {object} athlete
 * @param {object|null} membership
 * @returns {string}
 */
export function buildSportsIdPayload(athlete, membership) {
  if (membership?.id) return `CLUBOS:MEM:${membership.id}`
  if (athlete?.id) return `CLUBOS:ATH:${athlete.id}`
  return ''
}

/**
 * Return configured sports for the active club, falling back to all shared SPORTS.
 * @param {object|null} club
 */
export function getClubSports(club) {
  const slugs = Array.isArray(club?.sports) && club.sports.length ? club.sports : null
  if (!slugs) return SPORTS
  const bySlug = Object.fromEntries(SPORTS.map((s) => [s.slug, s]))
  const matched = slugs.map((slug) => bySlug[slug]).filter(Boolean)
  return matched.length ? matched : SPORTS
}

/**
 * Compute attendance totals and attendance rate (present + late over total recorded sessions).
 * @param {object[]} attendanceRows
 * @returns {Record<string, { total: number, present: number, late: number, absent: number, excused: number, rate: number|null }>}
 */
export function computeAttendanceByAthlete(attendanceRows = []) {
  const map = {}
  for (const row of attendanceRows) {
    if (!row.athlete_id) continue
    const entry = (map[row.athlete_id] ||= { total: 0, present: 0, late: 0, absent: 0, excused: 0, rate: null })
    entry.total += 1
    if (row.status === 'present') entry.present += 1
    else if (row.status === 'late') entry.late += 1
    else if (row.status === 'absent') entry.absent += 1
    else if (row.status === 'excused') entry.excused += 1
  }
  for (const entry of Object.values(map)) {
    entry.rate = entry.total > 0 ? (entry.present + entry.late) / entry.total : null
  }
  return map
}

/**
 * Compute personal bests, latest measurement, and trend series per metric for one athlete.
 * Uses PERFORMANCE_METRICS (`better: 'lower' | 'higher'`).
 * @param {object[]} records
 */
export function summarizeAthletePerformance(records = []) {
  const byMetric = {}
  const sorted = [...records].sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
  for (const rec of sorted) {
    if (!rec.metric) continue
    ;(byMetric[rec.metric] ||= []).push(rec)
  }

  return Object.entries(byMetric).map(([metricKey, rows]) => {
    const meta = PERFORMANCE_METRICS[metricKey] || { label: metricKey, unit: rows[0]?.unit || '', better: 'higher' }
    const values = rows.map((r) => Number(r.value)).filter((n) => !Number.isNaN(n))
    const latest = rows[rows.length - 1]
    const first = rows[0]
    const best =
      meta.better === 'lower'
        ? Math.min(...values)
        : Math.max(...values)
    const latestVal = Number(latest?.value)
    const firstVal = Number(first?.value)
    const delta = !Number.isNaN(latestVal) && !Number.isNaN(firstVal) ? latestVal - firstVal : 0
    const improved = meta.better === 'lower' ? delta < 0 : delta > 0

    return {
      metric: metricKey,
      label: meta.label,
      unit: meta.unit || latest?.unit || '',
      better: meta.better,
      latestValue: latestVal,
      latestAt: latest?.recorded_at,
      bestValue: best,
      delta,
      improved,
      count: rows.length,
      rows,
    }
  })
}

/**
 * Return the most relevant membership record per athlete (active/latest end_date first).
 * @param {object[]} memberships
 * @returns {Record<string, object>}
 */
export function indexLatestMembershipByAthlete(memberships = []) {
  const priority = { active: 4, pending: 3, suspended: 2, expired: 1 }
  const map = {}
  for (const m of memberships) {
    const current = map[m.athlete_id]
    if (!current) {
      map[m.athlete_id] = m
      continue
    }
    const pNew = priority[m.status] || 0
    const pCur = priority[current.status] || 0
    if (pNew > pCur || (pNew === pCur && String(m.end_date || '') > String(current.end_date || ''))) {
      map[m.athlete_id] = m
    }
  }
  return map
}

/**
 * Return the latest membership transaction keyed by membership_id and by athlete_id.
 * @param {object[]} transactions
 */
export function indexLatestMembershipTransactions(transactions = []) {
  const byMembership = {}
  const byAthlete = {}
  const sorted = [...transactions]
    .filter((t) => t.category === 'membership' || t.membership_id)
    .sort((a, b) => new Date(b.occurred_at || b.created_at) - new Date(a.occurred_at || a.created_at))

  for (const tx of sorted) {
    if (tx.membership_id && !byMembership[tx.membership_id]) byMembership[tx.membership_id] = tx
    if (tx.athlete_id && !byAthlete[tx.athlete_id]) byAthlete[tx.athlete_id] = tx
  }
  return { byMembership, byAthlete }
}

/**
 * Calculate days remaining until a YYYY-MM-DD end_date (negative if already expired).
 * @param {string|null} endDate
 * @returns {number|null}
 */
export function daysUntilDate(endDate) {
  if (!endDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(`${String(endDate).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/** Format a YYYY-MM-DD string offset by `months` from `baseDate`. */
export function addMonthsToDateString(baseDate, months = 1) {
  const d = baseDate ? new Date(`${String(baseDate).slice(0, 10)}T00:00:00`) : new Date()
  if (Number.isNaN(d.getTime())) return todayDateString()
  d.setMonth(d.getMonth() + months)
  return toDateInputValue(d)
}

export function toDateInputValue(value) {
  if (!value) return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayDateString() {
  return toDateInputValue(new Date())
}

export function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null
  const dob = new Date(`${String(dateOfBirth).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(dob.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const m = today.getMonth() - dob.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1
  return age >= 0 ? age : null
}

/**
 * Standard membership plan presets matching demo pricing conventions.
 */
export const MEMBERSHIP_PLANS = Object.freeze([
  { plan: 'Senior Monthly', price: 55, months: 1 },
  { plan: 'Performance Monthly', price: 85, months: 1 },
  { plan: 'Junior Monthly', price: 38, months: 1 },
  { plan: 'Mini Monthly', price: 25, months: 1 },
  { plan: 'Annual Club Pass', price: 540, months: 12 },
])

/**
 * Module-local browser persistence for extended profile fields not yet in shared DB SCHEMA
 * (phone, emergency_contact, position, coach_feedback, coach experience).
 * Keeps Supabase writes strictly compliant with SCHEMA.
 */
export function readPeopleMeta(clubId) {
  if (!clubId || typeof window === 'undefined') return { athletes: {}, coaches: {} }
  try {
    const raw = window.localStorage.getItem(`${META_STORAGE_PREFIX}${clubId}`)
    if (!raw) return { athletes: {}, coaches: {} }
    const parsed = JSON.parse(raw)
    return {
      athletes: parsed?.athletes || {},
      coaches: parsed?.coaches || {},
    }
  } catch {
    return { athletes: {}, coaches: {} }
  }
}

export function saveAthleteMeta(clubId, athleteId, patch) {
  if (!clubId || !athleteId || typeof window === 'undefined') return
  const current = readPeopleMeta(clubId)
  const next = {
    ...current,
    athletes: {
      ...current.athletes,
      [athleteId]: { ...(current.athletes[athleteId] || {}), ...patch },
    },
  }
  try {
    window.localStorage.setItem(`${META_STORAGE_PREFIX}${clubId}`, JSON.stringify(next))
  } catch {
    // Ignore storage quota errors
  }
  return next
}

export function saveCoachMeta(clubId, coachId, patch) {
  if (!clubId || !coachId || typeof window === 'undefined') return
  const current = readPeopleMeta(clubId)
  const next = {
    ...current,
    coaches: {
      ...current.coaches,
      [coachId]: { ...(current.coaches[coachId] || {}), ...patch },
    },
  }
  try {
    window.localStorage.setItem(`${META_STORAGE_PREFIX}${clubId}`, JSON.stringify(next))
  } catch {
    // Ignore storage quota errors
  }
  return next
}

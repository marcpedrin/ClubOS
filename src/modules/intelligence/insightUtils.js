/**
 * Pure analytics over shared club data (no React, no network). Used by Club Intelligence
 * and by the club assistant, so both always agree. Relative imports so Node can test it.
 *
 * Every function takes plain arrays of rows exactly as returned by the data hooks.
 */
import { PERFORMANCE_METRICS } from '../../lib/contracts.js'

export const DAY = 86400000
const ATTENDED = new Set(['present', 'late'])
export const isAttended = (status) => ATTENDED.has(status)

/** Monday 00:00 (local) of the week containing `value`, as a timestamp. */
export function weekStart(value) {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

export const monthBounds = (now = new Date()) => ({
  from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
  to: new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime(),
})

const rate = (attended, total) => (total ? attended / total : null)

/** Attendance totals per athlete: { [athleteId]: { attended, total, last } } and overall rate. */
export function attendanceByAthlete({ attendance, sessions }) {
  const start = Object.fromEntries(sessions.map((s) => [s.id, s.start_time]))
  const perAthlete = {}
  let attended = 0
  for (const a of attendance) {
    const row = (perAthlete[a.athlete_id] ||= { attended: 0, total: 0, last: null })
    row.total += 1
    if (isAttended(a.status)) {
      row.attended += 1
      attended += 1
      const at = start[a.session_id]
      if (at && (!row.last || at > row.last)) row.last = at
    }
  }
  return { perAthlete, overall: rate(attended, attendance.length), recorded: attendance.length }
}

/** Active members attending less than `threshold` of their recorded sessions. */
export function atRiskAthletes({ athletes, perAthlete, threshold = 0.7, minSessions = 3 }) {
  return athletes
    .filter((a) => a.membership_status === 'active' && perAthlete[a.id]?.total >= minSessions)
    .map((a) => ({ id: a.id, athlete: a, ...perAthlete[a.id], rate: perAthlete[a.id].attended / perAthlete[a.id].total }))
    .filter((x) => x.rate < threshold)
    .sort((a, b) => a.rate - b.rate)
}

/** Weekly club-wide attendance rate, oldest to newest (last `weeks` weeks that have data). */
export function weeklyAttendance({ attendance, sessions, weeks = 6 }) {
  const start = Object.fromEntries(sessions.map((s) => [s.id, s.start_time]))
  const buckets = {}
  for (const a of attendance) {
    const at = start[a.session_id]
    if (!at) continue
    const b = (buckets[weekStart(at)] ||= { attended: 0, total: 0 })
    b.total += 1
    if (isAttended(a.status)) b.attended += 1
  }
  return Object.entries(buckets)
    .map(([ts, b]) => ({ ts: Number(ts), rate: Math.round((b.attended / b.total) * 100), total: b.total }))
    .sort((a, b) => a.ts - b.ts)
    .slice(-weeks)
}

/** Attendance rate per team: [{ teamId, rate, total }], best first. Teams with fewer than `min` rows are skipped. */
export function attendanceByTeam({ attendance, athletesById, min = 5 }) {
  const per = {}
  for (const a of attendance) {
    const teamId = athletesById[a.athlete_id]?.team_id
    if (!teamId) continue
    const t = (per[teamId] ||= { attended: 0, total: 0 })
    t.total += 1
    if (isAttended(a.status)) t.attended += 1
  }
  return Object.entries(per)
    .filter(([, t]) => t.total >= min)
    .map(([teamId, t]) => ({ teamId, rate: Math.round((t.attended / t.total) * 100), total: t.total }))
    .sort((a, b) => b.rate - a.rate)
}

/** Attendance rate per sport for sessions starting in [from, to). Best first. */
export function attendanceBySport({ attendance, sessions, athletesById, from = -Infinity, to = Infinity, min = 5 }) {
  const start = Object.fromEntries(sessions.map((s) => [s.id, new Date(s.start_time).getTime()]))
  const per = {}
  for (const a of attendance) {
    const at = start[a.session_id]
    if (at == null || at < from || at >= to) continue
    const sport = athletesById[a.athlete_id]?.sport
    if (!sport) continue
    const s = (per[sport] ||= { attended: 0, total: 0 })
    s.total += 1
    if (isAttended(a.status)) s.attended += 1
  }
  return Object.entries(per)
    .filter(([, s]) => s.total >= min)
    .map(([sport, s]) => ({ sport, rate: s.attended / s.total, total: s.total }))
    .sort((a, b) => b.rate - a.rate)
}

/** Completed sessions with the lowest attendance, with at least `minRecorded` register rows. */
export function lowAttendanceSessions({ sessions, attendance, threshold = 0.6, minRecorded = 5, limit = 8 }) {
  const per = {}
  for (const a of attendance) {
    const s = (per[a.session_id] ||= { attended: 0, total: 0 })
    s.total += 1
    if (isAttended(a.status)) s.attended += 1
  }
  return sessions
    .filter((s) => s.status === 'completed' && per[s.id]?.total >= minRecorded)
    .map((s) => ({ id: s.id, session: s, ...per[s.id], rate: per[s.id].attended / per[s.id].total }))
    .filter((x) => x.rate < threshold)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, limit)
}

/** Biggest improvement between an athlete's first and latest test (at least `minTests`), best metric each. */
export function topImprovers({ performance, athletesById, limit = 5, minTests = 3, sport = null }) {
  const series = {}
  for (const r of performance) (series[`${r.athlete_id}|${r.metric}`] ||= []).push(r)
  const best = {}
  for (const [key, rows] of Object.entries(series)) {
    if (rows.length < minTests) continue
    const def = PERFORMANCE_METRICS[rows[0].metric]
    if (!def) continue
    rows.sort((a, b) => (a.recorded_at > b.recorded_at ? 1 : -1))
    const first = Number(rows[0].value)
    const last = Number(rows[rows.length - 1].value)
    if (!first) continue
    const change = ((last - first) / Math.abs(first)) * 100 * (def.better === 'lower' ? -1 : 1)
    const athleteId = key.split('|')[0]
    const athlete = athletesById[athleteId]
    if (!athlete || (sport && athlete.sport !== sport)) continue
    if (!best[athleteId] || change > best[athleteId].change) {
      best[athleteId] = { id: athleteId, athleteId, athlete, metric: rows[0].metric, label: def.label, unit: def.unit, first, last, change }
    }
  }
  return Object.values(best)
    .filter((x) => x.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, limit)
}

/** Active memberships whose end date falls within the next `days` days. Soonest first. */
export function expiringMemberships({ memberships, athletesById, days = 30, now = new Date() }) {
  const t = now.getTime()
  return memberships
    .filter((m) => {
      if (m.status !== 'active' || !m.end_date) return false
      const end = new Date(m.end_date).getTime()
      return end >= t - DAY && end - t <= days * DAY
    })
    .map((m) => ({ id: m.id, membership: m, athlete: athletesById[m.athlete_id], days: Math.ceil((new Date(m.end_date).getTime() - t) / DAY) }))
    .sort((a, b) => (a.membership.end_date > b.membership.end_date ? 1 : -1))
}

/**
 * Facility use over the last `days` days: hours of (non-cancelled) sessions and bookings against
 * `openHours` per day. Returns [{ facility, hours, utilization }], busiest first.
 */
export function facilityUtilization({ facilities, sessions, bookings, now = new Date(), days = 30, openHours = 12 }) {
  const to = now.getTime()
  const from = to - days * DAY
  const hours = {}
  const add = (facilityId, start, end) => {
    const s = new Date(start).getTime()
    if (!facilityId || s < from || s > to) return
    hours[facilityId] = (hours[facilityId] || 0) + (new Date(end).getTime() - s) / 3600000
  }
  for (const s of sessions) if (s.status !== 'cancelled') add(s.facility_id, s.start_time, s.end_time)
  for (const b of bookings) if (b.status !== 'cancelled') add(b.facility_id, b.start_time, b.end_time)
  return facilities
    .map((f) => ({ id: f.id, facility: f, hours: Math.round((hours[f.id] || 0) * 10) / 10, utilization: (hours[f.id] || 0) / (days * openHours) }))
    .sort((a, b) => b.utilization - a.utilization)
}

/** Share of active members who attended at least one session in the last `days` days. */
export function engagement({ athletes, attendance, sessions, now = new Date(), days = 30 }) {
  const start = Object.fromEntries(sessions.map((s) => [s.id, new Date(s.start_time).getTime()]))
  const from = now.getTime() - days * DAY
  const engaged = new Set()
  for (const a of attendance) {
    const at = start[a.session_id]
    if (isAttended(a.status) && at >= from && at <= now.getTime()) engaged.add(a.athlete_id)
  }
  const active = athletes.filter((a) => a.membership_status === 'active')
  const activeEngaged = active.filter((a) => engaged.has(a.id)).length
  return { active: active.length, engaged: activeEngaged, rate: rate(activeEngaged, active.length) }
}

/** Competition participation: share of athletes whose team entered a tournament or played an event. */
export function competitionParticipation({ athletes, entries, events }) {
  const teams = new Set([...entries.map((e) => e.team_id), ...events.map((e) => e.team_id)].filter(Boolean))
  const inTeams = athletes.filter((a) => a.team_id && teams.has(a.team_id))
  return { athletes: athletes.length, participating: inTeams.length, rate: rate(inTeams.length, athletes.length), teams: teams.size }
}

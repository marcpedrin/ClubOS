import { formatShortDate, formatTime } from '@/lib/format'
import { humanize } from '@/lib/utils'

const pad2 = (n) => String(n).padStart(2, '0')

export function dateKey(value) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function toDateInputValue(iso) {
  if (!iso) return dateKey(new Date())
  return dateKey(iso)
}

export function toTimeInputValue(iso, fallback = '18:00') {
  if (!iso) return fallback
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return fallback
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function combineLocalDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = timeStr.split(':').map(Number)
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null
  const dt = new Date(y, m - 1, d, hh, mm, 0, 0)
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString()
}

export function durationMinutes(startIso, endIso) {
  if (!startIso || !endIso) return 0
  const diff = new Date(endIso).getTime() - new Date(startIso).getTime()
  return Number.isNaN(diff) ? 0 : Math.max(0, Math.round(diff / 60000))
}

export function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return '0m'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

export function startOfWeekMonday(value = new Date()) {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

export function addDays(value, days) {
  const d = new Date(value)
  d.setDate(d.getDate() + days)
  return d
}

export function isSameDay(a, b) {
  return dateKey(a) === dateKey(b)
}

export function isToday(value) {
  return isSameDay(value, new Date())
}

export function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = new Date(aStart).getTime()
  const e1 = new Date(aEnd).getTime()
  const s2 = new Date(bStart).getTime()
  const e2 = new Date(bEnd).getTime()
  if ([s1, e1, s2, e2].some(Number.isNaN)) return false
  return s1 < e2 && s2 < e1
}

function eventEndIso(event) {
  if (event.end_time) return event.end_time
  return new Date(new Date(event.start_time).getTime() + 2 * 3600000).toISOString()
}

function formatSlotChoice(dateStr, startMinutes, duration) {
  const endMinutes = startMinutes + duration
  const startTime = `${pad2(Math.floor(startMinutes / 60))}:${pad2(startMinutes % 60)}`
  const endTime = `${pad2(Math.floor(endMinutes / 60))}:${pad2(endMinutes % 60)}`
  return {
    date: dateStr,
    startTime,
    endTime,
    label: `${startTime} – ${endTime}`,
  }
}

function parseMinutesOfDay(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return null
  const [hh, mm] = timeStr.split(':').map(Number)
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null
  return hh * 60 + mm
}

/**
 * Validate a training session draft and detect coach, facility, team, capacity and timing conflicts.
 */
export function validateSessionSchedule({
  draft,
  sessions = [],
  bookings = [],
  events = [],
  facilities = [],
  coaches = [],
  teams = [],
  athletes = [],
}) {
  const errors = []
  const warnings = []

  const facilitiesById = Object.fromEntries(facilities.map((f) => [f.id, f]))
  const coachesById = Object.fromEntries(coaches.map((c) => [c.id, c]))
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))

  if (!draft.title?.trim()) errors.push({ field: 'title', message: 'Enter a session title.' })
  if (!draft.sport) errors.push({ field: 'sport', message: 'Select a sport.' })

  const startIso = combineLocalDateTime(draft.date, draft.startTime)
  const endIso = combineLocalDateTime(draft.date, draft.endTime)

  if (!startIso || !endIso) {
    errors.push({ field: 'time', message: 'Set a valid date, start time and end time.' })
  } else {
    const mins = durationMinutes(startIso, endIso)
    if (mins <= 0) {
      errors.push({ field: 'endTime', message: 'End time must be after start time.' })
    } else if (mins < 15) {
      errors.push({ field: 'endTime', message: 'Sessions must be at least 15 minutes long.' })
    } else if (mins > 480) {
      errors.push({ field: 'endTime', message: 'Sessions cannot exceed 8 hours.' })
    }
  }

  const capacityNum = draft.capacity === '' || draft.capacity == null ? null : Number(draft.capacity)
  if (capacityNum != null && (!Number.isInteger(capacityNum) || capacityNum < 1)) {
    errors.push({ field: 'capacity', message: 'Capacity must be a whole number of at least 1.' })
  }

  const facility = draft.facility_id ? facilitiesById[draft.facility_id] : null
  const coach = draft.coach_id ? coachesById[draft.coach_id] : null
  const team = draft.team_id ? teamsById[draft.team_id] : null

  if (facility && capacityNum != null && facility.capacity != null && capacityNum > facility.capacity) {
    errors.push({
      field: 'capacity',
      message: `Capacity (${capacityNum}) exceeds ${facility.name}'s limit (${facility.capacity}).`,
    })
  }

  if (team && capacityNum != null) {
    const rosterCount = athletes.filter((a) => a.team_id === team.id && a.membership_status === 'active').length
    if (rosterCount > capacityNum) {
      warnings.push({
        field: 'capacity',
        message: `${team.name} has ${rosterCount} active athletes, above the ${capacityNum} capacity.`,
      })
    }
  }

  const skipOverlap = draft.status === 'cancelled'
  let hasFacilityConflict = false
  let hasCoachConflict = false

  if (facility && facility.status !== 'available' && !skipOverlap) {
    hasFacilityConflict = true
    errors.push({
      field: 'facility_id',
      message: `${facility.name} is currently marked ${humanize(facility.status).toLowerCase()} and unavailable.`,
    })
  }

  if (facility?.sport && draft.sport && facility.sport !== draft.sport) {
    warnings.push({
      field: 'facility_id',
      message: `${facility.name} is configured for ${humanize(facility.sport)}, while this session is ${humanize(draft.sport)}.`,
    })
  }

  if (startIso && endIso && durationMinutes(startIso, endIso) > 0 && !skipOverlap) {
    if (facility) {
      const sessionClash = sessions.find(
        (s) =>
          s.id !== draft.id &&
          s.status !== 'cancelled' &&
          s.facility_id === facility.id &&
          intervalsOverlap(startIso, endIso, s.start_time, s.end_time),
      )
      if (sessionClash) {
        hasFacilityConflict = true
        errors.push({
          field: 'facility_id',
          message: `Facility conflict: ${facility.name} is booked for "${sessionClash.title}" (${formatTime(sessionClash.start_time)} – ${formatTime(sessionClash.end_time)}).`,
        })
      }

      const bookingClash = bookings.find(
        (b) =>
          b.status !== 'cancelled' &&
          b.facility_id === facility.id &&
          intervalsOverlap(startIso, endIso, b.start_time, b.end_time),
      )
      if (bookingClash) {
        hasFacilityConflict = true
        errors.push({
          field: 'facility_id',
          message: `Facility booking conflict: ${facility.name} has "${bookingClash.title}" (${formatTime(bookingClash.start_time)} – ${formatTime(bookingClash.end_time)}).`,
        })
      }

      const eventClash = events.find(
        (e) =>
          e.status !== 'cancelled' &&
          e.facility_id === facility.id &&
          intervalsOverlap(startIso, endIso, e.start_time, eventEndIso(e)),
      )
      if (eventClash) {
        hasFacilityConflict = true
        errors.push({
          field: 'facility_id',
          message: `Event conflict: ${facility.name} hosts "${eventClash.title}" (${formatTime(eventClash.start_time)} – ${formatTime(eventEndIso(eventClash))}).`,
        })
      }
    }

    if (coach) {
      const coachClash = sessions.find(
        (s) =>
          s.id !== draft.id &&
          s.status !== 'cancelled' &&
          s.coach_id === coach.id &&
          intervalsOverlap(startIso, endIso, s.start_time, s.end_time),
      )
      if (coachClash) {
        hasCoachConflict = true
        errors.push({
          field: 'coach_id',
          message: `Coach conflict: ${coach.full_name} is already coaching "${coachClash.title}" (${formatTime(coachClash.start_time)} – ${formatTime(coachClash.end_time)}).`,
        })
      }
    }

    if (team) {
      const teamSessionClash = sessions.find(
        (s) =>
          s.id !== draft.id &&
          s.status !== 'cancelled' &&
          s.team_id === team.id &&
          intervalsOverlap(startIso, endIso, s.start_time, s.end_time),
      )
      if (teamSessionClash) {
        warnings.push({
          field: 'team_id',
          message: `${team.name} already has "${teamSessionClash.title}" during this time.`,
        })
      }
      const teamEventClash = events.find(
        (e) =>
          e.status !== 'cancelled' &&
          e.team_id === team.id &&
          intervalsOverlap(startIso, endIso, e.start_time, eventEndIso(e)),
      )
      if (teamEventClash) {
        warnings.push({
          field: 'team_id',
          message: `${team.name} has event "${teamEventClash.title}" overlapping this slot.`,
        })
      }
    }
  }

  // Build alternative suggestions whenever there are facility, coach or time clashes
  const suggestions = { facilities: [], coaches: [], slots: [] }
  const dur = startIso && endIso ? durationMinutes(startIso, endIso) : 0

  if (!skipOverlap && startIso && endIso && dur >= 15 && dur <= 480) {
    if (hasFacilityConflict || (facility && facility.status !== 'available')) {
      suggestions.facilities = facilities
        .filter((f) => {
          if (f.id === draft.facility_id || f.status !== 'available') return false
          if (capacityNum != null && f.capacity != null && f.capacity < capacityNum) return false
          const busy =
            sessions.some((s) => s.id !== draft.id && s.status !== 'cancelled' && s.facility_id === f.id && intervalsOverlap(startIso, endIso, s.start_time, s.end_time)) ||
            bookings.some((b) => b.status !== 'cancelled' && b.facility_id === f.id && intervalsOverlap(startIso, endIso, b.start_time, b.end_time)) ||
            events.some((e) => e.status !== 'cancelled' && e.facility_id === f.id && intervalsOverlap(startIso, endIso, e.start_time, eventEndIso(e)))
          return !busy
        })
        .sort((a, b) => {
          const score = (f) => (f.sport === draft.sport ? 0 : f.sport == null ? 1 : 2)
          return score(a) - score(b)
        })
        .slice(0, 3)
    }

    if (hasCoachConflict) {
      suggestions.coaches = coaches
        .filter((c) => {
          if (c.id === draft.coach_id) return false
          return !sessions.some(
            (s) => s.id !== draft.id && s.status !== 'cancelled' && s.coach_id === c.id && intervalsOverlap(startIso, endIso, s.start_time, s.end_time),
          )
        })
        .sort((a, b) => (a.sport === draft.sport ? 0 : 1) - (b.sport === draft.sport ? 0 : 1))
        .slice(0, 3)
    }

    if (hasFacilityConflict || hasCoachConflict) {
      const requestedStartMins = parseMinutesOfDay(draft.startTime) ?? 18 * 60
      const candidates = []
      for (let m = 6 * 60; m + dur <= 21 * 60 + 30; m += 30) {
        if (m === requestedStartMins) continue
        const candidateStart = combineLocalDateTime(draft.date, `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`)
        const candidateEnd = new Date(new Date(candidateStart).getTime() + dur * 60000).toISOString()

        const facilityFree =
          !facility ||
          (facility.status === 'available' &&
            !sessions.some((s) => s.id !== draft.id && s.status !== 'cancelled' && s.facility_id === facility.id && intervalsOverlap(candidateStart, candidateEnd, s.start_time, s.end_time)) &&
            !bookings.some((b) => b.status !== 'cancelled' && b.facility_id === facility.id && intervalsOverlap(candidateStart, candidateEnd, b.start_time, b.end_time)) &&
            !events.some((e) => e.status !== 'cancelled' && e.facility_id === facility.id && intervalsOverlap(candidateStart, candidateEnd, e.start_time, eventEndIso(e))))

        const coachFree =
          !coach ||
          !sessions.some(
            (s) => s.id !== draft.id && s.status !== 'cancelled' && s.coach_id === coach.id && intervalsOverlap(candidateStart, candidateEnd, s.start_time, s.end_time),
          )

        if (facilityFree && coachFree) {
          candidates.push({ ...formatSlotChoice(draft.date, m, dur), distance: Math.abs(m - requestedStartMins) })
        }
      }
      candidates.sort((a, b) => a.distance - b.distance)
      suggestions.slots = candidates.slice(0, 3)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    suggestions,
    startIso,
    endIso,
    capacityNum,
  }
}

/**
 * Validate a facility booking draft and detect clashes against sessions, bookings and events.
 */
export function validateBookingSchedule({
  draft,
  facilities = [],
  sessions = [],
  bookings = [],
  events = [],
}) {
  const errors = []
  const facilitiesById = Object.fromEntries(facilities.map((f) => [f.id, f]))
  const facility = draft.facility_id ? facilitiesById[draft.facility_id] : null

  if (!draft.title?.trim()) errors.push({ field: 'title', message: 'Enter a booking title.' })
  if (!facility) errors.push({ field: 'facility_id', message: 'Select a facility.' })

  const startIso = combineLocalDateTime(draft.date, draft.startTime)
  const endIso = combineLocalDateTime(draft.date, draft.endTime)
  if (!startIso || !endIso) {
    errors.push({ field: 'time', message: 'Set a valid date, start time and end time.' })
  } else {
    const mins = durationMinutes(startIso, endIso)
    if (mins <= 0) errors.push({ field: 'endTime', message: 'End time must be after start time.' })
    else if (mins < 30) errors.push({ field: 'endTime', message: 'Bookings must be at least 30 minutes.' })
  }

  const skipOverlap = draft.status === 'cancelled'
  let hasConflict = false

  if (facility && facility.status !== 'available' && !skipOverlap) {
    hasConflict = true
    errors.push({
      field: 'facility_id',
      message: `${facility.name} is currently ${humanize(facility.status).toLowerCase()} and cannot be booked.`,
    })
  }

  if (facility && startIso && endIso && durationMinutes(startIso, endIso) > 0 && !skipOverlap) {
    const sessionClash = sessions.find(
      (s) => s.status !== 'cancelled' && s.facility_id === facility.id && intervalsOverlap(startIso, endIso, s.start_time, s.end_time),
    )
    if (sessionClash) {
      hasConflict = true
      errors.push({
        field: 'facility_id',
        message: `Training session "${sessionClash.title}" uses ${facility.name} (${formatTime(sessionClash.start_time)} – ${formatTime(sessionClash.end_time)}).`,
      })
    }

    const bookingClash = bookings.find(
      (b) =>
        b.id !== draft.id &&
        b.status !== 'cancelled' &&
        b.facility_id === facility.id &&
        intervalsOverlap(startIso, endIso, b.start_time, b.end_time),
    )
    if (bookingClash) {
      hasConflict = true
      errors.push({
        field: 'facility_id',
        message: `Existing booking "${bookingClash.title}" occupies ${facility.name} (${formatTime(bookingClash.start_time)} – ${formatTime(bookingClash.end_time)}).`,
      })
    }

    const eventClash = events.find(
      (e) => sNotCancelled(e) && e.facility_id === facility.id && intervalsOverlap(startIso, endIso, e.start_time, eventEndIso(e)),
    )
    if (eventClash) {
      hasConflict = true
      errors.push({
        field: 'facility_id',
        message: `Club event "${eventClash.title}" occupies ${facility.name} (${formatTime(eventClash.start_time)} – ${formatTime(eventEndIso(eventClash))}).`,
      })
    }
  }

  const suggestions = { facilities: [], slots: [] }
  const dur = startIso && endIso ? durationMinutes(startIso, endIso) : 0
  if (hasConflict && startIso && endIso && dur >= 30 && !skipOverlap) {
    suggestions.facilities = facilities
      .filter((f) => {
        if (f.id === draft.facility_id || f.status !== 'available') return false
        return (
          !sessions.some((s) => s.status !== 'cancelled' && s.facility_id === f.id && intervalsOverlap(startIso, endIso, s.start_time, s.end_time)) &&
          !bookings.some((b) => b.id !== draft.id && b.status !== 'cancelled' && b.facility_id === f.id && intervalsOverlap(startIso, endIso, b.start_time, b.end_time)) &&
          !events.some((e) => sNotCancelled(e) && e.facility_id === f.id && intervalsOverlap(startIso, endIso, e.start_time, eventEndIso(e)))
        )
      })
      .slice(0, 3)

    if (facility && facility.status === 'available') {
      const requestedStartMins = parseMinutesOfDay(draft.startTime) ?? 18 * 60
      const candidates = []
      for (let m = 6 * 60; m + dur <= 21 * 60 + 30; m += 30) {
        if (m === requestedStartMins) continue
        const cStart = combineLocalDateTime(draft.date, `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`)
        const cEnd = new Date(new Date(cStart).getTime() + dur * 60000).toISOString()
        const free =
          !sessions.some((s) => s.status !== 'cancelled' && s.facility_id === facility.id && intervalsOverlap(cStart, cEnd, s.start_time, s.end_time)) &&
          !bookings.some((b) => b.id !== draft.id && b.status !== 'cancelled' && b.facility_id === facility.id && intervalsOverlap(cStart, cEnd, b.start_time, b.end_time)) &&
          !events.some((e) => sNotCancelled(e) && e.facility_id === facility.id && intervalsOverlap(cStart, cEnd, e.start_time, eventEndIso(e)))
        if (free) candidates.push({ ...formatSlotChoice(draft.date, m, dur), distance: Math.abs(m - requestedStartMins) })
      }
      candidates.sort((a, b) => a.distance - b.distance)
      suggestions.slots = candidates.slice(0, 3)
    }
  }

  return { valid: errors.length === 0, errors, suggestions, startIso, endIso }
}

function sNotCancelled(row) {
  return row.status !== 'cancelled'
}

/**
 * Determine whether a facility is currently occupied at `nowIso`.
 */
export function getFacilityOccupancy(facility, { sessions = [], bookings = [], events = [], now = new Date() }) {
  if (facility.status !== 'available') {
    return { state: facility.status, activeItem: null }
  }
  const nowIso = now instanceof Date ? now.toISOString() : now
  const soonEnd = new Date(new Date(nowIso).getTime() + 60000).toISOString()

  const activeSession = sessions.find(
    (s) => s.status !== 'cancelled' && s.facility_id === facility.id && intervalsOverlap(nowIso, soonEnd, s.start_time, s.end_time),
  )
  if (activeSession) return { state: 'occupied', kind: 'session', activeItem: activeSession }

  const activeBooking = bookings.find(
    (b) => b.status === 'confirmed' && b.facility_id === facility.id && intervalsOverlap(nowIso, soonEnd, b.start_time, b.end_time),
  )
  if (activeBooking) return { state: 'occupied', kind: 'booking', activeItem: activeBooking }

  const activeEvent = events.find(
    (e) => e.status !== 'cancelled' && e.facility_id === facility.id && intervalsOverlap(nowIso, soonEnd, e.start_time, eventEndIso(e)),
  )
  if (activeEvent) return { state: 'occupied', kind: 'event', activeItem: activeEvent }

  return { state: 'available', activeItem: null }
}

/**
 * Format a compact display code for an athlete or membership UUID, e.g. MEM-0001.
 */
export function formatPassCode(prefix, id) {
  if (!id) return ''
  const tail = String(id).replace(/-/g, '').slice(-4).toUpperCase()
  return `${prefix}-${tail}`
}

/**
 * Resolve an athlete from a scanned QR payload or manually entered membership/athlete ID.
 * Supports:
 * - JSON: { "membership_id": "..." } or { "athlete_id": "..." }
 * - Prefixed URI/pass string: "CLUBOS:MEM:<id>" or "CLUBOS:ATH:<id>"
 * - Full UUID of membership.id or athlete.id
 * - Short code: "MEM-0001" or "ATH-0001" (when uniquely matched)
 * - Exact athlete email
 */
export function resolveAthleteFromCheckInCode(rawInput, athletes = [], memberships = []) {
  const input = String(rawInput ?? '').trim()
  if (!input) return null

  const athletesById = Object.fromEntries(athletes.map((a) => [a.id, a]))
  const membershipByAthleteId = Object.fromEntries(memberships.map((m) => [m.athlete_id, m]))
  const membershipsById = Object.fromEntries(memberships.map((m) => [m.id, m]))

  let candidate = input
  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    try {
      const parsed = JSON.parse(candidate)
      candidate = parsed.membership_id || parsed.athlete_id || candidate
    } catch {
      // Fall through to string matching
    }
  }

  const lower = candidate.toLowerCase()
  if (lower.startsWith('clubos:mem:')) {
    const id = candidate.slice('clubos:mem:'.length).trim()
    const m = membershipsById[id]
    if (m && athletesById[m.athlete_id]) {
      return { athlete: athletesById[m.athlete_id], membership: m, matchedBy: 'QR Membership Pass' }
    }
  }
  if (lower.startsWith('clubos:ath:')) {
    const id = candidate.slice('clubos:ath:'.length).trim()
    const a = athletesById[id]
    if (a) {
      return { athlete: a, membership: membershipByAthleteId[a.id] ?? null, matchedBy: 'QR Athlete Pass' }
    }
  }

  const directMembership = memberships.find((m) => m.id.toLowerCase() === lower)
  if (directMembership && athletesById[directMembership.athlete_id]) {
    return { athlete: athletesById[directMembership.athlete_id], membership: directMembership, matchedBy: 'Membership ID' }
  }

  const directAthlete = athletes.find((a) => a.id.toLowerCase() === lower)
  if (directAthlete) {
    return { athlete: directAthlete, membership: membershipByAthleteId[directAthlete.id] ?? null, matchedBy: 'Athlete ID' }
  }

  if (lower.startsWith('mem-')) {
    const matches = memberships.filter((m) => formatPassCode('MEM', m.id).toLowerCase() === lower)
    if (matches.length === 1 && athletesById[matches[0].athlete_id]) {
      return { athlete: athletesById[matches[0].athlete_id], membership: matches[0], matchedBy: 'Membership Pass Code' }
    }
  }

  if (lower.startsWith('ath-')) {
    const matches = athletes.filter((a) => formatPassCode('ATH', a.id).toLowerCase() === lower)
    if (matches.length === 1) {
      return { athlete: matches[0], membership: membershipByAthleteId[matches[0].id] ?? null, matchedBy: 'Athlete Pass Code' }
    }
  }

  const byEmail = athletes.find((a) => a.email?.toLowerCase() === lower)
  if (byEmail) {
    return { athlete: byEmail, membership: membershipByAthleteId[byEmail.id] ?? null, matchedBy: 'Email' }
  }

  return null
}

/**
 * Compute factual training load & attendance summaries from sessions + attendance.
 */
export function computeTrainingLoad({
  sessions = [],
  attendance = [],
  athletes = [],
  sport = '',
  teamId = '',
  athleteId = '',
  weeks = 6,
  now = new Date(),
}) {
  const sessionsById = Object.fromEntries(sessions.map((s) => [s.id, s]))

  const matchingAthletes = athletes.filter(
    (a) => (!sport || a.sport === sport) && (!teamId || a.team_id === teamId) && (!athleteId || a.id === athleteId),
  )
  const athleteIds = new Set(matchingAthletes.map((a) => a.id))

  const currentWeekStart = startOfWeekMonday(now)
  const windowStart = addDays(currentWeekStart, -(weeks - 1) * 7)
  const windowEnd = addDays(currentWeekStart, 7)

  const buckets = new Map()
  for (let i = 0; i < weeks; i += 1) {
    const wStart = addDays(windowStart, i * 7)
    const key = dateKey(wStart)
    buckets.set(key, {
      weekKey: key,
      week: formatShortDate(wStart),
      minutes: 0,
      attended: 0,
      recorded: 0,
    })
  }

  const perAthlete = {}
  for (const a of matchingAthletes) {
    perAthlete[a.id] = {
      id: a.id,
      full_name: a.full_name,
      avatar_url: a.avatar_url,
      sport: a.sport,
      team_id: a.team_id,
      sessionsAttended: 0,
      recordedTotal: 0,
      totalMinutes: 0,
    }
  }

  let sessionsAttended = 0
  let recordedTotal = 0
  let totalMinutes = 0

  for (const record of attendance) {
    if (!athleteIds.has(record.athlete_id)) continue
    const session = sessionsById[record.session_id]
    if (!session || session.status === 'cancelled') continue
    if (sport && session.sport !== sport) continue
    if (teamId && session.team_id !== teamId) continue

    const start = new Date(session.start_time)
    if (start < windowStart || start >= windowEnd) continue

    const isAttended = record.status === 'present' || record.status === 'late'
    const mins = durationMinutes(session.start_time, session.end_time)

    recordedTotal += 1
    if (isAttended) {
      sessionsAttended += 1
      totalMinutes += mins
    }

    const athleteStats = perAthlete[record.athlete_id]
    if (athleteStats) {
      athleteStats.recordedTotal += 1
      if (isAttended) {
        athleteStats.sessionsAttended += 1
        athleteStats.totalMinutes += mins
      }
    }

    const wKey = dateKey(startOfWeekMonday(start))
    const bucket = buckets.get(wKey)
    if (bucket) {
      bucket.recorded += 1
      if (isAttended) {
        bucket.attended += 1
        bucket.minutes += mins
      }
    }
  }

  const weeklyTrend = Array.from(buckets.values()).map((b) => ({
    ...b,
    hours: Math.round((b.minutes / 60) * 10) / 10,
    attendancePct: b.recorded > 0 ? Math.round((b.attended / b.recorded) * 100) : 0,
  }))

  const activeWeeks = Math.max(1, weeks)
  const attendanceRate = recordedTotal > 0 ? sessionsAttended / recordedTotal : null
  const weeklyAvgMinutes = Math.round(totalMinutes / activeWeeks)
  const frequencyPerWeek = Math.round((sessionsAttended / activeWeeks) * 10) / 10

  const athleteRows = Object.values(perAthlete)
    .map((row) => ({
      ...row,
      attendanceRate: row.recordedTotal > 0 ? row.sessionsAttended / row.recordedTotal : null,
      weeklyAvgMinutes: Math.round(row.totalMinutes / activeWeeks),
      frequencyPerWeek: Math.round((row.sessionsAttended / activeWeeks) * 10) / 10,
    }))
    .sort((a, b) => b.totalMinutes - a.totalMinutes || a.full_name.localeCompare(b.full_name))

  return {
    sessionsAttended,
    recordedTotal,
    attendanceRate,
    totalMinutes,
    weeklyAvgMinutes,
    frequencyPerWeek,
    weeklyTrend,
    athleteRows,
  }
}

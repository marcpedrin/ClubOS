import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatCurrency, formatDate, formatPercent } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'
import { buildMetricCatalog, computeImprovementPct, formatMetricValue, getMetricDef } from './metricsConfig'

const DAY_MS = 86400000

export const SUGGESTED_QUESTIONS = [
  'Which athletes have attendance below 50%?',
  'Which athletes improved the most?',
  'Which memberships expire soon?',
  'Which training sessions have low attendance?',
  'Summarize club performance this month.',
  'Which teams have upcoming tournaments?',
]

function attendanceByAthlete(attendance = [], athletesById = {}) {
  const map = {}
  for (const row of attendance) {
    if (!row.athlete_id) continue
    map[row.athlete_id] ||= { athleteId: row.athlete_id, athlete: athletesById[row.athlete_id], attended: 0, total: 0 }
    map[row.athlete_id].total += 1
    if (row.status === 'present' || row.status === 'late') map[row.athlete_id].attended += 1
  }
  return Object.values(map).map((x) => ({
    ...x,
    rate: x.total ? x.attended / x.total : 0,
  }))
}

function attendanceBySport(attendance = [], athletesById = {}) {
  const bySport = {}
  for (const row of attendance) {
    const sport = athletesById[row.athlete_id]?.sport
    if (!sport) continue
    bySport[sport] ||= { sport, attended: 0, total: 0 }
    bySport[sport].total += 1
    if (row.status === 'present' || row.status === 'late') bySport[sport].attended += 1
  }
  return Object.values(bySport)
    .map((s) => ({ ...s, rate: s.total ? s.attended / s.total : 0 }))
    .sort((a, b) => b.rate - a.rate)
}

/**
 * Compute grounded Club Health Insights across attendance, memberships,
 * competitions, engagement, and facility utilization.
 */
export function computeClubHealthInsights(ctx) {
  const {
    athletes = [],
    teams = [],
    memberships = [],
    trainingSessions = [],
    attendance = [],
    facilities = [],
    bookings = [],
    performanceRecords = [],
    events = [],
    achievements = [],
    transactions = [],
  } = ctx

  const athletesById = Object.fromEntries(athletes.map((a) => [a.id, a]))
  const facilitiesById = Object.fromEntries(facilities.map((f) => [f.id, f]))
  const now = Date.now()
  const insights = []

  // 1. Attendance trends
  if (attendance.length) {
    const attended = attendance.filter((a) => a.status === 'present' || a.status === 'late').length
    const overallRate = attended / attendance.length
    const recent = attendance.filter((a) => now - new Date(a.created_at).getTime() <= 14 * DAY_MS)
    const older = attendance.filter((a) => {
      const age = now - new Date(a.created_at).getTime()
      return age > 14 * DAY_MS && age <= 28 * DAY_MS
    })
    const recentRate = recent.length
      ? recent.filter((a) => a.status === 'present' || a.status === 'late').length / recent.length
      : null
    const olderRate = older.length
      ? older.filter((a) => a.status === 'present' || a.status === 'late').length / older.length
      : null
    const sportRates = attendanceBySport(attendance, athletesById)
    const topSport = sportRates[0]
    const lowAthletes = attendanceByAthlete(attendance, athletesById).filter((a) => a.total >= 2 && a.rate < 0.7)

    const deltaText =
      recentRate != null && olderRate != null
        ? ` (${recentRate >= olderRate ? '+' : ''}${Math.round((recentRate - olderRate) * 100)} pts vs prior 14d)`
        : ''

    insights.push({
      id: 'attendance-trends',
      category: 'Attendance trends',
      status: overallRate >= 0.8 ? 'success' : overallRate >= 0.65 ? 'warning' : 'danger',
      headline: topSport
        ? `${humanize(topSport.sport)} has the highest attendance at ${formatPercent(topSport.rate)}`
        : `Club-wide attendance is ${formatPercent(overallRate)}`,
      detail: `Overall attendance across ${attendance.length} logged records is ${formatPercent(overallRate)}${deltaText}. ${lowAthletes.length} athlete(s) are currently below 70% attendance.`,
      prompt: 'Which athletes have attendance below 50%?',
    })
  } else {
    insights.push({
      id: 'attendance-trends',
      category: 'Attendance trends',
      status: 'neutral',
      headline: 'No attendance records logged yet',
      detail: 'Once coaches record session registers, attendance trends by sport and athlete appear here.',
      prompt: 'Which training sessions have low attendance?',
    })
  }

  // 2. Membership renewals
  if (memberships.length) {
    const todayStr = new Date().toISOString().slice(0, 10)
    const weekStr = new Date(now + 7 * DAY_MS).toISOString().slice(0, 10)
    const monthStr = new Date(now + 30 * DAY_MS).toISOString().slice(0, 10)

    const expWeek = memberships.filter((m) => m.status !== 'expired' && m.end_date && m.end_date >= todayStr && m.end_date <= weekStr)
    const expMonth = memberships.filter((m) => m.status !== 'expired' && m.end_date && m.end_date >= todayStr && m.end_date <= monthStr)
    const expired = memberships.filter((m) => m.status === 'expired' || (m.end_date && m.end_date < todayStr))
    const overdueCount = transactions.filter((t) => t.status === 'overdue').length

    insights.push({
      id: 'membership-renewals',
      category: 'Membership renewals',
      status: expWeek.length > 0 || overdueCount > 0 ? 'warning' : 'success',
      headline:
        expWeek.length > 0
          ? `${expWeek.length} membership${expWeek.length === 1 ? '' : 's'} expire this week`
          : `${expMonth.length} membership${expMonth.length === 1 ? '' : 's'} expire within 30 days`,
      detail: `${memberships.filter((m) => m.status === 'active').length} active plans, ${expired.length} expired${overdueCount ? `, and ${overdueCount} overdue payment(s)` : ''}.`,
      prompt: 'Which memberships expire soon?',
    })
  } else {
    const activeCount = athletes.filter((a) => a.membership_status === 'active').length
    const pendingOrExpired = athletes.filter((a) => a.membership_status === 'pending' || a.membership_status === 'expired').length
    insights.push({
      id: 'membership-renewals',
      category: 'Membership renewals',
      status: pendingOrExpired > 0 ? 'warning' : 'neutral',
      headline: `${activeCount} active athlete memberships on roster`,
      detail: athletes.length
        ? `${pendingOrExpired} athlete(s) have pending or expired roster status. Detailed billing rows are visible to owners and admins.`
        : 'No athlete membership rows found for this club.',
      prompt: 'Which memberships expire soon?',
    })
  }

  // 3. Competition participation
  const upcomingEvents = events.filter((e) => e.status === 'upcoming' || e.status === 'live')
  const upcomingTournaments = upcomingEvents.filter((e) => e.type === 'tournament')
  const completedEvents = events.filter((e) => e.status === 'completed')
  const participatingTeams = new Set(upcomingEvents.map((e) => e.team_id).filter(Boolean))

  insights.push({
    id: 'competition-participation',
    category: 'Competition participation',
    status: upcomingEvents.length ? 'info' : 'neutral',
    headline: `${upcomingEvents.length} upcoming competition${upcomingEvents.length === 1 ? '' : 's'} (${upcomingTournaments.length} tournament${upcomingTournaments.length === 1 ? '' : 's'})`,
    detail: `${participatingTeams.size} of ${teams.length} club squads have scheduled fixtures, with ${completedEvents.length} completed event(s) and ${achievements.length} recorded honours.`,
    prompt: 'Which teams have upcoming tournaments?',
  })

  // 4. Member engagement
  const activeAthletes = athletes.filter((a) => a.membership_status === 'active')
  const recentlyTested = new Set(
    performanceRecords.filter((r) => now - new Date(r.recorded_at).getTime() <= 30 * DAY_MS).map((r) => r.athlete_id),
  )
  const recentlyAttended = new Set(
    attendance
      .filter((a) => (a.status === 'present' || a.status === 'late') && now - new Date(a.created_at).getTime() <= 30 * DAY_MS)
      .map((a) => a.athlete_id),
  )
  const engagedIds = new Set([...recentlyTested, ...recentlyAttended])
  const engagedActive = activeAthletes.filter((a) => engagedIds.has(a.id)).length
  const engagementRate = activeAthletes.length ? engagedActive / activeAthletes.length : null

  insights.push({
    id: 'member-engagement',
    category: 'Member engagement',
    status: engagementRate == null ? 'neutral' : engagementRate >= 0.75 ? 'success' : 'warning',
    headline:
      engagementRate != null
        ? `${formatPercent(engagementRate)} of active members engaged in the last 30 days`
        : 'No active member engagement data yet',
    detail: `${engagedActive} of ${activeAthletes.length} active athletes logged training attendance or performance tests (${performanceRecords.length} total test records).`,
    prompt: 'Which athletes improved the most?',
  })

  // 5. Facility utilization
  const availableFacilities = facilities.filter((f) => f.status === 'available')
  const unavailableFacilities = facilities.filter((f) => f.status !== 'available')
  const activeSessions = trainingSessions.filter((s) => s.status !== 'cancelled')
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled')
  const usageByFacility = {}
  for (const s of activeSessions) {
    if (s.facility_id) usageByFacility[s.facility_id] = (usageByFacility[s.facility_id] || 0) + 1
  }
  for (const b of activeBookings) {
    if (b.facility_id) usageByFacility[b.facility_id] = (usageByFacility[b.facility_id] || 0) + 1
  }
  const busiest = Object.entries(usageByFacility).sort((a, b) => b[1] - a[1])[0]

  insights.push({
    id: 'facility-utilization',
    category: 'Facility utilization',
    status: unavailableFacilities.length ? 'warning' : 'success',
    headline: busiest
      ? `${facilitiesById[busiest[0]]?.name ?? 'Top venue'} leads utilization with ${busiest[1]} bookings & sessions`
      : `${availableFacilities.length} of ${facilities.length} facilities available`,
    detail: `${availableFacilities.length} venues open (${unavailableFacilities.length} in maintenance/closed). ${activeSessions.length} active training sessions and ${activeBookings.length} private bookings tracked.`,
    prompt: 'Summarize club performance this month.',
  })

  return insights
}

/**
 * Rule-based conversational data query engine backed exclusively by live shared data.
 */
export function runClubAssistantQuery(rawQuestion, ctx) {
  const question = (rawQuestion || '').trim()
  const q = question.toLowerCase()
  const {
    athletes = [],
    teams = [],
    memberships = [],
    trainingSessions = [],
    attendance = [],
    facilities = [],
    bookings = [],
    performanceRecords = [],
    events = [],
    achievements = [],
    transactions = [],
  } = ctx

  const athletesById = Object.fromEntries(athletes.map((a) => [a.id, a]))
  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]))
  const facilitiesById = Object.fromEntries(facilities.map((f) => [f.id, f]))
  const catalog = buildMetricCatalog(performanceRecords)

  // 1. Attendance below X% (e.g. "Which athletes have attendance below 50%?")
  if ((q.includes('attendance') && (q.includes('below') || q.includes('under') || q.includes('<') || q.includes('low') || q.includes('risk'))) && !q.includes('session')) {
    const pctMatch = q.match(/(\d{1,3})\s*%/)
    const threshold = pctMatch ? Math.min(100, Math.max(1, Number(pctMatch[1]))) / 100 : 0.5
    const stats = attendanceByAthlete(attendance, athletesById).filter((a) => a.athlete && a.total > 0)
    const below = stats.filter((a) => a.rate < threshold).sort((a, b) => a.rate - b.rate)

    if (!stats.length) {
      return {
        answer: 'There are currently no attendance records logged in this club, so no attendance percentages can be calculated yet.',
        items: [],
      }
    }

    if (!below.length) {
      const lowest = [...stats].sort((a, b) => a.rate - b.rate).slice(0, 4)
      return {
        answer: `0 athletes have attendance below ${Math.round(threshold * 100)}% (across ${stats.length} athletes with logged sessions). The lowest recorded attendance rates are shown below for reference.`,
        items: lowest.map((x) => ({
          label: x.athlete.full_name,
          meta: `${humanize(x.athlete.sport)} · ${x.attended}/${x.total} sessions`,
          badge: formatPercent(x.rate),
          tone: x.rate < 0.7 ? 'warning' : 'success',
        })),
      }
    }

    return {
      answer: `${below.length} athlete${below.length === 1 ? '' : 's'} have attendance below ${Math.round(threshold * 100)}%:`,
      items: below.slice(0, 8).map((x) => ({
        label: x.athlete.full_name,
        meta: `${humanize(x.athlete.sport)} · ${x.attended}/${x.total} sessions`,
        badge: formatPercent(x.rate),
        tone: 'danger',
      })),
    }
  }

  // 2. Which athletes improved the most?
  if (q.includes('improv') || q.includes('most progress') || q.includes('top performer')) {
    const byKey = {}
    for (const r of performanceRecords) {
      const k = `${r.athlete_id}:${r.metric}`
      ;(byKey[k] ||= []).push(r)
    }
    const gains = []
    for (const list of Object.values(byKey)) {
      if (list.length < 2) continue
      const sorted = [...list].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      const def = getMetricDef(catalog, first.metric, first.unit)
      const pct = computeImprovementPct(first.value, last.value, def.better)
      const ath = athletesById[first.athlete_id]
      if (pct == null || !ath) continue
      gains.push({
        athlete: ath,
        metricLabel: def.label,
        unit: def.unit,
        firstVal: first.value,
        lastVal: last.value,
        pct,
      })
    }
    gains.sort((a, b) => b.pct - a.pct)
    const positive = gains.filter((g) => g.pct > 0)

    if (!positive.length) {
      return {
        answer: 'Not enough multi-week performance records exist yet to rank athlete improvements (each athlete needs at least two tests on the same metric).',
        items: [],
      }
    }

    return {
      answer: `Top ${Math.min(5, positive.length)} athlete improvements comparing their earliest and latest recorded tests:`,
      items: positive.slice(0, 5).map((g) => ({
        label: g.athlete.full_name,
        meta: `${g.metricLabel}: ${formatMetricValue(g.firstVal, g.unit)} -> ${formatMetricValue(g.lastVal, g.unit)}`,
        badge: `+${g.pct}%`,
        tone: 'success',
      })),
    }
  }

  // 3. Which memberships expire soon?
  if (q.includes('membership') && (q.includes('expir') || q.includes('renew') || q.includes('soon'))) {
    if (!memberships.length) {
      return {
        answer:
          'No membership billing rows are accessible in your current view (in live mode, memberships are restricted to club owners and admins).',
        items: [],
      }
    }
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const plus30 = new Date(now.getTime() + 30 * DAY_MS).toISOString().slice(0, 10)
    const soon = memberships
      .filter((m) => m.status !== 'expired' && m.end_date && m.end_date >= todayStr && m.end_date <= plus30)
      .sort((a, b) => a.end_date.localeCompare(b.end_date))
    const alreadyExpired = memberships
      .filter((m) => m.status === 'expired' || (m.end_date && m.end_date < todayStr))
      .sort((a, b) => (b.end_date || '').localeCompare(a.end_date || ''))

    if (!soon.length) {
      return {
        answer: `0 active memberships expire in the next 30 days. ${alreadyExpired.length} membership(s) are already marked expired.`,
        items: alreadyExpired.slice(0, 5).map((m) => ({
          label: athletesById[m.athlete_id]?.full_name ?? 'Athlete',
          meta: `${m.plan} · ended ${formatDate(m.end_date)}`,
          badge: 'Expired',
          tone: 'neutral',
        })),
      }
    }

    return {
      answer: `${soon.length} membership${soon.length === 1 ? '' : 's'} expire within the next 30 days:`,
      items: soon.slice(0, 8).map((m) => {
        const daysLeft = Math.ceil((new Date(m.end_date).getTime() - now.getTime()) / DAY_MS)
        return {
          label: athletesById[m.athlete_id]?.full_name ?? 'Athlete',
          meta: `${m.plan} · expires ${formatDate(m.end_date)}`,
          badge: daysLeft <= 7 ? `${daysLeft}d left` : `${daysLeft}d`,
          tone: daysLeft <= 7 ? 'danger' : 'warning',
        }
      }),
    }
  }

  // 4. Which training sessions have low attendance?
  if (q.includes('session') && (q.includes('low') || q.includes('attendance') || q.includes('poor'))) {
    const completed = trainingSessions.filter((s) => s.status === 'completed')
    const bySession = {}
    for (const a of attendance) {
      ;(bySession[a.session_id] ||= []).push(a)
    }

    const sessionStats = completed
      .map((s) => {
        const marks = bySession[s.id] || []
        if (!marks.length) return null
        const attended = marks.filter((m) => m.status === 'present' || m.status === 'late').length
        const rate = attended / marks.length
        return { session: s, attended, marked: marks.length, rate }
      })
      .filter(Boolean)
      .sort((a, b) => a.rate - b.rate)

    if (!sessionStats.length) {
      return {
        answer: 'No completed training sessions have attendance marks recorded yet.',
        items: [],
      }
    }

    const low = sessionStats.filter((x) => x.rate < 0.75)
    const display = low.length ? low.slice(0, 6) : sessionStats.slice(0, 5)
    return {
      answer: low.length
        ? `${low.length} completed training session${low.length === 1 ? '' : 's'} recorded below 75% attendance:`
        : `All ${sessionStats.length} marked sessions are at 75%+ attendance. Lowest attended sessions:`,
      items: display.map((x) => ({
        label: x.session.title,
        meta: `${humanize(x.session.sport)} · ${formatDate(x.session.start_time)} · ${x.attended}/${x.marked} attended`,
        badge: formatPercent(x.rate),
        tone: x.rate < 0.6 ? 'danger' : x.rate < 0.75 ? 'warning' : 'neutral',
      })),
    }
  }

  // 5. Summarize club performance this month
  if (q.includes('summar') || q.includes('this month') || q.includes('club performance') || q.includes('overview')) {
    const now = Date.now()
    const recentRecords = performanceRecords.filter((r) => now - new Date(r.recorded_at).getTime() <= 30 * DAY_MS)
    const recentAttendance = attendance.filter((a) => now - new Date(a.created_at).getTime() <= 30 * DAY_MS)
    const attended = recentAttendance.filter((a) => a.status === 'present' || a.status === 'late').length
    const attRate = recentAttendance.length ? attended / recentAttendance.length : null
    const recentEvents = events.filter((e) => e.status === 'completed' && now - new Date(e.start_time).getTime() <= 30 * DAY_MS)
    const recentAchievements = achievements.filter((a) => now - new Date(a.awarded_at).getTime() <= 30 * DAY_MS)

    const sportRates = attendanceBySport(recentAttendance, athletesById)
    const topSport = sportRates[0]

    return {
      answer: `In the last 30 days, the club logged ${recentRecords.length} performance test(s), ${recentAttendance.length} attendance mark(s) (${attRate != null ? formatPercent(attRate) : '—'} attendance), ${recentEvents.length} completed competition(s), and ${recentAchievements.length} honour(s).`,
      items: [
        {
          label: 'Performance tests (30d)',
          meta: `${new Set(recentRecords.map((r) => r.athlete_id)).size} athletes tested across ${new Set(recentRecords.map((r) => r.metric)).size} metrics`,
          badge: `${recentRecords.length} tests`,
          tone: 'info',
        },
        {
          label: 'Attendance rate (30d)',
          meta: topSport ? `Highest sport: ${humanize(topSport.sport)} (${formatPercent(topSport.rate)})` : 'All completed sessions',
          badge: formatPercent(attRate),
          tone: attRate != null && attRate >= 0.8 ? 'success' : 'warning',
        },
        {
          label: 'Competitions & honours (30d)',
          meta: `${events.filter((e) => e.status === 'upcoming').length} upcoming fixtures scheduled`,
          badge: `${recentAchievements.length} awards`,
          tone: 'accent',
        },
      ],
    }
  }

  // 6. Which teams have upcoming tournaments?
  if (q.includes('tournament') || (q.includes('team') && q.includes('upcoming')) || q.includes('upcoming')) {
    const upcomingTournaments = events
      .filter((e) => e.type === 'tournament' && (e.status === 'upcoming' || e.status === 'live'))
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
    const allUpcoming = events
      .filter((e) => e.status === 'upcoming' || e.status === 'live')
      .sort((a, b) => a.start_time.localeCompare(b.start_time))

    if (!upcomingTournaments.length && !allUpcoming.length) {
      return {
        answer: 'There are currently no upcoming tournaments or fixtures scheduled in the club events calendar.',
        items: [],
      }
    }

    if (!upcomingTournaments.length) {
      return {
        answer: `There are 0 upcoming tournaments, though ${allUpcoming.length} other fixture(s)/event(s) are scheduled:`,
        items: allUpcoming.slice(0, 6).map((e) => ({
          label: e.team_id ? teamsById[e.team_id]?.name ?? e.title : e.title,
          meta: `${e.title} · ${formatDate(e.start_time)}`,
          badge: humanize(e.type),
          tone: 'info',
        })),
      }
    }

    return {
      answer: `${upcomingTournaments.length} upcoming tournament${upcomingTournaments.length === 1 ? '' : 's'} found across club squads:`,
      items: upcomingTournaments.map((e) => ({
        label: e.team_id ? `${teamsById[e.team_id]?.name ?? 'Squad'} — ${e.title}` : e.title,
        meta: `${e.sport ? humanize(e.sport) : 'Club'} · ${formatDate(e.start_time)} · ${facilitiesById[e.facility_id]?.name || e.location || 'Venue TBC'}`,
        badge: humanize(e.status),
        tone: 'accent',
      })),
    }
  }

  // Bonus: Finance / overdue payments
  if (q.includes('overdue') || q.includes('payment') || q.includes('fee') || q.includes('finance') || q.includes('revenue')) {
    if (!transactions.length) {
      return {
        answer: 'No transaction records are accessible in your current view (finance tables require owner or admin access in live mode).',
        items: [],
      }
    }
    const overdue = transactions.filter((t) => t.status === 'overdue')
    const pending = transactions.filter((t) => t.status === 'pending')
    const paidIncome = sumBy(transactions.filter((t) => t.type === 'income' && t.status === 'paid'), 'amount')
    return {
      answer: `Paid income totals ${formatCurrency(paidIncome)}. There are ${overdue.length} overdue (${formatCurrency(sumBy(overdue, 'amount'))}) and ${pending.length} pending (${formatCurrency(sumBy(pending, 'amount'))}) transaction(s).`,
      items: [...overdue, ...pending].slice(0, 6).map((t) => ({
        label: t.description || humanize(t.category),
        meta: `${athletesById[t.athlete_id]?.full_name ?? 'Club'} · ${formatDate(t.occurred_at)}`,
        badge: formatCurrency(t.amount, t.currency),
        tone: t.status === 'overdue' ? 'danger' : 'warning',
      })),
    }
  }

  // Bonus: Facility utilization
  if (q.includes('facilit') || q.includes('venue') || q.includes('court') || q.includes('pitch')) {
    const maint = facilities.filter((f) => f.status !== 'available')
    return {
      answer: `${facilities.filter((f) => f.status === 'available').length} of ${facilities.length} facilities are available (${maint.length} in maintenance/closed). ${bookings.filter((b) => b.status !== 'cancelled').length} active bookings and ${trainingSessions.filter((s) => s.status !== 'cancelled').length} sessions are scheduled.`,
      items: facilities.slice(0, 6).map((f) => ({
        label: f.name,
        meta: `${humanize(f.type)}${f.sport ? ` · ${humanize(f.sport)}` : ''} · cap ${f.capacity ?? '—'}`,
        badge: humanize(f.status),
        tone: f.status === 'available' ? 'success' : 'warning',
      })),
    }
  }

  // Bonus: Athlete name lookup
  const matchedAthlete = athletes.find((a) => q.includes(a.full_name.toLowerCase()) || q.includes(a.full_name.split(' ')[0].toLowerCase()))
  if (matchedAthlete) {
    const athAtt = attendance.filter((a) => a.athlete_id === matchedAthlete.id)
    const attended = athAtt.filter((a) => a.status === 'present' || a.status === 'late').length
    const athRecs = performanceRecords.filter((r) => r.athlete_id === matchedAthlete.id)
    const athAwards = achievements.filter((a) => a.athlete_id === matchedAthlete.id)
    return {
      answer: `${matchedAthlete.full_name} (${humanize(matchedAthlete.sport)}, ${teamsById[matchedAthlete.team_id]?.name ?? 'No squad'}) is ${humanize(matchedAthlete.skill_level)} with ${humanize(matchedAthlete.membership_status)} membership. Attendance: ${athAtt.length ? formatPercent(attended / athAtt.length) : 'No sessions logged'}.`,
      items: [
        ...athRecs.slice(-3).map((r) => {
          const def = getMetricDef(catalog, r.metric, r.unit)
          return {
            label: def.label,
            meta: `Recorded ${formatDate(r.recorded_at)}`,
            badge: formatMetricValue(r.value, r.unit),
            tone: 'info',
          }
        }),
        ...athAwards.slice(0, 2).map((aw) => ({
          label: aw.title,
          meta: aw.description || 'Club honour',
          badge: 'Honour',
          tone: 'accent',
        })),
      ],
    }
  }

  return {
    answer: `I query live club tables directly and cannot speculate beyond stored records. Currently loaded: ${athletes.length} athletes, ${attendance.length} attendance marks, ${performanceRecords.length} performance tests, ${events.length} events, and ${memberships.length} memberships. Try one of the suggested questions above or ask about attendance, improvements, memberships, sessions, tournaments, facilities, or overdue fees.`,
    items: [],
  }
}

export { PERFORMANCE_METRICS }

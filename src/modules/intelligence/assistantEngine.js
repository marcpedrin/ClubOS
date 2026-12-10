/**
 * CLUBOS club assistant: a rule-based query engine over the club's own data.
 * No external AI, no network. Every answer is computed from the rows passed in `ctx`,
 * so it can never state something the data doesn't support. Pure (no React); Node-testable.
 *
 * answerQuestion(question, ctx) -> {
 *   intent, title, summary, bullets?, table?: { columns, rows }, source, restricted?
 * }
 */
import { SPORTS } from '../../lib/contracts.js'
import { formatCurrency, formatDate, formatPercent, formatShortDate } from '../../lib/format.js'
import {
  DAY,
  atRiskAthletes,
  attendanceByAthlete,
  attendanceBySport,
  engagement,
  expiringMemberships,
  facilityUtilization,
  isAttended,
  lowAttendanceSessions,
  monthBounds,
  topImprovers,
} from './insightUtils.js'

export const SUGGESTED_QUESTIONS = [
  'Which athletes have attendance below 50%?',
  'Which athletes improved the most?',
  'Which memberships expire soon?',
  'Which training sessions have low attendance?',
  'Summarize club performance this month',
  'Which teams have upcoming tournaments?',
]

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function detectSport(q) {
  return SPORTS.find((s) => new RegExp(`\\b${s.slug}\\b`).test(q))?.slug ?? null
}

/** 'this month' | 'last 30 days' | 'this week' | null (all recorded data). */
function detectWindow(q, now) {
  if (/this month/.test(q)) return { ...monthBounds(now), label: 'this month' }
  if (/(last|past) (30|thirty) days|past month|last month/.test(q)) return { from: now.getTime() - 30 * DAY, to: now.getTime() + DAY, label: 'in the last 30 days' }
  if (/this week|last 7 days|past week/.test(q)) return { from: now.getTime() - 7 * DAY, to: now.getTime() + DAY, label: 'in the last 7 days' }
  return null
}

function inWindow(iso, win) {
  if (!win) return true
  const t = new Date(iso).getTime()
  return t >= win.from && t < win.to
}

const col = (key, header, align) => ({ key, header, align })

function restricted(intent, title, what) {
  return { intent, title, restricted: true, summary: `${what} is restricted to club owners and administrators, so I can't answer that for your role.`, source: 'Access is enforced by the database (row-level security).' }
}

// ------------------------------------------------------------------ intents

function attendanceBelow(q, ctx, now) {
  const m = q.match(/(?:below|under|less than|lower than|worse than|<)\s*(\d{1,3})\s*%?/)
  const threshold = m ? Math.min(100, Number(m[1])) / 100 : 0.7
  const sport = detectSport(q)
  const win = detectWindow(q, now)
  const sessionStart = Object.fromEntries(ctx.sessions.map((s) => [s.id, s.start_time]))
  const attendance = ctx.attendance.filter((a) => inWindow(sessionStart[a.session_id], win))
  const { perAthlete } = attendanceByAthlete({ attendance, sessions: ctx.sessions })
  const athletes = ctx.athletes.filter((a) => !sport || a.sport === sport)
  const rows = atRiskAthletes({ athletes, perAthlete, threshold, minSessions: 3 })
  const pct = Math.round(threshold * 100)
  const scope = `${sport ? `${cap(sport)} ` : ''}active athletes with at least 3 recorded sessions${win ? ` ${win.label}` : ''}`
  const teamName = (a) => ctx.teams.find((t) => t.id === a.team_id)?.name ?? cap(a.sport)
  if (!rows.length) {
    const lowest = athletes
      .filter((a) => a.membership_status === 'active' && perAthlete[a.id]?.total >= 3)
      .map((a) => ({ a, rate: perAthlete[a.id].attended / perAthlete[a.id].total }))
      .sort((x, y) => x.rate - y.rate)[0]
    return { intent: 'attendance_below', title: `Attendance below ${pct}%`, summary: `Nobody is below ${pct}%.${lowest ? ` The lowest is ${lowest.a.full_name} at ${formatPercent(lowest.rate)}.` : ''}`, source: `Checked ${scope}, from ${attendance.length} attendance records.` }
  }
  return {
    intent: 'attendance_below',
    title: `Attendance below ${pct}%`,
    summary: `${plural(rows.length, 'athlete')} attended under ${pct}% of their recorded sessions. The lowest is ${rows[0].athlete.full_name} at ${formatPercent(rows[0].rate)}.`,
    table: {
      columns: [col('athlete', 'Athlete'), col('team', 'Squad'), col('rate', 'Attendance', 'right'), col('sessions', 'Sessions', 'right'), col('last', 'Last attended', 'right')],
      rows: rows.slice(0, 12).map((r) => ({ id: r.id, athlete: r.athlete.full_name, team: teamName(r.athlete), rate: formatPercent(r.rate), sessions: `${r.attended}/${r.total}`, last: r.last ? formatDate(r.last) : 'Never' })),
    },
    source: `Checked ${scope}, from ${attendance.length} attendance records.`,
  }
}

function improvers(q, ctx) {
  const sport = detectSport(q)
  const athletesById = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  const rows = topImprovers({ performance: ctx.performance, athletesById, limit: 5, sport })
  const scope = `${sport ? `${cap(sport)} ` : ''}athletes with at least 3 tests of one metric`
  if (!rows.length) return { intent: 'improvers', title: 'Most improved athletes', summary: 'There are not enough repeated test results to measure improvement yet.', source: `Checked ${scope}.` }
  const top = rows[0]
  return {
    intent: 'improvers',
    title: 'Most improved athletes',
    summary: `${top.athlete.full_name} improved the most: ${top.label.toLowerCase()} went from ${top.first} to ${top.last} ${top.unit} (+${top.change.toFixed(1)}%).`,
    table: {
      columns: [col('athlete', 'Athlete'), col('metric', 'Metric'), col('range', 'First to latest', 'right'), col('gain', 'Gain', 'right')],
      rows: rows.map((r) => ({ id: r.id, athlete: r.athlete.full_name, metric: r.label, range: `${r.first} to ${r.last} ${r.unit}`, gain: `+${r.change.toFixed(1)}%` })),
    },
    source: `Compared first and latest result per athlete and metric, from ${ctx.performance.length} performance records. Lower-is-better metrics (times) are scored accordingly.`,
  }
}

function membershipsExpiring(q, ctx, now) {
  if (!ctx.isAdmin) return restricted('memberships_expire', 'Memberships expiring soon', 'Membership data')
  const n = q.match(/(\d{1,3})\s*days?/)
  const days = n ? Number(n[1]) : /this week|next week|week/.test(q) ? 7 : 30
  const athletesById = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  const rows = expiringMemberships({ memberships: ctx.memberships, athletesById, days, now })
  if (!rows.length) return { intent: 'memberships_expire', title: 'Memberships expiring soon', summary: `No active membership ends in the next ${days} days.`, source: `Checked ${ctx.memberships.length} memberships.` }
  return {
    intent: 'memberships_expire',
    title: 'Memberships expiring soon',
    summary: `${plural(rows.length, 'membership')} ${rows.length === 1 ? 'ends' : 'end'} in the next ${days} days. The first is ${rows[0].athlete?.full_name ?? 'an athlete'}, on ${formatDate(rows[0].membership.end_date)}.`,
    table: {
      columns: [col('athlete', 'Athlete'), col('plan', 'Plan'), col('ends', 'Ends', 'right'), col('left', 'Days left', 'right')],
      rows: rows.slice(0, 12).map((r) => ({ id: r.id, athlete: r.athlete?.full_name ?? 'Unknown', plan: r.membership.plan, ends: formatDate(r.membership.end_date), left: r.days })),
    },
    source: `Checked ${ctx.memberships.length} memberships for end dates within ${days} days.`,
  }
}

function lowAttendanceSessionsAnswer(q, ctx, now) {
  const win = detectWindow(q, now)
  const sessions = ctx.sessions.filter((s) => inWindow(s.start_time, win))
  const rows = lowAttendanceSessions({ sessions, attendance: ctx.attendance, threshold: 0.6, minRecorded: 5, limit: 8 })
  const source = `Checked ${sessions.filter((s) => s.status === 'completed').length} completed sessions${win ? ` ${win.label}` : ''} that have at least 5 register entries.`
  if (!rows.length) return { intent: 'low_sessions', title: 'Sessions with low attendance', summary: 'No completed session is below 60% attendance.', source }
  return {
    intent: 'low_sessions',
    title: 'Sessions with low attendance',
    summary: `${plural(rows.length, 'completed session')} had under 60% attendance. The lowest was "${rows[0].session.title}" on ${formatDate(rows[0].session.start_time)} at ${formatPercent(rows[0].rate)}.`,
    table: {
      columns: [col('title', 'Session'), col('date', 'Date'), col('attended', 'Attended', 'right'), col('rate', 'Rate', 'right')],
      rows: rows.map((r) => ({ id: r.id, title: r.session.title, date: formatDate(r.session.start_time), attended: `${r.attended}/${r.total}`, rate: formatPercent(r.rate) })),
    },
    source,
  }
}

function tournamentsAnswer(ctx, now) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const open = ctx.tournaments.filter((t) => t.status !== 'completed').sort((a, b) => (a.start_date > b.start_date ? 1 : -1))
  if (!open.length) return { intent: 'tournaments', title: 'Upcoming tournaments', summary: 'There are no upcoming or in-progress tournaments.', source: `Checked ${ctx.tournaments.length} tournaments.` }
  const rows = open.map((t) => {
    const entries = ctx.entries.filter((e) => e.tournament_id === t.id)
    const clubTeams = entries.filter((e) => e.team_id).map((e) => ctx.teams.find((x) => x.id === e.team_id)?.name).filter(Boolean)
    return { id: t.id, name: t.name, sport: cap(t.sport), date: formatDate(t.start_date), status: t.status === 'in_progress' ? 'In progress' : 'Draft', teams: clubTeams.length ? clubTeams.join(', ') : 'No club team yet', entered: `${entries.length}/${t.max_teams}`, clubTeams }
  })
  const teams = [...new Set(rows.flatMap((r) => r.clubTeams))]
  return {
    intent: 'tournaments',
    title: 'Teams with upcoming tournaments',
    summary: `${plural(open.length, 'tournament')} not yet finished. ${teams.length ? `Club teams entered: ${teams.join(', ')}.` : 'No club team has entered yet.'}`,
    table: {
      columns: [col('name', 'Tournament'), col('sport', 'Sport'), col('date', 'Starts'), col('status', 'Status'), col('teams', 'Club teams'), col('entered', 'Teams', 'right')],
      rows: rows.map(({ clubTeams, ...r }) => r),
    },
    source: `Checked ${ctx.tournaments.length} tournaments and ${ctx.entries.length} team entries.`,
  }
}

function outstandingPayments(ctx) {
  if (!ctx.isAdmin) return restricted('outstanding', 'Outstanding payments', 'Finance data')
  const athletesById = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  const rows = ctx.transactions
    .filter((t) => t.type === 'income' && (t.status === 'overdue' || t.status === 'pending'))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'overdue' ? -1 : 1))
  const total = rows.reduce((s, t) => s + Number(t.amount), 0)
  const overdue = rows.filter((t) => t.status === 'overdue')
  if (!rows.length) return { intent: 'outstanding', title: 'Outstanding payments', summary: 'Every recorded payment is up to date.', source: `Checked ${ctx.transactions.length} transactions.` }
  return {
    intent: 'outstanding',
    title: 'Outstanding payments',
    summary: `${formatCurrency(total)} is outstanding across ${plural(rows.length, 'payment')}; ${overdue.length} ${overdue.length === 1 ? 'is' : 'are'} overdue (${formatCurrency(overdue.reduce((s, t) => s + Number(t.amount), 0))}).`,
    table: {
      columns: [col('who', 'Payment'), col('amount', 'Amount', 'right'), col('status', 'Status', 'right')],
      rows: rows.slice(0, 12).map((t) => ({ id: t.id, who: athletesById[t.athlete_id]?.full_name ? `${athletesById[t.athlete_id].full_name}, ${t.description}` : t.description, amount: formatCurrency(t.amount, t.currency), status: cap(t.status) })),
    },
    source: `Checked ${ctx.transactions.length} transactions for pending or overdue income.`,
  }
}

function sportAttendance(ctx, now) {
  const athletesById = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  let win = monthBounds(now)
  let label = 'this month'
  let rows = attendanceBySport({ attendance: ctx.attendance, sessions: ctx.sessions, athletesById, ...win })
  if (!rows.length) {
    rows = attendanceBySport({ attendance: ctx.attendance, sessions: ctx.sessions, athletesById })
    label = 'across all recorded sessions'
  }
  if (!rows.length) return { intent: 'sport_attendance', title: 'Attendance by sport', summary: 'There is not enough attendance data yet.', source: 'No sport has 5 or more register entries.' }
  return {
    intent: 'sport_attendance',
    title: 'Attendance by sport',
    summary: `${cap(rows[0].sport)} has the highest attendance ${label} (${formatPercent(rows[0].rate)}); ${cap(rows[rows.length - 1].sport)} has the lowest (${formatPercent(rows[rows.length - 1].rate)}).`,
    table: { columns: [col('sport', 'Sport'), col('rate', 'Attendance', 'right'), col('records', 'Register entries', 'right')], rows: rows.map((r) => ({ id: r.sport, sport: cap(r.sport), rate: formatPercent(r.rate), records: r.total })) },
    source: `Sports with at least 5 register entries ${label}.`,
  }
}

function facilityUse(ctx, now) {
  const rows = facilityUtilization({ facilities: ctx.facilities, sessions: ctx.sessions, bookings: ctx.bookings, now, days: 30 })
  if (!rows.length) return { intent: 'facilities', title: 'Facility use', summary: 'No facilities are set up yet.', source: 'No facilities found.' }
  return {
    intent: 'facilities',
    title: 'Facility use, last 30 days',
    summary: `${rows[0].facility.name} is the busiest (${rows[0].hours} h booked or used, ${formatPercent(rows[0].utilization)} of a 12-hour day); ${rows[rows.length - 1].facility.name} is the quietest (${rows[rows.length - 1].hours} h).`,
    table: { columns: [col('name', 'Facility'), col('hours', 'Hours used', 'right'), col('util', 'Utilisation', 'right')], rows: rows.map((r) => ({ id: r.id, name: r.facility.name, hours: r.hours, util: formatPercent(r.utilization) })) },
    source: 'Hours of non-cancelled sessions and bookings over 30 days, against 12 operating hours a day.',
  }
}

function nextEvents(ctx, now) {
  const rows = ctx.events.filter((e) => (e.status === 'upcoming' || e.status === 'live') && new Date(e.start_time).getTime() >= now.getTime() - DAY).sort((a, b) => (a.start_time > b.start_time ? 1 : -1)).slice(0, 8)
  if (!rows.length) return { intent: 'events', title: 'Upcoming fixtures and events', summary: 'No upcoming fixtures or events are scheduled.', source: `Checked ${ctx.events.length} events.` }
  return {
    intent: 'events',
    title: 'Upcoming fixtures and events',
    summary: `${plural(rows.length, 'event')} coming up. Next: ${rows[0].title} on ${formatDate(rows[0].start_time)}.`,
    table: { columns: [col('title', 'Event'), col('date', 'Date'), col('type', 'Type'), col('where', 'Venue', 'right')], rows: rows.map((e) => ({ id: e.id, title: e.title, date: formatShortDate(e.start_time), type: cap(e.type), where: e.location ?? '' })) },
    source: `Checked ${ctx.events.length} events.`,
  }
}

function engagementAnswer(ctx, now) {
  const e = engagement({ athletes: ctx.athletes, attendance: ctx.attendance, sessions: ctx.sessions, now, days: 30 })
  if (e.rate == null) return { intent: 'engagement', title: 'Member engagement', summary: 'There are no active members to measure.', source: 'No active members.' }
  return { intent: 'engagement', title: 'Member engagement', summary: `${e.engaged} of ${e.active} active members (${formatPercent(e.rate)}) attended at least one session in the last 30 days.`, source: `Checked ${ctx.attendance.length} attendance records against ${e.active} active members.` }
}

function monthlySummary(ctx, now) {
  const { from, to } = monthBounds(now)
  const label = now.toLocaleString('en-GB', { month: 'long', year: 'numeric' })
  const sessionsThisMonth = ctx.sessions.filter((s) => inWindow(s.start_time, { from, to }))
  const held = sessionsThisMonth.filter((s) => s.status === 'completed')
  const cancelled = sessionsThisMonth.filter((s) => s.status === 'cancelled')
  const ids = new Set(held.map((s) => s.id))
  const att = ctx.attendance.filter((a) => ids.has(a.session_id))
  const attended = att.filter((a) => isAttended(a.status)).length
  const playedEvents = ctx.events.filter((e) => e.status === 'completed' && inWindow(e.start_time, { from, to }))
  const record = { W: 0, D: 0, L: 0 }
  for (const e of playedEvents) if (/^[WDL]\s/.test(e.result ?? '')) record[e.result[0]] += 1
  const joined = ctx.athletes.filter((a) => inWindow(a.joined_at, { from, to }))
  const athletesById = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  const top = topImprovers({ performance: ctx.performance, athletesById, limit: 1 })[0]
  const bullets = []
  bullets.push(`${plural(held.length, 'training session')} ${held.length === 1 ? 'was' : 'were'} held${cancelled.length ? `, ${cancelled.length} cancelled` : ''}.`)
  if (att.length) bullets.push(`Attendance was ${formatPercent(attended / att.length)} across ${att.length} register entries.`)
  if (playedEvents.length) bullets.push(`${plural(playedEvents.length, 'event')} played${record.W + record.D + record.L ? `: ${record.W} won, ${record.D} drawn, ${record.L} lost` : ''}.`)
  if (joined.length) bullets.push(`${plural(joined.length, 'athlete')} joined the club.`)
  if (top) bullets.push(`Biggest improver: ${top.athlete.full_name}, ${top.label.toLowerCase()} +${top.change.toFixed(1)}%.`)
  if (ctx.isAdmin) {
    const income = ctx.transactions.filter((t) => t.type === 'income' && t.status === 'paid' && inWindow(t.occurred_at, { from, to })).reduce((s, t) => s + Number(t.amount), 0)
    const out = ctx.transactions.filter((t) => t.type === 'income' && (t.status === 'pending' || t.status === 'overdue')).reduce((s, t) => s + Number(t.amount), 0)
    bullets.push(`${formatCurrency(income)} income collected this month; ${formatCurrency(out)} still outstanding.`)
  }
  return {
    intent: 'monthly_summary',
    title: `Club summary, ${label}`,
    summary: bullets.length ? `Here is what the data shows for ${label}.` : `There is no recorded activity for ${label} yet.`,
    bullets,
    source: `Computed from ${sessionsThisMonth.length} sessions, ${att.length} register entries, ${playedEvents.length} events and ${ctx.athletes.length} athletes.`,
  }
}

// ------------------------------------------------------------------ routing

const RULES = [
  { intent: 'low_sessions', test: (q) => /(session|class|training)/.test(q) && /(low|lowest|poor|quiet|empty|worst)/.test(q) && /(attendance|turnout|attended)/.test(q), run: lowAttendanceSessionsAnswer },
  { intent: 'attendance_below', test: (q) => /(attendance|attend|miss|skip|absent|drop(ping)? out|at risk)/.test(q) && /(athlete|player|member|who|which|below|under|less than|at risk|dropping|miss)/.test(q) && !/(sport|highest|best|top)/.test(q), run: attendanceBelow },
  { intent: 'sport_attendance', test: (q) => /attendance/.test(q) && /(sport|highest|best|top|most)/.test(q), run: (q, ctx, now) => sportAttendance(ctx, now) },
  { intent: 'improvers', test: (q) => /(improv|progress|biggest gain|most gain|better)/.test(q), run: (q, ctx) => improvers(q, ctx) },
  { intent: 'memberships_expire', test: (q) => /(expir|renew|lapse|run out|end soon)/.test(q), run: membershipsExpiring },
  { intent: 'tournaments', test: (q) => /(tournament|cup|knockout|bracket)/.test(q), run: (q, ctx, now) => tournamentsAnswer(ctx, now) },
  { intent: 'outstanding', test: (q) => /(outstanding|overdue|unpaid|owe|owed|arrears|payment)/.test(q), run: (q, ctx) => outstandingPayments(ctx) },
  { intent: 'facilities', test: (q) => /(facilit|pitch|court|pool|venue|utili[sz]ation)/.test(q) && /(busy|busiest|use|used|utili|quiet|booked)/.test(q), run: (q, ctx, now) => facilityUse(ctx, now) },
  { intent: 'events', test: (q) => /(next|upcoming|coming up).*(fixture|match|event|game)|fixtures?/.test(q), run: (q, ctx, now) => nextEvents(ctx, now) },
  { intent: 'engagement', test: (q) => /engag/.test(q), run: (q, ctx, now) => engagementAnswer(ctx, now) },
  { intent: 'monthly_summary', test: (q) => /(summar|overview|recap|how is|how are|how's|state of|performance)/.test(q), run: (q, ctx, now) => monthlySummary(ctx, now) },
]

export function answerQuestion(question, ctx) {
  const q = String(question ?? '').toLowerCase().trim()
  const now = ctx.now ?? new Date()
  if (!q) return unknown()
  for (const rule of RULES) {
    if (rule.test(q)) return rule.run(q, ctx, now)
  }
  return unknown()
}

function unknown() {
  return {
    intent: 'unknown',
    title: "I can't answer that yet",
    summary: 'I answer from your club data using fixed rules, so I only reply when I can back it up. Try one of these:',
    bullets: SUGGESTED_QUESTIONS,
    source: 'No answer was generated.',
  }
}

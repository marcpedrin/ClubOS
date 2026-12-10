import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Bot, CalendarClock, Gauge, HeartPulse, LayoutGrid, MapPin, Sparkles, TrendingUp, Trophy, UserX, Wallet } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, Tabs } from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { formatCurrency, formatDate, formatPercent, formatShortDate } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'
import ClubAssistant from './ClubAssistant'
import {
  atRiskAthletes,
  attendanceByAthlete,
  attendanceBySport,
  attendanceByTeam,
  competitionParticipation,
  engagement,
  expiringMemberships,
  facilityUtilization,
  monthBounds,
  topImprovers,
  weeklyAttendance,
} from './insightUtils'

const SEVERITY = {
  attention: { label: 'Needs attention', tone: 'danger', icon: AlertTriangle, color: 'text-danger' },
  watch: { label: 'Keep an eye on', tone: 'warning', icon: CalendarClock, color: 'text-warning' },
  good: { label: 'Going well', tone: 'success', icon: TrendingUp, color: 'text-success' },
}
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/**
 * Club Intelligence: health KPIs and insights computed from attendance, performance, membership, finance,
 * competition and facility data, plus a conversational assistant. Every claim is derived from records.
 * (No LLM: a future upgrade would call a Supabase Edge Function so no API key reaches the browser.)
 */
export default function ClubIntelligence() {
  const navigate = useNavigate()
  const { isAdmin } = usePermissions()
  const [tab, setTab] = useState('insights')

  const attendance = useCollection('attendance')
  const sessions = useCollection('training_sessions')
  const performance = useCollection('performance_records')
  const memberships = useCollection('memberships')
  const transactions = useCollection('transactions')
  const events = useCollection('events')
  const entries = useCollection('tournament_entries')
  const facilities = useCollection('facilities')
  const bookings = useCollection('bookings')
  const { data: athletes, byId: athletesById, loading: athletesLoading, error: athletesError } = useLookup('athletes')
  const { byId: teamsById } = useLookup('teams')

  const loading = [attendance, sessions, performance, memberships, transactions, events, entries, facilities, bookings].some((c) => c.loading) || athletesLoading
  const error = attendance.error || sessions.error || athletesError || performance.error

  const model = useMemo(() => {
    const now = new Date()
    const { perAthlete, overall } = attendanceByAthlete({ attendance: attendance.data, sessions: sessions.data })
    const atRisk = atRiskAthletes({ athletes, perAthlete })
    const trend = weeklyAttendance({ attendance: attendance.data, sessions: sessions.data, weeks: 6 }).map((w) => ({ week: formatShortDate(new Date(w.ts)), rate: w.rate }))
    const byTeam = attendanceByTeam({ attendance: attendance.data, athletesById }).map((t) => ({ team: teamsById[t.teamId]?.name ?? 'Unassigned', rate: t.rate }))
    const improvers = topImprovers({ performance: performance.data, athletesById })
    const overdue = transactions.data.filter((t) => t.type === 'income' && t.status === 'overdue')
    const pending = transactions.data.filter((t) => t.type === 'income' && t.status === 'pending')
    const outstanding = sumBy(overdue, 'amount') + sumBy(pending, 'amount')
    const expiring = expiringMemberships({ memberships: memberships.data, athletesById, days: 30, now })
    const expiringWeek = expiring.filter((e) => e.days <= 7)
    const eng = engagement({ athletes, attendance: attendance.data, sessions: sessions.data, now })
    const participation = competitionParticipation({ athletes, entries: entries.data, events: events.data })
    const facilitiesUse = facilityUtilization({ facilities: facilities.data, sessions: sessions.data, bookings: bookings.data, now })
    const sportMonth = attendanceBySport({ attendance: attendance.data, sessions: sessions.data, athletesById, ...monthBounds(now) })
    const sports = sportMonth.length ? sportMonth : attendanceBySport({ attendance: attendance.data, sessions: sessions.data, athletesById })
    return { overall, atRisk, trend, byTeam, improvers, overdue, outstanding, expiring, expiringWeek, eng, participation, facilitiesUse, sports, sportsLabel: sportMonth.length ? 'this month' : 'across all sessions' }
  }, [attendance.data, sessions.data, performance.data, memberships.data, transactions.data, events.data, entries.data, facilities.data, bookings.data, athletes, athletesById, teamsById])

  const insights = useMemo(() => {
    const list = []
    const { atRisk, overdue, expiring, expiringWeek, improvers, byTeam, overall, eng, participation, facilitiesUse, sports, sportsLabel } = model
    if (atRisk.length) {
      const names = atRisk.slice(0, 3).map((x) => `${x.athlete.full_name} (${formatPercent(x.rate)})`).join(', ')
      list.push({ severity: 'attention', title: `${plural(atRisk.length, 'athlete')} at risk of dropping out`, body: `Attending under 70% of recorded sessions: ${names}${atRisk.length > 3 ? ' and others' : ''}.`, action: { label: 'View athletes', to: '/people' } })
    }
    if (isAdmin && overdue.length) list.push({ severity: 'attention', title: `${plural(overdue.length, 'membership payment')} overdue`, body: `${formatCurrency(sumBy(overdue, 'amount'))} to collect. A reminder before the next billing cycle protects monthly income.`, action: { label: 'Open finance', to: '/finance' } })
    if (isAdmin && expiringWeek.length) list.push({ severity: 'attention', title: `${plural(expiringWeek.length, 'membership')} ${expiringWeek.length === 1 ? 'expires' : 'expire'} this week`, body: 'Renew now to avoid lapsed members and gaps in income.', action: { label: 'Review memberships', to: '/people' } })
    else if (isAdmin && expiring.length) list.push({ severity: 'watch', title: `${plural(expiring.length, 'membership')} ${expiring.length === 1 ? 'expires' : 'expire'} within 30 days`, body: 'Renewing early avoids lapsed members and gaps in income.', action: { label: 'Review memberships', to: '/people' } })
    if (eng.rate != null && eng.rate < 0.75) list.push({ severity: 'watch', title: `Only ${formatPercent(eng.rate)} of active members trained in the last 30 days`, body: `${eng.engaged} of ${eng.active} active members attended at least one session.`, action: { label: 'Open training', to: '/training' } })
    if (byTeam.length > 1 && byTeam[byTeam.length - 1].rate < 80) list.push({ severity: 'watch', title: `Lowest attendance: ${byTeam[byTeam.length - 1].team} (${byTeam[byTeam.length - 1].rate}%)`, body: 'Consider checking session times and venues with the coach.', action: { label: 'Open training', to: '/training' } })
    const quiet = facilitiesUse.filter((f) => f.facility.status === 'available').slice(-1)[0]
    if (quiet && quiet.utilization < 0.1) list.push({ severity: 'watch', title: `${quiet.facility.name} is barely used`, body: `${quiet.hours} hours booked or used in 30 days. It could take more sessions or hire.`, action: { label: 'Open facilities', to: '/facilities' } })
    if (improvers[0]) list.push({ severity: 'good', title: `${improvers[0].athlete.full_name} improved ${improvers[0].change.toFixed(1)}% in ${improvers[0].label.toLowerCase()}`, body: `From ${improvers[0].first} to ${improvers[0].last} ${improvers[0].unit} across their recorded tests.`, action: { label: 'See performance', to: '/performance' } })
    if (sports.length > 1) list.push({ severity: 'good', title: `${humanize(sports[0].sport)} has the highest attendance ${sportsLabel} (${formatPercent(sports[0].rate)})`, body: `${humanize(sports[sports.length - 1].sport)} is lowest at ${formatPercent(sports[sports.length - 1].rate)}.`, action: null })
    if (participation.rate != null && participation.rate >= 0.5) list.push({ severity: 'good', title: `${formatPercent(participation.rate)} of athletes are in squads that entered competitions`, body: `${participation.participating} of ${participation.athletes} athletes across ${plural(participation.teams, 'team')}.`, action: { label: 'See competitions', to: '/competitions' } })
    if (overall != null && overall >= 0.8) list.push({ severity: 'good', title: `Club-wide attendance is ${formatPercent(overall)}`, body: 'Healthy turnout across all recorded sessions.', action: null })
    const order = { attention: 0, watch: 1, good: 2 }
    return list.sort((a, b) => order[a.severity] - order[b.severity])
  }, [model, isAdmin])

  if (error) return <ErrorState error={error} onRetry={() => [attendance, sessions, performance].forEach((r) => r.refresh())} />
  const adminOnly = (value) => (isAdmin ? value : 'Admins only')
  const busiest = model.facilitiesUse[0]

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Club Intelligence"
        description="Signals that need your attention, computed from attendance, performance, membership, finance and facility data. Ask the assistant anything the data can answer."
      />

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'insights', label: 'Club health', icon: HeartPulse, count: loading ? undefined : insights.length },
          { value: 'assistant', label: 'Ask CLUBOS', icon: Bot },
        ]}
      />

      {tab === 'assistant' ? (
        <ClubAssistant />
      ) : loading ? (
        <LoadingState label="Analysing club data" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard glow label="Attendance rate" value={formatPercent(model.overall)} icon={Gauge} hint="present or late, all recorded sessions" />
            <StatCard label="Athletes at risk" value={model.atRisk.length} icon={UserX} hint="attending under 70%" />
            <StatCard label="Outstanding payments" value={adminOnly(formatCurrency(model.outstanding))} icon={Wallet} hint={isAdmin ? `${model.overdue.length} overdue` : 'finance is restricted'} />
            <StatCard label="Expiring in 30 days" value={adminOnly(model.expiring.length)} icon={CalendarClock} hint={isAdmin ? `${model.expiringWeek.length} this week` : 'memberships are restricted'} />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Member engagement" value={formatPercent(model.eng.rate)} icon={HeartPulse} hint={`${model.eng.engaged} of ${model.eng.active} active members, last 30 days`} />
            <StatCard label="Competition participation" value={formatPercent(model.participation.rate)} icon={Trophy} hint={`${model.participation.participating} of ${model.participation.athletes} athletes`} />
            <StatCard label="Busiest facility" value={busiest ? busiest.facility.name : '—'} icon={MapPin} hint={busiest ? `${formatPercent(busiest.utilization)} of a 12-hour day` : undefined} />
            <StatCard label="Best-attending sport" value={model.sports[0] ? humanize(model.sports[0].sport) : '—'} icon={LayoutGrid} hint={model.sports[0] ? `${formatPercent(model.sports[0].rate)} ${model.sportsLabel}` : undefined} />
          </div>

          <div className="mt-6">
            {insights.length ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {insights.map((i) => {
                  const sev = SEVERITY[i.severity]
                  return (
                    <Card key={i.title}>
                      <div className="flex items-center justify-between gap-3">
                        <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-elevated ${sev.color}`}>
                          <sev.icon size={18} />
                        </span>
                        <Badge tone={sev.tone}>{sev.label}</Badge>
                      </div>
                      <h3 className="mt-4 text-[15px] font-semibold text-fg">{i.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{i.body}</p>
                      {i.action && (
                        <Button variant="ghost" size="sm" iconRight={ArrowRight} className="-ml-3 mt-3" onClick={() => navigate(i.action.to)}>
                          {i.action.label}
                        </Button>
                      )}
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card>
                <EmptyState icon={Sparkles} title="No insights yet" description="Insights appear once there is attendance, performance and finance data." />
              </Card>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card title="Attendance trend" description="Share of athletes present or late, last six weeks">
              <TrendChart data={model.trend} xKey="week" series={[{ key: 'rate', name: 'Attendance' }]} yDomain={[0, 100]} valueFormatter={(v) => `${v}%`} />
            </Card>
            <Card title="Attendance by squad" description="Lowest-attending squads need a conversation first">
              <BarChart data={model.byTeam} xKey="team" layout="vertical" series={[{ key: 'rate', name: 'Attendance' }]} valueFormatter={(v) => `${v}%`} height={Math.max(240, model.byTeam.length * 34)} />
            </Card>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card title="Athletes at risk" description="Active members attending under 70% of recorded sessions" padding="none">
              <DataTable
                rows={model.atRisk.slice(0, 8)}
                emptyIcon={UserX}
                emptyTitle="No athletes at risk"
                emptyDescription="Everyone is attending regularly."
                columns={[
                  { key: 'athlete', header: 'Athlete', render: (r) => <AvatarLabel name={r.athlete.full_name} secondary={teamsById[r.athlete.team_id]?.name ?? humanize(r.athlete.sport)} /> },
                  { key: 'rate', header: 'Attendance', align: 'right', render: (r) => <span className="text-danger">{formatPercent(r.rate)}</span> },
                  { key: 'sessions', header: 'Sessions', align: 'right', hideOnMobile: true, render: (r) => `${r.attended}/${r.total}` },
                  { key: 'last', header: 'Last attended', align: 'right', hideOnMobile: true, render: (r) => (r.last ? formatDate(r.last) : 'Never') },
                ]}
              />
            </Card>
            <Card title="Top improvers" description="Biggest gain between first and latest test, at least three tests" padding="none">
              <DataTable
                rows={model.improvers}
                emptyIcon={TrendingUp}
                emptyTitle="Not enough test results yet"
                columns={[
                  { key: 'athlete', header: 'Athlete', render: (r) => <AvatarLabel name={r.athlete.full_name} secondary={r.label} /> },
                  { key: 'range', header: 'First to latest', align: 'right', hideOnMobile: true, render: (r) => `${r.first} to ${r.last} ${r.unit}` },
                  { key: 'change', header: 'Gain', align: 'right', render: (r) => <span className="text-success">+{r.change.toFixed(1)}%</span> },
                ]}
              />
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Gauge,
  Sparkles,
  TrendingUp,
  UserX,
  Wallet,
} from 'lucide-react'
import {
  AvatarLabel,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatCurrency, formatDate, formatPercent, formatShortDate } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'

const DAY = 86400000
const ATTENDED = new Set(['present', 'late'])

/** Monday 00:00 (local) of the week containing `iso`. */
function weekStart(iso) {
  const d = new Date(iso)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

const SEVERITY = {
  attention: { label: 'Needs attention', tone: 'danger', icon: AlertTriangle, color: 'text-danger' },
  watch: { label: 'Keep an eye on', tone: 'warning', icon: CalendarClock, color: 'text-warning' },
  good: { label: 'Going well', tone: 'success', icon: TrendingUp, color: 'text-success' },
}

/**
 * Club Intelligence: rule-based insights computed from attendance, performance, membership and finance data.
 * (No LLM: a future upgrade would call a Supabase Edge Function so no API key reaches the browser.)
 */
export default function ClubIntelligence() {
  const navigate = useNavigate()
  const { isAdmin } = usePermissions()

  const attendance = useCollection('attendance')
  const sessions = useCollection('training_sessions')
  const performance = useCollection('performance_records')
  const memberships = useCollection('memberships')
  const transactions = useCollection('transactions')
  const { data: athletes, byId: athletesById, loading: athletesLoading, error: athletesError } = useLookup('athletes')
  const { byId: teamsById } = useLookup('teams')

  const loading =
    attendance.loading || sessions.loading || performance.loading || athletesLoading || memberships.loading || transactions.loading
  const error = attendance.error || sessions.error || athletesError || performance.error

  const model = useMemo(() => {
    const sessionStart = Object.fromEntries(sessions.data.map((s) => [s.id, s.start_time]))

    // ---- attendance per athlete, per week, per team
    const perAthlete = {}
    const perWeek = {}
    const perTeam = {}
    let attendedTotal = 0
    for (const a of attendance.data) {
      const ok = ATTENDED.has(a.status)
      const athlete = athletesById[a.athlete_id]
      const start = sessionStart[a.session_id]
      const row = (perAthlete[a.athlete_id] ||= { attended: 0, total: 0, last: null })
      row.total += 1
      if (ok) {
        row.attended += 1
        attendedTotal += 1
        if (start && (!row.last || start > row.last)) row.last = start
      }
      if (start) {
        const w = (perWeek[weekStart(start)] ||= { attended: 0, total: 0 })
        w.total += 1
        if (ok) w.attended += 1
      }
      if (athlete?.team_id) {
        const t = (perTeam[athlete.team_id] ||= { attended: 0, total: 0 })
        t.total += 1
        if (ok) t.attended += 1
      }
    }
    const overallRate = attendance.data.length ? attendedTotal / attendance.data.length : null

    const trend = Object.entries(perWeek)
      .map(([ts, v]) => ({ ts: Number(ts), rate: Math.round((v.attended / v.total) * 100) }))
      .sort((a, b) => a.ts - b.ts)
      .slice(-6)
      .map((w) => ({ week: formatShortDate(new Date(w.ts)), rate: w.rate }))

    const byTeam = Object.entries(perTeam)
      .map(([id, v]) => ({ team: teamsById[id]?.name ?? 'Unassigned', rate: Math.round((v.attended / v.total) * 100), total: v.total }))
      .filter((t) => t.total >= 5)
      .sort((a, b) => b.rate - a.rate)

    // ---- at-risk athletes (active members attending under 70% of recorded sessions)
    const atRisk = athletes
      .filter((a) => a.membership_status === 'active' && perAthlete[a.id]?.total >= 3)
      .map((a) => ({ id: a.id, athlete: a, ...perAthlete[a.id], rate: perAthlete[a.id].attended / perAthlete[a.id].total }))
      .filter((x) => x.rate < 0.7)
      .sort((a, b) => a.rate - b.rate)

    // ---- top improvers (best % improvement between first and latest test, per athlete)
    const series = {}
    for (const r of performance.data) {
      ;((series[`${r.athlete_id}|${r.metric}`] ||= []).push(r))
    }
    const bestPerAthlete = {}
    for (const [key, rows] of Object.entries(series)) {
      if (rows.length < 3) continue
      const def = PERFORMANCE_METRICS[rows[0].metric]
      if (!def) continue
      rows.sort((a, b) => (a.recorded_at > b.recorded_at ? 1 : -1))
      const first = Number(rows[0].value)
      const last = Number(rows[rows.length - 1].value)
      if (!first) continue
      const change = ((last - first) / first) * 100 * (def.better === 'lower' ? -1 : 1)
      const athleteId = key.split('|')[0]
      if (!bestPerAthlete[athleteId] || change > bestPerAthlete[athleteId].change) {
        bestPerAthlete[athleteId] = { id: athleteId, athleteId, metric: rows[0].metric, label: def.label, unit: def.unit, first, last, change }
      }
    }
    const improvers = Object.values(bestPerAthlete)
      .filter((x) => athletesById[x.athleteId] && x.change > 0)
      .sort((a, b) => b.change - a.change)
      .slice(0, 5)

    // ---- finance and memberships (admin-only data; empty for other roles under RLS)
    const now = Date.now()
    const overdue = transactions.data.filter((t) => t.type === 'income' && t.status === 'overdue')
    const pending = transactions.data.filter((t) => t.type === 'income' && t.status === 'pending')
    const outstanding = sumBy(overdue, 'amount') + sumBy(pending, 'amount')
    const expiring = memberships.data
      .filter((m) => m.status === 'active' && m.end_date && new Date(m.end_date).getTime() - now <= 30 * DAY && new Date(m.end_date).getTime() >= now - DAY)
      .sort((a, b) => (a.end_date > b.end_date ? 1 : -1))

    return { overallRate, trend, byTeam, atRisk, improvers, overdue, outstanding, expiring }
  }, [attendance.data, sessions.data, performance.data, memberships.data, transactions.data, athletes, athletesById, teamsById])

  const insights = useMemo(() => {
    const list = []
    const { atRisk, overdue, expiring, improvers, byTeam, overallRate } = model
    if (atRisk.length) {
      const names = atRisk.slice(0, 3).map((x) => `${x.athlete.full_name} (${formatPercent(x.rate)})`).join(', ')
      list.push({ severity: 'attention', title: `${atRisk.length} athlete${atRisk.length > 1 ? 's' : ''} at risk of dropping out`, body: `Attending under 70% of recorded sessions: ${names}${atRisk.length > 3 ? ' and others' : ''}.`, action: { label: 'View athletes', to: '/people' } })
    }
    if (isAdmin && overdue.length) {
      list.push({ severity: 'attention', title: `${overdue.length} membership payment${overdue.length > 1 ? 's are' : ' is'} overdue`, body: `${formatCurrency(sumBy(overdue, 'amount'))} to collect. A reminder before the next billing cycle protects monthly income.`, action: { label: 'Open finance', to: '/finance' } })
    }
    if (isAdmin && expiring.length) {
      list.push({ severity: 'watch', title: `${expiring.length} membership${expiring.length > 1 ? 's expire' : ' expires'} within 30 days`, body: 'Renewing early avoids lapsed members and gaps in income.', action: { label: 'Review memberships', to: '/people' } })
    }
    if (byTeam.length > 1) {
      const lowest = byTeam[byTeam.length - 1]
      if (lowest.rate < 80) list.push({ severity: 'watch', title: `Lowest attendance: ${lowest.team} (${lowest.rate}%)`, body: 'Consider checking session times and venues with the coach.', action: { label: 'Open training', to: '/training' } })
    }
    if (improvers[0]) {
      const top = improvers[0]
      list.push({ severity: 'good', title: `${athletesById[top.athleteId].full_name} improved ${top.change.toFixed(1)}% in ${top.label.toLowerCase()}`, body: `From ${top.first} to ${top.last} ${top.unit} across their recorded tests.`, action: { label: 'See performance', to: '/performance' } })
    }
    if (overallRate != null && overallRate >= 0.8) {
      list.push({ severity: 'good', title: `Club-wide attendance is ${formatPercent(overallRate)}`, body: 'Healthy turnout across all recorded sessions.', action: null })
    }
    const order = { attention: 0, watch: 1, good: 2 }
    return list.sort((a, b) => order[a.severity] - order[b.severity])
  }, [model, isAdmin, athletesById])

  if (error) return <ErrorState error={error} onRetry={() => [attendance, sessions, performance].forEach((r) => r.refresh())} />

  const adminOnly = (value) => (isAdmin ? value : 'Admins only')

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Club Intelligence"
        description="Signals that need your attention, computed from attendance, performance, membership and finance data."
      />

      {loading ? (
        <LoadingState label="Analysing club data" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard glow label="Attendance rate" value={formatPercent(model.overallRate)} icon={Gauge} hint="present or late, all recorded sessions" />
            <StatCard label="Athletes at risk" value={model.atRisk.length} icon={UserX} hint="attending under 70%" />
            <StatCard label="Outstanding payments" value={adminOnly(formatCurrency(model.outstanding))} icon={Wallet} hint={isAdmin ? `${model.overdue.length} overdue` : 'finance is restricted'} />
            <StatCard label="Expiring in 30 days" value={adminOnly(model.expiring.length)} icon={CalendarClock} hint={isAdmin ? 'memberships to renew' : 'memberships are restricted'} />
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
              <BarChart
                data={model.byTeam}
                xKey="team"
                layout="vertical"
                series={[{ key: 'rate', name: 'Attendance' }]}
                valueFormatter={(v) => `${v}%`}
                height={Math.max(240, model.byTeam.length * 34)}
              />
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
                  { key: 'athlete', header: 'Athlete', render: (r) => <AvatarLabel name={athletesById[r.athleteId].full_name} secondary={r.label} /> },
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

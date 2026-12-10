import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarCheck, CalendarDays, Pin, Trophy, Users, Wallet } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from '@/components/ui'
import { BarChart } from '@/components/charts'
import { useApp, useCollection, useLookup } from '@/hooks'
import { formatCompactCurrency, formatCurrency, formatDateTime, formatPercent, formatRelative, formatTimeRange, formatWeekday } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'

const DAY = 86400000

export default function Overview() {
  const navigate = useNavigate()
  const { club } = useApp()

  // Stable time window for this render cycle
  const range = useMemo(() => {
    const now = new Date()
    return {
      now: now.toISOString(),
      weekAhead: new Date(now.getTime() + 7 * DAY).toISOString(),
      twoWeeksAgo: new Date(now.getTime() - 14 * DAY).toISOString(),
    }
  }, [])

  const athletes = useCollection('athletes')
  const sessions = useCollection('training_sessions', {
    filters: { start_time: { gte: range.now, lte: range.weekAhead } },
    orderBy: 'start_time',
  })
  const attendance = useCollection('attendance', { filters: { created_at: { gte: range.twoWeeksAgo } } })
  const transactions = useCollection('transactions')
  const events = useCollection('events', { filters: { status: ['upcoming', 'live'] }, orderBy: 'start_time', limit: 4 })
  const announcements = useCollection('announcements', { filters: { published_at: { lte: range.now } }, orderBy: 'published_at', ascending: false, limit: 3 })
  const { byId: coaches } = useLookup('coaches')
  const { byId: facilities } = useLookup('facilities')
  const { byId: athletesById } = useLookup('athletes')

  const stats = useMemo(() => {
    const active = athletes.data.filter((a) => a.membership_status === 'active').length
    const attended = attendance.data.filter((a) => a.status === 'present' || a.status === 'late').length
    const rate = attendance.data.length ? attended / attendance.data.length : null

    const monthKey = (iso) => iso.slice(0, 7)
    const thisMonth = new Date().toISOString().slice(0, 7)
    const lastMonthDate = new Date()
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1)
    const lastMonth = lastMonthDate.toISOString().slice(0, 7)
    const income = (m) =>
      sumBy(transactions.data.filter((t) => t.type === 'income' && t.status === 'paid' && monthKey(t.occurred_at) === m), 'amount')
    const thisIncome = income(thisMonth)
    const lastIncome = income(lastMonth)
    const outstanding = sumBy(transactions.data.filter((t) => t.status === 'overdue' || t.status === 'pending'), 'amount')

    return { active, total: athletes.data.length, rate, thisIncome, lastIncome, outstanding }
  }, [athletes.data, attendance.data, transactions.data])

  const financeSeries = useMemo(() => {
    const months = {}
    for (const t of transactions.data) {
      if (t.status === 'refunded') continue
      const d = new Date(t.occurred_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      months[key] ||= { key, month: d.toLocaleString('en-GB', { month: 'short' }), income: 0, expenses: 0 }
      if (t.type === 'income') months[key].income += Number(t.amount)
      else months[key].expenses += Number(t.amount)
    }
    return Object.values(months).sort((a, b) => a.key.localeCompare(b.key)).slice(-6)
  }, [transactions.data])

  const attendanceBySport = useMemo(() => {
    const sportOf = (athleteId) => athletesById[athleteId]?.sport
    const bySport = {}
    for (const a of attendance.data) {
      const sport = sportOf(a.athlete_id)
      if (!sport) continue
      bySport[sport] ||= { sport: humanize(sport), attended: 0, total: 0 }
      bySport[sport].total += 1
      if (a.status === 'present' || a.status === 'late') bySport[sport].attended += 1
    }
    return Object.values(bySport)
      .map((s) => ({ sport: s.sport, rate: Math.round((s.attended / s.total) * 100) }))
      .sort((a, b) => b.rate - a.rate)
  }, [attendance.data, athletesById])

  const firstError = athletes.error || sessions.error || transactions.error
  if (firstError) return <ErrorState error={firstError} onRetry={() => [athletes, sessions, transactions].forEach((r) => r.refresh())} />

  const kpisLoading = athletes.loading || attendance.loading || transactions.loading

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Command centre"
        title={club?.name ?? 'Club overview'}
        description="Live view of membership, training load, finances and what's coming up this week."
        actions={
          <Button variant="secondary" icon={CalendarDays} onClick={() => navigate('/training')}>
            Training schedule
          </Button>
        }
      />

      {kpisLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard glow label="Active athletes" value={stats.active} icon={Users} hint={`of ${stats.total} registered`} />
          <StatCard label="Sessions next 7 days" value={sessions.data.length} icon={CalendarCheck} hint="across all squads" />
          <StatCard label="Attendance, last 14 days" value={formatPercent(stats.rate)} icon={CalendarCheck} hint="present or late" />
          <StatCard
            label="Income this month"
            value={formatCurrency(stats.thisIncome)}
            icon={Wallet}
            hint={`month to date · ${formatCurrency(stats.lastIncome)} last month`}
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Income and expenses" description="Last six months, all categories" className="xl:col-span-2">
          {transactions.loading ? (
            <LoadingState />
          ) : (
            <BarChart
              data={financeSeries}
              xKey="month"
              series={[
                { key: 'income', name: 'Income' },
                { key: 'expenses', name: 'Expenses' },
              ]}
              valueFormatter={(v) => formatCurrency(v)}
              axisFormatter={(v) => formatCompactCurrency(v)}
            />
          )}
        </Card>
        <Card title="Attendance by sport" description="Last 14 days">
          {attendance.loading ? (
            <LoadingState />
          ) : (
            <BarChart
              data={attendanceBySport}
              xKey="sport"
              layout="vertical"
              series={[{ key: 'rate', name: 'Attendance' }]}
              valueFormatter={(v) => `${v}%`}
              height={260}
            />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Upcoming sessions"
          description="Next 7 days"
          padding="none"
          className="xl:col-span-2"
          actions={
            <Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => navigate('/training')}>
              View all
            </Button>
          }
        >
          <DataTable
            loading={sessions.loading}
            rows={sessions.data.slice(0, 6)}
            emptyTitle="No sessions in the next 7 days"
            columns={[
              {
                key: 'title',
                header: 'Session',
                render: (s) => (
                  <span>
                    <span className="block font-medium">{s.title}</span>
                    <span className="block text-xs text-muted">{coaches[s.coach_id]?.full_name ?? '—'}</span>
                  </span>
                ),
              },
              {
                key: 'start_time',
                header: 'When',
                render: (s) => (
                  <span className="whitespace-nowrap">
                    <span className="block">{formatWeekday(s.start_time)}</span>
                    <span className="block text-xs text-muted">{formatTimeRange(s.start_time, s.end_time)}</span>
                  </span>
                ),
              },
              { key: 'facility_id', header: 'Venue', hideOnMobile: true, render: (s) => facilities[s.facility_id]?.name ?? '—' },
              { key: 'status', header: 'Status', align: 'right', render: (s) => <Badge status={s.status} /> },
            ]}
          />
        </Card>

        <div className="space-y-6">
          <Card title="Fixtures and events" actions={<Trophy size={16} className="text-muted" />}>
            {events.loading ? (
              <LoadingState />
            ) : (
              <ul className="space-y-3.5">
                {events.data.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">{e.title}</p>
                      <p className="text-xs text-muted">{formatDateTime(e.start_time)}</p>
                    </div>
                    <Badge tone="neutral">
                      {humanize(e.type)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Latest announcements"
            actions={
              <Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => navigate('/communication')}>
                All
              </Button>
            }
          >
            {announcements.loading ? (
              <LoadingState />
            ) : (
              <ul className="space-y-4">
                {announcements.data.map((a) => (
                  <li key={a.id}>
                    <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
                      {a.pinned && <Pin size={12} className="text-accent" />}
                      <span className="truncate">{a.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {a.author_name} · {formatRelative(a.published_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {stats.outstanding > 0 && !kpisLoading && (
        <p className="mt-6 text-xs text-subtle">
          {formatCurrency(stats.outstanding)} in pending or overdue membership payments.
        </p>
      )}
    </div>
  )
}

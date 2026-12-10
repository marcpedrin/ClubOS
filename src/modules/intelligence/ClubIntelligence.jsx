import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  CalendarCheck,
  Megaphone,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, Tabs } from '@/components/ui'
import { useCollection } from '@/hooks'
import { formatPercent } from '@/lib/format'
import AnnouncementsPanel from './AnnouncementsPanel'
import ClubAssistant from './ClubAssistant'
import { computeClubHealthInsights } from './intelligenceEngine'

const INSIGHT_ICONS = {
  'attendance-trends': CalendarCheck,
  'membership-renewals': Users,
  'competition-participation': Trophy,
  'member-engagement': Activity,
  'facility-utilization': Building2,
}

export default function ClubIntelligence() {
  const [tab, setTab] = useState('health')
  const [pendingPrompt, setPendingPrompt] = useState('')

  const athletes = useCollection('athletes')
  const teams = useCollection('teams')
  const memberships = useCollection('memberships')
  const trainingSessions = useCollection('training_sessions')
  const attendance = useCollection('attendance')
  const facilities = useCollection('facilities')
  const bookings = useCollection('bookings')
  const performanceRecords = useCollection('performance_records')
  const events = useCollection('events')
  const achievements = useCollection('achievements')
  const transactions = useCollection('transactions')

  const context = useMemo(
    () => ({
      athletes: athletes.data,
      teams: teams.data,
      memberships: memberships.data,
      trainingSessions: trainingSessions.data,
      attendance: attendance.data,
      facilities: facilities.data,
      bookings: bookings.data,
      performanceRecords: performanceRecords.data,
      events: events.data,
      achievements: achievements.data,
      transactions: transactions.data,
    }),
    [
      athletes.data,
      teams.data,
      memberships.data,
      trainingSessions.data,
      attendance.data,
      facilities.data,
      bookings.data,
      performanceRecords.data,
      events.data,
      achievements.data,
      transactions.data,
    ],
  )

  const insights = useMemo(() => computeClubHealthInsights(context), [context])

  const kpis = useMemo(() => {
    const attended = attendance.data.filter((a) => a.status === 'present' || a.status === 'late').length
    const attRate = attendance.data.length ? attended / attendance.data.length : null
    const openFac = facilities.data.filter((f) => f.status === 'available').length
    const upcomingEvents = events.data.filter((e) => e.status === 'upcoming' || e.status === 'live').length
    return {
      attRate,
      activeAthletes: athletes.data.filter((a) => a.membership_status === 'active').length,
      upcomingEvents,
      openFac,
      totalFac: facilities.data.length,
    }
  }, [attendance.data, facilities.data, events.data, athletes.data])

  const loading =
    athletes.loading ||
    attendance.loading ||
    facilities.loading ||
    events.loading ||
    performanceRecords.loading

  const firstError = athletes.error || attendance.error || events.error || performanceRecords.error
  if (firstError) {
    return (
      <ErrorState
        error={firstError}
        onRetry={() => [athletes, attendance, events, performanceRecords].forEach((r) => r.refresh())}
      />
    )
  }

  const askInAssistant = (prompt) => {
    setPendingPrompt(prompt)
    setTab('assistant')
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Club Intelligence"
        description="Data-driven club health signals, conversational AI assistant, and targeted club announcements."
      />

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'health', label: 'Club Health Insights', icon: Sparkles, count: insights.length },
          { value: 'assistant', label: 'AI Club Assistant', icon: Bot },
          { value: 'announcements', label: 'Communication', icon: Megaphone },
        ]}
      />

      {tab === 'health' && (
        <div className="space-y-6">
          {loading ? (
            <LoadingState variant="cards" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Attendance rate"
                value={formatPercent(kpis.attRate)}
                icon={CalendarCheck}
                hint={`${attendance.data.length} logged marks`}
              />
              <StatCard
                label="Active athletes"
                value={kpis.activeAthletes}
                icon={Users}
                hint={`of ${athletes.data.length} total`}
              />
              <StatCard
                label="Upcoming competitions"
                value={kpis.upcomingEvents}
                icon={Trophy}
                hint={`${achievements.data.length} honours awarded`}
              />
              <StatCard
                label="Facility availability"
                value={`${kpis.openFac}/${kpis.totalFac}`}
                icon={Building2}
                hint="venues open for play"
              />
            </div>
          )}

          {loading ? (
            <LoadingState label="Computing club health insights" />
          ) : !insights.length ? (
            <Card>
              <EmptyState
                icon={Sparkles}
                title="No insights available yet"
                description="Insights appear automatically once attendance, membership, and facility data are recorded."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {insights.map((item) => {
                const Icon = INSIGHT_ICONS[item.id] ?? Sparkles
                return (
                  <Card key={item.id} className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-elevated text-accent">
                          <Icon size={18} />
                        </span>
                        <Badge tone={item.status}>{item.category}</Badge>
                      </div>
                      <h3 className="mt-4 text-[15px] font-semibold text-fg">{item.headline}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.detail}</p>
                    </div>

                    <div className="mt-5 border-t border-line pt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        iconRight={ArrowRight}
                        onClick={() => askInAssistant(item.prompt)}
                      >
                        Inspect in Assistant
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'assistant' && (
        <ClubAssistant
          context={context}
          pendingPrompt={pendingPrompt}
          onConsumePendingPrompt={() => setPendingPrompt('')}
        />
      )}

      {tab === 'announcements' && <AnnouncementsPanel />}
    </div>
  )
}

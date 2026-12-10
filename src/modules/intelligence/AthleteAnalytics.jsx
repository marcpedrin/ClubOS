import { useMemo, useState } from 'react'
import { Activity, CalendarCheck, MessageSquare, Plus, Sparkles, Target, TrendingUp } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, DataTable, EmptyState, ErrorState, LoadingState, Select, StatCard } from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { useCollection, useDataActions, usePermissions } from '@/hooks'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatDate, formatPercent, formatShortDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { SKILL_LEVELS_ORDER, coachFeedback, metricSummary, metricsPresent, round, weeklyConsistency } from './performanceUtils'
import { RecordResultModal } from './RecordResultModal'

const fmt = (v, unit) => (v == null ? '—' : `${round(v)} ${unit}`)
const changeText = (c) => (c == null ? '—' : `${c >= 0 ? '+' : ''}${c.toFixed(1)}%`)

/** One athlete's performance: trend per metric, personal bests, training consistency, coach feedback, skill development. */
export default function AthleteAnalytics({ athlete, teamName }) {
  const { isStaff } = usePermissions()
  const records = useCollection('performance_records', { filters: { athlete_id: athlete.id }, orderBy: 'recorded_at' })
  const attendance = useCollection('attendance', { filters: { athlete_id: athlete.id } })
  const sessions = useCollection('training_sessions')
  const actions = useDataActions('performance_records')
  const [metric, setMetric] = useState('')
  const [recording, setRecording] = useState(false)

  const metrics = useMemo(() => metricsPresent(records.data), [records.data])
  const active = metrics.includes(metric) ? metric : metrics[0]
  const def = PERFORMANCE_METRICS[active]

  const summaries = useMemo(() => metrics.map((m) => metricSummary(m, records.data)), [metrics, records.data])
  const trend = useMemo(
    () => records.data.filter((r) => r.metric === active).map((r) => ({ label: formatShortDate(r.recorded_at), value: Number(r.value) })),
    [records.data, active],
  )
  const consistency = useMemo(() => weeklyConsistency({ attendance: attendance.data, sessions: sessions.data, weeks: 8 }), [attendance.data, sessions.data])
  const feedback = useMemo(() => coachFeedback(records.data), [records.data])
  const improving = summaries.filter((s) => s.change != null && s.change > 0).length
  const measurable = summaries.filter((s) => s.change != null).length
  const levelIndex = Math.max(0, SKILL_LEVELS_ORDER.indexOf(athlete.skill_level))
  const sportMetrics = Object.keys(PERFORMANCE_METRICS).filter((m) => PERFORMANCE_METRICS[m].sport === athlete.sport)

  const error = records.error || attendance.error
  if (error) return <ErrorState error={error} onRetry={records.refresh} />

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <AvatarLabel name={athlete.full_name} src={athlete.avatar_url} secondary={`${humanize(athlete.sport)}${teamName ? ` · ${teamName}` : ''}`} size="lg" />
            <Badge status={athlete.skill_level} />
          </div>
          {isStaff && (
            <Button icon={Plus} onClick={() => setRecording(true)} disabled={!sportMetrics.length && !metrics.length}>
              Record result
            </Button>
          )}
        </div>
      </Card>

      {records.loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard glow label="Tests recorded" value={records.data.length} icon={Activity} hint={`${metrics.length} ${metrics.length === 1 ? 'metric' : 'metrics'}`} />
          <StatCard label="Improving" value={measurable ? `${improving}/${measurable}` : '—'} icon={TrendingUp} hint="metrics up since the first test" />
          <StatCard label="Training consistency" value={formatPercent(consistency.rate)} icon={CalendarCheck} hint={`last ${consistency.weeks.length} weeks`} />
          <StatCard label="Skill level" value={humanize(athlete.skill_level)} icon={Sparkles} hint={levelIndex < 3 ? `next: ${humanize(SKILL_LEVELS_ORDER[levelIndex + 1])}` : 'top level'} />
        </div>
      )}

      {!records.loading && !metrics.length ? (
        <Card>
          <EmptyState icon={Target} title="No results recorded yet" description="Record this athlete's first test result to start tracking progress." action={isStaff && <Button icon={Plus} onClick={() => setRecording(true)}>Record result</Button>} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card
              title={def?.label ?? 'Metric'}
              description={`History in ${def?.unit ?? ''} (${def?.better === 'lower' ? 'lower' : 'higher'} is better)`}
              className="xl:col-span-2"
              actions={<Select aria-label="Metric" value={active ?? ''} onChange={(e) => setMetric(e.target.value)} options={metrics.map((m) => ({ value: m, label: PERFORMANCE_METRICS[m].label }))} className="w-48" />}
            >
              <TrendChart data={trend} xKey="label" series={[{ key: 'value', name: def?.label ?? 'Result' }]} yDomain={['auto', 'auto']} valueFormatter={(v) => `${v} ${def?.unit ?? ''}`} axisFormatter={(v) => `${v}`} height={280} />
            </Card>
            <Card title="Training consistency" description="Sessions attended each week">
              {consistency.weeks.length ? (
                <BarChart
                  data={consistency.weeks.map((w) => ({ week: formatShortDate(new Date(w.ts)), attended: w.attended, missed: w.missed }))}
                  xKey="week"
                  series={[{ key: 'attended', name: 'Attended' }, { key: 'missed', name: 'Missed' }]}
                  stacked
                  height={280}
                />
              ) : (
                <EmptyState icon={CalendarCheck} title="No attendance yet" description="Recorded sessions will appear here." />
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card title="Personal bests" description="First test, latest result and best ever for each metric" padding="none">
              <DataTable
                rows={summaries.map((s) => ({ ...s, id: s.metric }))}
                columns={[
                  { key: 'metric', header: 'Metric', render: (s) => <span className="font-medium">{PERFORMANCE_METRICS[s.metric].label}</span> },
                  { key: 'latest', header: 'Latest', align: 'right', render: (s) => fmt(s.latest, PERFORMANCE_METRICS[s.metric].unit) },
                  { key: 'pb', header: 'Best', align: 'right', render: (s) => <span>{fmt(s.pb, PERFORMANCE_METRICS[s.metric].unit)}{s.isLatestPb && s.tests > 1 ? <Badge tone="accent" className="ml-2">PB</Badge> : null}</span> },
                  { key: 'change', header: 'Change', align: 'right', render: (s) => <span className={s.change == null ? 'text-muted' : s.change >= 0 ? 'text-success' : 'text-danger'}>{changeText(s.change)}</span> },
                ]}
              />
            </Card>
            <Card title="Skill development" description="Progress across every tested metric since the first result">
              <div className="space-y-4">
                {summaries.map((s) => {
                  const c = s.change
                  const width = c == null ? 0 : Math.min(100, Math.max(4, Math.abs(c) * 2))
                  return (
                    <div key={s.metric}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-fg">{PERFORMANCE_METRICS[s.metric].label}</span>
                        <span className={c == null ? 'text-muted' : c >= 0 ? 'text-success' : 'text-danger'}>{changeText(c)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
                        <div className={`h-full rounded-full ${c != null && c < 0 ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${width}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card title="Coach feedback" description="Notes recorded with test results" padding="none">
              {feedback.length ? (
                <ul className="divide-y divide-line">
                  {feedback.slice(0, 6).map((r) => (
                    <li key={r.id} className="flex gap-3 px-5 py-3.5">
                      <MessageSquare size={16} className="mt-0.5 shrink-0 text-accent" />
                      <div className="min-w-0">
                        <p className="text-sm text-fg">{r.notes}</p>
                        <p className="mt-1 text-xs text-muted">{PERFORMANCE_METRICS[r.metric]?.label ?? humanize(r.metric)} · {formatDate(r.recorded_at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={MessageSquare} title="No feedback yet" description={isStaff ? 'Add a note when you record a result.' : 'Coach notes appear here.'} />
              )}
            </Card>
            <Card title="Performance history" description="Every recorded result, newest first" padding="none">
              <DataTable
                rows={[...records.data].reverse().slice(0, 12)}
                columns={[
                  { key: 'recorded_at', header: 'Date', render: (r) => formatDate(r.recorded_at) },
                  { key: 'metric', header: 'Metric', render: (r) => PERFORMANCE_METRICS[r.metric]?.label ?? humanize(r.metric) },
                  { key: 'value', header: 'Result', align: 'right', render: (r) => `${round(Number(r.value))} ${r.unit}` },
                ]}
              />
            </Card>
          </div>
        </>
      )}

      <RecordResultModal open={recording} onClose={() => setRecording(false)} athlete={athlete} metrics={sportMetrics.length ? sportMetrics : metrics} defaultMetric={active} onSave={actions.create} />
    </div>
  )
}

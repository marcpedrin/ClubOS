import { useMemo } from 'react'
import { AlertTriangle, Sparkles, TrendingUp, UserX } from 'lucide-react'
import { Card, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { useCollection, useLookup } from '@/hooks'
import { formatPercent } from '@/lib/format'

/**
 * Starter: rule-based insights computed from shared data.
 * Developer 4 can swap these for AI-generated insights (call an LLM from a Supabase Edge
 * Function, never with a secret key in the browser).
 */
export default function ClubIntelligence() {
  const attendance = useCollection('attendance')
  const { byId: athletes, loading: athletesLoading } = useLookup('athletes')
  const transactions = useCollection('transactions', { filters: { status: 'overdue' } })

  const insights = useMemo(() => {
    const perAthlete = {}
    for (const a of attendance.data) {
      perAthlete[a.athlete_id] ||= { attended: 0, total: 0 }
      perAthlete[a.athlete_id].total += 1
      if (a.status === 'present' || a.status === 'late') perAthlete[a.athlete_id].attended += 1
    }
    const atRisk = Object.entries(perAthlete)
      .map(([id, s]) => ({ athlete: athletes[id], rate: s.attended / s.total, total: s.total }))
      .filter((x) => x.athlete && x.total >= 3 && x.rate < 0.7)
      .sort((a, b) => a.rate - b.rate)

    const list = []
    if (atRisk.length) {
      list.push({
        icon: UserX,
        tone: 'text-warning',
        title: `${atRisk.length} athletes are at risk of dropping out`,
        body: `Attendance under 70% in the last three weeks: ${atRisk
          .slice(0, 3)
          .map((x) => `${x.athlete.full_name} (${formatPercent(x.rate)})`)
          .join(', ')}${atRisk.length > 3 ? ' and others' : ''}.`,
      })
    }
    if (transactions.data.length) {
      list.push({
        icon: AlertTriangle,
        tone: 'text-danger',
        title: `${transactions.data.length} membership payments are overdue`,
        body: 'Send a reminder before the next billing cycle to protect monthly income.',
      })
    }
    const total = attendance.data.length
    const attended = attendance.data.filter((a) => a.status === 'present' || a.status === 'late').length
    if (total) {
      list.push({
        icon: TrendingUp,
        tone: 'text-success',
        title: `Club-wide attendance is ${formatPercent(attended / total)}`,
        body: 'Measured across all completed sessions in the last three weeks.',
      })
    }
    return list
  }, [attendance.data, athletes, transactions.data])

  const loading = attendance.loading || athletesLoading || transactions.loading

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Club Intelligence"
        description="Signals that need your attention, generated from attendance, membership and finance data."
      />
      {loading ? (
        <LoadingState label="Analysing club data" />
      ) : !insights.length ? (
        <Card>
          <EmptyState icon={Sparkles} title="No insights yet" description="Insights appear once there is attendance and finance data." />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {insights.map((i) => (
            <Card key={i.title}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-elevated ${i.tone}`}>
                <i.icon size={18} />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-fg">{i.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{i.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

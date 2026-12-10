import { useMemo, useState } from 'react'
import { Activity, Medal, Target, TrendingUp, Users } from 'lucide-react'
import { AvatarLabel, Badge, Card, DataTable, ErrorState, LoadingState, PageHeader, Select, StatCard } from '@/components/ui'
import { TrendChart } from '@/components/charts'
import { useApp, useCollection, useLookup } from '@/hooks'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatShortDate } from '@/lib/format'
import { humanize } from '@/lib/utils'

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d

export default function Performance() {
  const { club } = useApp()
  const metrics = Object.entries(PERFORMANCE_METRICS).filter(([, m]) => !club || club.sports.includes(m.sport))
  const [metric, setMetric] = useState(metrics[0]?.[0])
  const def = PERFORMANCE_METRICS[metric]
  const lowerBetter = def?.better === 'lower'

  const { data, loading, error, refresh } = useCollection('performance_records', {
    filters: { metric },
    orderBy: 'recorded_at',
    enabled: Boolean(metric),
  })
  const { byId: athletes } = useLookup('athletes')
  const { byId: teams } = useLookup('teams')

  const model = useMemo(() => {
    const better = lowerBetter ? Math.min : Math.max
    const byDay = {}
    const byAthlete = {}
    for (const r of data) {
      const v = Number(r.value)
      const day = r.recorded_at.slice(0, 10)
      const d = (byDay[day] ||= { sum: 0, n: 0, best: null })
      d.sum += v
      d.n += 1
      d.best = d.best == null ? v : better(d.best, v)
      ;(byAthlete[r.athlete_id] ||= []).push({ v, at: r.recorded_at })
    }
    const trend = Object.entries(byDay)
      .sort(([a], [b]) => (a > b ? 1 : -1))
      .map(([day, d]) => ({ label: formatShortDate(day), average: round(d.sum / d.n), best: round(d.best) }))

    const rows = Object.entries(byAthlete)
      .filter(([id]) => athletes[id])
      .map(([id, list]) => {
        list.sort((a, b) => (a.at > b.at ? 1 : -1))
        const first = list[0].v
        const latest = list[list.length - 1].v
        const pb = list.reduce((acc, x) => better(acc, x.v), list[0].v)
        const change = first ? ((latest - first) / first) * 100 * (lowerBetter ? -1 : 1) : 0
        return { id, athlete: athletes[id], latest, pb, change, tests: list.length }
      })
      .sort((a, b) => (lowerBetter ? a.latest - b.latest : b.latest - a.latest))
      .map((r, i) => ({ ...r, rank: i + 1 }))

    const latestValues = rows.map((r) => r.latest)
    const avg = latestValues.length ? latestValues.reduce((s, x) => s + x, 0) / latestValues.length : null
    const squadChange = trend.length > 1 && trend[0].average ? ((trend[trend.length - 1].average - trend[0].average) / trend[0].average) * 100 * (lowerBetter ? -1 : 1) : null
    return { trend, rows, avg, squadChange, bestEver: rows.length ? rows.reduce((acc, r) => better(acc, r.pb), rows[0].pb) : null }
  }, [data, athletes, lowerBetter])

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Performance"
        description="Weekly testing results across squads. Pick a metric to see the trend and who is leading."
        actions={
          <Select
            aria-label="Metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            options={metrics.map(([key, m]) => ({ value: key, label: m.label }))}
            className="w-56"
          />
        }
      />

      {loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard glow label="Squad average (latest)" value={model.avg != null ? `${round(model.avg)} ${def.unit}` : '—'} icon={Activity} hint={`${lowerBetter ? 'lower' : 'higher'} is better`} />
          <StatCard label="Best result" value={model.bestEver != null ? `${round(model.bestEver)} ${def.unit}` : '—'} icon={Medal} hint="personal best across the squad" />
          <StatCard label="Athletes tested" value={model.rows.length} icon={Users} hint={def?.label} />
          <StatCard
            label="Squad trend"
            value={model.squadChange != null ? `${model.squadChange >= 0 ? '+' : ''}${model.squadChange.toFixed(1)}%` : '—'}
            icon={TrendingUp}
            hint="average, first to latest test"
          />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title={def?.label} description={`Squad average and best, ${def?.unit}`} className="xl:col-span-2">
          {loading ? (
            <LoadingState />
          ) : (
            <TrendChart
              data={model.trend}
              xKey="label"
              series={[
                { key: 'average', name: 'Squad average' },
                { key: 'best', name: 'Best' },
              ]}
              yDomain={['auto', 'auto']}
              valueFormatter={(v) => `${v} ${def.unit}`}
              axisFormatter={(v) => `${v}`}
              height={300}
            />
          )}
        </Card>
        <Card title="Leaderboard" description={`Latest ${def?.label?.toLowerCase()}, ${lowerBetter ? 'fastest' : 'highest'} first`} padding="none">
          <DataTable
            loading={loading}
            rows={model.rows.slice(0, 8)}
            emptyIcon={Target}
            emptyTitle="No results for this metric"
            columns={[
              { key: 'rank', header: '#', width: '48px' },
              { key: 'athlete', header: 'Athlete', render: (r) => <AvatarLabel name={r.athlete.full_name} secondary={teams[r.athlete.team_id]?.name ?? humanize(r.athlete.sport)} /> },
              { key: 'latest', header: 'Latest', align: 'right', render: (r) => `${round(r.latest)} ${def.unit}` },
            ]}
          />
        </Card>
      </div>

      <Card title="All athletes" description="Latest result, personal best and change since the first test" padding="none" className="mt-6">
        <DataTable
          loading={loading}
          rows={model.rows}
          emptyTitle="No results for this metric"
          columns={[
            { key: 'rank', header: '#', width: '48px' },
            { key: 'athlete', header: 'Athlete', render: (r) => <AvatarLabel name={r.athlete.full_name} secondary={teams[r.athlete.team_id]?.name ?? humanize(r.athlete.sport)} /> },
            { key: 'skill', header: 'Level', hideOnMobile: true, render: (r) => <Badge status={r.athlete.skill_level} /> },
            { key: 'latest', header: 'Latest', align: 'right', render: (r) => `${round(r.latest)} ${def.unit}` },
            { key: 'pb', header: 'Personal best', align: 'right', hideOnMobile: true, render: (r) => `${round(r.pb)} ${def.unit}` },
            { key: 'tests', header: 'Tests', align: 'right', hideOnMobile: true },
            {
              key: 'change',
              header: 'Change',
              align: 'right',
              render: (r) => <span className={r.change >= 0 ? 'text-success' : 'text-danger'}>{r.change >= 0 ? '+' : ''}{r.change.toFixed(1)}%</span>,
            },
          ]}
        />
      </Card>
    </div>
  )
}

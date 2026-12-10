import { useMemo, useState } from 'react'
import { Card, ErrorState, LoadingState, PageHeader, Select } from '@/components/ui'
import { TrendChart } from '@/components/charts'
import { useApp, useCollection } from '@/hooks'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatShortDate } from '@/lib/format'

export default function Performance() {
  const { club } = useApp()
  const metrics = Object.entries(PERFORMANCE_METRICS).filter(([, m]) => !club || club.sports.includes(m.sport))
  const [metric, setMetric] = useState(metrics[0]?.[0])
  const def = PERFORMANCE_METRICS[metric]

  const { data, loading, error, refresh } = useCollection('performance_records', {
    filters: { metric },
    orderBy: 'recorded_at',
    enabled: Boolean(metric),
  })

  const series = useMemo(() => {
    const byDate = {}
    for (const r of data) {
      const day = r.recorded_at.slice(0, 10)
      byDate[day] ||= { day, sum: 0, n: 0, best: null }
      byDate[day].sum += Number(r.value)
      byDate[day].n += 1
      const better = def?.better === 'lower' ? Math.min : Math.max
      byDate[day].best = byDate[day].best == null ? Number(r.value) : better(byDate[day].best, Number(r.value))
    }
    return Object.values(byDate).map((d) => ({
      label: formatShortDate(d.day),
      average: Math.round((d.sum / d.n) * 100) / 100,
      best: d.best,
    }))
  }, [data, def])

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Performance"
        description="Weekly testing results across squads. Pick a metric to see the trend."
        actions={
          <Select
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            options={metrics.map(([key, m]) => ({ value: key, label: m.label }))}
            className="w-56"
          />
        }
      />
      <Card title={def?.label} description={`Squad average and best, ${def?.unit} (${def?.better} is better)`}>
        {loading ? (
          <LoadingState />
        ) : (
          <TrendChart
            data={series}
            xKey="label"
            series={[
              { key: 'average', name: 'Squad average' },
              { key: 'best', name: 'Best' },
            ]}
            yDomain={['auto', 'auto']}
            valueFormatter={(v) => `${v}`}
            height={300}
          />
        )}
      </Card>
    </div>
  )
}

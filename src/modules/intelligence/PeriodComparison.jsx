import { useMemo, useState } from 'react'
import { ArrowRightLeft, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge, Card, DataTable, EmptyState, ErrorState, Input, LoadingState, Select } from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { useCollection, useLookup } from '@/hooks'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatDate, formatShortDate } from '@/lib/format'
import { toDateInput } from './formUtils'
import { comparePeriods, presetPeriods, round } from './performanceUtils'
import { weekStart } from './insightUtils'

const PRESETS = [
  { value: '14', label: 'Last 2 weeks vs the 2 weeks before' },
  { value: '28', label: 'Last 4 weeks vs the 4 weeks before' },
  { value: '56', label: 'Last 8 weeks vs the 8 weeks before' },
  { value: 'custom', label: 'Custom periods' },
]

const STATUS_NOTE = {
  missing_a: 'No results in period A',
  missing_b: 'No results in period B',
  missing_both: 'No results in either period',
  zero_baseline: 'Period A average is 0',
}

const dayStart = (value) => new Date(`${value}T00:00:00`).getTime()

/** Compare a squad or one athlete between two time periods, metric by metric. Missing data is shown as missing, never as zero. */
export default function PeriodComparison({ sport, athlete }) {
  const [preset, setPreset] = useState('28')
  const [custom, setCustom] = useState(() => {
    const p = presetPeriods(28)
    return { aFrom: toDateInput(p.a.from), aTo: toDateInput(p.a.to - 86400000), bFrom: toDateInput(p.b.from), bTo: toDateInput(new Date()) }
  })
  const [metric, setMetric] = useState('')

  const records = useCollection('performance_records', { filters: athlete ? { athlete_id: athlete.id } : {}, orderBy: 'recorded_at' })
  const { byId: athletes } = useLookup('athletes')

  const scoped = useMemo(() => (athlete ? records.data : records.data.filter((r) => !sport || athletes[r.athlete_id]?.sport === sport)), [records.data, athlete, sport, athletes])

  const periods = useMemo(() => {
    if (preset !== 'custom') return presetPeriods(Number(preset))
    return { a: { from: dayStart(custom.aFrom), to: dayStart(custom.aTo) + 86400000 }, b: { from: dayStart(custom.bFrom), to: dayStart(custom.bTo) + 86400000 } }
  }, [preset, custom])

  const invalid = preset === 'custom' && (!custom.aFrom || !custom.aTo || !custom.bFrom || !custom.bTo || periods.a.to <= periods.a.from || periods.b.to <= periods.b.from)
  const rows = useMemo(() => (invalid ? [] : comparePeriods({ records: scoped, a: periods.a, b: periods.b })), [scoped, periods, invalid])
  const measurable = rows.filter((r) => r.status === 'ok')
  const chosen = rows.some((r) => r.metric === metric) ? metric : (measurable[0] ?? rows[0])?.metric
  const def = PERFORMANCE_METRICS[chosen]

  const trend = useMemo(() => {
    if (!chosen || invalid) return []
    const from = Math.min(periods.a.from, periods.b.from)
    const to = Math.max(periods.a.to, periods.b.to)
    const buckets = {}
    for (const r of scoped.filter((x) => x.metric === chosen)) {
      const t = new Date(r.recorded_at).getTime()
      if (t < from || t >= to) continue
      const b = (buckets[weekStart(t)] ||= { sum: 0, n: 0 })
      b.sum += Number(r.value)
      b.n += 1
    }
    return Object.entries(buckets).sort(([a], [b]) => a - b).map(([ts, b]) => ({ label: formatShortDate(new Date(Number(ts))), value: round(b.sum / b.n) }))
  }, [scoped, chosen, periods, invalid])

  if (records.error) return <ErrorState error={records.error} onRetry={records.refresh} />

  const setC = (k) => (e) => setCustom((c) => ({ ...c, [k]: e.target.value }))
  const label = (p) => `${formatDate(p.from)} to ${formatDate(p.to - 86400000)}`

  return (
    <div className="space-y-6">
      <Card title="Periods" description={athlete ? `${athlete.full_name}` : `Whole ${sport ? `${sport} ` : ''}squad, average of every test`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Select label="Compare" value={preset} onChange={(e) => setPreset(e.target.value)} options={PRESETS} className="sm:col-span-2 xl:col-span-4" />
          {preset === 'custom' && (
            <>
              <Input label="Period A from" type="date" value={custom.aFrom} onChange={setC('aFrom')} />
              <Input label="Period A to" type="date" value={custom.aTo} onChange={setC('aTo')} />
              <Input label="Period B from" type="date" value={custom.bFrom} onChange={setC('bFrom')} />
              <Input label="Period B to" type="date" value={custom.bTo} onChange={setC('bTo')} />
            </>
          )}
        </div>
        {invalid ? (
          <p className="mt-4 text-xs text-danger">Each period needs a start date on or before its end date.</p>
        ) : (
          <p className="mt-4 text-xs text-muted">
            Period A: {label(periods.a)}. Period B: {label(periods.b)}. Positive change always means improved, including for times where lower is better.
          </p>
        )}
      </Card>

      {records.loading ? (
        <LoadingState />
      ) : !rows.length ? (
        <Card>
          <EmptyState icon={ArrowRightLeft} title="Nothing to compare" description={invalid ? 'Fix the dates above.' : 'No performance results are recorded for this selection.'} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card title="Improvement by metric" description="Percentage change from period A to period B" className="xl:col-span-2">
              {measurable.length ? (
                <BarChart
                  data={measurable.map((r) => ({ metric: r.label, change: round(r.change, 1) }))}
                  xKey="metric"
                  layout="vertical"
                  series={[{ key: 'change', name: 'Change' }]}
                  valueFormatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
                  height={Math.max(220, measurable.length * 36)}
                />
              ) : (
                <EmptyState icon={ArrowRightLeft} title="No metric has results in both periods" description="Pick periods that both contain test results." />
              )}
            </Card>
            <Card
              title={def?.label ?? 'Trend'}
              description="Weekly average across both periods"
              actions={<Select aria-label="Metric" value={chosen ?? ''} onChange={(e) => setMetric(e.target.value)} options={rows.map((r) => ({ value: r.metric, label: r.label }))} className="w-40" />}
            >
              <TrendChart data={trend} xKey="label" series={[{ key: 'value', name: def?.label ?? 'Result' }]} yDomain={['auto', 'auto']} valueFormatter={(v) => `${v} ${def?.unit ?? ''}`} axisFormatter={(v) => `${v}`} height={240} />
            </Card>
          </div>

          <Card title="Metric comparison" padding="none">
            <DataTable
              rows={rows}
              columns={[
                { key: 'label', header: 'Metric', render: (r) => <span className="font-medium">{r.label}</span> },
                { key: 'a', header: 'Period A', align: 'right', render: (r) => (r.a == null ? <span className="text-subtle">No data</span> : `${round(r.a)} ${r.unit}`) },
                { key: 'b', header: 'Period B', align: 'right', render: (r) => (r.b == null ? <span className="text-subtle">No data</span> : `${round(r.b)} ${r.unit}`) },
                {
                  key: 'change',
                  header: 'Improvement',
                  align: 'right',
                  render: (r) =>
                    r.status === 'ok' ? (
                      <span className={`inline-flex items-center gap-1 ${r.change >= 0 ? 'text-success' : 'text-danger'}`}>
                        {r.change >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {r.change >= 0 ? '+' : ''}{r.change.toFixed(1)}%
                      </span>
                    ) : (
                      <Badge tone="warning">{STATUS_NOTE[r.status]}</Badge>
                    ),
                },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  )
}

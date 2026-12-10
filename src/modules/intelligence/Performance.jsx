import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Award,
  CalendarCheck,
  GitCompare,
  MessageSquarePlus,
  Plus,
  TrendingUp,
} from 'lucide-react'
import {
  AvatarLabel,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Tabs,
  Textarea,
} from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { useApp, useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { formatDate, formatPercent, formatShortDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import {
  buildMetricCatalog,
  computeBestRecord,
  computeImprovementPct,
  dateOffsetStr,
  filterByDateRange,
  formatMetricValue,
  getMetricDef,
} from './metricsConfig'

const EMPTY_RESULT_FORM = {
  athlete_id: '',
  metric: '',
  custom_metric: '',
  custom_unit: '',
  value: '',
  recorded_at: dateOffsetStr(0),
  notes: '',
}

const PERIOD_PRESETS = [
  { value: '14d', label: 'Last 14 days vs Prior 14 days' },
  { value: '30d', label: 'Last 30 days vs Prior 30 days' },
  { value: '4w', label: 'Weeks 5-8 vs Weeks 1-4' },
  { value: 'custom', label: 'Custom date ranges' },
]

export default function Performance() {
  const { club } = useApp()
  const { isStaff } = usePermissions()

  const [tab, setTab] = useState('analytics')
  const [sportFilter, setSportFilter] = useState('')
  const [athleteId, setAthleteId] = useState('')
  const [metric, setMetric] = useState('')

  // Period comparison state
  const [preset, setPreset] = useState('14d')
  const [periodA, setPeriodA] = useState({ start: dateOffsetStr(-28), end: dateOffsetStr(-15) })
  const [periodB, setPeriodB] = useState({ start: dateOffsetStr(-14), end: dateOffsetStr(0) })

  // Log / edit feedback modal state
  const [logOpen, setLogOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_RESULT_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [editingNote, setEditingNote] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')

  const records = useCollection('performance_records', { orderBy: 'recorded_at', ascending: true })
  const athletes = useCollection('athletes', { orderBy: 'full_name', ascending: true })
  const { byId: athletesById } = useLookup('athletes')
  const { byId: teamsById } = useLookup('teams')
  const attendance = useCollection('attendance')
  const { create, update, saving, error: actionError } = useDataActions('performance_records')

  const metricCatalog = useMemo(() => buildMetricCatalog(records.data), [records.data])

  const sportOptions = useMemo(() => {
    const slugs = club?.sports?.length
      ? club.sports
      : Array.from(new Set(athletes.data.map((a) => a.sport).filter(Boolean)))
    return slugs.map((s) => ({ value: s, label: humanize(s) }))
  }, [club, athletes.data])

  const filteredAthletes = useMemo(() => {
    if (!sportFilter) return athletes.data
    return athletes.data.filter((a) => a.sport === sportFilter)
  }, [athletes.data, sportFilter])

  // Keep athlete selection valid when sport filter changes
  useEffect(() => {
    if (athleteId && !filteredAthletes.some((a) => a.id === athleteId)) {
      setAthleteId('')
    }
  }, [filteredAthletes, athleteId])

  const activeSport = useMemo(() => {
    if (athleteId && athletesById[athleteId]) return athletesById[athleteId].sport
    return sportFilter || ''
  }, [athleteId, athletesById, sportFilter])

  const availableMetrics = useMemo(() => {
    const clubSports = club?.sports ?? []
    const entries = Object.entries(metricCatalog).filter(([, def]) => {
      if (activeSport) return !def.sport || def.sport === activeSport
      if (clubSports.length && def.sport) return clubSports.includes(def.sport)
      return true
    })
    return entries.map(([key, def]) => ({ value: key, label: `${def.label}${def.unit ? ` (${def.unit})` : ''}` }))
  }, [metricCatalog, activeSport, club])

  // Select first available metric when none is selected or current metric isn't in scope
  useEffect(() => {
    if (!availableMetrics.length) return
    const hasDataForCurrent = availableMetrics.some((m) => m.value === metric)
    if (!metric || !hasDataForCurrent) {
      // Prefer a metric that has actual records
      const withData = availableMetrics.find((m) => records.data.some((r) => r.metric === m.value))
      setMetric(withData?.value || availableMetrics[0].value)
    }
  }, [availableMetrics, metric, records.data])

  const selectedDef = getMetricDef(metricCatalog, metric)

  // Scoped records for analytics
  const scopedRecords = useMemo(() => {
    return records.data.filter((r) => {
      const ath = athletesById[r.athlete_id]
      if (sportFilter && ath?.sport !== sportFilter) return false
      if (athleteId && r.athlete_id !== athleteId) return false
      return true
    })
  }, [records.data, athletesById, sportFilter, athleteId])

  const metricRecords = useMemo(
    () => scopedRecords.filter((r) => r.metric === metric),
    [scopedRecords, metric],
  )

  const squadMetricRecords = useMemo(() => {
    return records.data.filter((r) => {
      if (r.metric !== metric) return false
      const ath = athletesById[r.athlete_id]
      if (activeSport && ath?.sport !== activeSport) return false
      return true
    })
  }, [records.data, athletesById, activeSport, metric])

  // Main TrendChart series
  const chartSeries = useMemo(() => {
    const squadByDate = {}
    for (const r of squadMetricRecords) {
      const day = r.recorded_at.slice(0, 10)
      squadByDate[day] ||= { day, sum: 0, n: 0, best: null }
      const val = Number(r.value)
      squadByDate[day].sum += val
      squadByDate[day].n += 1
      const betterFn = selectedDef.better === 'lower' ? Math.min : Math.max
      squadByDate[day].best = squadByDate[day].best == null ? val : betterFn(squadByDate[day].best, val)
    }

    if (athleteId) {
      const athByDate = {}
      for (const r of metricRecords) {
        const day = r.recorded_at.slice(0, 10)
        athByDate[day] ||= []
        athByDate[day].push(Number(r.value))
      }
      const allDays = Array.from(new Set([...Object.keys(squadByDate), ...Object.keys(athByDate)])).sort()
      return allDays.map((day) => {
        const athVals = athByDate[day]
        const sq = squadByDate[day]
        return {
          label: formatShortDate(day),
          athlete: athVals?.length ? Math.round((athVals.reduce((a, b) => a + b, 0) / athVals.length) * 100) / 100 : null,
          average: sq ? Math.round((sq.sum / sq.n) * 100) / 100 : null,
        }
      })
    }

    return Object.values(squadByDate)
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((d) => ({
        label: formatShortDate(d.day),
        average: Math.round((d.sum / d.n) * 100) / 100,
        best: Math.round(d.best * 100) / 100,
      }))
  }, [squadMetricRecords, metricRecords, athleteId, selectedDef.better])

  // KPI calculations
  const kpis = useMemo(() => {
    const best = computeBestRecord(metricRecords, selectedDef.better)
    const latest = metricRecords.length ? metricRecords[metricRecords.length - 1] : null
    const previous = metricRecords.length > 1 ? metricRecords[metricRecords.length - 2] : null
    const first = metricRecords.length > 1 ? metricRecords[0] : null

    const latestDelta =
      latest && previous ? computeImprovementPct(previous.value, latest.value, selectedDef.better) : null
    const totalImprovement =
      first && latest ? computeImprovementPct(first.value, latest.value, selectedDef.better) : null

    // Training consistency from attendance records
    const relevantAttendance = attendance.data.filter((a) => {
      if (athleteId) return a.athlete_id === athleteId
      if (sportFilter) return athletesById[a.athlete_id]?.sport === sportFilter
      return true
    })
    const attended = relevantAttendance.filter((a) => a.status === 'present' || a.status === 'late').length
    const consistencyRate = relevantAttendance.length ? attended / relevantAttendance.length : null

    const selectedAthlete = athleteId ? athletesById[athleteId] : null
    return {
      best,
      latest,
      latestDelta,
      totalImprovement,
      consistencyRate,
      attendedSessions: attended,
      totalSessions: relevantAttendance.length,
      selectedAthlete,
    }
  }, [metricRecords, selectedDef.better, attendance.data, athleteId, sportFilter, athletesById])

  // Personal bests across all metrics in current scope
  const personalBests = useMemo(() => {
    const byMetric = {}
    for (const r of scopedRecords) {
      ;(byMetric[r.metric] ||= []).push(r)
    }
    return Object.entries(byMetric).map(([mKey, rows]) => {
      const def = getMetricDef(metricCatalog, mKey, rows[0]?.unit)
      const best = computeBestRecord(rows, def.better)
      const latest = rows[rows.length - 1]
      const first = rows[0]
      const avg = rows.reduce((acc, r) => acc + Number(r.value), 0) / rows.length
      const trend = rows.length > 1 ? computeImprovementPct(first.value, latest.value, def.better) : null
      return {
        id: mKey,
        metricKey: mKey,
        label: def.label,
        unit: def.unit,
        better: def.better,
        bestVal: best?.value,
        bestDate: best?.recorded_at,
        bestAthlete: best ? athletesById[best.athlete_id]?.full_name : null,
        latestVal: latest?.value,
        avgVal: Math.round(avg * 100) / 100,
        count: rows.length,
        trend,
      }
    })
  }, [scopedRecords, metricCatalog, athletesById])

  // Coach feedback notes
  const feedbackRows = useMemo(
    () => [...scopedRecords].filter((r) => r.notes && r.notes.trim()).reverse(),
    [scopedRecords],
  )

  // Period comparison logic
  const handlePresetChange = (nextPreset) => {
    setPreset(nextPreset)
    if (nextPreset === '14d') {
      setPeriodA({ start: dateOffsetStr(-28), end: dateOffsetStr(-15) })
      setPeriodB({ start: dateOffsetStr(-14), end: dateOffsetStr(0) })
    } else if (nextPreset === '30d') {
      setPeriodA({ start: dateOffsetStr(-60), end: dateOffsetStr(-31) })
      setPeriodB({ start: dateOffsetStr(-30), end: dateOffsetStr(0) })
    } else if (nextPreset === '4w') {
      setPeriodA({ start: dateOffsetStr(-56), end: dateOffsetStr(-29) })
      setPeriodB({ start: dateOffsetStr(-28), end: dateOffsetStr(0) })
    }
  }

  const comparisonRows = useMemo(() => {
    const listA = filterByDateRange(scopedRecords, periodA.start, periodA.end)
    const listB = filterByDateRange(scopedRecords, periodB.start, periodB.end)
    const keys = Array.from(new Set([...listA.map((r) => r.metric), ...listB.map((r) => r.metric)]))

    return keys.map((mKey) => {
      const aRows = listA.filter((r) => r.metric === mKey)
      const bRows = listB.filter((r) => r.metric === mKey)
      const unit = aRows[0]?.unit || bRows[0]?.unit || ''
      const def = getMetricDef(metricCatalog, mKey, unit)
      const avgA = aRows.length ? Math.round((aRows.reduce((s, r) => s + Number(r.value), 0) / aRows.length) * 100) / 100 : null
      const avgB = bRows.length ? Math.round((bRows.reduce((s, r) => s + Number(r.value), 0) / bRows.length) * 100) / 100 : null
      const improvement = computeImprovementPct(avgA, avgB, def.better)
      return {
        id: mKey,
        metric: def.label,
        unit: def.unit,
        better: def.better,
        periodA: avgA,
        countA: aRows.length,
        periodB: avgB,
        countB: bRows.length,
        improvement,
        status:
          avgA == null || avgB == null
            ? 'missing'
            : improvement > 0
              ? 'improved'
              : improvement < 0
                ? 'declined'
                : 'unchanged',
      }
    })
  }, [scopedRecords, periodA, periodB, metricCatalog])

  const comparisonChartData = useMemo(
    () =>
      comparisonRows
        .filter((r) => r.periodA != null && r.periodB != null)
        .slice(0, 6)
        .map((r) => ({
          metric: r.metric,
          periodA: r.periodA,
          periodB: r.periodB,
        })),
    [comparisonRows],
  )

  const openLogModal = () => {
    const defaultAthlete = athleteId || filteredAthletes[0]?.id || ''
    setForm({
      ...EMPTY_RESULT_FORM,
      athlete_id: defaultAthlete,
      metric: metric || availableMetrics[0]?.value || 'sprint_30m',
      recorded_at: dateOffsetStr(0),
    })
    setFormErrors({})
    setLogOpen(true)
  }

  const handleLogSubmit = async (e) => {
    e?.preventDefault()
    const errs = {}
    const isCustom = form.metric === '__custom__'
    const finalMetric = isCustom
      ? form.custom_metric.trim().toLowerCase().replace(/\s+/g, '_')
      : form.metric

    if (!form.athlete_id) errs.athlete_id = 'Select an athlete'
    if (!finalMetric) errs.metric = 'Choose or enter a metric'
    if (form.value === '' || Number.isNaN(Number(form.value))) errs.value = 'Enter a numeric value'
    if (!form.recorded_at) errs.recorded_at = 'Pick a date'
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    const def = getMetricDef(metricCatalog, finalMetric, form.custom_unit.trim())
    const unit = isCustom ? form.custom_unit.trim() || 'pts' : def.unit || 'pts'

    await create({
      athlete_id: form.athlete_id,
      metric: finalMetric,
      value: Number(form.value),
      unit,
      recorded_at: new Date(`${form.recorded_at}T10:00:00`).toISOString(),
      notes: form.notes.trim() || null,
    })
    setMetric(finalMetric)
    setLogOpen(false)
  }

  const saveCoachNote = async (e) => {
    e?.preventDefault()
    if (!editingNote) return
    await update(editingNote.id, { notes: noteDraft.trim() || null })
    setEditingNote(null)
  }

  if (records.error || athletes.error || attendance.error) {
    const err = records.error || athletes.error || attendance.error
    return <ErrorState error={err} onRetry={() => [records, athletes, attendance].forEach((r) => r.refresh())} />
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Performance"
        description="Track athlete metrics, personal bests, training consistency, coach feedback, and period-over-period gains."
        actions={
          isStaff && (
            <Button icon={Plus} onClick={openLogModal}>
              Log result
            </Button>
          )
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {actionError.message}
        </div>
      )}

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'analytics', label: 'Analytics & History', icon: Activity },
            { value: 'compare', label: 'Period Comparison', icon: GitCompare },
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            aria-label="Filter by sport"
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            options={sportOptions}
            placeholder="All sports"
          />
          <Select
            aria-label="Filter by athlete"
            value={athleteId}
            onChange={(e) => setAthleteId(e.target.value)}
            options={filteredAthletes.map((a) => ({ value: a.id, label: a.full_name }))}
            placeholder="All athletes (Squad)"
          />
          {tab === 'analytics' && (
            <Select
              aria-label="Select metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              options={availableMetrics}
            />
          )}
        </div>
      </div>

      {tab === 'analytics' ? (
        <>
          {records.loading || athletes.loading || attendance.loading ? (
            <LoadingState variant="cards" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Personal / Squad best"
                value={kpis.best ? formatMetricValue(kpis.best.value, selectedDef.unit) : '—'}
                icon={Award}
                hint={
                  kpis.best
                    ? `${athletesById[kpis.best.athlete_id]?.full_name ?? ''} · ${formatDate(kpis.best.recorded_at)}`
                    : 'No records for metric'
                }
              />
              <StatCard
                label="Latest recorded"
                value={kpis.latest ? formatMetricValue(kpis.latest.value, selectedDef.unit) : '—'}
                icon={Activity}
                delta={kpis.latestDelta}
                deltaLabel={kpis.latestDelta != null ? 'vs previous test' : 'Needs 2+ tests'}
              />
              <StatCard
                label="Training consistency"
                value={formatPercent(kpis.consistencyRate)}
                icon={CalendarCheck}
                hint={
                  kpis.totalSessions
                    ? `${kpis.attendedSessions} of ${kpis.totalSessions} sessions attended`
                    : 'No attendance logged'
                }
              />
              <StatCard
                label={kpis.selectedAthlete ? 'Skill development' : 'Period progression'}
                value={kpis.selectedAthlete ? humanize(kpis.selectedAthlete.skill_level) : `${personalBests.length} metrics`}
                icon={TrendingUp}
                delta={kpis.totalImprovement}
                deltaLabel={
                  kpis.selectedAthlete
                    ? `${teamsById[kpis.selectedAthlete.team_id]?.name ?? humanize(kpis.selectedAthlete.sport)}`
                    : 'first to latest test'
                }
              />
            </div>
          )}

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card
              className="xl:col-span-2"
              title={`${selectedDef.label} trend`}
              description={
                athleteId
                  ? `${athletesById[athleteId]?.full_name ?? 'Athlete'} compared to squad average (${selectedDef.better} is better)`
                  : `Squad average and best per test date (${selectedDef.better} is better)`
              }
            >
              {records.loading ? (
                <LoadingState />
              ) : !chartSeries.length ? (
                <EmptyState
                  icon={Activity}
                  title="No test data for this selection"
                  description="Pick another metric or log a new performance result."
                />
              ) : (
                <TrendChart
                  data={chartSeries}
                  xKey="label"
                  series={
                    athleteId
                      ? [
                          { key: 'athlete', name: athletesById[athleteId]?.full_name ?? 'Athlete' },
                          { key: 'average', name: 'Squad average' },
                        ]
                      : [
                          { key: 'average', name: 'Squad average' },
                          { key: 'best', name: 'Best' },
                        ]
                  }
                  yDomain={['auto', 'auto']}
                  valueFormatter={(v) => formatMetricValue(v, selectedDef.unit)}
                  height={300}
                />
              )}
            </Card>

            <Card
              title="Coach feedback"
              description="Recent test notes and technical observations."
            >
              {records.loading ? (
                <LoadingState />
              ) : !feedbackRows.length ? (
                <EmptyState
                  icon={MessageSquarePlus}
                  title="No coach notes yet"
                  description="Add feedback when logging a result or from the history table below."
                />
              ) : (
                <ul className="space-y-3">
                  {feedbackRows.slice(0, 5).map((r) => {
                    const def = getMetricDef(metricCatalog, r.metric, r.unit)
                    return (
                      <li key={r.id} className="rounded-[var(--radius-control)] border border-line bg-elevated p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-fg">
                            {athletesById[r.athlete_id]?.full_name ?? 'Athlete'}
                          </span>
                          <Badge tone="accent">{formatMetricValue(r.value, def.unit)}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-subtle">
                          {def.label} · {formatDate(r.recorded_at)}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-muted">{r.notes}</p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>

          <Card
            className="mt-6"
            title="Personal bests & metric summary"
            description="Best, average, and latest result per tracked metric."
            padding="none"
          >
            <DataTable
              loading={records.loading}
              rows={personalBests}
              emptyIcon={Award}
              emptyTitle="No metrics recorded"
              emptyDescription="Log a performance result to start tracking personal bests."
              columns={[
                { key: 'label', header: 'Metric', sortable: true, render: (r) => <span className="font-medium">{r.label}</span> },
                {
                  key: 'bestVal',
                  header: 'Personal Best',
                  sortable: true,
                  render: (r) => (
                    <span>
                      <span className="font-semibold text-accent">{formatMetricValue(r.bestVal, r.unit)}</span>
                      {!athleteId && r.bestAthlete && (
                        <span className="block text-xs text-muted">{r.bestAthlete}</span>
                      )}
                    </span>
                  ),
                },
                { key: 'latestVal', header: 'Latest', render: (r) => formatMetricValue(r.latestVal, r.unit) },
                { key: 'avgVal', header: 'Average', hideOnMobile: true, render: (r) => formatMetricValue(r.avgVal, r.unit) },
                {
                  key: 'trend',
                  header: 'Progression',
                  align: 'right',
                  render: (r) =>
                    r.trend == null ? (
                      <span className="text-subtle">—</span>
                    ) : (
                      <Badge tone={r.trend > 0 ? 'success' : r.trend < 0 ? 'danger' : 'neutral'}>
                        {r.trend > 0 ? `+${r.trend}%` : `${r.trend}%`}
                      </Badge>
                    ),
                },
                { key: 'count', header: 'Tests', align: 'right', hideOnMobile: true },
              ]}
            />
          </Card>

          <Card
            className="mt-6"
            title="Performance history"
            description="All individual test and match metric entries in current filter scope."
            padding="none"
          >
            <DataTable
              loading={records.loading}
              rows={[...scopedRecords].reverse()}
              emptyIcon={Activity}
              emptyTitle="No performance history"
              columns={[
                {
                  key: 'athlete_id',
                  header: 'Athlete',
                  render: (r) => {
                    const ath = athletesById[r.athlete_id]
                    return <AvatarLabel name={ath?.full_name ?? 'Athlete'} meta={ath ? humanize(ath.sport) : undefined} />
                  },
                },
                {
                  key: 'metric',
                  header: 'Metric',
                  sortable: true,
                  render: (r) => getMetricDef(metricCatalog, r.metric, r.unit).label,
                },
                {
                  key: 'value',
                  header: 'Result',
                  sortable: true,
                  render: (r) => (
                    <span className="font-medium">{formatMetricValue(r.value, r.unit)}</span>
                  ),
                },
                {
                  key: 'notes',
                  header: 'Coach feedback',
                  hideOnMobile: true,
                  render: (r) =>
                    r.notes ? (
                      <span className="line-clamp-1 max-w-xs text-muted">{r.notes}</span>
                    ) : (
                      <span className="text-subtle">—</span>
                    ),
                },
                {
                  key: 'recorded_at',
                  header: 'Recorded',
                  sortable: true,
                  render: (r) => formatDate(r.recorded_at),
                },
                ...(isStaff
                  ? [
                      {
                        key: 'actions',
                        header: '',
                        align: 'right',
                        render: (r) => (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(ev) => {
                              ev.stopPropagation()
                              setEditingNote(r)
                              setNoteDraft(r.notes || '')
                            }}
                          >
                            {r.notes ? 'Edit note' : 'Add note'}
                          </Button>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </>
      ) : (
        <>
          <Card title="Comparison windows" description="Compare Period B (current) against Period A (baseline). Missing values are flagged automatically.">
            <div className="grid gap-4 lg:grid-cols-3">
              <Select
                label="Preset window"
                value={preset}
                onChange={(e) => handlePresetChange(e.target.value)}
                options={PERIOD_PRESETS}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Period A from"
                  type="date"
                  value={periodA.start}
                  onChange={(e) => {
                    setPreset('custom')
                    setPeriodA((p) => ({ ...p, start: e.target.value }))
                  }}
                />
                <Input
                  label="Period A to"
                  type="date"
                  value={periodA.end}
                  onChange={(e) => {
                    setPreset('custom')
                    setPeriodA((p) => ({ ...p, end: e.target.value }))
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Period B from"
                  type="date"
                  value={periodB.start}
                  onChange={(e) => {
                    setPreset('custom')
                    setPeriodB((p) => ({ ...p, start: e.target.value }))
                  }}
                />
                <Input
                  label="Period B to"
                  type="date"
                  value={periodB.end}
                  onChange={(e) => {
                    setPreset('custom')
                    setPeriodB((p) => ({ ...p, end: e.target.value }))
                  }}
                />
              </div>
            </div>
          </Card>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card
              className="xl:col-span-2"
              title="Metric comparison"
              description="Directional improvement accounts for whether lower or higher values are better."
              padding="none"
            >
              <DataTable
                loading={records.loading}
                rows={comparisonRows}
                emptyIcon={GitCompare}
                emptyTitle="No records in either period"
                emptyDescription="Widen your date ranges or pick another sport/athlete."
                columns={[
                  { key: 'metric', header: 'Metric', sortable: true, render: (r) => <span className="font-medium">{r.metric}</span> },
                  {
                    key: 'periodA',
                    header: 'Period A',
                    render: (r) =>
                      r.periodA == null ? (
                        <span className="text-subtle">No data</span>
                      ) : (
                        <span>
                          {formatMetricValue(r.periodA, r.unit)}
                          <span className="ml-1.5 text-xs text-muted">({r.countA})</span>
                        </span>
                      ),
                  },
                  {
                    key: 'periodB',
                    header: 'Period B',
                    render: (r) =>
                      r.periodB == null ? (
                        <span className="text-subtle">No data</span>
                      ) : (
                        <span>
                          {formatMetricValue(r.periodB, r.unit)}
                          <span className="ml-1.5 text-xs text-muted">({r.countB})</span>
                        </span>
                      ),
                  },
                  {
                    key: 'improvement',
                    header: 'Improvement',
                    align: 'right',
                    render: (r) =>
                      r.improvement == null ? (
                        <Badge tone="neutral">Insufficient data</Badge>
                      ) : (
                        <Badge tone={r.improvement > 0 ? 'success' : r.improvement < 0 ? 'danger' : 'neutral'}>
                          {r.improvement > 0 ? `+${r.improvement}%` : `${r.improvement}%`}
                        </Badge>
                      ),
                  },
                ]}
              />
            </Card>

            <Card title="Visual comparison" description="Period A vs Period B averages (metrics with data in both windows).">
              {!comparisonChartData.length ? (
                <EmptyState
                  icon={GitCompare}
                  title="Nothing to compare yet"
                  description="Both periods need at least one matching metric record."
                />
              ) : (
                <BarChart
                  data={comparisonChartData}
                  xKey="metric"
                  series={[
                    { key: 'periodA', name: 'Period A' },
                    { key: 'periodB', name: 'Period B' },
                  ]}
                  height={280}
                />
              )}
            </Card>
          </div>
        </>
      )}

      {/* Log Result Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Log performance result"
        description="Supports standard testing metrics and configurable sport KPIs."
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleLogSubmit} loading={saving}>
              Save result
            </Button>
          </>
        }
      >
        <form onSubmit={handleLogSubmit} className="space-y-4">
          <Select
            label="Athlete"
            value={form.athlete_id}
            error={formErrors.athlete_id}
            onChange={(e) => setForm((f) => ({ ...f, athlete_id: e.target.value }))}
            options={athletes.data.map((a) => ({ value: a.id, label: `${a.full_name} (${humanize(a.sport)})` }))}
            placeholder="Select athlete"
          />
          <Select
            label="Metric"
            value={form.metric}
            error={formErrors.metric}
            onChange={(e) => setForm((f) => ({ ...f, metric: e.target.value }))}
            options={[
              ...Object.entries(metricCatalog).map(([key, def]) => ({
                value: key,
                label: `${def.label}${def.unit ? ` (${def.unit})` : ''}`,
              })),
              { value: '__custom__', label: 'Custom configurable metric...' },
            ]}
          />
          {form.metric === '__custom__' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Custom metric name"
                value={form.custom_metric}
                onChange={(e) => setForm((f) => ({ ...f, custom_metric: e.target.value }))}
                placeholder="e.g. pass_accuracy"
              />
              <Input
                label="Unit"
                value={form.custom_unit}
                onChange={(e) => setForm((f) => ({ ...f, custom_unit: e.target.value }))}
                placeholder="e.g. %, goals, s"
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Value"
              type="number"
              step="any"
              value={form.value}
              error={formErrors.value}
              onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              placeholder="e.g. 4.32"
            />
            <Input
              label="Recorded date"
              type="date"
              value={form.recorded_at}
              error={formErrors.recorded_at}
              onChange={(e) => setForm((f) => ({ ...f, recorded_at: e.target.value }))}
            />
          </div>
          <Textarea
            label="Coach feedback (optional)"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Technical cue, effort observation, or next target..."
          />
        </form>
      </Modal>

      {/* Edit Coach Feedback Modal */}
      <Modal
        open={Boolean(editingNote)}
        onClose={() => setEditingNote(null)}
        title="Coach feedback"
        description={
          editingNote
            ? `${athletesById[editingNote.athlete_id]?.full_name ?? 'Athlete'} · ${getMetricDef(metricCatalog, editingNote.metric, editingNote.unit).label}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingNote(null)}>
              Cancel
            </Button>
            <Button onClick={saveCoachNote} loading={saving}>
              Save feedback
            </Button>
          </>
        }
      >
        <form onSubmit={saveCoachNote}>
          <Textarea
            label="Notes"
            rows={4}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write coach feedback for this performance test..."
          />
        </form>
      </Modal>
    </div>
  )
}

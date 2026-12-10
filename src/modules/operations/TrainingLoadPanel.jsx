import { useMemo, useState } from 'react'
import { Activity, Clock, Percent, Repeat, Users } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, DataTable, Select, StatCard } from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { SPORTS } from '@/lib/contracts'
import { formatNumber, formatPercent } from '@/lib/format'
import { colors } from '@/styles/tokens'
import { humanize } from '@/lib/utils'
import { computeTrainingLoad, formatDuration } from './scheduleUtils'

const WINDOW_OPTIONS = [
  { value: '4', label: '4W' },
  { value: '6', label: '6W' },
  { value: '8', label: '8W' },
  { value: '12', label: '12W' },
]

export default function TrainingLoadPanel({
  sessions = [],
  attendance = [],
  athletes = [],
  teams = [],
  teamsById = {},
}) {
  const [sport, setSport] = useState('')
  const [teamId, setTeamId] = useState('')
  const [athleteId, setAthleteId] = useState('')
  const [weeks, setWeeks] = useState('6')

  const filteredTeams = useMemo(
    () => teams.filter((t) => !sport || t.sport === sport),
    [teams, sport],
  )

  const filteredAthletes = useMemo(
    () => athletes.filter((a) => (!sport || a.sport === sport) && (!teamId || a.team_id === teamId)),
    [athletes, sport, teamId],
  )

  const load = useMemo(
    () =>
      computeTrainingLoad({
        sessions,
        attendance,
        athletes,
        sport,
        teamId,
        athleteId,
        weeks: Number(weeks) || 6,
      }),
    [sessions, attendance, athletes, sport, teamId, athleteId, weeks],
  )

  return (
    <div className="space-y-6">
      {/* Top Bento Row: Spotlight + Scope Filters + 2x2 Bento KPI Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card className="border-accent/25 bg-accent-soft/20">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-muted">Total training minutes</span>
              <Badge tone="accent">{weeks}W window</Badge>
            </div>
            <p className="tabular mt-3 text-3xl font-semibold tracking-tight text-fg">
              {formatNumber(load.totalMinutes)} min
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {formatDuration(load.totalMinutes)} total attended · {formatDuration(load.weeklyAvgMinutes)} / week avg
            </p>
          </Card>

          <Card title="Scope" description="Filter training volume by sport, squad or athlete">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <Select
                label="Sport"
                placeholder="All sports"
                value={sport}
                onChange={(e) => {
                  setSport(e.target.value)
                  setTeamId('')
                  setAthleteId('')
                }}
                options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
              />
              <Select
                label="Squad"
                placeholder="All squads"
                value={teamId}
                onChange={(e) => {
                  setTeamId(e.target.value)
                  setAthleteId('')
                }}
                options={filteredTeams.map((t) => ({ value: t.id, label: t.name }))}
              />
              <Select
                label="Athlete"
                placeholder="All athletes"
                value={athleteId}
                onChange={(e) => setAthleteId(e.target.value)}
                options={filteredAthletes.map((a) => ({ value: a.id, label: a.full_name }))}
              />
            </div>
          </Card>
        </div>

        <Card
          className="lg:col-span-7"
          title="Training load & participation"
          description="Factual session attendance and duration metrics"
          actions={
            <div className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated p-1">
              {WINDOW_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  size="sm"
                  className="h-7 rounded-full px-2.5 text-xs"
                  variant={weeks === opt.value ? 'primary' : 'ghost'}
                  onClick={() => setWeeks(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard
              label="Sessions attended"
              value={formatNumber(load.sessionsAttended)}
              icon={Activity}
              hint={`Of ${formatNumber(load.recordedTotal)} recorded`}
              className="bg-elevated"
            />
            <StatCard
              label="Weekly training duration"
              value={`${formatNumber(load.weeklyAvgMinutes)} min`}
              icon={Clock}
              hint={`${formatDuration(load.weeklyAvgMinutes)} / week avg`}
              className="bg-elevated"
            />
            <StatCard
              label="Attendance percentage"
              value={load.attendanceRate != null ? formatPercent(load.attendanceRate) : '—'}
              icon={Percent}
              hint="Present + late vs recorded"
              className="bg-elevated"
            />
            <StatCard
              label="Training frequency"
              value={`${load.frequencyPerWeek} / wk`}
              icon={Repeat}
              hint={`Over ${weeks} weeks`}
              className="bg-elevated"
            />
          </div>
        </Card>
      </div>

      {/* Full-width primary trend chart (matching reference bottom hero chart) */}
      <Card
        title="Weekly training duration"
        description="Total attended minutes per week"
        actions={
          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated p-1">
            {WINDOW_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                size="sm"
                className="h-7 rounded-full px-2.5 text-xs"
                variant={weeks === opt.value ? 'primary' : 'ghost'}
                onClick={() => setWeeks(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        }
      >
        <TrendChart
          data={load.weeklyTrend}
          xKey="week"
          height={280}
          series={[{ key: 'minutes', name: 'Minutes', color: colors.accent }]}
          valueFormatter={(v) => `${formatNumber(v)} min`}
          axisFormatter={(v) => `${v}m`}
        />
      </Card>

      {/* Secondary bar chart + Athlete breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card
          className="lg:col-span-5"
          title="Weekly attendance frequency"
          description="Attended check-ins per week"
        >
          <BarChart
            data={load.weeklyTrend}
            xKey="week"
            series={[{ key: 'attended', name: 'Sessions attended', color: colors.info }]}
            valueFormatter={(v) => `${v} sessions`}
          />
        </Card>

        <Card
          className="lg:col-span-7"
          title="Athlete training volume"
          description="Click an athlete row to focus the charts and metrics on that individual."
          padding="none"
        >
          <DataTable
            rows={load.athleteRows}
            emptyIcon={Users}
            emptyTitle="No attendance records in this window"
            onRowClick={(row) => setAthleteId((prev) => (prev === row.id ? '' : row.id))}
            initialSort={{ key: 'totalMinutes', dir: 'desc' }}
            columns={[
              {
                key: 'full_name',
                header: 'Athlete',
                sortable: true,
                render: (row) => (
                  <AvatarLabel
                    name={row.full_name}
                    src={row.avatar_url}
                    secondary={teamsById[row.team_id]?.name ?? humanize(row.sport)}
                  />
                ),
              },
              {
                key: 'sessionsAttended',
                header: 'Attended',
                align: 'right',
                sortable: true,
                render: (row) => `${row.sessionsAttended}/${row.recordedTotal}`,
              },
              {
                key: 'totalMinutes',
                header: 'Total min',
                align: 'right',
                sortable: true,
                render: (row) => `${formatNumber(row.totalMinutes)} min`,
              },
              {
                key: 'weeklyAvgMinutes',
                header: 'Weekly avg',
                align: 'right',
                sortable: true,
                hideOnMobile: true,
                render: (row) => `${formatNumber(row.weeklyAvgMinutes)} min`,
              },
              {
                key: 'frequencyPerWeek',
                header: 'Freq',
                align: 'right',
                sortable: true,
                hideOnMobile: true,
                render: (row) => `${row.frequencyPerWeek}/wk`,
              },
              {
                key: 'attendanceRate',
                header: 'Att. %',
                align: 'right',
                sortable: true,
                render: (row) => (row.attendanceRate != null ? formatPercent(row.attendanceRate) : '—'),
              },
            ]}
          />
        </Card>
      </div>
    </div>
  )
}

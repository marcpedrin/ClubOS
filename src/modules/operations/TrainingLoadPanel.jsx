import { useMemo, useState } from 'react'
import { Activity, Clock, Percent, Repeat, Users } from 'lucide-react'
import { AvatarLabel, Card, DataTable, Select, StatCard } from '@/components/ui'
import { BarChart, TrendChart } from '@/components/charts'
import { SPORTS } from '@/lib/contracts'
import { formatNumber, formatPercent } from '@/lib/format'
import { colors } from '@/styles/tokens'
import { humanize } from '@/lib/utils'
import { computeTrainingLoad, formatDuration } from './scheduleUtils'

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
      {/* Scope filters */}
      <Card
        title="Training load & participation"
        description="Factual session attendance and duration metrics across squads and athletes."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
            label="Squad / Team"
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
          <Select
            label="Window"
            value={weeks}
            onChange={(e) => setWeeks(e.target.value)}
            options={[
              { value: '4', label: 'Last 4 weeks' },
              { value: '6', label: 'Last 6 weeks' },
              { value: '8', label: 'Last 8 weeks' },
              { value: '12', label: 'Last 12 weeks' },
            ]}
          />
        </div>
      </Card>

      {/* 5 required training load KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Sessions attended"
          value={formatNumber(load.sessionsAttended)}
          icon={Activity}
          hint={`Of ${formatNumber(load.recordedTotal)} recorded`}
        />
        <StatCard
          label="Total training minutes"
          value={`${formatNumber(load.totalMinutes)} min`}
          icon={Clock}
          hint={formatDuration(load.totalMinutes)}
        />
        <StatCard
          label="Weekly training duration"
          value={`${formatNumber(load.weeklyAvgMinutes)} min`}
          icon={Clock}
          hint={`${formatDuration(load.weeklyAvgMinutes)} / week avg`}
        />
        <StatCard
          label="Attendance percentage"
          value={load.attendanceRate != null ? formatPercent(load.attendanceRate) : '—'}
          icon={Percent}
          hint="Present + late vs recorded"
        />
        <StatCard
          label="Training frequency"
          value={`${load.frequencyPerWeek} / wk`}
          icon={Repeat}
          hint={`Over ${weeks} weeks`}
        />
      </div>

      {/* Weekly Trend Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Weekly training duration"
          description="Total attended minutes per week"
        >
          <TrendChart
            data={load.weeklyTrend}
            xKey="week"
            series={[{ key: 'minutes', name: 'Minutes', color: colors.accent }]}
            valueFormatter={(v) => `${formatNumber(v)} min`}
            axisFormatter={(v) => `${v}m`}
          />
        </Card>

        <Card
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
      </div>

      {/* Athlete breakdown table */}
      <Card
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
              header: 'Total minutes',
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
              header: 'Frequency',
              align: 'right',
              sortable: true,
              hideOnMobile: true,
              render: (row) => `${row.frequencyPerWeek}/wk`,
            },
            {
              key: 'attendanceRate',
              header: 'Attendance %',
              align: 'right',
              sortable: true,
              render: (row) => (row.attendanceRate != null ? formatPercent(row.attendanceRate) : '—'),
            },
          ]}
        />
      </Card>
    </div>
  )
}

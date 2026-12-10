import { useMemo, useState } from 'react'
import { MoreHorizontal, Pencil, Search, Users } from 'lucide-react'
import { Badge, Card, DataTable, Dropdown, IconButton, Input, Select } from '@/components/ui'
import { formatPercent } from '@/lib/format'
import { humanize } from '@/lib/utils'

export default function TeamsTab({
  teams = [],
  loading = false,
  athletes = [],
  coachesById = {},
  attendanceByAthlete = {},
  sports = [],
  isAdmin = false,
  onSelectTeamRoster,
  onEditTeam,
}) {
  const [query, setQuery] = useState('')
  const [sportFilter, setSportFilter] = useState('')

  const statsByTeam = useMemo(() => {
    const map = {}
    for (const a of athletes) {
      if (!a.team_id) continue
      const entry = (map[a.team_id] ||= { total: 0, active: 0, rateSum: 0, rateCount: 0 })
      entry.total += 1
      if (a.membership_status === 'active') entry.active += 1
      const att = attendanceByAthlete[a.id]
      if (att?.rate != null) {
        entry.rateSum += att.rate
        entry.rateCount += 1
      }
    }
    return map
  }, [athletes, attendanceByAthlete])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return teams.filter((t) => {
      if (sportFilter && t.sport !== sportFilter) return false
      if (!q) return true
      const coachName = coachesById[t.head_coach_id]?.full_name?.toLowerCase() || ''
      return t.name?.toLowerCase().includes(q) || t.age_group?.toLowerCase().includes(q) || coachName.includes(q)
    })
  }, [teams, query, sportFilter, coachesById])

  return (
    <Card padding="none">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <Input
          icon={Search}
          placeholder="Search teams, age groups or head coach"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="sm:max-w-xs sm:flex-1"
        />
        <Select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          placeholder="All sports"
          options={sports.map((s) => ({ value: s.slug, label: s.name }))}
          className="sm:w-48"
        />
      </div>

      <DataTable
        loading={loading}
        rows={filtered}
        emptyIcon={Users}
        emptyTitle="No teams match"
        emptyDescription="Create a squad or adjust your filters."
        onRowClick={(t) => onSelectTeamRoster?.(t)}
        columns={[
          {
            key: 'name',
            header: 'Team',
            sortable: true,
            render: (t) => <span className="font-medium text-fg">{t.name}</span>,
          },
          {
            key: 'sport',
            header: 'Sport',
            sortable: true,
            render: (t) => <Badge tone="accent">{humanize(t.sport)}</Badge>,
          },
          {
            key: 'age_group',
            header: 'Age group',
            hideOnMobile: true,
            render: (t) => t.age_group || 'Open',
          },
          {
            key: 'head_coach_id',
            header: 'Head coach',
            hideOnMobile: true,
            render: (t) => coachesById[t.head_coach_id]?.full_name || 'Unassigned',
          },
          {
            key: 'size',
            header: 'Roster',
            align: 'right',
            sortable: true,
            sortValue: (t) => statsByTeam[t.id]?.total || 0,
            render: (t) => {
              const s = statsByTeam[t.id]
              if (!s) return '0'
              return `${s.active}/${s.total} active`
            },
          },
          {
            key: 'attendance',
            header: 'Avg attendance',
            align: 'right',
            hideOnMobile: true,
            render: (t) => {
              const s = statsByTeam[t.id]
              return s?.rateCount ? formatPercent(s.rateSum / s.rateCount) : '—'
            },
          },
          {
            key: 'actions',
            header: '',
            align: 'right',
            width: '56px',
            render: (t) => (
              <div onClick={(e) => e.stopPropagation()}>
                <Dropdown
                  trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${t.name}`} size="sm" />}
                  items={[
                    { label: 'View squad roster', icon: Users, onSelect: () => onSelectTeamRoster?.(t) },
                    ...(isAdmin
                      ? [{ label: 'Edit team', icon: Pencil, onSelect: () => onEditTeam?.(t) }]
                      : []),
                  ]}
                />
              </div>
            ),
          },
        ]}
      />
    </Card>
  )
}

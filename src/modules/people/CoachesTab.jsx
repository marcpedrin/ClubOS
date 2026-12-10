import { useMemo, useState } from 'react'
import { MoreHorizontal, Pencil, Search, Shield, UserCheck } from 'lucide-react'
import { AvatarLabel, Badge, Card, DataTable, Dropdown, IconButton, Input, Select } from '@/components/ui'
import { humanize } from '@/lib/utils'

export default function CoachesTab({
  coaches = [],
  loading = false,
  teams = [],
  sessions = [],
  sports = [],
  coachesMeta = {},
  isAdmin = false,
  onViewCoach,
  onEditCoach,
}) {
  const [query, setQuery] = useState('')
  const [sportFilter, setSportFilter] = useState('')

  const teamsByCoach = useMemo(() => {
    const map = {}
    for (const t of teams) {
      if (!t.head_coach_id) continue
      ;(map[t.head_coach_id] ||= []).push(t)
    }
    return map
  }, [teams])

  const sessionCountByCoach = useMemo(() => {
    const map = {}
    for (const s of sessions) {
      if (!s.coach_id) continue
      map[s.coach_id] = (map[s.coach_id] || 0) + 1
    }
    return map
  }, [sessions])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return coaches.filter((c) => {
      if (sportFilter && c.sport !== sportFilter) return false
      if (!q) return true
      const assigned = (teamsByCoach[c.id] || []).map((t) => t.name.toLowerCase()).join(' ')
      return (
        c.full_name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.specialization?.toLowerCase().includes(q) ||
        assigned.includes(q)
      )
    })
  }, [coaches, query, sportFilter, teamsByCoach])

  return (
    <Card padding="none">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <Input
          icon={Search}
          placeholder="Search coaches, specialisations or teams"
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
        emptyIcon={UserCheck}
        emptyTitle="No coaches match"
        emptyDescription="Adjust your search or add a coach to this club."
        onRowClick={(c) => onViewCoach?.(c)}
        columns={[
          {
            key: 'full_name',
            header: 'Coach',
            sortable: true,
            render: (c) => <AvatarLabel name={c.full_name} src={c.avatar_url} secondary={c.email || coachesMeta[c.id]?.phone || '—'} />,
          },
          {
            key: 'sport',
            header: 'Sport',
            sortable: true,
            render: (c) => <Badge tone="accent">{humanize(c.sport)}</Badge>,
          },
          {
            key: 'specialization',
            header: 'Specialisation',
            hideOnMobile: true,
            render: (c) => c.specialization || '—',
          },
          {
            key: 'teams',
            header: 'Assigned teams',
            hideOnMobile: true,
            render: (c) => {
              const list = teamsByCoach[c.id] || []
              return list.length ? list.map((t) => t.name).join(', ') : 'Unassigned'
            },
          },
          {
            key: 'experience',
            header: 'Experience',
            hideOnMobile: true,
            render: (c) => {
              const exp = coachesMeta[c.id]?.experience
              const count = sessionCountByCoach[c.id] || 0
              return exp || `${count} session${count === 1 ? '' : 's'}`
            },
          },
          {
            key: 'actions',
            header: '',
            align: 'right',
            width: '56px',
            render: (c) => (
              <div onClick={(e) => e.stopPropagation()}>
                <Dropdown
                  trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${c.full_name}`} size="sm" />}
                  items={[
                    { label: 'View profile', icon: Shield, onSelect: () => onViewCoach?.(c) },
                    ...(isAdmin
                      ? [{ label: 'Edit coach', icon: Pencil, onSelect: () => onEditCoach?.(c) }]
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

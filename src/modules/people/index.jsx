/**
 * PEOPLE & MEMBERSHIP MODULE — OWNED BY DEVELOPER 2.
 * Sections: people (athletes, coaches, teams, memberships).
 *
 * Contract: default export, receives { clubId, role, demoMode, activeSection }.
 * Data:     useCollection / useLookup / useDataActions from '@/hooks' (never import supabase directly).
 * UI:       '@/components/ui' only. No custom colours, no own sidebar.
 *
 * This is a working starter. Replace or extend freely inside src/modules/people/.
 */
import { useMemo, useState } from 'react'
import { Search, UserPlus, Users } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, DataTable, ErrorState, Input, PageHeader, Select, Tabs } from '@/components/ui'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { SPORTS } from '@/lib/contracts'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'

export default function PeopleModule() {
  const { isStaff } = usePermissions()
  const [tab, setTab] = useState('athletes')
  const [query, setQuery] = useState('')
  const [sport, setSport] = useState('')

  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const coaches = useCollection('coaches', { orderBy: 'full_name' })
  const { byId: teams, data: teamRows } = useLookup('teams')

  const filteredAthletes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return athletes.data.filter(
      (a) => (!sport || a.sport === sport) && (!q || a.full_name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)),
    )
  }, [athletes.data, query, sport])

  if (athletes.error) return <ErrorState error={athletes.error} onRetry={athletes.refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="People and membership"
        title="People"
        description="Athletes, coaches, squads and membership status across every sport."
        actions={isStaff && <Button icon={UserPlus}>Add athlete</Button>}
      />

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'athletes', label: 'Athletes', count: athletes.data.length },
          { value: 'coaches', label: 'Coaches', count: coaches.data.length },
          { value: 'teams', label: 'Teams', count: teamRows.length },
        ]}
      />

      {tab === 'athletes' && (
        <Card padding="none">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
            <Input icon={Search} placeholder="Search by name or email" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-xs sm:flex-1" />
            <Select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              placeholder="All sports"
              options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
              className="sm:w-48"
            />
          </div>
          <DataTable
            loading={athletes.loading}
            rows={filteredAthletes}
            emptyIcon={Users}
            emptyTitle="No athletes match"
            columns={[
              { key: 'full_name', header: 'Athlete', sortable: true, render: (a) => <AvatarLabel name={a.full_name} src={a.avatar_url} secondary={a.email} /> },
              { key: 'sport', header: 'Sport', sortable: true, render: (a) => humanize(a.sport) },
              { key: 'team_id', header: 'Team', hideOnMobile: true, render: (a) => teams[a.team_id]?.name ?? '—' },
              { key: 'skill_level', header: 'Level', hideOnMobile: true, render: (a) => <Badge status={a.skill_level} /> },
              { key: 'joined_at', header: 'Joined', sortable: true, hideOnMobile: true, render: (a) => formatDate(a.joined_at) },
              { key: 'membership_status', header: 'Membership', align: 'right', render: (a) => <Badge status={a.membership_status} dot /> },
            ]}
          />
        </Card>
      )}

      {tab === 'coaches' && (
        <Card padding="none">
          <DataTable
            loading={coaches.loading}
            rows={coaches.data}
            columns={[
              { key: 'full_name', header: 'Coach', sortable: true, render: (c) => <AvatarLabel name={c.full_name} secondary={c.email} /> },
              { key: 'sport', header: 'Sport', sortable: true, render: (c) => humanize(c.sport) },
              { key: 'specialization', header: 'Specialisation', hideOnMobile: true },
            ]}
          />
        </Card>
      )}

      {tab === 'teams' && (
        <Card padding="none">
          <DataTable
            rows={teamRows}
            columns={[
              { key: 'name', header: 'Team', sortable: true, render: (t) => <span className="font-medium">{t.name}</span> },
              { key: 'sport', header: 'Sport', render: (t) => humanize(t.sport) },
              { key: 'age_group', header: 'Age group' },
              { key: 'size', header: 'Athletes', align: 'right', render: (t) => athletes.data.filter((a) => a.team_id === t.id).length },
            ]}
          />
        </Card>
      )}
    </div>
  )
}

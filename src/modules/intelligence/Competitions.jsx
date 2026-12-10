import { useMemo, useState } from 'react'
import { CalendarClock, GitBranch, Medal, MoreHorizontal, Pencil, Plus, Swords, Trash2, Trophy } from 'lucide-react'
import { Badge, Button, Card, DataTable, Dropdown, ErrorState, IconButton, PageHeader, StatCard, Tabs } from '@/components/ui'
import { useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { EventModal } from './EventModal'
import TournamentsTab from './TournamentsTab'
import TrophyCabinet from './TrophyCabinet'

/** "W 3-1" -> 'W', "D 1-1" -> 'D', "L 68-74" -> 'L', anything else (e.g. "3 medals") -> null */
const outcome = (result) => (/^[WDL]\s/.test(result ?? '') ? result[0] : null)
const OUTCOME_TONE = { W: 'success', D: 'neutral', L: 'danger' }

export default function Competitions() {
  const { isStaff, isAdmin } = usePermissions()
  const [section, setSection] = useState('fixtures')
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [actionError, setActionError] = useState('')

  const { data, loading, error, refresh } = useCollection('events', { orderBy: 'start_time' })
  const achievements = useCollection('achievements')
  const tournaments = useCollection('tournaments')
  const { data: teams, byId: teamsById } = useLookup('teams')
  const eventActions = useDataActions('events')

  const stats = useMemo(() => {
    const completed = data.filter((e) => e.status === 'completed')
    const record = { W: 0, D: 0, L: 0 }
    for (const e of completed) {
      const o = outcome(e.result)
      if (o) record[o] += 1
    }
    return { upcoming: data.filter((e) => e.status === 'upcoming' || e.status === 'live').length, played: completed.length, record }
  }, [data])

  const rows = useMemo(() => {
    if (filter === 'upcoming') return data.filter((e) => e.status === 'upcoming' || e.status === 'live')
    if (filter === 'results') return data.filter((e) => e.status === 'completed').slice().reverse()
    return data
  }, [data, filter])

  const save = async (values, id) => {
    if (id) await eventActions.update(id, values)
    else await eventActions.create(values)
  }
  const remove = async (event) => {
    setActionError('')
    try {
      await eventActions.remove(event.id)
    } catch (err) {
      setActionError(err?.message || 'Could not delete the event.')
    }
  }

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Competitions"
        description="Fixtures and results, knockout tournaments with brackets, and the club's trophy cabinet."
        actions={
          isStaff &&
          section === 'fixtures' && (
            <Button
              icon={Plus}
              onClick={() => {
                setEditing(null)
                setModalOpen(true)
              }}
            >
              New fixture
            </Button>
          )
        }
      />

      <Tabs
        className="mb-6"
        value={section}
        onChange={setSection}
        items={[
          { value: 'fixtures', label: 'Fixtures and results', icon: Swords, count: data.length },
          { value: 'tournaments', label: 'Tournaments', icon: GitBranch, count: tournaments.data.length },
          { value: 'cabinet', label: 'Trophy cabinet', icon: Trophy },
        ]}
      />

      {section === 'fixtures' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard glow label="Upcoming" value={stats.upcoming} icon={CalendarClock} hint="fixtures and events ahead" />
            <StatCard label="Played" value={stats.played} icon={Swords} hint="completed events" />
            <StatCard label="Record" value={`${stats.record.W}-${stats.record.D}-${stats.record.L}`} icon={Trophy} hint="won, drawn, lost" />
            <StatCard label="Achievements" value={achievements.data.length} icon={Medal} hint="in the trophy cabinet" />
          </div>

          <Tabs
            className="mt-6 mb-4"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'All', count: data.length },
              { value: 'upcoming', label: 'Upcoming', count: stats.upcoming },
              { value: 'results', label: 'Results', count: stats.played },
            ]}
          />
          {actionError && <p className="mb-3 text-xs text-danger">{actionError}</p>}
          <Card padding="none">
            <DataTable
              loading={loading}
              rows={rows}
              emptyIcon={Trophy}
              emptyTitle="Nothing here yet"
              columns={[
                {
                  key: 'title',
                  header: 'Event',
                  render: (e) => (
                    <span>
                      <span className="block font-medium">{e.title}</span>
                      <span className="block text-xs text-muted">{teamsById[e.team_id]?.name ?? 'Club-wide'}</span>
                    </span>
                  ),
                },
                { key: 'type', header: 'Type', hideOnMobile: true, render: (e) => humanize(e.type) },
                { key: 'start_time', header: 'When', sortable: true, render: (e) => formatDateTime(e.start_time) },
                { key: 'location', header: 'Venue', hideOnMobile: true },
                { key: 'result', header: 'Result', render: (e) => (e.result ? <Badge tone={OUTCOME_TONE[outcome(e.result)] ?? 'neutral'}>{e.result}</Badge> : '—') },
                { key: 'status', header: 'Status', align: 'right', render: (e) => <Badge status={e.status} /> },
                ...(isStaff
                  ? [
                      {
                        key: 'actions',
                        header: '',
                        align: 'right',
                        render: (e) => (
                          <Dropdown
                            trigger={<IconButton icon={MoreHorizontal} label="Event actions" size="sm" />}
                            items={[
                              { label: 'Edit', icon: Pencil, onSelect: () => { setEditing(e); setModalOpen(true) } },
                              ...(isAdmin ? [{ type: 'separator' }, { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(e) }] : []),
                            ]}
                          />
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </>
      )}

      {section === 'tournaments' && <TournamentsTab />}
      {section === 'cabinet' && <TrophyCabinet />}

      <EventModal open={modalOpen} onClose={() => setModalOpen(false)} event={editing} teams={teams} onSave={save} />
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Award, Calendar, GitBranch, Plus, Trophy } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
} from '@/components/ui'
import { useApp, useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { EVENT_STATUSES, EVENT_TYPES, SPORTS } from '@/lib/contracts'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/utils'
import TournamentManager from './TournamentManager'
import TrophyCabinet from './TrophyCabinet'

const EMPTY_EVENT = {
  title: '',
  type: 'match',
  sport: 'football',
  team_id: '',
  facility_id: '',
  opponent: '',
  location: 'Home',
  date: new Date().toISOString().slice(0, 10),
  startHour: '15:00',
  durationHours: '2',
  status: 'upcoming',
  result: '',
}

export default function Competitions() {
  const { club } = useApp()
  const { isStaff } = usePermissions()

  const [tab, setTab] = useState('fixtures')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  // Event create / edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_EVENT)
  const [formErrors, setFormErrors] = useState({})

  const events = useCollection('events', { orderBy: 'start_time', ascending: false })
  const teams = useCollection('teams', { orderBy: 'name' })
  const facilities = useCollection('facilities', { orderBy: 'name' })
  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const achievements = useCollection('achievements', { orderBy: 'awarded_at', ascending: false })
  const { byId: teamsById } = useLookup('teams')
  const { byId: facilitiesById } = useLookup('facilities')
  const { create, update, saving, error: actionError } = useDataActions('events')

  const sportOptions = useMemo(() => {
    const allowed = club?.sports ?? []
    const list = allowed.length ? SPORTS.filter((s) => allowed.includes(s.slug)) : SPORTS
    return list.map((s) => ({ value: s.slug, label: s.name }))
  }, [club])

  const filteredEvents = useMemo(
    () =>
      events.data.filter((e) => {
        if (typeFilter && e.type !== typeFilter) return false
        if (statusFilter && e.status !== statusFilter) return false
        return true
      }),
    [events.data, typeFilter, statusFilter],
  )

  const openCreateModal = (defaultType = 'match') => {
    setEditing(null)
    setForm({
      ...EMPTY_EVENT,
      type: defaultType,
      sport: sportOptions[0]?.value || 'football',
      facility_id: facilities.data[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
    })
    setFormErrors({})
    setModalOpen(true)
  }

  const openEditModal = (row) => {
    if (!isStaff) return
    const start = row.start_time ? new Date(row.start_time) : new Date()
    const end = row.end_time ? new Date(row.end_time) : new Date(start.getTime() + 7200000)
    const hours = Math.max(1, Math.round((end - start) / 3600000))
    setEditing(row)
    setForm({
      title: row.title || '',
      type: row.type || 'match',
      sport: row.sport || '',
      team_id: row.team_id || '',
      facility_id: row.facility_id || '',
      opponent: row.opponent || '',
      location: row.location || 'Home',
      date: start.toISOString().slice(0, 10),
      startHour: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
      durationHours: String(hours),
      status: row.status || 'upcoming',
      result: row.result || '',
    })
    setFormErrors({})
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e?.preventDefault()
    const errs = {}
    if (!form.title.trim()) errs.title = 'Enter a title'
    if (!form.date) errs.date = 'Choose a date'
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    const start = new Date(`${form.date}T${form.startHour || '15:00'}:00`)
    const end = new Date(start.getTime() + (Number(form.durationHours) || 2) * 3600000)

    const payload = {
      title: form.title.trim(),
      type: form.type,
      sport: form.sport || null,
      team_id: form.team_id || null,
      facility_id: form.facility_id || null,
      opponent: form.opponent.trim() || null,
      location: form.location.trim() || null,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      status: form.status,
      result: form.result.trim() || null,
    }

    if (editing) {
      await update(editing.id, payload)
    } else {
      await create(payload)
      if (form.type === 'tournament') setTab('tournaments')
    }
    setModalOpen(false)
  }

  if (events.error || teams.error || achievements.error) {
    const err = events.error || teams.error || achievements.error
    return <ErrorState error={err} onRetry={() => [events, teams, achievements].forEach((r) => r.refresh())} />
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Competitions"
        description="Manage fixtures, knockout tournaments up to 16 teams, standings, and the Digital Trophy Cabinet."
        actions={
          isStaff && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={GitBranch} onClick={() => openCreateModal('tournament')}>
                New tournament
              </Button>
              <Button icon={Plus} onClick={() => openCreateModal('match')}>
                New fixture
              </Button>
            </div>
          )
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {actionError.message}
        </div>
      )}

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'fixtures', label: 'Fixtures & Events', icon: Calendar, count: events.data.length },
          {
            value: 'tournaments',
            label: 'Tournaments & Brackets',
            icon: GitBranch,
            count: events.data.filter((e) => e.type === 'tournament').length,
          },
          { value: 'cabinet', label: 'Trophy Cabinet', icon: Award, count: achievements.data.length },
        ]}
      />

      {tab === 'fixtures' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              aria-label="Filter by event type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={EVENT_TYPES.map((t) => ({ value: t, label: humanize(t) }))}
              placeholder="All types"
              className="w-44"
            />
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={EVENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
              placeholder="All statuses"
              className="w-44"
            />
          </div>

          <Card padding="none">
            <DataTable
              loading={events.loading}
              rows={filteredEvents}
              onRowClick={isStaff ? openEditModal : undefined}
              emptyIcon={Trophy}
              emptyTitle="No competitions yet"
              emptyDescription="Create a fixture or tournament to build your club schedule."
              columns={[
                {
                  key: 'title',
                  header: 'Event',
                  render: (e) => (
                    <span>
                      <span className="block font-medium">{e.title}</span>
                      <span className="block text-xs text-muted">
                        {teamsById[e.team_id]?.name ?? (e.sport ? humanize(e.sport) : 'Club-wide')}
                        {e.opponent ? ` vs ${e.opponent}` : ''}
                      </span>
                    </span>
                  ),
                },
                { key: 'type', header: 'Type', hideOnMobile: true, render: (e) => humanize(e.type) },
                { key: 'start_time', header: 'When', sortable: true, render: (e) => formatDateTime(e.start_time) },
                {
                  key: 'location',
                  header: 'Venue',
                  hideOnMobile: true,
                  render: (e) => facilitiesById[e.facility_id]?.name || e.location || '—',
                },
                { key: 'result', header: 'Result', render: (e) => e.result ?? '—' },
                { key: 'status', header: 'Status', align: 'right', render: (e) => <Badge status={e.status} /> },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === 'tournaments' && (
        <TournamentManager
          events={events.data}
          teams={teams.data}
          facilities={facilities.data}
          onOpenNewTournament={() => openCreateModal('tournament')}
        />
      )}

      {tab === 'cabinet' && (
        <TrophyCabinet
          achievements={achievements.data}
          athletes={athletes.data}
          events={events.data}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update competition' : form.type === 'tournament' ? 'Create tournament' : 'Create fixture'}
        description="Times are stored in ISO 8601 UTC so facility clash detection stays accurate across modules."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} loading={saving}>
              {editing ? 'Save changes' : 'Create'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title"
            value={form.title}
            error={formErrors.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. Northfield Summer Cup"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              options={EVENT_TYPES.map((t) => ({ value: t, label: humanize(t) }))}
            />
            <Select
              label="Sport"
              value={form.sport}
              onChange={(e) => setForm((f) => ({ ...f, sport: e.target.value }))}
              options={sportOptions}
              placeholder="Club-wide"
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              options={EVENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Club squad"
              value={form.team_id}
              onChange={(e) => setForm((f) => ({ ...f, team_id: e.target.value }))}
              options={teams.data.map((t) => ({ value: t.id, label: `${t.name} (${humanize(t.sport)})` }))}
              placeholder="Optional / Multiple squads"
            />
            <Select
              label="Club facility"
              value={form.facility_id}
              onChange={(e) => setForm((f) => ({ ...f, facility_id: e.target.value }))}
              options={facilities.data.map((fac) => ({ value: fac.id, label: fac.name }))}
              placeholder="Away / External venue"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Date"
              type="date"
              value={form.date}
              error={formErrors.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            />
            <Input
              label="Start time"
              type="time"
              value={form.startHour}
              onChange={(e) => setForm((f) => ({ ...f, startHour: e.target.value }))}
            />
            <Input
              label="Duration (hours)"
              type="number"
              min="1"
              max="12"
              value={form.durationHours}
              onChange={(e) => setForm((f) => ({ ...f, durationHours: e.target.value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Opponent (optional)"
              value={form.opponent}
              onChange={(e) => setForm((f) => ({ ...f, opponent: e.target.value }))}
              placeholder="e.g. Ashford United"
            />
            <Input
              label="Location label"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Home / Away / Venue name"
            />
          </div>

          <Input
            label="Result summary (optional)"
            value={form.result}
            onChange={(e) => setForm((f) => ({ ...f, result: e.target.value }))}
            placeholder="e.g. W 3-1 or Champion: First XI"
          />
        </form>
      </Modal>
    </div>
  )
}

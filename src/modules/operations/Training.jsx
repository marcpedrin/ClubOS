import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CalendarX,
  ClipboardCheck,
  LayoutList,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  Search,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  Dropdown,
  ErrorState,
  IconButton,
  Input,
  PageHeader,
  Select,
  Tabs,
} from '@/components/ui'
import { useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { SESSION_STATUSES, SPORTS } from '@/lib/contracts'
import { formatPercent, formatTimeRange, formatWeekday } from '@/lib/format'
import { humanize } from '@/lib/utils'
import AttendancePanel from './AttendancePanel'
import QrCheckInModal from './QrCheckInModal'
import SessionModal from './SessionModal'
import TrainingLoadPanel from './TrainingLoadPanel'
import WeeklyCalendar from './WeeklyCalendar'
import { isToday, startOfWeekMonday } from './scheduleUtils'

export default function Training() {
  const { isStaff } = usePermissions()
  const [sectionTab, setSectionTab] = useState('schedule')
  const [timeScope, setTimeScope] = useState('upcoming') // 'today' | 'upcoming' | 'past' | 'all'
  const [layoutMode, setLayoutMode] = useState('list') // 'list' | 'calendar'
  const [weekStart, setWeekStart] = useState(() => startOfWeekMonday(new Date()))

  const [query, setQuery] = useState('')
  const [sportFilter, setSportFilter] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [coachFilter, setCoachFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState(null)
  const [defaultSessionDate, setDefaultSessionDate] = useState('')

  const [attendanceSessionId, setAttendanceSessionId] = useState('')
  const [qrSession, setQrSession] = useState(null)
  const [actionError, setActionError] = useState('')

  const sessions = useCollection('training_sessions', { orderBy: 'start_time', ascending: true })
  const attendance = useCollection('attendance')
  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const memberships = useCollection('memberships')
  const bookings = useCollection('bookings')
  const events = useCollection('events')

  const { data: coaches, byId: coachesById } = useLookup('coaches', { orderBy: 'full_name' })
  const { data: facilities, byId: facilitiesById } = useLookup('facilities', { orderBy: 'name' })
  const { data: teams, byId: teamsById } = useLookup('teams', { orderBy: 'name' })

  const sessionActions = useDataActions('training_sessions')
  const attendanceActions = useDataActions('attendance')

  const attendanceBySession = useMemo(() => {
    const map = {}
    for (const a of attendance.data) {
      map[a.session_id] ||= { present: 0, total: 0 }
      map[a.session_id].total += 1
      if (a.status === 'present' || a.status === 'late') map[a.session_id].present += 1
    }
    return map
  }, [attendance.data])

  const stats = useMemo(() => {
    const nowMs = Date.now()
    const nextWeekMs = nowMs + 7 * 86400000
    let todayCount = 0
    let upcoming7d = 0
    let liveCount = 0

    for (const s of sessions.data) {
      if (s.status === 'cancelled') continue
      const startMs = new Date(s.start_time).getTime()
      if (isToday(s.start_time)) todayCount += 1
      if (startMs >= nowMs && startMs <= nextWeekMs) upcoming7d += 1
      if (s.status === 'in_progress') liveCount += 1
    }

    const totalAtt = attendance.data.length
    const attended = attendance.data.filter((a) => a.status === 'present' || a.status === 'late').length
    const todaySessions = sessions.data
      .filter((s) => s.status !== 'cancelled' && isToday(s.start_time))
      .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    return {
      todayCount,
      upcoming7d,
      liveCount,
      todaySessions,
      overallRate: totalAtt > 0 ? attended / totalAtt : null,
    }
  }, [sessions.data, attendance.data])

  const filteredSessions = useMemo(() => {
    const nowMs = Date.now()
    const q = query.trim().toLowerCase()

    const list = sessions.data.filter((s) => {
      if (sportFilter && s.sport !== sportFilter) return false
      if (teamFilter && s.team_id !== teamFilter) return false
      if (coachFilter && s.coach_id !== coachFilter) return false
      if (statusFilter && s.status !== statusFilter) return false

      if (layoutMode === 'list') {
        const endMs = new Date(s.end_time).getTime()
        if (timeScope === 'today' && !isToday(s.start_time)) return false
        if (timeScope === 'upcoming' && endMs < nowMs) return false
        if (timeScope === 'past' && endMs >= nowMs) return false
      }

      if (q) {
        const coachName = coachesById[s.coach_id]?.full_name?.toLowerCase() || ''
        const facilityName = facilitiesById[s.facility_id]?.name?.toLowerCase() || ''
        const teamName = teamsById[s.team_id]?.name?.toLowerCase() || ''
        const matches =
          s.title.toLowerCase().includes(q) ||
          s.sport.toLowerCase().includes(q) ||
          coachName.includes(q) ||
          facilityName.includes(q) ||
          teamName.includes(q)
        if (!matches) return false
      }
      return true
    })

    if (timeScope === 'past' && layoutMode === 'list') {
      return [...list].sort((a, b) => new Date(b.start_time) - new Date(a.start_time))
    }
    return list
  }, [
    sessions.data,
    sportFilter,
    teamFilter,
    coachFilter,
    statusFilter,
    layoutMode,
    timeScope,
    query,
    coachesById,
    facilitiesById,
    teamsById,
  ])

  const openCreateModal = (dateStr = '') => {
    setEditingSession(null)
    setDefaultSessionDate(dateStr)
    setModalOpen(true)
  }

  const openEditModal = (session) => {
    setEditingSession(session)
    setDefaultSessionDate('')
    setModalOpen(true)
  }

  const handleSaveSession = async (payload, id) => {
    if (id) await sessionActions.update(id, payload)
    else await sessionActions.create(payload)
  }

  const handleQuickCancel = async (session) => {
    setActionError('')
    try {
      await sessionActions.update(session.id, { status: 'cancelled' })
    } catch (err) {
      setActionError(err?.message || 'Unable to cancel session.')
    }
  }

  const handleOpenAttendance = (session) => {
    setAttendanceSessionId(session.id)
    setSectionTab('attendance')
  }

  const handleSaveAttendance = async (sessionId, draftStatuses, existingByAthleteId) => {
    const entries = Object.entries(draftStatuses)
    let saved = 0
    for (const [athleteId, status] of entries) {
      if (!status) continue
      const existing = existingByAthleteId[athleteId]
      if (existing) {
        if (existing.status !== status) {
          await attendanceActions.update(existing.id, { status })
          saved += 1
        }
      } else {
        await attendanceActions.create({ session_id: sessionId, athlete_id: athleteId, status })
        saved += 1
      }
    }
    return saved
  }

  const handleQrRecord = async ({ sessionId, athleteId, status, existingId }) => {
    if (existingId) {
      await attendanceActions.update(existingId, { status })
    } else {
      await attendanceActions.create({ session_id: sessionId, athlete_id: athleteId, status })
    }
  }

  if (sessions.error) return <ErrorState error={sessions.error} onRetry={sessions.refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Sports operations"
        title="Training"
        description="Smart session scheduling, weekly calendar, attendance registers, QR check-in and training load."
        actions={
          isStaff && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                icon={QrCode}
                onClick={() => {
                  const target =
                    sessions.data.find((s) => s.status === 'in_progress') ||
                    sessions.data.find((s) => s.status !== 'cancelled' && isToday(s.start_time)) ||
                    sessions.data.find((s) => s.status !== 'cancelled')
                  if (target) setQrSession(target)
                }}
                disabled={!sessions.data.some((s) => s.status !== 'cancelled')}
              >
                QR Check-in
              </Button>
              <Button icon={Plus} onClick={() => openCreateModal('')}>
                New session
              </Button>
            </div>
          )
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs text-danger">
          {actionError}
        </div>
      )}

      <Tabs
        className="mb-6"
        value={sectionTab}
        onChange={setSectionTab}
        items={[
          { value: 'schedule', label: 'Schedule & Calendar', icon: CalendarDays, count: sessions.data.length },
          { value: 'attendance', label: 'Attendance & QR', icon: ClipboardCheck },
          { value: 'load', label: 'Training Load', icon: TrendingUp },
        ]}
      />

      {sectionTab === 'schedule' && (
        <div className="space-y-6">
          {/* Bento overview row: Spotlight + Today's Agenda + 2x2 Snapshot */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-4">
              <Card>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-muted">Club attendance</span>
                  <Badge tone="accent">Live</Badge>
                </div>
                <p className="tabular mt-3 text-3xl font-semibold tracking-tight text-fg">
                  {stats.overallRate != null ? formatPercent(stats.overallRate) : '—'}
                </p>
                <p className="mt-1.5 text-xs text-muted">
                  Across {attendance.data.length} recorded athlete check-ins
                </p>
              </Card>

              <Card className="border-accent/25 bg-accent-soft/20">
                <p className="text-[15px] font-semibold text-fg">Smart Operations</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Schedule sessions with live coach &amp; facility clash detection or launch instant QR check-in.
                </p>
                {isStaff && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      className="rounded-full"
                      icon={QrCode}
                      onClick={() => {
                        const target =
                          sessions.data.find((s) => s.status === 'in_progress') ||
                          sessions.data.find((s) => s.status !== 'cancelled' && isToday(s.start_time)) ||
                          sessions.data.find((s) => s.status !== 'cancelled')
                        if (target) setQrSession(target)
                      }}
                      disabled={!sessions.data.some((s) => s.status !== 'cancelled')}
                    >
                      Launch QR Check-in
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="rounded-full"
                      icon={Plus}
                      onClick={() => openCreateModal('')}
                    >
                      New session
                    </Button>
                  </div>
                )}
              </Card>
            </div>

            <Card
              className="lg:col-span-4"
              title="Today's schedule"
              description={`${stats.todayCount} active session${stats.todayCount === 1 ? '' : 's'} today`}
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full"
                  onClick={() => {
                    setLayoutMode('list')
                    setTimeScope('today')
                  }}
                >
                  See all
                </Button>
              }
            >
              {stats.todaySessions.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No active sessions scheduled today.</p>
              ) : (
                <div className="divide-y divide-line">
                  {stats.todaySessions.slice(0, 4).map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">{s.title}</p>
                        <p className="truncate text-xs text-muted">
                          {formatTimeRange(s.start_time, s.end_time)} · {facilitiesById[s.facility_id]?.name ?? humanize(s.sport)}
                        </p>
                      </div>
                      <Badge status={s.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card
              className="lg:col-span-4"
              title="Operations snapshot"
              description="Live schedule overview"
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full"
                  onClick={() => setLayoutMode(layoutMode === 'calendar' ? 'list' : 'calendar')}
                >
                  {layoutMode === 'calendar' ? 'List view' : 'Calendar'}
                </Button>
              }
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-elevated p-3.5">
                  <p className="text-xs text-muted">Today</p>
                  <p className="tabular mt-1.5 text-xl font-semibold text-fg">{stats.todayCount}</p>
                  <p className="mt-1 text-[11px] text-subtle">Sessions scheduled</p>
                </div>
                <div className="rounded-xl border border-line bg-elevated p-3.5">
                  <p className="text-xs text-muted">Next 7 days</p>
                  <p className="tabular mt-1.5 text-xl font-semibold text-fg">{stats.upcoming7d}</p>
                  <p className="mt-1 text-[11px] text-subtle">Upcoming sessions</p>
                </div>
                <div className="rounded-xl border border-line bg-elevated p-3.5">
                  <p className="text-xs text-muted">In progress</p>
                  <p className="tabular mt-1.5 text-xl font-semibold text-fg">{stats.liveCount}</p>
                  <p className="mt-1 text-[11px] text-subtle">Active right now</p>
                </div>
                <div className="rounded-xl border border-line bg-elevated p-3.5">
                  <p className="text-xs text-muted">Attendance</p>
                  <p className="tabular mt-1.5 text-xl font-semibold text-accent">
                    {stats.overallRate != null ? formatPercent(stats.overallRate) : '—'}
                  </p>
                  <p className="mt-1 text-[11px] text-subtle">Recorded rate</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Search, filters & pill view switcher */}
          <Card>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line bg-elevated p-1">
                {layoutMode === 'list' ? (
                  [
                    { value: 'today', label: "Today's sessions" },
                    { value: 'upcoming', label: 'Upcoming' },
                    { value: 'past', label: 'Past' },
                    { value: 'all', label: 'All' },
                  ].map((opt) => (
                    <Button
                      key={opt.value}
                      size="sm"
                      className="rounded-full"
                      variant={timeScope === opt.value ? 'primary' : 'ghost'}
                      onClick={() => setTimeScope(opt.value)}
                    >
                      {opt.label}
                    </Button>
                  ))
                ) : (
                  <span className="px-3 py-1 text-xs font-medium text-muted">Weekly calendar mode</span>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-line bg-elevated p-1 lg:self-auto">
                <Button
                  size="sm"
                  className="rounded-full"
                  variant={layoutMode === 'list' ? 'primary' : 'ghost'}
                  icon={LayoutList}
                  onClick={() => setLayoutMode('list')}
                >
                  List
                </Button>
                <Button
                  size="sm"
                  className="rounded-full"
                  variant={layoutMode === 'calendar' ? 'primary' : 'ghost'}
                  icon={CalendarDays}
                  onClick={() => setLayoutMode('calendar')}
                >
                  Weekly calendar
                </Button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <Input
                icon={Search}
                placeholder="Search session, coach, venue..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Select
                placeholder="All sports"
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
              />
              <Select
                placeholder="All squads"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                options={teams.map((t) => ({ value: t.id, label: t.name }))}
              />
              <Select
                placeholder="All coaches"
                value={coachFilter}
                onChange={(e) => setCoachFilter(e.target.value)}
                options={coaches.map((c) => ({ value: c.id, label: c.full_name }))}
              />
              <Select
                placeholder="All statuses"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={SESSION_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
              />
            </div>
          </Card>

          {layoutMode === 'calendar' ? (
            <WeeklyCalendar
              weekStart={weekStart}
              onChangeWeek={setWeekStart}
              sessions={filteredSessions}
              coachesById={coachesById}
              facilitiesById={facilitiesById}
              teamsById={teamsById}
              attendanceBySession={attendanceBySession}
              isStaff={isStaff}
              onCreateOnDate={(dateStr) => openCreateModal(dateStr)}
              onEditSession={openEditModal}
              onOpenAttendance={handleOpenAttendance}
              onOpenQrCheckIn={(s) => setQrSession(s)}
            />
          ) : (
            <Card padding="none">
              <DataTable
                loading={sessions.loading}
                rows={filteredSessions}
                emptyIcon={CalendarX}
                emptyTitle="No matching sessions"
                emptyDescription="Try switching the time filter or adjusting your search criteria."
                onRowClick={isStaff ? openEditModal : undefined}
                columns={[
                  {
                    key: 'title',
                    header: 'Session',
                    sortable: true,
                    render: (s) => (
                      <div>
                        <span className="font-medium text-fg">{s.title}</span>
                        <span className="block text-xs text-muted">
                          {teamsById[s.team_id]?.name ? `${teamsById[s.team_id].name} · ` : ''}
                          {humanize(s.sport)}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'start_time',
                    header: 'When',
                    sortable: true,
                    render: (s) => (
                      <span className="whitespace-nowrap">
                        {formatWeekday(s.start_time)}{' '}
                        <span className="text-muted">· {formatTimeRange(s.start_time, s.end_time)}</span>
                      </span>
                    ),
                  },
                  {
                    key: 'coach_id',
                    header: 'Coach',
                    hideOnMobile: true,
                    render: (s) => coachesById[s.coach_id]?.full_name ?? '—',
                  },
                  {
                    key: 'facility_id',
                    header: 'Facility',
                    hideOnMobile: true,
                    render: (s) => facilitiesById[s.facility_id]?.name ?? '—',
                  },
                  {
                    key: 'attendance',
                    header: 'Att. / Cap',
                    align: 'right',
                    render: (s) => {
                      const a = attendanceBySession[s.id]
                      if (a) return `${a.present}/${a.total}`
                      return s.capacity ?? '—'
                    },
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    align: 'right',
                    render: (s) => <Badge status={s.status} dot />,
                  },
                  ...(isStaff
                    ? [
                        {
                          key: 'actions',
                          header: '',
                          align: 'right',
                          render: (s) => (
                            <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                              <Dropdown
                                trigger={<IconButton icon={MoreHorizontal} label="Session actions" size="sm" />}
                                items={[
                                  {
                                    label: 'Edit session',
                                    icon: Pencil,
                                    onSelect: () => openEditModal(s),
                                  },
                                  {
                                    label: 'Take attendance',
                                    icon: ClipboardCheck,
                                    disabled: s.status === 'cancelled',
                                    onSelect: () => handleOpenAttendance(s),
                                  },
                                  {
                                    label: 'QR check-in mode',
                                    icon: QrCode,
                                    disabled: s.status === 'cancelled',
                                    onSelect: () => setQrSession(s),
                                  },
                                  { type: 'separator' },
                                  {
                                    label: 'Cancel session',
                                    icon: XCircle,
                                    danger: true,
                                    disabled: s.status === 'cancelled',
                                    onSelect: () => handleQuickCancel(s),
                                  },
                                ]}
                              />
                            </div>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </Card>
          )}
        </div>
      )}

      {sectionTab === 'attendance' && (
        <AttendancePanel
          sessions={sessions.data}
          athletes={athletes.data}
          memberships={memberships.data}
          attendance={attendance.data}
          teamsById={teamsById}
          facilitiesById={facilitiesById}
          coachesById={coachesById}
          selectedSessionId={attendanceSessionId}
          onSelectSession={setAttendanceSessionId}
          onSaveAttendance={handleSaveAttendance}
          onOpenQrCheckIn={(s) => setQrSession(s)}
          saving={attendanceActions.saving}
          isStaff={isStaff}
        />
      )}

      {sectionTab === 'load' && (
        <TrainingLoadPanel
          sessions={sessions.data}
          attendance={attendance.data}
          athletes={athletes.data}
          teams={teams}
          teamsById={teamsById}
        />
      )}

      <SessionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        session={editingSession}
        defaultDate={defaultSessionDate}
        sessions={sessions.data}
        bookings={bookings.data}
        events={events.data}
        facilities={facilities}
        coaches={coaches}
        teams={teams}
        athletes={athletes.data}
        onSave={handleSaveSession}
        saving={sessionActions.saving}
      />

      <QrCheckInModal
        open={Boolean(qrSession)}
        onClose={() => setQrSession(null)}
        session={qrSession}
        athletes={athletes.data}
        memberships={memberships.data}
        teamsById={teamsById}
        attendanceRows={attendance.data}
        onRecordCheckIn={handleQrRecord}
        saving={attendanceActions.saving}
      />
    </div>
  )
}

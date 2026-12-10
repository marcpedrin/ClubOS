import { useEffect, useMemo, useState } from 'react'
import { CheckCheck, ClipboardCheck, QrCode, Save, Search, Users } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, EmptyState, Input, Select, StatCard } from '@/components/ui'
import { ATTENDANCE_STATUSES } from '@/lib/contracts'
import { formatPercent, formatTimeRange, formatWeekday } from '@/lib/format'
import { cn, humanize } from '@/lib/utils'
import { formatPassCode } from './scheduleUtils'

export default function AttendancePanel({
  sessions = [],
  athletes = [],
  memberships = [],
  attendance = [],
  teamsById = {},
  facilitiesById = {},
  coachesById = {},
  selectedSessionId,
  onSelectSession,
  onSaveAttendance,
  onOpenQrCheckIn,
  saving,
  isStaff,
}) {
  const [showAllAthletes, setShowAllAthletes] = useState(false)
  const [query, setQuery] = useState('')
  const [draftStatuses, setDraftStatuses] = useState({})
  const [saveNotice, setSaveNotice] = useState('')
  const [saveError, setSaveError] = useState('')

  const orderedSessions = useMemo(
    () =>
      [...sessions]
        .filter((s) => s.status !== 'cancelled')
        .sort((a, b) => new Date(b.start_time) - new Date(a.start_time)),
    [sessions],
  )

  const activeSession = useMemo(
    () => orderedSessions.find((s) => s.id === selectedSessionId) ?? orderedSessions[0] ?? null,
    [orderedSessions, selectedSessionId],
  )

  const existingByAthleteId = useMemo(() => {
    if (!activeSession) return {}
    const map = {}
    for (const row of attendance) {
      if (row.session_id === activeSession.id) map[row.athlete_id] = row
    }
    return map
  }, [attendance, activeSession])

  const membershipByAthleteId = useMemo(
    () => Object.fromEntries(memberships.map((m) => [m.athlete_id, m])),
    [memberships],
  )

  // Reset local edits when switching sessions or after fresh data arrives
  useEffect(() => {
    const initial = {}
    for (const [athleteId, row] of Object.entries(existingByAthleteId)) {
      initial[athleteId] = row.status
    }
    setDraftStatuses(initial)
    setSaveNotice('')
    setSaveError('')
  }, [activeSession?.id, existingByAthleteId])

  const roster = useMemo(() => {
    if (!activeSession) return []
    const q = query.trim().toLowerCase()
    const base = athletes.filter((a) => {
      const inSaved = Boolean(existingByAthleteId[a.id])
      if (inSaved) return true
      if (showAllAthletes) return true
      if (a.membership_status !== 'active') return false
      if (activeSession.team_id) return a.team_id === activeSession.team_id
      return a.sport === activeSession.sport
    })

    return base
      .filter((a) => {
        if (!q) return true
        const m = membershipByAthleteId[a.id]
        const passCode = m ? formatPassCode('MEM', m.id) : formatPassCode('ATH', a.id)
        return (
          a.full_name.toLowerCase().includes(q) ||
          a.email?.toLowerCase().includes(q) ||
          passCode.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
  }, [activeSession, athletes, existingByAthleteId, showAllAthletes, query, membershipByAthleteId])

  const summary = useMemo(() => {
    const counts = { present: 0, late: 0, absent: 0, excused: 0 }
    for (const a of roster) {
      const st = draftStatuses[a.id]
      if (st && counts[st] != null) counts[st] += 1
    }
    const recorded = counts.present + counts.late + counts.absent + counts.excused
    const attended = counts.present + counts.late
    const rate = recorded > 0 ? attended / recorded : null
    return { ...counts, recorded, attended, rate }
  }, [roster, draftStatuses])

  const hasChanges = useMemo(() => {
    for (const [athleteId, status] of Object.entries(draftStatuses)) {
      if (existingByAthleteId[athleteId]?.status !== status) return true
    }
    return false
  }, [draftStatuses, existingByAthleteId])

  const setAthleteStatus = (athleteId, status) => {
    setSaveNotice('')
    setSaveError('')
    setDraftStatuses((prev) => ({ ...prev, [athleteId]: status }))
  }

  const markUnmarkedPresent = () => {
    setSaveNotice('')
    setSaveError('')
    setDraftStatuses((prev) => {
      const next = { ...prev }
      for (const a of roster) {
        if (!next[a.id]) next[a.id] = 'present'
      }
      return next
    })
  }

  const handleSave = async () => {
    if (!activeSession) return
    setSaveNotice('')
    setSaveError('')
    try {
      const count = await onSaveAttendance(activeSession.id, draftStatuses, existingByAthleteId)
      setSaveNotice(`Saved ${count} attendance record${count === 1 ? '' : 's'}.`)
    } catch (err) {
      setSaveError(err?.message || 'Unable to save attendance.')
    }
  }

  if (!activeSession) {
    return (
      <Card>
        <EmptyState
          icon={ClipboardCheck}
          title="No active sessions for attendance"
          description="Create a training session first to take a register or launch QR check-in."
        />
      </Card>
    )
  }

  const sessionOptions = orderedSessions.map((s) => ({
    value: s.id,
    label: `${formatWeekday(s.start_time)} · ${formatTimeRange(s.start_time, s.end_time)} — ${s.title}`,
  }))

  return (
    <div className="space-y-6">
      {/* Session selector + QR mode launch */}
      <Card
        title="Session register"
        description={`${coachesById[activeSession.coach_id]?.full_name ?? 'Coach unassigned'} · ${facilitiesById[activeSession.facility_id]?.name ?? 'No facility'} · ${humanize(activeSession.sport)}`}
      >
        {isStaff && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" icon={QrCode} onClick={() => onOpenQrCheckIn(activeSession)}>
              QR Check-in Mode
            </Button>
            <Button size="sm" icon={Save} loading={saving} disabled={!hasChanges} onClick={handleSave}>
              Save attendance
            </Button>
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-12">
          <Select
            label="Select session"
            value={activeSession.id}
            onChange={(e) => onSelectSession(e.target.value)}
            options={sessionOptions}
            className="md:col-span-7"
          />
          <Input
            label="Filter athlete or pass ID"
            icon={Search}
            placeholder="Name, email or MEM-XXXX"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="md:col-span-5"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={activeSession.status} dot />
            {activeSession.team_id && (
              <Badge tone="neutral">{teamsById[activeSession.team_id]?.name ?? 'Squad'}</Badge>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={Users}
              onClick={() => setShowAllAthletes((v) => !v)}
            >
              {showAllAthletes ? 'Squad roster only' : 'Include all club athletes'}
            </Button>
          </div>
          {isStaff && (
            <Button size="sm" variant="secondary" icon={CheckCheck} onClick={markUnmarkedPresent}>
              Mark unmarked present
            </Button>
          )}
        </div>

        {saveNotice && (
          <p className="mt-4 rounded-[var(--radius-control)] border border-success/25 bg-success-soft px-3.5 py-2 text-xs text-success">
            {saveNotice}
          </p>
        )}
        {saveError && (
          <p className="mt-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3.5 py-2 text-xs text-danger">
            {saveError}
          </p>
        )}
      </Card>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance rate"
          value={summary.rate != null ? formatPercent(summary.rate) : '—'}
          hint={`${summary.attended} of ${summary.recorded} recorded`}
        />
        <StatCard label="Present" value={summary.present} hint={`Roster size: ${roster.length}`} />
        <StatCard label="Late" value={summary.late} hint="Counted as attended" />
        <StatCard label="Absent / Excused" value={summary.absent + summary.excused} hint={`${summary.absent} absent · ${summary.excused} excused`} />
      </div>

      {/* Athlete register list */}
      <Card padding="none">
        {roster.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No athletes in this roster view"
            description="Try including all club athletes or clearing the search filter."
          />
        ) : (
          <div className="divide-y divide-line">
            {roster.map((athlete) => {
              const currentStatus = draftStatuses[athlete.id] || ''
              const membership = membershipByAthleteId[athlete.id]
              const passCode = membership ? formatPassCode('MEM', membership.id) : formatPassCode('ATH', athlete.id)
              return (
                <div
                  key={athlete.id}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarLabel
                      name={athlete.full_name}
                      src={athlete.avatar_url}
                      secondary={`${teamsById[athlete.team_id]?.name ?? humanize(athlete.sport)} · ${passCode}`}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isStaff ? (
                      ATTENDANCE_STATUSES.map((status) => {
                        const selected = currentStatus === status
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setAthleteStatus(athlete.id, status)}
                            className={cn(
                              'cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-medium transition-colors',
                              selected
                                ? status === 'present'
                                  ? 'border-success/40 bg-success-soft text-success'
                                  : status === 'late'
                                    ? 'border-warning/40 bg-warning-soft text-warning'
                                    : status === 'absent'
                                      ? 'border-danger/40 bg-danger-soft text-danger'
                                      : 'border-line-strong bg-elevated text-fg'
                                : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-fg',
                            )}
                          >
                            {humanize(status)}
                          </button>
                        )
                      })
                    ) : currentStatus ? (
                      <Badge status={currentStatus} />
                    ) : (
                      <span className="text-xs text-subtle">Not marked</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}

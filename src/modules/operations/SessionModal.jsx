import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { SESSION_STATUSES, SPORTS } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import {
  dateKey,
  durationMinutes,
  formatDuration,
  toDateInputValue,
  toTimeInputValue,
  validateSessionSchedule,
} from './scheduleUtils'

function initialDraft(session, defaultDate) {
  if (session) {
    return {
      id: session.id,
      title: session.title ?? '',
      sport: session.sport ?? '',
      team_id: session.team_id ?? '',
      coach_id: session.coach_id ?? '',
      facility_id: session.facility_id ?? '',
      date: toDateInputValue(session.start_time),
      startTime: toTimeInputValue(session.start_time, '18:00'),
      endTime: toTimeInputValue(session.end_time, '19:30'),
      capacity: session.capacity != null ? String(session.capacity) : '',
      status: session.status ?? 'scheduled',
    }
  }

  return {
    id: null,
    title: '',
    sport: SPORTS[0].slug,
    team_id: '',
    coach_id: '',
    facility_id: '',
    date: defaultDate || dateKey(new Date()),
    startTime: '18:00',
    endTime: '19:30',
    capacity: '16',
    status: 'scheduled',
  }
}

export default function SessionModal({
  open,
  onClose,
  session,
  defaultDate,
  sessions,
  bookings,
  events,
  facilities,
  coaches,
  teams,
  athletes,
  onSave,
  saving,
}) {
  const isEditing = Boolean(session?.id)
  const [draft, setDraft] = useState(() => initialDraft(session, defaultDate))
  const [submitError, setSubmitError] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setDraft(initialDraft(session, defaultDate))
      setSubmitError('')
      setTouched(false)
    }
  }, [open, session, defaultDate])

  const validation = useMemo(
    () =>
      validateSessionSchedule({
        draft,
        sessions,
        bookings,
        events,
        facilities,
        coaches,
        teams,
        athletes,
      }),
    [draft, sessions, bookings, events, facilities, coaches, teams, athletes],
  )

  const fieldError = (field) => {
    if (!touched && field === 'title') return undefined
    return validation.errors.find((e) => e.field === field)?.message
  }

  const updateField = (key, value) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value }
      if (key === 'team_id' && value) {
        const team = teams.find((t) => t.id === value)
        if (team) {
          next.sport = team.sport
          if (!prev.coach_id && team.head_coach_id) next.coach_id = team.head_coach_id
          if (!prev.title.trim()) next.title = `${team.name} · Training`
          if (!prev.facility_id) {
            const matchingFacility = facilities.find((f) => f.status === 'available' && f.sport === team.sport)
            if (matchingFacility) next.facility_id = matchingFacility.id
          }
        }
      }
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTouched(true)
    setSubmitError('')
    if (!validation.valid) return

    const payload = {
      title: draft.title.trim(),
      sport: draft.sport,
      team_id: draft.team_id || null,
      coach_id: draft.coach_id || null,
      facility_id: draft.facility_id || null,
      start_time: validation.startIso,
      end_time: validation.endIso,
      capacity: validation.capacityNum,
      status: draft.status,
    }

    try {
      await onSave(payload, session?.id ?? null)
      onClose()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save session. Please try again.')
    }
  }

  const handleCancelSession = async () => {
    if (!session?.id) return
    setSubmitError('')
    try {
      await onSave({ status: 'cancelled' }, session.id)
      onClose()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to cancel session.')
    }
  }

  const mins = validation.startIso && validation.endIso ? durationMinutes(validation.startIso, validation.endIso) : 0
  const hasSuggestions =
    validation.suggestions.facilities.length > 0 ||
    validation.suggestions.coaches.length > 0 ||
    validation.suggestions.slots.length > 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit training session' : 'New training session'}
      description={
        isEditing
          ? 'Update session details, coach, venue or timing. Smart scheduling checks conflicts live.'
          : 'Schedule a squad or club session with live coach and facility clash detection.'
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEditing && session?.status !== 'cancelled' && (
              <Button variant="danger" size="sm" icon={XCircle} loading={saving} onClick={handleCancelSession}>
                Cancel session
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Close
            </Button>
            <Button type="submit" form="session-form" loading={saving} disabled={!validation.valid}>
              {isEditing ? 'Save changes' : 'Create session'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="session-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Session title"
            placeholder="e.g. First XI · Pressing & transitions"
            value={draft.title}
            onChange={(e) => updateField('title', e.target.value)}
            error={fieldError('title')}
            className="sm:col-span-2"
          />

          <Select
            label="Team / Squad"
            placeholder="Open / All squads"
            value={draft.team_id}
            onChange={(e) => updateField('team_id', e.target.value)}
            options={teams.map((t) => ({ value: t.id, label: `${t.name} (${humanize(t.sport)})` }))}
          />

          <Select
            label="Sport"
            placeholder="Select sport"
            value={draft.sport}
            onChange={(e) => updateField('sport', e.target.value)}
            options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
            error={fieldError('sport')}
          />

          <Select
            label="Coach"
            placeholder="Unassigned"
            value={draft.coach_id}
            onChange={(e) => updateField('coach_id', e.target.value)}
            options={coaches.map((c) => ({ value: c.id, label: `${c.full_name} · ${humanize(c.sport)}` }))}
            error={fieldError('coach_id')}
          />

          <Select
            label="Facility"
            placeholder="No facility assigned"
            value={draft.facility_id}
            onChange={(e) => updateField('facility_id', e.target.value)}
            options={facilities.map((f) => ({
              value: f.id,
              label: `${f.name}${f.capacity ? ` (cap ${f.capacity})` : ''}${f.status !== 'available' ? ` · ${humanize(f.status)}` : ''}`,
            }))}
            error={fieldError('facility_id')}
          />

          <Input
            label="Date"
            type="date"
            value={draft.date}
            onChange={(e) => updateField('date', e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start time"
              type="time"
              value={draft.startTime}
              onChange={(e) => updateField('startTime', e.target.value)}
            />
            <Input
              label="End time"
              type="time"
              value={draft.endTime}
              onChange={(e) => updateField('endTime', e.target.value)}
              error={fieldError('endTime')}
            />
          </div>

          <Input
            label="Capacity"
            type="number"
            min={1}
            placeholder="e.g. 16"
            hint={mins > 0 ? `Duration: ${formatDuration(mins)}` : undefined}
            value={draft.capacity}
            onChange={(e) => updateField('capacity', e.target.value)}
            error={fieldError('capacity')}
          />

          <Select
            label="Status"
            value={draft.status}
            onChange={(e) => updateField('status', e.target.value)}
            options={SESSION_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
          />
        </div>

        {/* Smart Scheduling Feedback */}
        {validation.errors.some((e) => e.field !== 'title' || touched) && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft p-3.5 text-xs text-danger">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={15} />
              Scheduling conflicts or invalid inputs detected
            </div>
            <ul className="mt-2 space-y-1 pl-5 list-disc">
              {validation.errors
                .filter((e) => e.field !== 'title' || touched)
                .map((err, i) => (
                  <li key={`${err.field}-${i}`}>{err.message}</li>
                ))}
            </ul>
          </div>
        )}

        {validation.warnings.length > 0 && (
          <div className="rounded-[var(--radius-control)] border border-warning/30 bg-warning-soft p-3.5 text-xs text-warning">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={15} />
              Schedule notices
            </div>
            <ul className="mt-2 space-y-1 pl-5 list-disc">
              {validation.warnings.map((w, i) => (
                <li key={`${w.field}-${i}`}>{w.message}</li>
              ))}
            </ul>
          </div>
        )}

        {hasSuggestions && (
          <div className="rounded-[var(--radius-control)] border border-line bg-elevated p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              <Sparkles size={15} />
              Smart scheduling suggestions
            </div>
            <div className="mt-2.5 space-y-2.5 text-xs">
              {validation.suggestions.facilities.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">Free facilities:</span>
                  {validation.suggestions.facilities.map((f) => (
                    <Button
                      key={f.id}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => updateField('facility_id', f.id)}
                    >
                      Use {f.name}
                    </Button>
                  ))}
                </div>
              )}

              {validation.suggestions.coaches.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">Available coaches:</span>
                  {validation.suggestions.coaches.map((c) => (
                    <Button
                      key={c.id}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => updateField('coach_id', c.id)}
                    >
                      Assign {c.full_name}
                    </Button>
                  ))}
                </div>
              )}

              {validation.suggestions.slots.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">Open time slots:</span>
                  {validation.suggestions.slots.map((slot) => (
                    <Button
                      key={slot.label}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          startTime: slot.startTime,
                          endTime: slot.endTime,
                        }))
                      }
                    >
                      {slot.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {validation.valid && validation.warnings.length === 0 && draft.facility_id && draft.coach_id && (
          <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs text-success">
            <CheckCircle2 size={15} />
            Coach, facility and time slot are conflict-free.
          </div>
        )}

        {submitError && (
          <p className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}

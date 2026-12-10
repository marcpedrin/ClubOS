import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { BOOKING_STATUSES } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import {
  dateKey,
  toDateInputValue,
  toTimeInputValue,
  validateBookingSchedule,
} from './scheduleUtils'

function initialDraft(booking, defaultFacilityId) {
  if (booking) {
    return {
      id: booking.id,
      facility_id: booking.facility_id ?? '',
      title: booking.title ?? '',
      booked_by_name: booking.booked_by_name ?? '',
      date: toDateInputValue(booking.start_time),
      startTime: toTimeInputValue(booking.start_time, '14:00'),
      endTime: toTimeInputValue(booking.end_time, '16:00'),
      status: booking.status ?? 'confirmed',
    }
  }
  return {
    id: null,
    facility_id: defaultFacilityId || '',
    title: '',
    booked_by_name: '',
    date: dateKey(new Date()),
    startTime: '14:00',
    endTime: '16:00',
    status: 'confirmed',
  }
}

export default function BookingModal({
  open,
  onClose,
  booking,
  defaultFacilityId,
  facilities = [],
  sessions = [],
  bookings = [],
  events = [],
  onSave,
  saving,
}) {
  const isEditing = Boolean(booking?.id)
  const [draft, setDraft] = useState(() => initialDraft(booking, defaultFacilityId))
  const [touched, setTouched] = useState(false)
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    if (open) {
      setDraft(initialDraft(booking, defaultFacilityId))
      setTouched(false)
      setSubmitError('')
    }
  }, [open, booking, defaultFacilityId])

  const validation = useMemo(
    () =>
      validateBookingSchedule({
        draft,
        facilities,
        sessions,
        bookings,
        events,
      }),
    [draft, facilities, sessions, bookings, events],
  )

  const fieldError = (field) => {
    if (!touched && field === 'title') return undefined
    return validation.errors.find((e) => e.field === field)?.message
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTouched(true)
    setSubmitError('')
    if (!validation.valid) return

    const payload = {
      facility_id: draft.facility_id,
      title: draft.title.trim(),
      booked_by_name: draft.booked_by_name.trim() || null,
      start_time: validation.startIso,
      end_time: validation.endIso,
      status: draft.status,
    }

    try {
      await onSave(payload, booking?.id ?? null)
      onClose()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save booking.')
    }
  }

  const handleCancelBooking = async () => {
    if (!booking?.id) return
    setSubmitError('')
    try {
      await onSave({ status: 'cancelled' }, booking.id)
      onClose()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to cancel booking.')
    }
  }

  const hasSuggestions =
    validation.suggestions.facilities.length > 0 || validation.suggestions.slots.length > 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit facility booking' : 'New facility booking'}
      description="Reserve a venue for private hire or club use with live clash detection against sessions and events."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEditing && booking?.status !== 'cancelled' && (
              <Button variant="danger" size="sm" icon={XCircle} loading={saving} onClick={handleCancelBooking}>
                Cancel booking
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Close
            </Button>
            <Button type="submit" form="booking-form" loading={saving} disabled={!validation.valid}>
              {isEditing ? 'Save booking' : 'Create booking'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="booking-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Booking title"
            placeholder="e.g. Weekend 5-a-side private hire"
            value={draft.title}
            onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
            error={fieldError('title')}
            className="sm:col-span-2"
          />

          <Select
            label="Facility"
            placeholder="Select facility"
            value={draft.facility_id}
            onChange={(e) => setDraft((p) => ({ ...p, facility_id: e.target.value }))}
            options={facilities.map((f) => ({
              value: f.id,
              label: `${f.name}${f.status !== 'available' ? ` · ${humanize(f.status)}` : ''}`,
            }))}
            error={fieldError('facility_id')}
          />

          <Input
            label="Booked by"
            placeholder="Contact or organisation name"
            value={draft.booked_by_name}
            onChange={(e) => setDraft((p) => ({ ...p, booked_by_name: e.target.value }))}
          />

          <Input
            label="Date"
            type="date"
            value={draft.date}
            onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start time"
              type="time"
              value={draft.startTime}
              onChange={(e) => setDraft((p) => ({ ...p, startTime: e.target.value }))}
            />
            <Input
              label="End time"
              type="time"
              value={draft.endTime}
              onChange={(e) => setDraft((p) => ({ ...p, endTime: e.target.value }))}
              error={fieldError('endTime')}
            />
          </div>

          <Select
            label="Booking status"
            value={draft.status}
            onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value }))}
            options={BOOKING_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
          />
        </div>

        {validation.errors.some((e) => e.field !== 'title' || touched) && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft p-3.5 text-xs text-danger">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={15} />
              Booking conflict or invalid timing
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {validation.errors
                .filter((e) => e.field !== 'title' || touched)
                .map((err, i) => (
                  <li key={`${err.field}-${i}`}>{err.message}</li>
                ))}
            </ul>
          </div>
        )}

        {hasSuggestions && (
          <div className="rounded-[var(--radius-control)] border border-line bg-elevated p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              <Sparkles size={15} />
              Alternative options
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
                      onClick={() => setDraft((p) => ({ ...p, facility_id: f.id }))}
                    >
                      Switch to {f.name}
                    </Button>
                  ))}
                </div>
              )}

              {validation.suggestions.slots.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">Open slots:</span>
                  {validation.suggestions.slots.map((slot) => (
                    <Button
                      key={slot.label}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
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

        {validation.valid && draft.facility_id && (
          <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs text-success">
            <CheckCircle2 size={15} />
            Facility slot is free with no overlapping sessions, bookings or events.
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

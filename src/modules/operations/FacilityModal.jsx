import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { FACILITY_STATUSES, SPORTS } from '@/lib/contracts'
import { humanize } from '@/lib/utils'

const FACILITY_TYPES = ['pitch', 'court', 'hall', 'pool', 'track', 'nets', 'gym', 'studio']

function initialDraft(facility) {
  if (facility) {
    return {
      name: facility.name ?? '',
      type: facility.type ?? 'pitch',
      sport: facility.sport ?? '',
      capacity: facility.capacity != null ? String(facility.capacity) : '',
      hourly_rate: facility.hourly_rate != null ? String(facility.hourly_rate) : '',
      status: facility.status ?? 'available',
    }
  }
  return {
    name: '',
    type: 'pitch',
    sport: '',
    capacity: '20',
    hourly_rate: '50',
    status: 'available',
  }
}

export default function FacilityModal({ open, onClose, facility, onSave, saving }) {
  const isEditing = Boolean(facility?.id)
  const [draft, setDraft] = useState(() => initialDraft(facility))
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setDraft(initialDraft(facility))
      setError('')
    }
  }, [open, facility])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!draft.name.trim()) {
      setError('Enter a facility name.')
      return
    }
    const capacity = draft.capacity === '' ? null : Number(draft.capacity)
    const hourlyRate = draft.hourly_rate === '' ? null : Number(draft.hourly_rate)
    if (capacity != null && (!Number.isInteger(capacity) || capacity < 1)) {
      setError('Capacity must be a positive whole number.')
      return
    }
    if (hourlyRate != null && (Number.isNaN(hourlyRate) || hourlyRate < 0)) {
      setError('Hourly rate must be zero or higher.')
      return
    }

    try {
      await onSave(
        {
          name: draft.name.trim(),
          type: draft.type,
          sport: draft.sport || null,
          capacity,
          hourly_rate: hourlyRate,
          status: draft.status,
        },
        facility?.id ?? null,
      )
      onClose()
    } catch (err) {
      setError(err?.message || 'Unable to save facility.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit facility' : 'Add facility'}
      description="Configure venue capacity, sport compatibility and maintenance status."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="facility-form" loading={saving}>
            {isEditing ? 'Save facility' : 'Create facility'}
          </Button>
        </>
      }
    >
      <form id="facility-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Facility name"
          placeholder="e.g. Training Pitch 3G"
          value={draft.name}
          onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Venue type"
            value={draft.type}
            onChange={(e) => setDraft((p) => ({ ...p, type: e.target.value }))}
            options={FACILITY_TYPES.map((t) => ({ value: t, label: humanize(t) }))}
          />
          <Select
            label="Sport compatibility"
            placeholder="Multi-sport / All"
            value={draft.sport}
            onChange={(e) => setDraft((p) => ({ ...p, sport: e.target.value }))}
            options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <Input
            label="Capacity"
            type="number"
            min={1}
            value={draft.capacity}
            onChange={(e) => setDraft((p) => ({ ...p, capacity: e.target.value }))}
          />
          <Input
            label="Hourly rate (GBP)"
            type="number"
            min={0}
            step="0.5"
            value={draft.hourly_rate}
            onChange={(e) => setDraft((p) => ({ ...p, hourly_rate: e.target.value }))}
          />
          <Select
            label="Availability status"
            value={draft.status}
            onChange={(e) => setDraft((p) => ({ ...p, status: e.target.value }))}
            options={FACILITY_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            className="sm:col-span-2"
          />
        </div>

        {error && (
          <p className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

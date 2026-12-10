import { useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { MEMBERSHIP_STATUSES, SKILL_LEVELS } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import { todayDateString, toDateInputValue } from './peopleUtils'

export default function AthleteModal({
  open,
  onClose,
  athlete,
  initialMeta = {},
  sports = [],
  teams = [],
  saving = false,
  onSave,
  onDelete,
}) {
  const isEdit = Boolean(athlete?.id)
  const defaultSport = sports[0]?.slug || 'football'

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    sport: defaultSport,
    team_id: '',
    skill_level: 'intermediate',
    membership_status: 'active',
    date_of_birth: '',
    joined_date: todayDateString(),
    avatar_url: '',
    phone: '',
    emergency_contact: '',
    position: '',
  })
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setFormError('')
    setConfirmDelete(false)
    if (athlete) {
      setForm({
        full_name: athlete.full_name || '',
        email: athlete.email || '',
        sport: athlete.sport || defaultSport,
        team_id: athlete.team_id || '',
        skill_level: athlete.skill_level || 'intermediate',
        membership_status: athlete.membership_status || 'active',
        date_of_birth: toDateInputValue(athlete.date_of_birth),
        joined_date: toDateInputValue(athlete.joined_at) || todayDateString(),
        avatar_url: athlete.avatar_url || '',
        phone: initialMeta.phone || '',
        emergency_contact: initialMeta.emergency_contact || '',
        position: initialMeta.position || '',
      })
    } else {
      setForm({
        full_name: '',
        email: '',
        sport: defaultSport,
        team_id: '',
        skill_level: 'intermediate',
        membership_status: 'active',
        date_of_birth: '',
        joined_date: todayDateString(),
        avatar_url: '',
        phone: '',
        emergency_contact: '',
        position: '',
      })
    }
  }, [open, athlete, initialMeta, defaultSport])

  const sportTeams = useMemo(() => {
    const matching = teams.filter((t) => t.sport === form.sport)
    return matching.length ? matching : teams
  }, [teams, form.sport])

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      if (key === 'sport') {
        const stillValid = teams.some((t) => t.id === prev.team_id && t.sport === value)
        if (!stillValid) next.team_id = ''
      }
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.full_name.trim()) {
      setFormError('Full name is required.')
      return
    }
    setFormError('')
    const joinedAt = form.joined_date
      ? new Date(`${form.joined_date}T10:00:00.000Z`).toISOString()
      : new Date().toISOString()

    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      sport: form.sport,
      team_id: form.team_id || null,
      skill_level: form.skill_level,
      membership_status: form.membership_status,
      date_of_birth: form.date_of_birth || null,
      joined_at: joinedAt,
      avatar_url: form.avatar_url.trim() || null,
    }

    const meta = {
      phone: form.phone.trim(),
      emergency_contact: form.emergency_contact.trim(),
      position: form.position.trim(),
    }

    try {
      await onSave?.(payload, meta)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to save athlete.')
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      await onDelete?.(athlete.id)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to delete athlete.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit ${athlete.full_name}` : 'Add athlete'}
      description={isEdit ? 'Update personal, sporting and membership details.' : 'Register a new athlete in this club.'}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEdit && onDelete && (
              <Button variant="danger" size="sm" icon={Trash2} loading={saving} onClick={handleDelete}>
                {confirmDelete ? 'Confirm delete' : 'Delete athlete'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="athlete-form" loading={saving}>
              {isEdit ? 'Save changes' : 'Create athlete'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="athlete-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
            {formError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            placeholder="e.g. Maya Okafor"
            value={form.full_name}
            onChange={(e) => setField('full_name', e.target.value)}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="maya.okafor@members.example.com"
            value={form.email}
            onChange={(e) => setField('email', e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Phone"
            hint="Saved on this device only"
            placeholder="+44 7700 900123"
            value={form.phone}
            onChange={(e) => setField('phone', e.target.value)}
          />
          <Input
            label="Emergency contact"
            hint="Saved on this device only"
            placeholder="Name & phone number"
            value={form.emergency_contact}
            onChange={(e) => setField('emergency_contact', e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Sport"
            value={form.sport}
            onChange={(e) => setField('sport', e.target.value)}
            options={sports.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <Select
            label="Team / squad"
            value={form.team_id}
            onChange={(e) => setField('team_id', e.target.value)}
            placeholder="Unassigned"
            options={sportTeams.map((t) => ({ value: t.id, label: `${t.name} (${t.age_group || humanize(t.sport)})` }))}
          />
          <Input
            label="Position / role"
            hint="Saved on this device only"
            placeholder="e.g. Striker, Sprinter"
            value={form.position}
            onChange={(e) => setField('position', e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Skill level"
            value={form.skill_level}
            onChange={(e) => setField('skill_level', e.target.value)}
            options={SKILL_LEVELS.map((l) => ({ value: l, label: humanize(l) }))}
          />
          <Select
            label="Membership status"
            value={form.membership_status}
            onChange={(e) => setField('membership_status', e.target.value)}
            options={MEMBERSHIP_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Date of birth"
            type="date"
            value={form.date_of_birth}
            onChange={(e) => setField('date_of_birth', e.target.value)}
          />
          <Input
            label="Joining date"
            type="date"
            value={form.joined_date}
            onChange={(e) => setField('joined_date', e.target.value)}
          />
        </div>

        <Input
          label="Avatar URL (optional)"
          placeholder="https://..."
          value={form.avatar_url}
          onChange={(e) => setField('avatar_url', e.target.value)}
        />
      </form>
    </Modal>
  )
}

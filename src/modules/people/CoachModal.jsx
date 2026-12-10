import { useEffect, useState } from 'react'
import { Mail, Pencil, Phone, Trash2 } from 'lucide-react'
import { Avatar, Badge, Button, Card, Input, Modal, Select } from '@/components/ui'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'

export function CoachModal({
  open,
  onClose,
  coach,
  initialMeta = {},
  sports = [],
  saving = false,
  onSave,
  onDelete,
}) {
  const isEdit = Boolean(coach?.id)
  const defaultSport = sports[0]?.slug || 'football'

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    sport: defaultSport,
    specialization: '',
    avatar_url: '',
    phone: '',
    experience: '',
  })
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setFormError('')
    setConfirmDelete(false)
    if (coach) {
      setForm({
        full_name: coach.full_name || '',
        email: coach.email || '',
        sport: coach.sport || defaultSport,
        specialization: coach.specialization || '',
        avatar_url: coach.avatar_url || '',
        phone: initialMeta.phone || '',
        experience: initialMeta.experience || '',
      })
    } else {
      setForm({
        full_name: '',
        email: '',
        sport: defaultSport,
        specialization: '',
        avatar_url: '',
        phone: '',
        experience: '',
      })
    }
  }, [open, coach, initialMeta, defaultSport])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.full_name.trim()) {
      setFormError('Coach name is required.')
      return
    }
    setFormError('')
    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      sport: form.sport,
      specialization: form.specialization.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
    }
    const meta = {
      phone: form.phone.trim(),
      experience: form.experience.trim(),
    }
    try {
      await onSave?.(payload, meta)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to save coach.')
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      await onDelete?.(coach.id)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to delete coach.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isEdit ? `Edit ${coach.full_name}` : 'Add coach'}
      description={isEdit ? 'Update coaching profile and specialisations.' : 'Add a new coach to the club directory.'}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEdit && onDelete && (
              <Button variant="danger" size="sm" icon={Trash2} loading={saving} onClick={handleDelete}>
                {confirmDelete ? 'Confirm delete' : 'Delete coach'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="coach-form" loading={saving}>
              {isEdit ? 'Save changes' : 'Create coach'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="coach-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
            {formError}
          </div>
        )}

        <Input
          label="Full name"
          placeholder="e.g. Daniel Hartley"
          value={form.full_name}
          onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Assigned sport"
            value={form.sport}
            onChange={(e) => setForm((p) => ({ ...p, sport: e.target.value }))}
            options={sports.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <Input
            label="Specialisation"
            placeholder="e.g. Sprint Freestyle"
            value={form.specialization}
            onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            type="email"
            placeholder="coach@coaches.example.com"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Input
            label="Phone"
            hint="Saved on this device only"
            placeholder="+44 7700 900456"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
          />
        </div>

        <Input
          label="Experience & credentials"
          hint="Saved on this device only"
          placeholder="e.g. UEFA A Licence · 8 years senior coaching"
          value={form.experience}
          onChange={(e) => setForm((p) => ({ ...p, experience: e.target.value }))}
        />

        <Input
          label="Avatar URL (optional)"
          placeholder="https://..."
          value={form.avatar_url}
          onChange={(e) => setForm((p) => ({ ...p, avatar_url: e.target.value }))}
        />
      </form>
    </Modal>
  )
}

export function CoachProfileModal({
  open,
  onClose,
  coach,
  coachMeta = {},
  assignedTeams = [],
  sessionsCount = 0,
  isAdmin = false,
  onEdit,
}) {
  if (!coach) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={coach.full_name}
      description={`${humanize(coach.sport)} · ${coach.specialization || 'Club Coach'}`}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            {isAdmin && onEdit && (
              <Button
                variant="secondary"
                size="sm"
                icon={Pencil}
                onClick={() => {
                  onClose?.()
                  onEdit(coach)
                }}
              >
                Edit coach
              </Button>
            )}
          </div>
          <Button size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-elevated/40 p-4">
          <Avatar name={coach.full_name} src={coach.avatar_url} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold text-fg">{coach.full_name}</p>
              <Badge tone="accent">{humanize(coach.sport)}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{coach.specialization || 'General coaching'}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <p className="text-xs font-medium text-subtle uppercase">Contact information</p>
            <div className="mt-2.5 space-y-2 text-sm">
              <p className="flex items-center gap-2 text-fg">
                <Mail size={14} className="shrink-0 text-muted" />
                <span className="truncate">{coach.email || 'Not provided'}</span>
              </p>
              <p className="flex items-center gap-2 text-fg">
                <Phone size={14} className="shrink-0 text-muted" />
                <span>{coachMeta.phone || 'Not provided'}</span>
              </p>
            </div>
          </Card>

          <Card>
            <p className="text-xs font-medium text-subtle uppercase">Experience & activity</p>
            <div className="mt-2.5 space-y-1.5 text-sm">
              <p className="text-fg">{coachMeta.experience || 'Club certified coach'}</p>
              <p className="text-xs text-muted">
                {sessionsCount} scheduled/completed session{sessionsCount === 1 ? '' : 's'} · Joined {formatDate(coach.created_at)}
              </p>
            </div>
          </Card>
        </div>

        <div>
          <p className="mb-2.5 text-sm font-semibold text-fg">Assigned teams</p>
          {assignedTeams.length === 0 ? (
            <p className="text-sm text-muted">Not currently assigned as head coach to a squad.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {assignedTeams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-[var(--radius-control)] border border-line bg-elevated/60 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-fg">{team.name}</p>
                  <p className="text-muted">
                    {humanize(team.sport)} · {team.age_group || 'Open'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

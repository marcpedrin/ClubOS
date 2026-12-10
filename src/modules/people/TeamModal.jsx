import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { humanize } from '@/lib/utils'

export default function TeamModal({
  open,
  onClose,
  team,
  sports = [],
  coaches = [],
  saving = false,
  onSave,
  onDelete,
}) {
  const isEdit = Boolean(team?.id)
  const defaultSport = sports[0]?.slug || 'football'

  const [form, setForm] = useState({
    name: '',
    sport: defaultSport,
    age_group: 'Senior',
    head_coach_id: '',
  })
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setFormError('')
    setConfirmDelete(false)
    if (team) {
      setForm({
        name: team.name || '',
        sport: team.sport || defaultSport,
        age_group: team.age_group || '',
        head_coach_id: team.head_coach_id || '',
      })
    } else {
      setForm({
        name: '',
        sport: defaultSport,
        age_group: 'Senior',
        head_coach_id: '',
      })
    }
  }, [open, team, defaultSport])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError('Team name is required.')
      return
    }
    setFormError('')
    try {
      await onSave?.({
        name: form.name.trim(),
        sport: form.sport,
        age_group: form.age_group.trim() || null,
        head_coach_id: form.head_coach_id || null,
      })
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to save team.')
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      await onDelete?.(team.id)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to delete team.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isEdit ? `Edit ${team.name}` : 'Create team'}
      description={isEdit ? 'Update squad sport, age group or head coach.' : 'Create a new squad in this club.'}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEdit && onDelete && (
              <Button variant="danger" size="sm" icon={Trash2} loading={saving} onClick={handleDelete}>
                {confirmDelete ? 'Confirm delete' : 'Delete team'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="team-form" loading={saving}>
              {isEdit ? 'Save changes' : 'Create team'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="team-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
            {formError}
          </div>
        )}

        <Input
          label="Team name"
          placeholder="e.g. First XI"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Sport"
            value={form.sport}
            onChange={(e) => setForm((p) => ({ ...p, sport: e.target.value }))}
            options={sports.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <Input
            label="Age group"
            placeholder="e.g. Senior, U18, Open"
            value={form.age_group}
            onChange={(e) => setForm((p) => ({ ...p, age_group: e.target.value }))}
          />
        </div>

        <Select
          label="Head coach"
          value={form.head_coach_id}
          onChange={(e) => setForm((p) => ({ ...p, head_coach_id: e.target.value }))}
          placeholder="Unassigned"
          options={coaches.map((c) => ({ value: c.id, label: `${c.full_name} (${humanize(c.sport)})` }))}
        />
      </form>
    </Modal>
  )
}

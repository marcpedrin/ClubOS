import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { EVENT_STATUSES, EVENT_TYPES, SPORTS } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import { fromLocalInput, toLocalInput } from './formUtils'

const blank = () => ({ title: '', type: 'match', sport: '', team_id: '', start: '', end: '', opponent: '', location: 'Home', status: 'upcoming', result: '' })

/** Create or edit a fixture, meet or other competition event. */
export function EventModal({ open, onClose, event, teams, onSave }) {
  const [form, setForm] = useState(blank())
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    if (!open) return
    setErrors({})
    setFailure('')
    setForm(
      event
        ? {
            title: event.title, type: event.type, sport: event.sport ?? '', team_id: event.team_id ?? '', start: toLocalInput(event.start_time),
            end: toLocalInput(event.end_time), opponent: event.opponent ?? '', location: event.location ?? 'Home', status: event.status, result: event.result ?? '',
          }
        : blank(),
    )
  }, [open, event])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e?.preventDefault()
    const next = {}
    if (!form.title.trim()) next.title = 'Give the event a title'
    if (!form.start) next.start = 'Choose a start time'
    if (form.start && form.end && new Date(form.end) <= new Date(form.start)) next.end = 'The end must be after the start'
    setErrors(next)
    if (Object.keys(next).length) return
    const team = teams.find((t) => t.id === form.team_id)
    setSaving(true)
    setFailure('')
    try {
      await onSave(
        {
          title: form.title.trim(), type: form.type, sport: form.sport || team?.sport || null, team_id: form.team_id || null, facility_id: event?.facility_id ?? null,
          opponent: form.opponent.trim() || null, location: form.location || null, start_time: fromLocalInput(form.start), end_time: fromLocalInput(form.end),
          status: form.status, result: form.result.trim() || null,
        },
        event?.id,
      )
      onClose()
    } catch (err) {
      setFailure(err?.message || 'Could not save the event.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={event ? 'Edit event' : 'New fixture or event'}
      description="Matches, meets, trials and social events for the club calendar."
      footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button onClick={submit} loading={saving}>{event ? 'Save changes' : 'Create event'}</Button></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. First XI vs Ashford United" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select label="Type" value={form.type} onChange={set('type')} options={EVENT_TYPES.map((t) => ({ value: t, label: humanize(t) }))} />
          <Select label="Sport" value={form.sport} onChange={set('sport')} placeholder="Any" options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))} />
          <Select label="Squad" value={form.team_id} onChange={set('team_id')} placeholder="Club-wide" options={teams.map((t) => ({ value: t.id, label: t.name }))} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Starts" type="datetime-local" value={form.start} onChange={set('start')} error={errors.start} />
          <Input label="Ends (optional)" type="datetime-local" value={form.end} onChange={set('end')} error={errors.end} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input label="Opponent" value={form.opponent} onChange={set('opponent')} placeholder="Optional" />
          <Select label="Venue" value={form.location} onChange={set('location')} options={[{ value: 'Home', label: 'Home' }, { value: 'Away', label: 'Away' }]} />
          <Select label="Status" value={form.status} onChange={set('status')} options={EVENT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
        </div>
        <Input label="Result" value={form.result} onChange={set('result')} placeholder="e.g. W 3-1 or 3 medals" hint="Start with W, D or L to count towards the record" />
        {failure && <p className="text-xs text-danger">{failure}</p>}
      </form>
    </Modal>
  )
}

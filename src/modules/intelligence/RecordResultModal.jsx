import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select, Textarea } from '@/components/ui'
import { PERFORMANCE_METRICS } from '@/lib/contracts'
import { toDateInput } from './formUtils'

/** Log a test result, optionally with a coach feedback note. Writes one performance_records row. */
export function RecordResultModal({ open, onClose, athlete, metrics, defaultMetric, onSave }) {
  const [form, setForm] = useState({ metric: defaultMetric ?? '', value: '', date: toDateInput(), notes: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm({ metric: defaultMetric ?? metrics[0] ?? '', value: '', date: toDateInput(), notes: '' })
      setError('')
    }
  }, [open, defaultMetric, metrics])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const def = PERFORMANCE_METRICS[form.metric]

  const submit = async (e) => {
    e?.preventDefault()
    const value = Number(form.value)
    if (!form.metric) return setError('Choose a metric.')
    if (form.value === '' || !Number.isFinite(value)) return setError('Enter the result as a number.')
    if (value < 0) return setError('A result can’t be negative.')
    setSaving(true)
    setError('')
    try {
      await onSave({ athlete_id: athlete.id, metric: form.metric, value, unit: def.unit, recorded_at: new Date(`${form.date}T10:00:00`).toISOString(), notes: form.notes.trim() || null })
      onClose()
    } catch (err) {
      setError(err?.message || 'Could not save the result.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a result"
      description={athlete ? `${athlete.full_name}. Add a coach note to share feedback with the result.` : undefined}
      footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button onClick={submit} loading={saving}>Save result</Button></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Select label="Metric" value={form.metric} onChange={set('metric')} options={metrics.map((m) => ({ value: m, label: `${PERFORMANCE_METRICS[m].label} (${PERFORMANCE_METRICS[m].unit})` }))} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label={`Result${def ? ` (${def.unit})` : ''}`} type="number" step="any" min="0" value={form.value} onChange={set('value')} hint={def ? `${def.better === 'lower' ? 'Lower' : 'Higher'} is better` : undefined} />
          <Input label="Date" type="date" value={form.date} onChange={set('date')} />
        </div>
        <Textarea label="Coach feedback (optional)" rows={3} value={form.notes} onChange={set('notes')} placeholder="Observations from training or testing" />
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>
    </Modal>
  )
}

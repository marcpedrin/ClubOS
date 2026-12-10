import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { MEMBERSHIP_STATUSES, TRANSACTION_STATUSES } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import { addMonthsToDateString, MEMBERSHIP_PLANS, todayDateString, toDateInputValue } from './peopleUtils'

export default function MembershipModal({
  open,
  onClose,
  membership,
  defaultAthleteId = '',
  athletes = [],
  existingPaymentStatus = 'paid',
  saving = false,
  onSave,
  onDelete,
}) {
  const isEdit = Boolean(membership?.id)

  const [form, setForm] = useState({
    athlete_id: '',
    plan: MEMBERSHIP_PLANS[0].plan,
    price: String(MEMBERSHIP_PLANS[0].price),
    currency: 'GBP',
    status: 'active',
    payment_status: 'paid',
    start_date: todayDateString(),
    end_date: addMonthsToDateString(todayDateString(), 1),
  })
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setFormError('')
    setConfirmDelete(false)
    if (membership) {
      setForm({
        athlete_id: membership.athlete_id || defaultAthleteId || '',
        plan: membership.plan || MEMBERSHIP_PLANS[0].plan,
        price: String(membership.price ?? 0),
        currency: membership.currency || 'GBP',
        status: membership.status || 'active',
        payment_status: existingPaymentStatus || (membership.status === 'active' ? 'paid' : 'pending'),
        start_date: toDateInputValue(membership.start_date) || todayDateString(),
        end_date: toDateInputValue(membership.end_date) || addMonthsToDateString(todayDateString(), 1),
      })
    } else {
      const start = todayDateString()
      setForm({
        athlete_id: defaultAthleteId || athletes[0]?.id || '',
        plan: MEMBERSHIP_PLANS[0].plan,
        price: String(MEMBERSHIP_PLANS[0].price),
        currency: 'GBP',
        status: 'active',
        payment_status: 'paid',
        start_date: start,
        end_date: addMonthsToDateString(start, MEMBERSHIP_PLANS[0].months),
      })
    }
  }, [open, membership, defaultAthleteId, athletes, existingPaymentStatus])

  const handlePlanChange = (planName) => {
    const preset = MEMBERSHIP_PLANS.find((p) => p.plan === planName)
    setForm((prev) => ({
      ...prev,
      plan: planName,
      price: preset ? String(preset.price) : prev.price,
      end_date: preset ? addMonthsToDateString(prev.start_date, preset.months) : prev.end_date,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.athlete_id) {
      setFormError('Please select an athlete.')
      return
    }
    if (!form.plan.trim()) {
      setFormError('Plan name is required.')
      return
    }
    const numericPrice = Number(form.price)
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setFormError('Price must be a valid non-negative number.')
      return
    }
    if (!form.start_date) {
      setFormError('Start date is required.')
      return
    }

    setFormError('')
    try {
      await onSave?.(
        {
          athlete_id: form.athlete_id,
          plan: form.plan.trim(),
          status: form.status,
          price: numericPrice,
          currency: form.currency || 'GBP',
          start_date: form.start_date,
          end_date: form.end_date || null,
        },
        form.payment_status,
      )
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to save membership.')
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      await onDelete?.(membership.id)
      onClose?.()
    } catch (err) {
      setFormError(err?.message || 'Unable to delete membership.')
    }
  }

  const planOptions = [
    ...MEMBERSHIP_PLANS.map((p) => ({ value: p.plan, label: `${p.plan} (£${p.price})` })),
    ...(!MEMBERSHIP_PLANS.some((p) => p.plan === form.plan) && form.plan
      ? [{ value: form.plan, label: form.plan }]
      : []),
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isEdit ? 'Edit membership' : 'New membership'}
      description="Assign a membership plan, validity dates and simulated payment status."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {isEdit && onDelete && (
              <Button variant="danger" size="sm" icon={Trash2} loading={saving} onClick={handleDelete}>
                {confirmDelete ? 'Confirm delete' : 'Delete'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="membership-form" loading={saving}>
              {isEdit ? 'Save membership' : 'Create & record'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="membership-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
            {formError}
          </div>
        )}

        <Select
          label="Athlete"
          value={form.athlete_id}
          onChange={(e) => setForm((p) => ({ ...p, athlete_id: e.target.value }))}
          options={athletes.map((a) => ({ value: a.id, label: `${a.full_name} (${humanize(a.sport)})` }))}
          disabled={isEdit}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Membership plan"
            value={form.plan}
            onChange={(e) => handlePlanChange(e.target.value)}
            options={planOptions}
          />
          <Input
            label="Fee (GBP)"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            value={form.start_date}
            onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
          />
          <Input
            label="Expiry date"
            type="date"
            value={form.end_date}
            onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Membership status"
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            options={MEMBERSHIP_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
          />
          <Select
            label="Payment status (simulated)"
            value={form.payment_status}
            onChange={(e) => setForm((p) => ({ ...p, payment_status: e.target.value }))}
            options={TRANSACTION_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
          />
        </div>
      </form>
    </Modal>
  )
}

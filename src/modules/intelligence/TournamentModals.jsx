import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { SPORTS } from '@/lib/contracts'
import { MAX_TEAMS, MIN_TEAMS } from '@/lib/bracket'
import { formatCurrency } from '@/lib/format'
import { toDateInput } from './formUtils'

const TEAM_COUNTS = Array.from({ length: MAX_TEAMS - MIN_TEAMS + 1 }, (_, i) => ({ value: String(MIN_TEAMS + i), label: `${MIN_TEAMS + i} teams` }))

/** Create a knockout tournament. */
export function TournamentModal({ open, onClose, onSave, defaultSport = 'football' }) {
  const [form, setForm] = useState({ name: '', sport: defaultSport, start_date: toDateInput(), entry_fee: '0', max_teams: '16' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    if (open) {
      setForm({ name: '', sport: defaultSport, start_date: toDateInput(), entry_fee: '0', max_teams: '16' })
      setErrors({})
      setFailure('')
    }
  }, [open, defaultSport])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e?.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Give the tournament a name'
    if (!form.start_date) next.start_date = 'Choose a start date'
    const fee = Number(form.entry_fee)
    if (!Number.isFinite(fee) || fee < 0) next.entry_fee = 'Enter 0 or more'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    setFailure('')
    try {
      await onSave({ name: form.name.trim(), sport: form.sport, start_date: form.start_date, entry_fee: fee, max_teams: Number(form.max_teams) })
      onClose()
    } catch (err) {
      setFailure(err?.message || 'Could not create the tournament.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New tournament"
      description="A single-elimination knockout for 2 to 16 teams. Register teams next, then generate the bracket."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Create tournament</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Name" value={form.name} onChange={set('name')} error={errors.name} placeholder="e.g. Spring Five-a-side Cup" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Sport" value={form.sport} onChange={set('sport')} options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))} />
          <Input label="Start date" type="date" value={form.start_date} onChange={set('start_date')} error={errors.start_date} />
          <Input label="Entry fee per team (GBP)" type="number" min="0" step="1" value={form.entry_fee} onChange={set('entry_fee')} error={errors.entry_fee} hint="0 for a free entry" />
          <Select label="Maximum teams" value={form.max_teams} onChange={set('max_teams')} options={TEAM_COUNTS} />
        </div>
        {failure && <p className="text-xs text-danger">{failure}</p>}
      </form>
    </Modal>
  )
}

/** Register a team: one of the club's own teams or a guest team. */
export function TeamEntryModal({ open, onClose, onSave, tournament, clubTeams, takenTeamIds, takenNames, isAdmin }) {
  const [teamId, setTeamId] = useState('')
  const [guest, setGuest] = useState('')
  const [fee, setFee] = useState('paid')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setTeamId('')
      setGuest('')
      setFee('paid')
      setError('')
    }
  }, [open])

  const available = clubTeams.filter((t) => !takenTeamIds.has(t.id))

  const submit = async (e) => {
    e?.preventDefault()
    const name = teamId ? available.find((t) => t.id === teamId)?.name : guest.trim()
    if (!name) return setError('Choose a club team or type a guest team name.')
    if (takenNames.has(name.toLowerCase())) return setError(`${name} is already registered.`)
    setSaving(true)
    setError('')
    try {
      await onSave({ team_id: teamId || null, name, feeStatus: tournament?.entry_fee > 0 && isAdmin ? fee : null })
      onClose()
    } catch (err) {
      setError(err?.message || 'Could not register the team.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Register a team"
      description={tournament ? `${tournament.name}. Teams are seeded in the order they register.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Register team</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Select
          label="Club team"
          value={teamId}
          onChange={(e) => {
            setTeamId(e.target.value)
            if (e.target.value) setGuest('')
          }}
          placeholder="Choose a club team"
          options={available.map((t) => ({ value: t.id, label: `${t.name} (${t.sport})` }))}
          hint={available.length ? undefined : 'No unentered club teams for this sport'}
        />
        <p className="text-center text-xs text-subtle">or</p>
        <Input
          label="Guest team"
          value={guest}
          onChange={(e) => {
            setGuest(e.target.value)
            if (e.target.value) setTeamId('')
          }}
          placeholder="e.g. Hallam Town FC"
          hint="A team from another club, or a pair in singles and doubles events"
        />
        {tournament?.entry_fee > 0 && (
          isAdmin ? (
            <Select
              label={`Entry fee (${formatCurrency(tournament.entry_fee)})`}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              options={[{ value: 'paid', label: 'Paid' }, { value: 'pending', label: 'Pending payment' }]}
              hint="Recorded as simulated income in Finance"
            />
          ) : (
            <p className="text-xs text-muted">The {formatCurrency(tournament.entry_fee)} entry fee is recorded by a club administrator.</p>
          )
        )}
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>
    </Modal>
  )
}

/** Enter, edit or clear a match result. */
export function MatchResultModal({ open, onClose, match, nameOf, onSave, onClear, canClear }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open && match) {
      setA(match.score_a ?? '')
      setB(match.score_b ?? '')
      setError('')
    }
  }, [open, match])

  if (!match) return null
  const run = async (fn) => {
    setSaving(true)
    setError('')
    try {
      await fn()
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
      title="Match result"
      description="Knockout matches can't end level: the higher score advances."
      footer={
        <>
          {canClear && (
            <Button variant="danger" className="mr-auto" onClick={() => run(onClear)} disabled={saving}>
              Clear result
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={() => run(() => onSave(a === '' ? NaN : Number(a), b === '' ? NaN : Number(b)))} loading={saving}>
            Save result
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label={nameOf(match.entry_a_id)} type="number" min="0" step="1" value={a} onChange={(e) => setA(e.target.value)} />
        <Input label={nameOf(match.entry_b_id)} type="number" min="0" step="1" value={b} onChange={(e) => setB(e.target.value)} />
      </div>
      {error && <p className="mt-4 text-xs text-danger">{error}</p>}
    </Modal>
  )
}

import { useMemo, useState } from 'react'
import { Award, BadgeCheck, FileBadge, Flag, Medal, Plus, Star, Trophy, Zap } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, EmptyState, ErrorState, Input, LoadingState, Modal, Select, StatCard, Tabs, Textarea } from '@/components/ui'
import { useApp, useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { ACHIEVEMENT_CATEGORIES, PERFORMANCE_METRICS } from '@/lib/contracts'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { champion } from '@/lib/bracket'
import { toDateInput } from './formUtils'
import { metricSummary } from './performanceUtils'

const KINDS = {
  victory: { label: 'Tournament wins', icon: Trophy, tone: 'text-accent' },
  medal: { label: 'Medals and awards', icon: Medal, tone: 'text-warning' },
  record: { label: 'Personal records', icon: Zap, tone: 'text-success' },
  certificate: { label: 'Certificates', icon: FileBadge, tone: 'text-info' },
  coach_award: { label: 'Coach awards', icon: Star, tone: 'text-warning' },
  participation: { label: 'Participation', icon: Flag, tone: 'text-muted' },
}
const ORDER = ['victory', 'medal', 'record', 'certificate', 'coach_award', 'participation']

function kindOf(a) {
  if (/^Winner,/i.test(a.title)) return 'victory'
  return a.category in KINDS ? a.category : 'medal'
}

function AwardModal({ open, onClose, athletes, onSave }) {
  const [form, setForm] = useState({ athlete_id: '', title: '', description: '', category: 'coach_award', date: toDateInput() })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e?.preventDefault()
    if (!form.athlete_id) return setError('Choose an athlete.')
    if (!form.title.trim()) return setError('Give the award a title.')
    setSaving(true)
    setError('')
    try {
      await onSave({ athlete_id: form.athlete_id, title: form.title.trim(), description: form.description.trim() || null, category: form.category, event_id: null, awarded_at: new Date(`${form.date}T12:00:00`).toISOString() })
      setForm({ athlete_id: '', title: '', description: '', category: 'coach_award', date: toDateInput() })
      onClose()
    } catch (err) {
      setError(err?.message || 'Could not save the award.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add an award"
      description="Recorded in the trophy cabinet for the athlete."
      footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button onClick={submit} loading={saving}>Save award</Button></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Select label="Athlete" value={form.athlete_id} onChange={set('athlete_id')} placeholder="Choose an athlete" options={athletes.map((a) => ({ value: a.id, label: a.full_name }))} />
        <Input label="Title" value={form.title} onChange={set('title')} placeholder="e.g. Most improved player" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Type" value={form.category} onChange={set('category')} options={ACHIEVEMENT_CATEGORIES.filter((c) => c !== 'participation').map((c) => ({ value: c, label: humanize(c) }))} />
          <Input label="Date" type="date" value={form.date} onChange={set('date')} />
        </div>
        <Textarea label="Note (optional)" rows={3} value={form.description} onChange={set('description')} />
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>
    </Modal>
  )
}

function CertificateModal({ item, clubName, onClose }) {
  if (!item) return null
  return (
    <Modal open onClose={onClose} title="Certificate" size="lg" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="rounded-[var(--radius-card)] border-2 border-brand-line/60 bg-elevated p-3">
        <div className="rounded-[var(--radius-control)] border border-line px-6 py-10 text-center">
          <BadgeCheck size={32} className="mx-auto text-accent" />
          <p className="mt-4 text-xs font-semibold tracking-[0.18em] text-muted uppercase">{clubName}</p>
          <p className="mt-6 text-sm text-muted">This certificate is awarded to</p>
          <p className="mt-2 text-2xl font-semibold text-fg">{item.athleteNames[0]}</p>
          <p className="mt-6 text-sm text-muted">for</p>
          <p className="mt-2 text-lg font-medium text-fg">{item.title}</p>
          {item.description && <p className="mx-auto mt-3 max-w-md text-sm text-muted">{item.description}</p>}
          <p className="mt-8 text-xs text-subtle">Awarded {formatDate(item.date)}</p>
        </div>
      </div>
    </Modal>
  )
}

export default function TrophyCabinet() {
  const { club } = useApp()
  const { isStaff } = usePermissions()
  const achievements = useCollection('achievements', { orderBy: 'awarded_at', ascending: false })
  const performance = useCollection('performance_records')
  const tournaments = useCollection('tournaments')
  const entries = useCollection('tournament_entries')
  const matches = useCollection('tournament_matches')
  const { data: athletes, byId: athletesById, loading: athletesLoading } = useLookup('athletes', { orderBy: 'full_name' })
  const { byId: teamsById } = useLookup('teams')
  const awardActions = useDataActions('achievements')

  const [athleteId, setAthleteId] = useState('')
  const [kind, setKind] = useState('all')
  const [awardOpen, setAwardOpen] = useState(false)
  const [certificate, setCertificate] = useState(null)

  const items = useMemo(() => {
    const list = achievements.data.map((a) => ({
      id: a.id, kind: kindOf(a), title: a.title, description: a.description, date: a.awarded_at,
      athleteIds: [a.athlete_id], athleteNames: [athletesById[a.athlete_id]?.full_name ?? 'Athlete'],
    }))

    // personal records: an athlete's latest result is also their best (3+ tests)
    const byAthleteMetric = {}
    for (const r of performance.data) (byAthleteMetric[`${r.athlete_id}|${r.metric}`] ||= []).push(r)
    for (const [key, rows] of Object.entries(byAthleteMetric)) {
      const [id, metric] = key.split('|')
      const def = PERFORMANCE_METRICS[metric]
      const s = metricSummary(metric, rows)
      if (!def || !s || s.tests < 3 || !s.isLatestPb || !(s.change > 0) || !athletesById[id]) continue
      list.push({ id: `pb-${key}`, kind: 'record', title: `New personal best: ${def.label}`, description: `${s.latest} ${def.unit}, up from ${s.first} ${def.unit} at the first test.`, date: s.latestAt, athleteIds: [id], athleteNames: [athletesById[id].full_name] })
    }

    // participation: each club team entered in a tournament (athletes who also won or were runner-up already have a medal)
    for (const t of tournaments.data) {
      const tMatches = matches.data.filter((m) => m.tournament_id === t.id)
      const medalled = new Set(achievements.data.filter((a) => a.title === `Winner, ${t.name}` || a.title === `Runner-up, ${t.name}`).map((a) => a.athlete_id))
      for (const e of entries.data.filter((x) => x.tournament_id === t.id && x.team_id)) {
        const roster = athletes.filter((a) => a.team_id === e.team_id && !medalled.has(a.id))
        if (!roster.length) continue
        list.push({ id: `part-${e.id}`, kind: 'participation', title: `Entered ${t.name}`, description: champion(tMatches) ? `${teamsById[e.team_id]?.name ?? e.name} took part.` : `${teamsById[e.team_id]?.name ?? e.name} is registered.`, date: t.start_date, athleteIds: roster.map((a) => a.id), athleteNames: roster.map((a) => a.full_name) })
      }
    }
    return list.sort((a, b) => (a.date < b.date ? 1 : -1))
  }, [achievements.data, performance.data, tournaments.data, entries.data, matches.data, athletes, athletesById, teamsById])

  const visible = items.filter((i) => (!athleteId || i.athleteIds.includes(athleteId)) && (kind === 'all' || i.kind === kind))
  const counts = Object.fromEntries(ORDER.map((k) => [k, items.filter((i) => (!athleteId || i.athleteIds.includes(athleteId)) && i.kind === k).length]))

  const error = achievements.error || performance.error
  if (error) return <ErrorState error={error} onRetry={achievements.refresh} />
  if (achievements.loading || athletesLoading) return <LoadingState label="Opening the trophy cabinet" />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Select aria-label="Athlete" value={athleteId} onChange={(e) => setAthleteId(e.target.value)} placeholder="All athletes" options={athletes.map((a) => ({ value: a.id, label: a.full_name }))} className="sm:w-64" />
        {isStaff && <Button icon={Plus} onClick={() => setAwardOpen(true)}>Add award</Button>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {ORDER.map((k, i) => (
          <StatCard key={k} glow={i === 0 && counts[k] > 0} label={KINDS[k].label} value={counts[k]} icon={KINDS[k].icon} />
        ))}
      </div>

      <Tabs value={kind} onChange={setKind} items={[{ value: 'all', label: 'All', count: ORDER.reduce((s, k) => s + counts[k], 0) }, ...ORDER.map((k) => ({ value: k, label: KINDS[k].label, count: counts[k] }))]} />

      {visible.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((i) => {
            const K = KINDS[i.kind]
            const group = i.athleteIds.length > 1
            return (
              <Card key={i.id}>
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-elevated ${K.tone}`}>
                    <K.icon size={22} />
                  </span>
                  <Badge tone={i.kind === 'victory' ? 'accent' : 'neutral'}>{K.label}</Badge>
                </div>
                <h3 className="mt-4 text-[15px] font-semibold text-fg">{i.title}</h3>
                {i.description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{i.description}</p>}
                <div className="mt-4 flex items-end justify-between gap-3">
                  {group ? (
                    <p className="text-xs text-muted">
                      {i.athleteNames.slice(0, 3).join(', ')}
                      {i.athleteNames.length > 3 ? ` and ${i.athleteNames.length - 3} more` : ''}
                    </p>
                  ) : (
                    <AvatarLabel name={i.athleteNames[0]} secondary={formatDate(i.date)} size="xs" />
                  )}
                  {group && <p className="shrink-0 text-xs text-subtle">{formatDate(i.date)}</p>}
                  {i.kind === 'certificate' && !group && (
                    <Button variant="ghost" size="sm" icon={Award} onClick={() => setCertificate(i)}>
                      View
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card>
          <EmptyState icon={Trophy} title="Nothing in the cabinet yet" description="Wins, records, certificates and awards appear here as they are earned." action={isStaff && <Button icon={Plus} onClick={() => setAwardOpen(true)}>Add award</Button>} />
        </Card>
      )}

      <AwardModal open={awardOpen} onClose={() => setAwardOpen(false)} athletes={athletes} onSave={awardActions.create} />
      <CertificateModal item={certificate} clubName={club?.name ?? 'CLUBOS'} onClose={() => setCertificate(null)} />
    </div>
  )
}

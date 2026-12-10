import { useMemo, useState } from 'react'
import { Award, FileCheck, Flame, Medal, Plus, Sparkles, Trophy } from 'lucide-react'
import {
  AvatarLabel,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  StatCard,
  Tabs,
  Textarea,
} from '@/components/ui'
import { useDataActions, usePermissions } from '@/hooks'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'

const CATEGORIES = [
  { value: 'all', label: 'All honours', icon: Trophy },
  { value: 'victory', label: 'Tournament victories', icon: Trophy },
  { value: 'record', label: 'Personal records', icon: Flame },
  { value: 'award', label: 'Coach awards', icon: Award },
  { value: 'certificate', label: 'Certificates', icon: FileCheck },
  { value: 'participation', label: 'Participation badges', icon: Medal },
]

const CATEGORY_META = {
  victory: { label: 'Tournament victory', tone: 'accent', icon: Trophy },
  record: { label: 'Personal record', tone: 'info', icon: Flame },
  award: { label: 'Coach award', tone: 'warning', icon: Award },
  certificate: { label: 'Certificate', tone: 'success', icon: FileCheck },
  participation: { label: 'Participation badge', tone: 'neutral', icon: Medal },
}

export function classifyAchievement(item) {
  const text = `${item.title || ''} ${item.description || ''}`.toLowerCase()
  if (text.includes('[certificate]') || text.includes('certificate') || text.includes('standard') || text.includes('diploma')) {
    return 'certificate'
  }
  if (text.includes('[participation]') || text.includes('participation') || text.includes('badge') || text.includes('bronze') || text.includes('silver')) {
    return 'participation'
  }
  if (text.includes('[record]') || text.includes('personal best') || text.includes('record') || text.includes('qualifying') || text.includes('top scorer')) {
    return 'record'
  }
  if (text.includes('[award]') || text.includes('coach') || text.includes('mvp') || text.includes('player of the match') || text.includes('unbeaten')) {
    return 'award'
  }
  if (text.includes('[victory]') || text.includes('gold') || text.includes('champion') || text.includes('winner') || text.includes('1st')) {
    return 'victory'
  }
  return 'award'
}

function cleanDescription(desc = '') {
  return String(desc).replace(/^\[(victory|record|award|certificate|participation)\]\s*/i, '').trim()
}

const EMPTY_FORM = {
  athlete_id: '',
  event_id: '',
  category: 'victory',
  title: '',
  description: '',
  awarded_at: new Date().toISOString().slice(0, 10),
}

export default function TrophyCabinet({ achievements, athletes, events }) {
  const { isStaff } = usePermissions()
  const { create, saving, error: actionError } = useDataActions('achievements')

  const [category, setCategory] = useState('all')
  const [athleteFilter, setAthleteFilter] = useState('')
  const [awardOpen, setAwardOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})

  const athletesById = useMemo(() => Object.fromEntries(athletes.map((a) => [a.id, a])), [athletes])
  const eventsById = useMemo(() => Object.fromEntries(events.map((e) => [e.id, e])), [events])

  const enriched = useMemo(
    () =>
      achievements.map((a) => ({
        ...a,
        category: classifyAchievement(a),
        cleanDesc: cleanDescription(a.description),
        athlete: athletesById[a.athlete_id],
        event: a.event_id ? eventsById[a.event_id] : null,
      })),
    [achievements, athletesById, eventsById],
  )

  const counts = useMemo(() => {
    const map = { all: enriched.length, victory: 0, record: 0, award: 0, certificate: 0, participation: 0 }
    for (const a of enriched) map[a.category] = (map[a.category] || 0) + 1
    return map
  }, [enriched])

  const visible = useMemo(
    () =>
      enriched.filter((a) => {
        if (category !== 'all' && a.category !== category) return false
        if (athleteFilter && a.athlete_id !== athleteFilter) return false
        return true
      }),
    [enriched, category, athleteFilter],
  )

  const openAwardModal = () => {
    setForm({
      ...EMPTY_FORM,
      athlete_id: athleteFilter || athletes[0]?.id || '',
      awarded_at: new Date().toISOString().slice(0, 10),
    })
    setFormErrors({})
    setAwardOpen(true)
  }

  const handleSubmit = async (e) => {
    e?.preventDefault()
    const errs = {}
    if (!form.athlete_id) errs.athlete_id = 'Select an athlete'
    if (!form.title.trim()) errs.title = 'Enter an award title'
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    const tag = `[${form.category}] `
    await create({
      athlete_id: form.athlete_id,
      event_id: form.event_id || null,
      title: form.title.trim(),
      description: `${tag}${form.description.trim()}`.trim(),
      awarded_at: new Date(`${form.awarded_at || new Date().toISOString().slice(0, 10)}T18:00:00`).toISOString(),
    })
    setAwardOpen(false)
  }

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {actionError.message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total honours" value={counts.all} icon={Trophy} hint="across all club athletes" />
        <StatCard label="Tournament victories" value={counts.victory} icon={Medal} hint="gold & championship titles" />
        <StatCard label="Personal records" value={counts.record} icon={Flame} hint="club & qualifying standards" />
        <StatCard label="Coach awards & badges" value={counts.award + counts.certificate + counts.participation} icon={Sparkles} hint="awards, certs & badges" />
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={category}
          onChange={setCategory}
          items={CATEGORIES.map((c) => ({ ...c, count: counts[c.value] }))}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter by athlete"
            value={athleteFilter}
            onChange={(e) => setAthleteFilter(e.target.value)}
            options={athletes.map((a) => ({ value: a.id, label: a.full_name }))}
            placeholder="All athletes"
            className="w-48"
          />
          {isStaff && (
            <Button icon={Plus} size="sm" onClick={openAwardModal}>
              Award honour
            </Button>
          )}
        </div>
      </div>

      {!visible.length ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="No honours in this category yet"
            description="Award tournament victories, personal records, certificates, or coach awards to showcase athlete milestones."
            action={
              isStaff && (
                <Button icon={Plus} onClick={openAwardModal}>
                  Award honour
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => {
            const meta = CATEGORY_META[item.category] ?? CATEGORY_META.award
            const Icon = meta.icon
            return (
              <Card key={item.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/25 bg-accent-soft text-accent">
                      <Icon size={20} />
                    </span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-fg">{item.title}</h3>
                  {item.cleanDesc && (
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.cleanDesc}</p>
                  )}
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <AvatarLabel
                      name={item.athlete?.full_name ?? 'Club athlete'}
                      meta={item.athlete ? humanize(item.athlete.sport) : undefined}
                      size="sm"
                    />
                    <span className="text-xs text-subtle">{formatDate(item.awarded_at)}</span>
                  </div>
                  {item.event && (
                    <p className="mt-2 truncate text-xs text-muted">
                      Event: {item.event.title}
                    </p>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={awardOpen}
        onClose={() => setAwardOpen(false)}
        title="Award digital trophy or badge"
        description="Adds a verified achievement card to the Digital Trophy Cabinet."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAwardOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} loading={saving}>
              Save honour
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Athlete"
            value={form.athlete_id}
            error={formErrors.athlete_id}
            onChange={(e) => setForm((f) => ({ ...f, athlete_id: e.target.value }))}
            options={athletes.map((a) => ({ value: a.id, label: `${a.full_name} (${humanize(a.sport)})` }))}
            placeholder="Select athlete"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Cabinet category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              options={[
                { value: 'victory', label: 'Tournament victory' },
                { value: 'record', label: 'Personal record' },
                { value: 'award', label: 'Coach award' },
                { value: 'certificate', label: 'Certificate' },
                { value: 'participation', label: 'Participation badge' },
              ]}
            />
            <Input
              label="Awarded date"
              type="date"
              value={form.awarded_at}
              onChange={(e) => setForm((f) => ({ ...f, awarded_at: e.target.value }))}
            />
          </div>
          <Input
            label="Title"
            value={form.title}
            error={formErrors.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. Regional Champion · U16 Singles"
          />
          <Select
            label="Linked competition (optional)"
            value={form.event_id}
            onChange={(e) => setForm((f) => ({ ...f, event_id: e.target.value }))}
            options={events.map((ev) => ({ value: ev.id, label: ev.title }))}
            placeholder="None (general honour)"
          />
          <Textarea
            label="Description"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Highlight score, time, or coach citation..."
          />
        </form>
      </Modal>
    </div>
  )
}

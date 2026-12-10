import { useMemo, useState } from 'react'
import { CalendarClock, Megaphone, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2, Users } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui'
import { useApp, useCollection, useDataActions, usePermissions } from '@/hooks'
import { ANNOUNCEMENT_AUDIENCES, ANNOUNCEMENT_PRIORITIES, SPORTS } from '@/lib/contracts'
import { formatDateTime, formatRelative } from '@/lib/format'
import { humanize } from '@/lib/utils'

const PRIORITY_TONE = { normal: 'neutral', important: 'warning', urgent: 'danger' }
const PRIORITY_RANK = { urgent: 0, important: 1, normal: 2 }
const pad = (n) => String(n).padStart(2, '0')
const toLocalInput = (iso) => {
  const d = iso ? new Date(iso) : new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const blank = () => ({ title: '', body: '', audience: 'all', sport: '', priority: 'normal', pinned: false, published: toLocalInput() })

export default function Communication() {
  const { user } = useApp()
  const { isStaff, isAdmin } = usePermissions()
  const [audience, setAudience] = useState('all-messages')
  const [sport, setSport] = useState('')
  const [editing, setEditing] = useState(null)
  const [composeOpen, setComposeOpen] = useState(false)
  const [form, setForm] = useState(blank())
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')

  const { data, loading, error, refresh } = useCollection('announcements', { orderBy: 'published_at', ascending: false })
  const athletes = useCollection('athletes')
  const coaches = useCollection('coaches')
  const { create, update, remove, saving } = useDataActions('announcements')

  const now = Date.now()
  const isScheduled = (a) => new Date(a.published_at).getTime() > now

  // people reached: athletes and/or coaches matching the audience and sport
  const reach = useMemo(() => {
    const inSport = (x) => !form.sport || x.sport === form.sport
    const a = athletes.data.filter((x) => x.membership_status === 'active' && inSport(x)).length
    const c = coaches.data.filter(inSport).length
    if (form.audience === 'athletes' || form.audience === 'parents') return a
    if (form.audience === 'coaches' || form.audience === 'staff') return c
    return a + c
  }, [athletes.data, coaches.data, form.audience, form.sport])

  const visible = useMemo(() => {
    let rows = data.filter((a) => isStaff || !isScheduled(a))
    if (audience === 'scheduled') rows = rows.filter(isScheduled)
    else if (audience !== 'all-messages') rows = rows.filter((a) => a.audience === audience)
    if (sport) rows = rows.filter((a) => a.sport === sport)
    return [...rows].sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2) ||
        (a.published_at < b.published_at ? 1 : -1),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, audience, sport, isStaff])

  const counts = useMemo(
    () => ({
      ...Object.fromEntries(ANNOUNCEMENT_AUDIENCES.map((a) => [a, data.filter((x) => x.audience === a && (isStaff || !isScheduled(x))).length])),
      scheduled: data.filter(isScheduled).length,
      all: data.filter((x) => isStaff || !isScheduled(x)).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, isStaff],
  )

  const openCompose = (announcement = null) => {
    setEditing(announcement)
    setErrors({})
    setFailure('')
    setForm(
      announcement
        ? { title: announcement.title, body: announcement.body, audience: announcement.audience, sport: announcement.sport ?? '', priority: announcement.priority ?? 'normal', pinned: announcement.pinned, published: toLocalInput(announcement.published_at) }
        : blank(),
    )
    setComposeOpen(true)
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e?.preventDefault()
    const next = {}
    if (!form.title.trim()) next.title = 'Add a title'
    if (!form.body.trim()) next.body = 'Write a message'
    if (!form.published) next.published = 'Choose when to publish'
    setErrors(next)
    if (Object.keys(next).length) return
    setFailure('')
    const values = {
      title: form.title.trim(), body: form.body.trim(), audience: form.audience, sport: form.sport || null, priority: form.priority,
      pinned: form.pinned, published_at: new Date(form.published).toISOString(),
    }
    try {
      if (editing) await update(editing.id, values)
      else await create({ ...values, author_id: user?.id ?? null, author_name: user?.full_name ?? 'Club Office' })
      setComposeOpen(false)
    } catch (err) {
      setFailure(err?.message || 'Could not save the announcement.')
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Club communication"
        title="Announcements"
        description="Keep athletes, coaches and parents informed. Target an audience or a sport, set a priority, and schedule messages ahead of time."
        actions={isStaff && <Button icon={Plus} onClick={() => openCompose()}>New announcement</Button>}
      />

      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          value={audience}
          onChange={setAudience}
          items={[
            { value: 'all-messages', label: 'All', count: counts.all },
            ...ANNOUNCEMENT_AUDIENCES.filter((a) => a !== 'all').map((a) => ({ value: a, label: humanize(a), count: counts[a] })),
            ...(isStaff ? [{ value: 'scheduled', label: 'Scheduled', icon: CalendarClock, count: counts.scheduled }] : []),
          ]}
        />
        <Select aria-label="Sport" value={sport} onChange={(e) => setSport(e.target.value)} placeholder="All sports" options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))} className="xl:w-52" />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refresh} />
      ) : loading ? (
        <LoadingState label="Loading announcements" />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements here"
            description="Messages you publish will appear in this feed."
            action={isStaff && <Button icon={Plus} onClick={() => openCompose()}>New announcement</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((a) => (
            <Card key={a.id} className={a.priority === 'urgent' ? 'border-danger/40' : a.pinned ? 'border-accent/25' : undefined}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {isScheduled(a) && (
                      <Badge tone="info">
                        <CalendarClock size={11} /> Scheduled
                      </Badge>
                    )}
                    {a.priority && a.priority !== 'normal' && <Badge tone={PRIORITY_TONE[a.priority]}>{humanize(a.priority)}</Badge>}
                    {a.pinned && (
                      <Badge tone="accent">
                        <Pin size={11} /> Pinned
                      </Badge>
                    )}
                    <Badge tone="neutral">{humanize(a.audience)}</Badge>
                    {a.sport && <Badge tone="neutral">{humanize(a.sport)}</Badge>}
                  </div>
                  <h3 className="mt-3 text-[15px] font-semibold text-fg">{a.title}</h3>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{a.body}</p>
                  <p className="mt-3 text-xs text-subtle" title={formatDateTime(a.published_at)}>
                    {a.author_name} · {isScheduled(a) ? `publishes ${formatDateTime(a.published_at)}` : formatRelative(a.published_at)}
                  </p>
                </div>
                {isStaff && (
                  <Dropdown
                    trigger={<IconButton icon={MoreHorizontal} label="Announcement actions" size="sm" />}
                    items={[
                      { label: 'Edit', icon: Pencil, onSelect: () => openCompose(a) },
                      { label: a.pinned ? 'Unpin' : 'Pin to top', icon: a.pinned ? PinOff : Pin, onSelect: () => update(a.id, { pinned: !a.pinned }) },
                      ...(isAdmin ? [{ type: 'separator' }, { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(a.id) }] : []),
                    ]}
                  />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        size="lg"
        title={editing ? 'Edit announcement' : 'New announcement'}
        description="Choose who should see it, how important it is, and when it goes out."
        footer={
          <>
            <Button variant="secondary" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={saving}>{editing ? 'Save changes' : new Date(form.published).getTime() > Date.now() ? 'Schedule' : 'Publish'}</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Input label="Title" value={form.title} error={errors.title} onChange={set('title')} placeholder="e.g. Pitch closed for maintenance" />
          <Textarea label="Message" rows={5} value={form.body} error={errors.body} onChange={set('body')} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Audience" value={form.audience} onChange={set('audience')} options={ANNOUNCEMENT_AUDIENCES.map((a) => ({ value: a, label: humanize(a) }))} />
            <Select label="Sport (optional)" value={form.sport} onChange={set('sport')} placeholder="All sports" options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))} />
            <Select label="Priority" value={form.priority} onChange={set('priority')} options={ANNOUNCEMENT_PRIORITIES.map((p) => ({ value: p, label: humanize(p) }))} />
            <Input label="Publish at" type="datetime-local" value={form.published} error={errors.published} onChange={set('published')} hint="A future time schedules it" />
            <Select label="Placement" value={form.pinned ? 'pinned' : 'normal'} onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.value === 'pinned' }))} options={[{ value: 'normal', label: 'Normal' }, { value: 'pinned', label: 'Pinned to top' }]} />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Users size={13} /> Reaches about {reach} {reach === 1 ? 'person' : 'people'}
            {form.sport ? ` in ${humanize(form.sport)}` : ''}.
          </p>
          {failure && <p className="text-xs text-danger">{failure}</p>}
        </form>
      </Modal>
    </div>
  )
}

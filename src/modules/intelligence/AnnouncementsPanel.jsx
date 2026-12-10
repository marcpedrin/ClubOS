import { useMemo, useState } from 'react'
import { Megaphone, MoreHorizontal, Pencil, Pin, PinOff, Plus, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Dropdown,
  EmptyState,
  IconButton,
  Input,
  LoadingState,
  Modal,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui'
import { useApp, useCollection, useDataActions, usePermissions } from '@/hooks'
import { ANNOUNCEMENT_AUDIENCES, SPORTS } from '@/lib/contracts'
import { formatDateTime, formatRelative } from '@/lib/format'
import { humanize } from '@/lib/utils'

const PRIORITIES = ['normal', 'high', 'urgent']
const PRIORITY_TONES = { normal: 'neutral', high: 'warning', urgent: 'danger' }

/**
 * Parse optional `[Sport: X] [Priority: Y]` metadata prefix stored in `body`
 * so the announcement stays 100% compatible with the shared Supabase schema.
 */
function parseAnnouncementMeta(announcement) {
  const raw = announcement.body || ''
  const match = raw.match(/^\[(?:Sport:\s*([^\]|]+))?(?:\s*\|\s*)?(?:Priority:\s*([^\]]+))?\]\s*\n?/i)
  if (!match) {
    return { sport: '', priority: 'normal', cleanBody: raw }
  }
  const sportText = (match[1] || '').trim().toLowerCase()
  const priorityText = (match[2] || 'normal').trim().toLowerCase()
  return {
    sport: sportText === 'all' ? '' : sportText,
    priority: PRIORITIES.includes(priorityText) ? priorityText : 'normal',
    cleanBody: raw.slice(match[0].length).trim(),
  }
}

function formatBodyWithMeta(cleanBody, sport, priority) {
  const body = cleanBody.trim()
  if (!sport && priority === 'normal') return body
  const parts = []
  if (sport) parts.push(`Sport: ${humanize(sport)}`)
  if (priority && priority !== 'normal') parts.push(`Priority: ${humanize(priority)}`)
  return `[${parts.join(' | ')}]\n${body}`
}

function toLocalDateAndTime(isoString) {
  const d = isoString ? new Date(isoString) : new Date()
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return { date, time }
}

const EMPTY_FORM = {
  title: '',
  body: '',
  audience: 'all',
  sport: '',
  priority: 'normal',
  pinned: false,
  publishDate: new Date().toISOString().slice(0, 10),
  publishTime: '09:00',
}

export default function AnnouncementsPanel() {
  const { club, user } = useApp()
  const { isStaff, isAdmin } = usePermissions()

  const [audienceTab, setAudienceTab] = useState('all-messages')
  const [sportFilter, setSportFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')

  const [composeOpen, setComposeOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  const announcements = useCollection('announcements', { orderBy: 'published_at', ascending: false })
  const { create, update, remove, saving, error: actionError } = useDataActions('announcements')

  const sportOptions = useMemo(() => {
    const allowed = club?.sports ?? []
    const list = allowed.length ? SPORTS.filter((s) => allowed.includes(s.slug)) : SPORTS
    return list.map((s) => ({ value: s.slug, label: s.name }))
  }, [club])

  const parsed = useMemo(
    () =>
      announcements.data.map((a) => ({
        ...a,
        ...parseAnnouncementMeta(a),
      })),
    [announcements.data],
  )

  const visible = useMemo(() => {
    const filtered = parsed.filter((a) => {
      if (audienceTab !== 'all-messages' && a.audience !== audienceTab) return false
      if (sportFilter && a.sport !== sportFilter) return false
      if (priorityFilter && a.priority !== priorityFilter) return false
      return true
    })
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned))
  }, [parsed, audienceTab, sportFilter, priorityFilter])

  const counts = useMemo(
    () => Object.fromEntries(ANNOUNCEMENT_AUDIENCES.map((a) => [a, parsed.filter((x) => x.audience === a).length])),
    [parsed],
  )

  const openCreate = () => {
    const now = toLocalDateAndTime()
    setEditingItem(null)
    setForm({ ...EMPTY_FORM, publishDate: now.date, publishTime: now.time })
    setErrors({})
    setComposeOpen(true)
  }

  const openEdit = (item) => {
    const dt = toLocalDateAndTime(item.published_at)
    setEditingItem(item)
    setForm({
      title: item.title || '',
      body: item.cleanBody || '',
      audience: item.audience || 'all',
      sport: item.sport || '',
      priority: item.priority || 'normal',
      pinned: Boolean(item.pinned),
      publishDate: dt.date,
      publishTime: dt.time,
    })
    setErrors({})
    setComposeOpen(true)
  }

  const submit = async (e) => {
    e?.preventDefault()
    const nextErrors = {}
    if (!form.title.trim()) nextErrors.title = 'Add a title'
    if (!form.body.trim()) nextErrors.body = 'Write a message'
    if (!form.publishDate) nextErrors.publishDate = 'Select a publication date'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const publishedIso = new Date(`${form.publishDate}T${form.publishTime || '09:00'}:00`).toISOString()
    const formattedBody = formatBodyWithMeta(form.body, form.sport, form.priority)

    if (editingItem) {
      await update(editingItem.id, {
        title: form.title.trim(),
        body: formattedBody,
        audience: form.audience,
        pinned: form.pinned,
        published_at: publishedIso,
      })
    } else {
      await create({
        title: form.title.trim(),
        body: formattedBody,
        audience: form.audience,
        pinned: form.pinned,
        author_id: null,
        author_name: user?.full_name ?? 'Club Office',
        published_at: publishedIso,
      })
    }
    setComposeOpen(false)
  }

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {actionError.message}
        </div>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={audienceTab}
          onChange={setAudienceTab}
          items={[
            { value: 'all-messages', label: 'All', count: parsed.length },
            ...ANNOUNCEMENT_AUDIENCES.filter((a) => a !== 'all').map((a) => ({
              value: a,
              label: humanize(a),
              count: counts[a],
            })),
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by sport"
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            options={sportOptions}
            placeholder="All sports"
            className="w-36"
          />
          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            options={PRIORITIES.map((p) => ({ value: p, label: humanize(p) }))}
            placeholder="All priorities"
            className="w-36"
          />
          {isStaff && (
            <Button icon={Plus} size="sm" onClick={openCreate}>
              New announcement
            </Button>
          )}
        </div>
      </div>

      {announcements.loading ? (
        <LoadingState label="Loading announcements" />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements match this filter"
            description="Create a targeted announcement by audience, sport, and priority."
            action={
              isStaff && (
                <Button icon={Plus} onClick={openCreate}>
                  New announcement
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((a) => (
            <Card key={a.id} className={a.pinned ? 'border-accent/25' : undefined}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.pinned && (
                      <Badge tone="accent">
                        <Pin size={11} /> Pinned
                      </Badge>
                    )}
                    <Badge tone="neutral">{humanize(a.audience)}</Badge>
                    {a.sport && <Badge tone="info">{humanize(a.sport)}</Badge>}
                    {a.priority !== 'normal' && (
                      <Badge tone={PRIORITY_TONES[a.priority]}>{humanize(a.priority)} priority</Badge>
                    )}
                  </div>
                  <h3 className="mt-3 text-[15px] font-semibold text-fg">{a.title}</h3>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{a.cleanBody}</p>
                  <p className="mt-3 text-xs text-subtle">
                    {a.author_name} · {formatDateTime(a.published_at)} ({formatRelative(a.published_at)})
                  </p>
                </div>

                {isStaff && (
                  <Dropdown
                    trigger={<IconButton icon={MoreHorizontal} label="Announcement actions" size="sm" />}
                    items={[
                      { label: 'Edit announcement', icon: Pencil, onSelect: () => openEdit(a) },
                      {
                        label: a.pinned ? 'Unpin' : 'Pin to top',
                        icon: a.pinned ? PinOff : Pin,
                        onSelect: () => update(a.id, { pinned: !a.pinned }),
                      },
                      ...(isAdmin
                        ? [{ type: 'separator' }, { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(a.id) }]
                        : []),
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
        title={editingItem ? 'Edit announcement' : 'New announcement'}
        description="Target specific audiences, sports, priority levels, and publication dates."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              {editingItem ? 'Save changes' : 'Publish'}
            </Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Input
            label="Title"
            value={form.title}
            error={errors.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. Pitch inspection & weekend fixture update"
          />
          <Textarea
            label="Message"
            rows={4}
            value={form.body}
            error={errors.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Audience"
              value={form.audience}
              onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value }))}
              options={ANNOUNCEMENT_AUDIENCES.map((a) => ({ value: a, label: humanize(a) }))}
            />
            <Select
              label="Sport focus"
              value={form.sport}
              onChange={(e) => setForm((f) => ({ ...f, sport: e.target.value }))}
              options={sportOptions}
              placeholder="All sports"
            />
            <Select
              label="Priority level"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              options={PRIORITIES.map((p) => ({ value: p, label: humanize(p) }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Publication date"
              type="date"
              value={form.publishDate}
              error={errors.publishDate}
              onChange={(e) => setForm((f) => ({ ...f, publishDate: e.target.value }))}
            />
            <Input
              label="Publication time"
              type="time"
              value={form.publishTime}
              onChange={(e) => setForm((f) => ({ ...f, publishTime: e.target.value }))}
            />
            <Select
              label="Placement"
              value={form.pinned ? 'pinned' : 'normal'}
              onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.value === 'pinned' }))}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'pinned', label: 'Pinned to top' },
              ]}
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Megaphone, MoreHorizontal, Pin, PinOff, Plus, Trash2 } from 'lucide-react'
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
import { ANNOUNCEMENT_AUDIENCES } from '@/lib/contracts'
import { formatDateTime, formatRelative } from '@/lib/format'
import { humanize } from '@/lib/utils'

const EMPTY_FORM = { title: '', body: '', audience: 'all', pinned: false }

export default function Communication() {
  const { user, demoMode } = useApp()
  const { isStaff, isAdmin } = usePermissions()
  const [audience, setAudience] = useState('all-messages')
  const [composeOpen, setComposeOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  const { data, loading, error, refresh } = useCollection('announcements', { orderBy: 'published_at', ascending: false })
  const { create, update, remove, saving } = useDataActions('announcements')

  const visible = useMemo(() => {
    const rows = audience === 'all-messages' ? data : data.filter((a) => a.audience === audience)
    return [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned))
  }, [data, audience])

  const counts = useMemo(
    () => Object.fromEntries(ANNOUNCEMENT_AUDIENCES.map((a) => [a, data.filter((x) => x.audience === a).length])),
    [data],
  )

  const submit = async (e) => {
    e?.preventDefault()
    const nextErrors = {}
    if (!form.title.trim()) nextErrors.title = 'Add a title'
    if (!form.body.trim()) nextErrors.body = 'Write a message'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await create({
      ...form,
      title: form.title.trim(),
      body: form.body.trim(),
      author_id: demoMode ? null : user?.id,
      author_name: user?.full_name ?? 'Club Office',
      published_at: new Date().toISOString(),
    })
    setForm(EMPTY_FORM)
    setComposeOpen(false)
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Club communication"
        title="Announcements"
        description="Keep athletes, coaches and parents informed. Pinned messages stay at the top."
        actions={
          isStaff && (
            <Button icon={Plus} onClick={() => setComposeOpen(true)}>
              New announcement
            </Button>
          )
        }
      />

      <Tabs
        className="mb-6"
        value={audience}
        onChange={setAudience}
        items={[
          { value: 'all-messages', label: 'All', count: data.length },
          ...ANNOUNCEMENT_AUDIENCES.filter((a) => a !== 'all').map((a) => ({ value: a, label: humanize(a), count: counts[a] })),
        ]}
      />

      {error ? (
        <ErrorState error={error} onRetry={refresh} />
      ) : loading ? (
        <LoadingState label="Loading announcements" />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No announcements for this audience"
            description="Messages you publish will appear here."
            action={isStaff && <Button icon={Plus} onClick={() => setComposeOpen(true)}>New announcement</Button>}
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
                  </div>
                  <h3 className="mt-3 text-[15px] font-semibold text-fg">{a.title}</h3>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{a.body}</p>
                  <p className="mt-3 text-xs text-subtle" title={formatDateTime(a.published_at)}>
                    {a.author_name} · {formatRelative(a.published_at)}
                  </p>
                </div>
                {isStaff && (
                  <Dropdown
                    trigger={<IconButton icon={MoreHorizontal} label="Announcement actions" size="sm" />}
                    items={[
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
        title="New announcement"
        description="Published immediately to the selected audience."
        footer={
          <>
            <Button variant="secondary" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              Publish
            </Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Input
            label="Title"
            value={form.title}
            error={errors.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Pitch closed for maintenance"
          />
          <Textarea
            label="Message"
            rows={5}
            value={form.body}
            error={errors.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Audience"
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              options={ANNOUNCEMENT_AUDIENCES.map((a) => ({ value: a, label: humanize(a) }))}
            />
            <Select
              label="Placement"
              value={form.pinned ? 'pinned' : 'normal'}
              onChange={(e) => setForm({ ...form, pinned: e.target.value === 'pinned' })}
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

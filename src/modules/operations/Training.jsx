import { useMemo, useState } from 'react'
import { CalendarX, Plus } from 'lucide-react'
import { Badge, Button, Card, DataTable, ErrorState, PageHeader, Tabs } from '@/components/ui'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { formatTimeRange, formatWeekday } from '@/lib/format'

export default function Training() {
  const { isStaff } = usePermissions()
  const [view, setView] = useState('upcoming')
  const now = useMemo(() => new Date().toISOString(), [])

  const sessions = useCollection('training_sessions', {
    filters: view === 'upcoming' ? { start_time: { gte: now } } : { start_time: { lt: now } },
    orderBy: 'start_time',
    ascending: view === 'upcoming',
  })
  const { byId: coaches } = useLookup('coaches')
  const { byId: facilities } = useLookup('facilities')
  const attendance = useCollection('attendance')

  const attendanceBySession = useMemo(() => {
    const map = {}
    for (const a of attendance.data) {
      map[a.session_id] ||= { present: 0, total: 0 }
      map[a.session_id].total += 1
      if (a.status === 'present' || a.status === 'late') map[a.session_id].present += 1
    }
    return map
  }, [attendance.data])

  if (sessions.error) return <ErrorState error={sessions.error} onRetry={sessions.refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Sports operations"
        title="Training"
        description="Session schedule, coaches, venues and attendance for every squad."
        actions={isStaff && <Button icon={Plus}>New session</Button>}
      />
      <Tabs
        className="mb-6"
        value={view}
        onChange={setView}
        items={[
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'past', label: 'Past' },
        ]}
      />
      <Card padding="none">
        <DataTable
          loading={sessions.loading}
          rows={sessions.data}
          emptyIcon={CalendarX}
          emptyTitle="No sessions"
          columns={[
            { key: 'title', header: 'Session', render: (s) => <span className="font-medium">{s.title}</span> },
            {
              key: 'start_time',
              header: 'When',
              sortable: true,
              render: (s) => (
                <span className="whitespace-nowrap">
                  {formatWeekday(s.start_time)} <span className="text-muted">· {formatTimeRange(s.start_time, s.end_time)}</span>
                </span>
              ),
            },
            { key: 'coach_id', header: 'Coach', hideOnMobile: true, render: (s) => coaches[s.coach_id]?.full_name ?? '—' },
            { key: 'facility_id', header: 'Venue', hideOnMobile: true, render: (s) => facilities[s.facility_id]?.name ?? '—' },
            {
              key: 'attendance',
              header: view === 'upcoming' ? 'Capacity' : 'Attendance',
              align: 'right',
              render: (s) => {
                const a = attendanceBySession[s.id]
                return view === 'upcoming' || !a ? s.capacity : `${a.present}/${a.total}`
              },
            },
            { key: 'status', header: 'Status', align: 'right', render: (s) => <Badge status={s.status} /> },
          ]}
        />
      </Card>
    </div>
  )
}

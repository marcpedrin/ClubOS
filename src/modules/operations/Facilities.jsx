import { Building2, Plus, Users } from 'lucide-react'
import { Badge, Button, Card, DataTable, ErrorState, LoadingState, PageHeader, SectionHeader } from '@/components/ui'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { formatCurrency, formatTimeRange, formatWeekday } from '@/lib/format'
import { humanize } from '@/lib/utils'

export default function Facilities() {
  const { isStaff } = usePermissions()
  const { data: facilities, loading, error, refresh, byId } = useLookup('facilities', { orderBy: 'name' })
  const bookings = useCollection('bookings', { orderBy: 'start_time' })

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Sports operations"
        title="Facilities"
        description="Pitches, courts, pools and halls, with availability and bookings."
        actions={isStaff && <Button icon={Plus}>New booking</Button>}
      />

      {loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {facilities.map((f) => (
            <Card key={f.id}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-elevated text-muted">
                  <Building2 size={18} />
                </span>
                <Badge status={f.status} dot />
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-fg">{f.name}</h3>
              <p className="mt-0.5 text-xs text-muted">
                {humanize(f.type)}
                {f.sport && ` · ${humanize(f.sport)}`}
              </p>
              <div className="mt-4 flex items-center justify-between text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <Users size={13} /> {f.capacity}
                </span>
                <span className="tabular text-fg">{formatCurrency(f.hourly_rate)}/hr</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <SectionHeader title="Bookings" description="Private hire and non-training use" className="mt-10" />
      <Card padding="none">
        <DataTable
          loading={bookings.loading}
          rows={bookings.data}
          columns={[
            { key: 'title', header: 'Booking', render: (b) => <span className="font-medium">{b.title}</span> },
            { key: 'facility_id', header: 'Facility', render: (b) => byId[b.facility_id]?.name ?? '—' },
            {
              key: 'start_time',
              header: 'When',
              sortable: true,
              render: (b) => `${formatWeekday(b.start_time)} · ${formatTimeRange(b.start_time, b.end_time)}`,
            },
            { key: 'booked_by_name', header: 'Booked by', hideOnMobile: true },
            { key: 'status', header: 'Status', align: 'right', render: (b) => <Badge status={b.status} /> },
          ]}
        />
      </Card>
    </div>
  )
}

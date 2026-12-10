import { Plus, Trophy } from 'lucide-react'
import { Badge, Button, Card, DataTable, ErrorState, PageHeader } from '@/components/ui'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/utils'

export default function Competitions() {
  const { isStaff } = usePermissions()
  const { data, loading, error, refresh } = useCollection('events', { orderBy: 'start_time' })
  const { byId: teams } = useLookup('teams')

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Competitions"
        description="Fixtures, tournaments, meets and results."
        actions={isStaff && <Button icon={Plus}>New fixture</Button>}
      />
      <Card padding="none">
        <DataTable
          loading={loading}
          rows={data}
          emptyIcon={Trophy}
          emptyTitle="No competitions yet"
          columns={[
            {
              key: 'title',
              header: 'Event',
              render: (e) => (
                <span>
                  <span className="block font-medium">{e.title}</span>
                  <span className="block text-xs text-muted">{teams[e.team_id]?.name ?? 'Club-wide'}</span>
                </span>
              ),
            },
            { key: 'type', header: 'Type', hideOnMobile: true, render: (e) => humanize(e.type) },
            { key: 'start_time', header: 'When', sortable: true, render: (e) => formatDateTime(e.start_time) },
            { key: 'location', header: 'Venue', hideOnMobile: true },
            { key: 'result', header: 'Result', render: (e) => e.result ?? '—' },
            { key: 'status', header: 'Status', align: 'right', render: (e) => <Badge status={e.status} /> },
          ]}
        />
      </Card>
    </div>
  )
}

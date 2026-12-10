import { useMemo, useState } from 'react'
import { CalendarClock, Medal, Plus, Swords, Trophy } from 'lucide-react'
import { AvatarLabel, Badge, Button, Card, DataTable, ErrorState, PageHeader, StatCard, Tabs } from '@/components/ui'
import { useCollection, useLookup, usePermissions } from '@/hooks'
import { formatDate, formatDateTime } from '@/lib/format'
import { humanize } from '@/lib/utils'

/** "W 3–1" -> 'W', "D 1–1" -> 'D', "L 68–74" -> 'L', anything else (e.g. "3 medals") -> null */
const outcome = (result) => (/^[WDL]\s/.test(result ?? '') ? result[0] : null)

const OUTCOME_TONE = { W: 'success', D: 'neutral', L: 'danger' }

export default function Competitions() {
  const { isStaff } = usePermissions()
  const [tab, setTab] = useState('all')
  const { data, loading, error, refresh } = useCollection('events', { orderBy: 'start_time' })
  const achievements = useCollection('achievements', { orderBy: 'awarded_at', ascending: false })
  const { byId: teams } = useLookup('teams')
  const { byId: athletes } = useLookup('athletes')

  const stats = useMemo(() => {
    const completed = data.filter((e) => e.status === 'completed')
    const record = { W: 0, D: 0, L: 0 }
    for (const e of completed) {
      const o = outcome(e.result)
      if (o) record[o] += 1
    }
    return {
      upcoming: data.filter((e) => e.status === 'upcoming' || e.status === 'live').length,
      played: completed.length,
      record,
    }
  }, [data])

  const rows = useMemo(() => {
    if (tab === 'upcoming') return data.filter((e) => e.status === 'upcoming' || e.status === 'live')
    if (tab === 'results') return data.filter((e) => e.status === 'completed').slice().reverse()
    return data
  }, [data, tab])

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Competitions"
        description="Fixtures, tournaments, meets, results and the achievements that came from them."
        actions={isStaff && <Button icon={Plus}>New fixture</Button>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard glow label="Upcoming" value={stats.upcoming} icon={CalendarClock} hint="fixtures and events ahead" />
        <StatCard label="Played" value={stats.played} icon={Swords} hint="completed events" />
        <StatCard label="Record" value={`${stats.record.W}-${stats.record.D}-${stats.record.L}`} icon={Trophy} hint="won, drawn, lost" />
        <StatCard label="Achievements" value={achievements.data.length} icon={Medal} hint="medals and awards" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Tabs
            className="mb-4"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'all', label: 'All', count: data.length },
              { value: 'upcoming', label: 'Upcoming', count: stats.upcoming },
              { value: 'results', label: 'Results', count: stats.played },
            ]}
          />
          <Card padding="none">
            <DataTable
              loading={loading}
              rows={rows}
              emptyIcon={Trophy}
              emptyTitle="Nothing here yet"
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
                {
                  key: 'result',
                  header: 'Result',
                  render: (e) => (e.result ? <Badge tone={OUTCOME_TONE[outcome(e.result)] ?? 'neutral'}>{e.result}</Badge> : '—'),
                },
                { key: 'status', header: 'Status', align: 'right', render: (e) => <Badge status={e.status} /> },
              ]}
            />
          </Card>
        </div>

        <Card title="Recent achievements" description="Medals, awards and milestones">
          {achievements.data.length ? (
            <ul className="space-y-4">
              {achievements.data.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-start gap-3">
                  <AvatarLabel name={athletes[a.athlete_id]?.full_name ?? 'Athlete'} />
                  <div className="min-w-0 flex-1 text-right">
                    <p className="truncate text-sm font-medium text-fg">{a.title}</p>
                    <p className="text-xs text-muted">{formatDate(a.awarded_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No achievements recorded yet.</p>
          )}
        </Card>
      </div>
    </div>
  )
}

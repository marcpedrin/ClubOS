import { useEffect, useMemo, useState } from 'react'
import { ArrowRightLeft, User, Users } from 'lucide-react'
import { Card, EmptyState, PageHeader, Select, Tabs } from '@/components/ui'
import { useApp, useCollection, useLookup } from '@/hooks'
import { SPORTS } from '@/lib/contracts'
import AthleteAnalytics from './AthleteAnalytics'
import PeriodComparison from './PeriodComparison'
import SquadPerformance from './SquadPerformance'

export default function Performance() {
  const { club } = useApp()
  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const { byId: teams } = useLookup('teams')
  const [view, setView] = useState('athlete')
  const [sport, setSport] = useState('')
  const [athleteId, setAthleteId] = useState('')

  const sports = SPORTS.filter((s) => !club || club.sports.includes(s.slug))
  const candidates = useMemo(() => athletes.data.filter((a) => !sport || a.sport === sport), [athletes.data, sport])
  const needsAthlete = view === 'athlete'
  const selected = candidates.find((a) => a.id === athleteId) ?? null
  // the Athlete view always needs someone; Squad and Compare accept "whole squad" (empty)
  const athlete = needsAthlete ? (selected ?? candidates[0] ?? null) : selected

  // keep the selection valid when the sport filter or view changes
  useEffect(() => {
    if (needsAthlete && athlete && athlete.id !== athleteId) setAthleteId(athlete.id)
    if (!needsAthlete && athleteId && !selected) setAthleteId('')
  }, [needsAthlete, athlete, athleteId, selected])

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Performance"
        description="Track an athlete's results over time, see how a squad is trending, and compare any two periods."
      />

      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <Tabs
          value={view}
          onChange={setView}
          items={[
            { value: 'athlete', label: 'Athlete', icon: User },
            { value: 'squad', label: 'Squad', icon: Users },
            { value: 'compare', label: 'Compare periods', icon: ArrowRightLeft },
          ]}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:w-[34rem]">
          <Select aria-label="Sport" value={sport} onChange={(e) => setSport(e.target.value)} placeholder="All sports" options={sports.map((s) => ({ value: s.slug, label: s.name }))} />
          <Select
            aria-label="Athlete"
            value={needsAthlete ? (athlete?.id ?? '') : athleteId}
            onChange={(e) => setAthleteId(e.target.value)}
            placeholder={needsAthlete ? undefined : 'Whole squad'}
            options={candidates.map((a) => ({ value: a.id, label: a.full_name }))}
          />
        </div>
      </div>

      {view === 'athlete' &&
        (athlete ? (
          <AthleteAnalytics key={athlete.id} athlete={athlete} teamName={teams[athlete.team_id]?.name} />
        ) : (
          <Card>
            <EmptyState icon={User} title="No athletes for this sport" description="Pick another sport, or add athletes in People." />
          </Card>
        ))}
      {view === 'squad' && <SquadPerformance key={sport} sport={sport} />}
      {view === 'compare' && <PeriodComparison key={`${sport}-${athleteId}`} sport={sport} athlete={athlete} />}
    </div>
  )
}

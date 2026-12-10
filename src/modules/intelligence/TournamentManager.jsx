import { useEffect, useMemo, useState } from 'react'
import { Check, GitBranch, Plus, Shield, Trophy, Users } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Modal,
  Select,
} from '@/components/ui'
import { useApp, useDataActions, usePermissions } from '@/hooks'
import { SPORTS } from '@/lib/contracts'
import { formatDateTime } from '@/lib/format'
import { cn, humanize } from '@/lib/utils'
import {
  computeBracketStandings,
  generateSingleEliminationBracket,
  loadTournamentBracket,
  recordBracketMatchResult,
  saveTournamentBracket,
} from './bracketUtils'

const DEFAULT_GUEST_CLUBS = [
  'Hallam Town',
  'Kingsbridge Rovers',
  'Ashford United',
  'Brookside Athletic',
  'Westgate Wolves',
  'Elmstead Academy',
  'Clifton Shuttlers',
  'Harbour City',
  'Oakridge United',
  'Pennine Stars',
  'Valley Rangers',
  'Meridian Club',
  'Calder Valley',
  'Bramley Heath',
  'Southbank Strikers',
  'Yorkshire Rovers',
]

export default function TournamentManager({ events, teams, facilities, onOpenNewTournament }) {
  const { clubId } = useApp()
  const { isStaff } = usePermissions()
  const { update, saving } = useDataActions('events')

  const tournaments = useMemo(
    () => events.filter((e) => e.type === 'tournament'),
    [events],
  )

  const [selectedId, setSelectedId] = useState('')
  const [bracket, setBracket] = useState(null)

  // Registration modal
  const [regOpen, setRegOpen] = useState(false)
  const [selectedTeamIds, setSelectedTeamIds] = useState([])
  const [guestText, setGuestText] = useState('')
  const [regError, setRegError] = useState('')

  // Match result modal
  const [activeMatch, setActiveMatch] = useState(null)
  const [matchForm, setMatchForm] = useState({ scoreA: '', scoreB: '', winnerId: '' })
  const [matchError, setMatchError] = useState('')

  useEffect(() => {
    if (!tournaments.length) {
      setSelectedId('')
      return
    }
    if (!selectedId || !tournaments.some((t) => t.id === selectedId)) {
      setSelectedId(tournaments[0].id)
    }
  }, [tournaments, selectedId])

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedId) ?? null,
    [tournaments, selectedId],
  )

  // Load persisted bracket or seed an initial 4-8 team bracket on first view
  useEffect(() => {
    if (!selectedTournament || !clubId) {
      setBracket(null)
      return
    }
    const saved = loadTournamentBracket(clubId, selectedTournament.id)
    if (saved) {
      setBracket(saved)
      return
    }
    const sportTeams = teams.filter((t) => !selectedTournament.sport || t.sport === selectedTournament.sport)
    const initialTeams = sportTeams.map((t, i) => ({ id: t.id, name: t.name, seed: i + 1, teamId: t.id }))
    for (const guest of DEFAULT_GUEST_CLUBS) {
      if (initialTeams.length >= 8) break
      if (!initialTeams.some((t) => t.name === guest)) {
        initialTeams.push({ id: `guest-${initialTeams.length + 1}`, name: guest, seed: initialTeams.length + 1 })
      }
    }
    const generated = generateSingleEliminationBracket(initialTeams)
    setBracket(generated)
    saveTournamentBracket(clubId, selectedTournament.id, generated)
  }, [selectedTournament, clubId, teams])

  const teamsMap = useMemo(() => {
    if (!bracket) return {}
    return Object.fromEntries(bracket.teams.map((t) => [t.id, t]))
  }, [bracket])

  const standings = useMemo(() => computeBracketStandings(bracket), [bracket])

  const openRegistration = () => {
    if (!selectedTournament) return
    const sportTeams = teams.filter((t) => !selectedTournament.sport || t.sport === selectedTournament.sport)
    const currentClubIds = bracket
      ? bracket.teams.filter((t) => t.teamId).map((t) => t.teamId)
      : sportTeams.map((t) => t.id)
    const currentGuests = bracket
      ? bracket.teams.filter((t) => !t.teamId).map((t) => t.name)
      : DEFAULT_GUEST_CLUBS.slice(0, Math.max(0, 8 - sportTeams.length))

    setSelectedTeamIds(currentClubIds)
    setGuestText(currentGuests.join('\n'))
    setRegError('')
    setRegOpen(true)
  }

  const toggleClubTeam = (id) => {
    setSelectedTeamIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleGenerateBracket = async (e) => {
    e?.preventDefault()
    const pickedClubTeams = selectedTeamIds
      .map((id) => teams.find((t) => t.id === id))
      .filter(Boolean)
      .map((t) => ({ id: t.id, name: t.name, teamId: t.id }))

    const guestNames = guestText
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((name, idx, arr) => arr.indexOf(name) === idx)

    const combined = [
      ...pickedClubTeams,
      ...guestNames.map((name, i) => ({ id: `guest-${i + 1}`, name })),
    ]

    if (combined.length < 2) {
      setRegError('Register at least 2 teams to generate fixtures.')
      return
    }
    if (combined.length > 16) {
      setRegError('Single-elimination brackets support up to 16 teams. Remove extra entries.')
      return
    }

    const seeded = combined.map((t, idx) => ({ ...t, seed: idx + 1 }))
    const generated = generateSingleEliminationBracket(seeded)
    setBracket(generated)
    saveTournamentBracket(clubId, selectedTournament.id, generated)
    setRegOpen(false)
  }

  const openMatchModal = (match) => {
    if (!isStaff || match.status === 'bye' || !match.teamAId || !match.teamBId) return
    setActiveMatch(match)
    setMatchForm({
      scoreA: match.scoreA != null ? String(match.scoreA) : '',
      scoreB: match.scoreB != null ? String(match.scoreB) : '',
      winnerId: match.winnerId || match.teamAId,
    })
    setMatchError('')
  }

  const handleSaveMatchResult = async (e) => {
    e?.preventDefault()
    if (!activeMatch || !bracket) return
    const sa = matchForm.scoreA === '' ? null : Number(matchForm.scoreA)
    const sb = matchForm.scoreB === '' ? null : Number(matchForm.scoreB)
    if ((sa != null && Number.isNaN(sa)) || (sb != null && Number.isNaN(sb))) {
      setMatchError('Scores must be valid numbers.')
      return
    }
    let resolvedWinner = matchForm.winnerId
    if (sa != null && sb != null && sa !== sb) {
      resolvedWinner = sa > sb ? activeMatch.teamAId : activeMatch.teamBId
    }
    if (!resolvedWinner) {
      setMatchError('Select a winning team.')
      return
    }

    const updated = recordBracketMatchResult(bracket, activeMatch.id, {
      scoreA: sa,
      scoreB: sb,
      winnerId: resolvedWinner,
    })
    setBracket(updated)
    saveTournamentBracket(clubId, selectedTournament.id, updated)

    if (updated.championId) {
      const champName = updated.teams.find((t) => t.id === updated.championId)?.name
      if (champName) {
        await update(selectedTournament.id, {
          status: 'completed',
          result: `Champion: ${champName}`,
        })
      }
    } else if (selectedTournament.status === 'upcoming') {
      await update(selectedTournament.id, { status: 'live' })
    }
    setActiveMatch(null)
  }

  const facilityMap = useMemo(
    () => Object.fromEntries(facilities.map((f) => [f.id, f])),
    [facilities],
  )

  if (!tournaments.length) {
    return (
      <Card>
        <EmptyState
          icon={Trophy}
          title="No tournaments created yet"
          description="Create a tournament to register up to 16 teams, generate knockout fixtures, and track standings."
          action={
            isStaff && (
              <Button icon={Plus} onClick={onOpenNewTournament}>
                Create tournament
              </Button>
            )
          }
        />
      </Card>
    )
  }

  const champion = bracket?.championId ? teamsMap[bracket.championId] : null

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
            <Select
              aria-label="Select tournament"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              options={tournaments.map((t) => ({
                value: t.id,
                label: `${t.title}${t.sport ? ` (${humanize(t.sport)})` : ''}`,
              }))}
              className="sm:w-72"
            />
            {selectedTournament && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <Badge status={selectedTournament.status} />
                <span>{formatDateTime(selectedTournament.start_time)}</span>
                {selectedTournament.facility_id && (
                  <span>· {facilityMap[selectedTournament.facility_id]?.name}</span>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && (
              <Button variant="secondary" size="sm" icon={Users} onClick={openRegistration}>
                Register teams & generate bracket
              </Button>
            )}
            {isStaff && (
              <Button size="sm" icon={Plus} onClick={onOpenNewTournament}>
                New tournament
              </Button>
            )}
          </div>
        </div>

        {champion && (
          <div className="mt-4 flex items-center gap-3 rounded-[var(--radius-control)] border border-accent/30 bg-accent-soft px-4 py-3">
            <Trophy size={18} className="shrink-0 text-accent" />
            <p className="text-sm font-medium text-fg">
              Tournament Champion: <span className="text-accent">{champion.name}</span>
            </p>
          </div>
        )}
      </Card>

      {/* Knockout Bracket */}
      <Card
        title="Knockout bracket"
        description={
          bracket
            ? `Single-elimination draw · ${bracket.teams.length} registered teams (${bracket.size}-slot bracket)`
            : 'Register 2 to 16 teams to generate the knockout draw.'
        }
      >
        {!bracket ? (
          <EmptyState
            icon={GitBranch}
            title="Bracket not generated"
            description="Register teams to build fixtures and rounds."
          />
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-max gap-5">
              {bracket.rounds.map((round) => (
                <div key={round.name} className="w-60 shrink-0 space-y-3">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <span className="text-xs font-semibold tracking-wider text-muted uppercase">
                      {round.name}
                    </span>
                    <span className="text-xs text-subtle">{round.matches.length} ties</span>
                  </div>
                  <div className="space-y-3">
                    {round.matches.map((match) => {
                      const teamA = match.teamAId ? teamsMap[match.teamAId] : null
                      const teamB = match.teamBId ? teamsMap[match.teamBId] : null
                      const canScore = isStaff && match.status !== 'bye' && teamA && teamB
                      return (
                        <div
                          key={match.id}
                          className={cn(
                            'rounded-[var(--radius-control)] border bg-elevated p-3 transition-colors',
                            match.status === 'completed' ? 'border-line-strong' : 'border-line',
                          )}
                        >
                          <div className="mb-2 flex items-center justify-between text-[11px] text-subtle">
                            <span>{match.label}</span>
                            {match.status === 'bye' ? (
                              <Badge tone="neutral">Bye</Badge>
                            ) : match.status === 'completed' ? (
                              <Badge tone="success">Final</Badge>
                            ) : (
                              <Badge tone="info">Pending</Badge>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            {[
                              { team: teamA, score: match.scoreA, isWinner: match.winnerId && match.winnerId === match.teamAId },
                              { team: teamB, score: match.scoreB, isWinner: match.winnerId && match.winnerId === match.teamBId },
                            ].map((side, idx) => (
                              <div
                                key={idx}
                                className={cn(
                                  'flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs',
                                  side.isWinner
                                    ? 'border-accent/40 bg-accent-soft text-fg font-semibold'
                                    : 'border-line/70 bg-surface text-muted',
                                )}
                              >
                                <span className="truncate">
                                  {side.team ? (
                                    <>
                                      <span className="mr-1.5 text-subtle">#{side.team.seed}</span>
                                      {side.team.name}
                                    </>
                                  ) : match.status === 'bye' ? (
                                    <span className="italic text-subtle">BYE</span>
                                  ) : (
                                    <span className="text-subtle">TBD</span>
                                  )}
                                </span>
                                <span className="tabular ml-2 font-semibold text-fg">
                                  {side.score != null ? side.score : '—'}
                                </span>
                              </div>
                            ))}
                          </div>

                          {canScore && (
                            <div className="mt-2.5 flex justify-end">
                              <Button
                                size="sm"
                                variant={match.status === 'completed' ? 'ghost' : 'secondary'}
                                onClick={() => openMatchModal(match)}
                              >
                                {match.status === 'completed' ? 'Edit result' : 'Record result'}
                              </Button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Standings Table */}
      <Card
        title="Standings"
        description="Automatically updated as match results are recorded."
        padding="none"
      >
        <DataTable
          rows={standings}
          emptyIcon={Shield}
          emptyTitle="No teams registered"
          columns={[
            { key: 'rank', header: '#', width: '56px', render: (r) => <span className="font-semibold">{r.rank}</span> },
            {
              key: 'name',
              header: 'Team',
              render: (r) => (
                <span className="font-medium">
                  <span className="mr-2 text-xs text-subtle">#{r.seed}</span>
                  {r.name}
                </span>
              ),
            },
            {
              key: 'stage',
              header: 'Stage',
              render: (r) => (
                <Badge tone={r.stage === 'Champion' ? 'accent' : r.stage === 'Runner-up' ? 'success' : 'neutral'}>
                  {r.stage}
                </Badge>
              ),
            },
            { key: 'played', header: 'P', align: 'right' },
            { key: 'won', header: 'W', align: 'right' },
            { key: 'lost', header: 'L', align: 'right', hideOnMobile: true },
            { key: 'pointsFor', header: 'PF', align: 'right', hideOnMobile: true },
            { key: 'pointsAgainst', header: 'PA', align: 'right', hideOnMobile: true },
            {
              key: 'diff',
              header: 'Diff',
              align: 'right',
              render: (r) => (
                <span className={r.diff > 0 ? 'text-success' : r.diff < 0 ? 'text-danger' : 'text-muted'}>
                  {r.diff > 0 ? `+${r.diff}` : r.diff}
                </span>
              ),
            },
          ]}
        />
      </Card>

      {/* Team Registration Modal */}
      <Modal
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register teams (up to 16)"
        description={`Select club squads and add visiting opponents for ${selectedTournament?.title ?? 'tournament'}.`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGenerateBracket}>Generate bracket</Button>
          </>
        }
      >
        <form onSubmit={handleGenerateBracket} className="space-y-5">
          {regError && (
            <p className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
              {regError}
            </p>
          )}
          <div>
            <p className="mb-2 text-[13px] font-medium text-fg">Club squads</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {teams.map((t) => {
                const picked = selectedTeamIds.includes(t.id)
                return (
                  <Button
                    key={t.id}
                    variant={picked ? 'primary' : 'secondary'}
                    size="sm"
                    icon={picked ? Check : Plus}
                    className="justify-start"
                    onClick={() => toggleClubTeam(t.id)}
                  >
                    {t.name} ({SPORTS.find((s) => s.slug === t.sport)?.name ?? humanize(t.sport)})
                  </Button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-fg">Visiting / external teams (one per line)</p>
            <p className="mb-2 text-xs text-subtle">
              Total teams (club + visiting) must be between 2 and 16. Byes are placed automatically.
            </p>
            <GuestTeamsField value={guestText} onChange={setGuestText} />
          </div>
        </form>
      </Modal>

      {/* Match Result Modal */}
      <Modal
        open={Boolean(activeMatch)}
        onClose={() => setActiveMatch(null)}
        title="Record match result"
        description={activeMatch?.label}
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveMatch(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveMatchResult} loading={saving}>
              Save & advance winner
            </Button>
          </>
        }
      >
        {activeMatch && (
          <form onSubmit={handleSaveMatchResult} className="space-y-4">
            {matchError && (
              <p className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                {matchError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={teamsMap[activeMatch.teamAId]?.name ?? 'Team A'}
                type="number"
                value={matchForm.scoreA}
                onChange={(e) => setMatchForm((f) => ({ ...f, scoreA: e.target.value }))}
                placeholder="Score"
              />
              <Input
                label={teamsMap[activeMatch.teamBId]?.name ?? 'Team B'}
                type="number"
                value={matchForm.scoreB}
                onChange={(e) => setMatchForm((f) => ({ ...f, scoreB: e.target.value }))}
                placeholder="Score"
              />
            </div>
            <Select
              label="Advancing winner (used if scores tie or are blank)"
              value={matchForm.winnerId}
              onChange={(e) => setMatchForm((f) => ({ ...f, winnerId: e.target.value }))}
              options={[
                { value: activeMatch.teamAId, label: teamsMap[activeMatch.teamAId]?.name ?? 'Team A' },
                { value: activeMatch.teamBId, label: teamsMap[activeMatch.teamBId]?.name ?? 'Team B' },
              ]}
            />
          </form>
        )}
      </Modal>
    </div>
  )
}

function GuestTeamsField({ value, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value
          .split(/\n|,/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name, i) => (
            <Badge key={`${name}-${i}`} tone="neutral">
              {name}
            </Badge>
          ))}
      </div>
      <div className="flex gap-2">
        <GuestAdder
          onAdd={(name) => {
            const current = value
              .split(/\n|,/)
              .map((s) => s.trim())
              .filter(Boolean)
            if (!current.includes(name)) onChange([...current, name].join('\n'))
          }}
          onReset={() => onChange('')}
        />
      </div>
    </div>
  )
}

function GuestAdder({ onAdd, onReset }) {
  const [draft, setDraft] = useState('')
  return (
    <div className="flex w-full flex-col gap-2 sm:flex-row">
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Add external club name..."
        className="flex-1"
      />
      <Button
        variant="secondary"
        icon={Plus}
        onClick={() => {
          if (!draft.trim()) return
          onAdd(draft.trim())
          setDraft('')
        }}
      >
        Add team
      </Button>
      <Button variant="ghost" onClick={onReset}>
        Clear guests
      </Button>
    </div>
  )
}

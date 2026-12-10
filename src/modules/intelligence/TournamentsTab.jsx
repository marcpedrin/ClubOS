import { useEffect, useMemo, useState } from 'react'
import { GitBranch, MoreHorizontal, Plus, RotateCcw, Shuffle, Trash2, Trophy, UserPlus, Users } from 'lucide-react'
import { Badge, Button, Card, DataTable, Dropdown, EmptyState, ErrorState, IconButton, LoadingState, Modal, Tabs } from '@/components/ui'
import { useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { MAX_TEAMS, applyResult, champion, clearResult, computeStandings, generateBracket } from '@/lib/bracket'
import { formatCurrency, formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { BracketView } from './BracketView'
import { MatchResultModal, TeamEntryModal, TournamentModal } from './TournamentModals'

const STATUS_BADGE = { draft: { tone: 'neutral', label: 'Draft' }, in_progress: { tone: 'accent', label: 'In progress' }, completed: { tone: 'success', label: 'Completed' } }
const MATCH_FIELDS = ['entry_a_id', 'entry_b_id', 'score_a', 'score_b', 'winner_entry_id', 'status']
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k] ?? null]))

export default function TournamentsTab() {
  const { isStaff, isAdmin } = usePermissions()
  const tournaments = useCollection('tournaments', { orderBy: 'start_date', ascending: false })
  const entriesAll = useCollection('tournament_entries', { orderBy: 'seed' })
  const matchesAll = useCollection('tournament_matches')
  const transactions = useCollection('transactions', { filters: { category: 'tournament_registration' } })
  const achievements = useCollection('achievements')
  const athletes = useCollection('athletes')
  const { data: teams } = useLookup('teams')

  const tournamentActions = useDataActions('tournaments')
  const entryActions = useDataActions('tournament_entries')
  const matchActions = useDataActions('tournament_matches')
  const txActions = useDataActions('transactions')
  const awardActions = useDataActions('achievements')

  const [selectedId, setSelectedId] = useState(null)
  const [view, setView] = useState('bracket')
  const [createOpen, setCreateOpen] = useState(false)
  const [teamOpen, setTeamOpen] = useState(false)
  const [resultMatch, setResultMatch] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState('')
  const [banner, setBanner] = useState('')

  const selected = tournaments.data.find((t) => t.id === selectedId) ?? null
  // default to the first tournament only when nothing is chosen (a just-created one may not have loaded yet)
  useEffect(() => {
    if (!selectedId && tournaments.data.length) setSelectedId(tournaments.data[0].id)
  }, [selectedId, tournaments.data])

  const entries = useMemo(() => entriesAll.data.filter((e) => e.tournament_id === selectedId).sort((a, b) => a.seed - b.seed), [entriesAll.data, selectedId])
  const matches = useMemo(() => matchesAll.data.filter((m) => m.tournament_id === selectedId), [matchesAll.data, selectedId])
  const entriesById = useMemo(() => Object.fromEntries(entries.map((e) => [e.id, e])), [entries])
  const standings = useMemo(() => computeStandings(entries, matches), [entries, matches])
  const champ = champion(matches)
  const nameOf = (id) => entriesById[id]?.name ?? 'To be decided'
  const hasResults = matches.some((m) => m.status === 'completed')

  const feeStatusFor = (entry) => {
    if (!isAdmin || !selected || !(selected.entry_fee > 0)) return null
    const tx = transactions.data.find((t) => t.description === `Entry fee, ${selected.name} (${entry.name})`)
    return tx ? tx.status : 'not recorded'
  }

  const guard = async (label, fn) => {
    setBusy(label)
    setBanner('')
    try {
      await fn()
    } catch (err) {
      setBanner(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy('')
    }
  }

  // ---------------------------------------------------------------- actions
  const createTournament = async (values) => {
    const row = await tournamentActions.create({ ...values, format: 'single_elimination', status: 'draft', end_date: values.start_date, currency: 'GBP' })
    setSelectedId(row.id)
    setView('teams')
  }

  const addTeam = async ({ team_id, name, feeStatus }) => {
    if (entries.length >= Math.min(selected.max_teams, MAX_TEAMS)) throw new Error(`This tournament is full (${selected.max_teams} teams).`)
    const seed = (entries.reduce((m, e) => Math.max(m, e.seed), 0) || 0) + 1
    if (seed > MAX_TEAMS) throw new Error('A knockout has at most 16 teams.')
    await entryActions.create({ tournament_id: selected.id, team_id, name, seed })
    if (feeStatus && selected.entry_fee > 0) {
      await txActions.create({
        athlete_id: null, membership_id: null, type: 'income', category: 'tournament_registration',
        description: `Entry fee, ${selected.name} (${name})`, amount: selected.entry_fee, currency: selected.currency ?? 'GBP',
        status: feeStatus, occurred_at: new Date().toISOString(),
      })
    }
  }

  const generate = () =>
    guard('generate', async () => {
      if (entries.length < 2) throw new Error('Register at least 2 teams first.')
      const bracket = generateBracket(entries.map((e) => ({ id: e.id, seed: e.seed })))
      for (const m of bracket) await matchActions.create({ tournament_id: selected.id, ...pick(m, ['round', 'position', ...MATCH_FIELDS]), scheduled_at: null })
      await tournamentActions.update(selected.id, { status: 'in_progress' })
      setView('bracket')
    })

  const resetDraw = () =>
    guard('reset', async () => {
      for (const m of matches) await matchActions.remove(m.id)
      await tournamentActions.update(selected.id, { status: 'draft' })
      setView('teams')
    })

  /** Persist the matches a result change touched, then complete or reopen the tournament as needed. */
  const persist = async (outcome) => {
    for (const m of outcome.changed) await matchActions.update(m.id, pick(m, MATCH_FIELDS))
    const winnerId = champion(outcome.matches)
    if (winnerId && selected.status !== 'completed') {
      await tournamentActions.update(selected.id, { status: 'completed', end_date: new Date().toISOString().slice(0, 10) })
      await grantAwards(outcome.matches, winnerId)
    } else if (!winnerId && selected.status === 'completed') {
      await tournamentActions.update(selected.id, { status: 'in_progress' })
    }
  }

  /** Winner and runner-up teams: a medal for each athlete on the club team (skips ones already awarded). */
  const grantAwards = async (finalMatches, winnerId) => {
    const rounds = Math.max(...finalMatches.map((m) => m.round))
    const final = finalMatches.find((m) => m.round === rounds && m.position === 0)
    const runnerId = final.entry_a_id === winnerId ? final.entry_b_id : final.entry_a_id
    for (const [entryId, title, description] of [
      [winnerId, `Winner, ${selected.name}`, `Won the final ${Math.max(final.score_a, final.score_b)}-${Math.min(final.score_a, final.score_b)}.`],
      [runnerId, `Runner-up, ${selected.name}`, 'Reached the final.'],
    ]) {
      const entry = entriesById[entryId]
      if (!entry?.team_id) continue
      for (const athlete of athletes.data.filter((a) => a.team_id === entry.team_id)) {
        if (achievements.data.some((a) => a.athlete_id === athlete.id && a.title === title)) continue
        await awardActions.create({ athlete_id: athlete.id, event_id: null, title, description, category: 'medal', awarded_at: new Date().toISOString() })
      }
    }
  }

  const saveResult = async (a, b) => {
    const outcome = applyResult(matches, resultMatch.round, resultMatch.position, a, b)
    await persist(outcome)
  }
  const clearMatch = async () => {
    const outcome = clearResult(matches, resultMatch.round, resultMatch.position)
    await persist(outcome)
  }

  const removeEntry = (entry) => guard('remove', () => entryActions.remove(entry.id))
  const deleteTournament = () =>
    guard('delete', async () => {
      await tournamentActions.remove(selected.id)
      setSelectedId(null)
      setConfirmDelete(false)
    })

  const error = tournaments.error || entriesAll.error || matchesAll.error
  if (error) return <ErrorState error={error} onRetry={() => [tournaments, entriesAll, matchesAll].forEach((r) => r.refresh())} />
  if (tournaments.loading || entriesAll.loading || matchesAll.loading) return <LoadingState label="Loading tournaments" />

  const championName = (t) => {
    const m = matchesAll.data.filter((x) => x.tournament_id === t.id)
    const id = champion(m)
    return id ? entriesAll.data.find((e) => e.id === id)?.name : null
  }

  const takenTeamIds = new Set(entries.map((e) => e.team_id).filter(Boolean))
  const takenNames = new Set(entries.map((e) => e.name.toLowerCase()))
  const badge = selected ? STATUS_BADGE[selected.status] : null

  return (
    <div className="space-y-6">
      {banner && <div className="rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs text-danger">{banner}</div>}

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted">
          {tournaments.data.length} {tournaments.data.length === 1 ? 'tournament' : 'tournaments'}. Single-elimination knockouts for 2 to 16 teams.
        </p>
        {isStaff && (
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            New tournament
          </Button>
        )}
      </div>

      {!tournaments.data.length ? (
        <Card>
          <EmptyState icon={GitBranch} title="No tournaments yet" description="Create a tournament, register teams, then generate the bracket." action={isStaff && <Button icon={Plus} onClick={() => setCreateOpen(true)}>New tournament</Button>} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tournaments.data.map((t) => {
              const b = STATUS_BADGE[t.status]
              const count = entriesAll.data.filter((e) => e.tournament_id === t.id).length
              const winner = t.status === 'completed' ? championName(t) : null
              const active = t.id === selectedId
              return (
                <Card
                  key={t.id}
                  glow={active}
                  className={active ? '' : 'cursor-pointer transition-colors hover:border-line-strong'}
                  onClick={() => {
                    setSelectedId(t.id)
                    setView(matchesAll.data.some((m) => m.tournament_id === t.id) ? 'bracket' : 'teams')
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedId(t.id)}
                  aria-pressed={active}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-semibold text-fg">{t.name}</h3>
                    <Badge tone={b.tone}>{b.label}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {humanize(t.sport)} · {formatDate(t.start_date)}
                  </p>
                  <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                    <Users size={13} /> {count} of {t.max_teams} teams
                    {t.entry_fee > 0 && <span> · {formatCurrency(t.entry_fee)} entry</span>}
                  </p>
                  {winner && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-accent">
                      <Trophy size={13} /> Champion: {winner}
                    </p>
                  )}
                </Card>
              )
            })}
          </div>

          {selected && (
            <Card
              title={selected.name}
              description={`${humanize(selected.sport)} · ${formatDate(selected.start_date)} · ${entries.length} ${entries.length === 1 ? 'team' : 'teams'}${selected.entry_fee > 0 ? ` · ${formatCurrency(selected.entry_fee)} entry` : ''}`}
              actions={
                <>
                  {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
                  {isStaff && selected.status === 'draft' && (
                    <>
                      <Button variant="secondary" size="sm" icon={UserPlus} onClick={() => setTeamOpen(true)} disabled={entries.length >= selected.max_teams}>
                        Add team
                      </Button>
                      <Button size="sm" icon={GitBranch} onClick={generate} loading={busy === 'generate'} disabled={entries.length < 2}>
                        Generate bracket
                      </Button>
                    </>
                  )}
                  {isStaff && selected.status !== 'draft' && !hasResults && (
                    <Button variant="secondary" size="sm" icon={RotateCcw} onClick={resetDraw} loading={busy === 'reset'}>
                      Reset draw
                    </Button>
                  )}
                  {isAdmin && (
                    <Dropdown
                      trigger={<IconButton icon={MoreHorizontal} label="Tournament actions" size="sm" />}
                      items={[{ label: 'Delete tournament', icon: Trash2, danger: true, onSelect: () => setConfirmDelete(true) }]}
                    />
                  )}
                </>
              }
            >
              {champ && (
                <div className="mb-5 flex items-center gap-3 rounded-[var(--radius-control)] border border-brand-line/40 bg-brand-soft px-4 py-3">
                  <Trophy size={20} className="text-accent" />
                  <div>
                    <p className="text-xs text-muted">Champion</p>
                    <p className="text-sm font-semibold text-fg">{nameOf(champ)}</p>
                  </div>
                </div>
              )}

              <Tabs
                className="mb-5"
                value={view}
                onChange={setView}
                items={[
                  { value: 'bracket', label: 'Bracket', icon: GitBranch },
                  { value: 'standings', label: 'Standings', icon: Trophy },
                  { value: 'teams', label: 'Teams', icon: Users, count: entries.length },
                ]}
              />

              {view === 'bracket' &&
                (matches.length ? (
                  <>
                    <BracketView matches={matches} entriesById={entriesById} canEnterResults={isStaff} onSelect={setResultMatch} />
                    {isStaff && <p className="mt-3 text-xs text-subtle">Click a ready match to enter its result. The winner moves on automatically.</p>}
                  </>
                ) : (
                  <EmptyState
                    icon={Shuffle}
                    title="No bracket yet"
                    description={entries.length >= 2 ? `${entries.length} teams are registered. Generate the bracket to draw the knockout.` : 'Register at least 2 teams, then generate the bracket.'}
                    action={isStaff && selected.status === 'draft' && <Button icon={GitBranch} onClick={generate} loading={busy === 'generate'} disabled={entries.length < 2}>Generate bracket</Button>}
                  />
                ))}

              {view === 'standings' &&
                (matches.length ? (
                  <DataTable
                    rows={standings.map((s) => ({ ...s, id: s.entry.id }))}
                    columns={[
                      { key: 'rank', header: '#', width: '48px' },
                      { key: 'team', header: 'Team', render: (s) => <span className="font-medium">{s.entry.name}</span> },
                      { key: 'finish', header: 'Result', render: (s) => <Badge tone={s.finish === 'Champion' ? 'success' : s.finish === 'Runner-up' ? 'accent' : s.active ? 'info' : 'neutral'}>{s.finish}</Badge> },
                      { key: 'played', header: 'P', align: 'right' },
                      { key: 'won', header: 'W', align: 'right' },
                      { key: 'lost', header: 'L', align: 'right' },
                      { key: 'pointsFor', header: 'For', align: 'right', hideOnMobile: true },
                      { key: 'pointsAgainst', header: 'Against', align: 'right', hideOnMobile: true },
                      { key: 'diff', header: '+/-', align: 'right', render: (s) => <span className={s.diff > 0 ? 'text-success' : s.diff < 0 ? 'text-danger' : ''}>{s.diff > 0 ? `+${s.diff}` : s.diff}</span> },
                    ]}
                  />
                ) : (
                  <EmptyState icon={Trophy} title="Standings appear once the bracket is drawn" description="Results update the standings as soon as they are saved." />
                ))}

              {view === 'teams' && (
                <DataTable
                  rows={entries}
                  emptyIcon={Users}
                  emptyTitle="No teams registered"
                  emptyDescription={isStaff ? 'Use Add team to register club teams or guest teams.' : undefined}
                  columns={[
                    { key: 'seed', header: 'Seed', width: '64px' },
                    { key: 'name', header: 'Team', render: (e) => <span className="font-medium">{e.name}</span> },
                    { key: 'kind', header: 'Type', hideOnMobile: true, render: (e) => (e.team_id ? 'Club team' : 'Guest team') },
                    ...(isAdmin && selected.entry_fee > 0
                      ? [{ key: 'fee', header: 'Entry fee', hideOnMobile: true, render: (e) => { const s = feeStatusFor(e); return s === 'not recorded' ? <span className="text-subtle">Not recorded</span> : <Badge status={s} /> } }]
                      : []),
                    ...(isStaff && selected.status === 'draft'
                      ? [{ key: 'actions', header: '', align: 'right', render: (e) => <IconButton icon={Trash2} label={`Remove ${e.name}`} size="sm" onClick={() => removeEntry(e)} /> }]
                      : []),
                  ]}
                />
              )}
            </Card>
          )}
        </>
      )}

      <TournamentModal open={createOpen} onClose={() => setCreateOpen(false)} onSave={createTournament} />
      <TeamEntryModal
        open={teamOpen}
        onClose={() => setTeamOpen(false)}
        tournament={selected}
        clubTeams={teams.filter((t) => !selected || t.sport === selected.sport)}
        takenTeamIds={takenTeamIds}
        takenNames={takenNames}
        isAdmin={isAdmin}
        onSave={addTeam}
      />
      <MatchResultModal
        open={Boolean(resultMatch)}
        onClose={() => setResultMatch(null)}
        match={resultMatch}
        nameOf={nameOf}
        onSave={saveResult}
        onClear={clearMatch}
        canClear={resultMatch?.status === 'completed'}
      />
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this tournament?"
        description="Its teams and bracket are deleted too. Awards already given stay in the trophy cabinet."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={deleteTournament} loading={busy === 'delete'}>Delete tournament</Button>
          </>
        }
      >
        <p className="text-sm text-muted">{selected?.name}</p>
      </Modal>
    </div>
  )
}

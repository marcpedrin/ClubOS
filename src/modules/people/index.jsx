/**
 * PEOPLE & MEMBERSHIP MODULE — OWNED BY DEVELOPER 2.
 * Section: people (athlete directory, athlete profiles, coaches, teams, memberships, Digital Sports ID).
 *
 * Contract: default export, receives { clubId, role, demoMode, activeSection }.
 * Data:     useCollection / useLookup / useDataActions from '@/hooks' (never import supabase directly).
 * UI:       '@/components/ui' and '@/components/charts' only. No custom colours, no own sidebar.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  CreditCard,
  IdCard,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  AvatarLabel,
  Badge,
  Button,
  Card,
  DataTable,
  Dropdown,
  ErrorState,
  IconButton,
  Input,
  PageHeader,
  Select,
  StatCard,
  Tabs,
} from '@/components/ui'
import { useApp, useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { MEMBERSHIP_STATUSES } from '@/lib/contracts'
import { formatPercent } from '@/lib/format'
import { humanize } from '@/lib/utils'
import AthleteModal from './AthleteModal'
import AthleteProfileModal from './AthleteProfileModal'
import { CoachModal, CoachProfileModal } from './CoachModal'
import CoachesTab from './CoachesTab'
import MembershipModal from './MembershipModal'
import MembershipsTab from './MembershipsTab'
import TeamModal from './TeamModal'
import TeamsTab from './TeamsTab'
import {
  addMonthsToDateString,
  computeAttendanceByAthlete,
  daysUntilDate,
  formatPassCode,
  getClubSports,
  indexLatestMembershipByAthlete,
  indexLatestMembershipTransactions,
  todayDateString,
} from './peopleUtils'

export default function PeopleModule({ clubId: propClubId }) {
  const { club, clubId: ctxClubId, user } = useApp()
  const activeClubId = propClubId || ctxClubId
  const { isAdmin, isStaff } = usePermissions()

  const [tab, setTab] = useState('athletes')
  const [query, setQuery] = useState('')
  const [sportFilter, setSportFilter] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [actionError, setActionError] = useState('')

  // Modal states
  const [profileAthleteId, setProfileAthleteId] = useState(null)
  const [athleteModalState, setAthleteModalState] = useState({ open: false, athlete: null })
  const [coachModalState, setCoachModalState] = useState({ open: false, coach: null })
  const [profileCoachId, setProfileCoachId] = useState(null)
  const [teamModalState, setTeamModalState] = useState({ open: false, team: null })
  const [membershipModalState, setMembershipModalState] = useState({
    open: false,
    membership: null,
    athleteId: '',
  })

  useEffect(() => {
    setProfileAthleteId(null)
    setProfileCoachId(null)
    setSportFilter('')
    setTeamFilter('')
    setStatusFilter('')
    setQuery('')
    setActionError('')
  }, [activeClubId])

  // Data queries (club-scoped automatically via hooks)
  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const coaches = useCollection('coaches', { orderBy: 'full_name' })
  const { byId: teamsById, data: teamRows, loading: teamsLoading } = useLookup('teams')
  const { byId: coachesById } = useLookup('coaches')
  const attendance = useCollection('attendance')
  const memberships = useCollection('memberships', { orderBy: 'end_date', ascending: true })
  const transactions = useCollection('transactions', {
    filters: { category: 'membership' },
    orderBy: 'occurred_at',
    ascending: false,
  })
  const sessions = useCollection('training_sessions', { orderBy: 'start_time', ascending: false })
  // sensitive contact details and coach notes: staff, or the athlete themselves, under row-level security
  const contacts = useCollection('athlete_contacts')
  const notes = useCollection('athlete_notes', { orderBy: 'created_at', ascending: false })

  // Mutations
  const athleteActions = useDataActions('athletes')
  const coachActions = useDataActions('coaches')
  const teamActions = useDataActions('teams')
  const membershipActions = useDataActions('memberships')
  const transactionActions = useDataActions('transactions')
  const contactActions = useDataActions('athlete_contacts')
  const noteActions = useDataActions('athlete_notes')

  const clubSports = useMemo(() => getClubSports(club), [club])

  const athletesById = useMemo(
    () => Object.fromEntries(athletes.data.map((a) => [a.id, a])),
    [athletes.data],
  )
  const attendanceByAthlete = useMemo(
    () => computeAttendanceByAthlete(attendance.data),
    [attendance.data],
  )
  const membershipByAthlete = useMemo(
    () => indexLatestMembershipByAthlete(memberships.data),
    [memberships.data],
  )
  const { byMembership: txByMembership, byAthlete: txByAthlete } = useMemo(
    () => indexLatestMembershipTransactions(transactions.data),
    [transactions.data],
  )

  // Filtered teams for dropdown when sportFilter is selected
  const filterTeamOptions = useMemo(() => {
    const list = sportFilter ? teamRows.filter((t) => t.sport === sportFilter) : teamRows
    return list.map((t) => ({ value: t.id, label: t.name }))
  }, [teamRows, sportFilter])

  const filteredAthletes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return athletes.data.filter((a) => {
      if (sportFilter && a.sport !== sportFilter) return false
      if (teamFilter && a.team_id !== teamFilter) return false
      if (statusFilter && a.membership_status !== statusFilter) return false
      if (!q) return true
      const membership = membershipByAthlete[a.id]
      const athCode = formatPassCode('ATH', a.id).toLowerCase()
      const memCode = membership ? formatPassCode('MEM', membership.id).toLowerCase() : ''
      const teamName = teamsById[a.team_id]?.name?.toLowerCase() || ''
      return (
        a.full_name?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        teamName.includes(q) ||
        athCode.includes(q) ||
        memCode.includes(q)
      )
    })
  }, [athletes.data, query, sportFilter, teamFilter, statusFilter, membershipByAthlete, teamsById])

  // KPI summary values
  const kpis = useMemo(() => {
    const totalAthletes = athletes.data.length
    const activeAthletes = athletes.data.filter((a) => a.membership_status === 'active').length
    const rates = athletes.data.map((a) => attendanceByAthlete[a.id]?.rate).filter((r) => r != null)
    const avgAttendance = rates.length ? rates.reduce((sum, r) => sum + r, 0) / rates.length : null
    const expiringSoon = memberships.data.filter((m) => {
      const days = daysUntilDate(m.end_date)
      return m.status === 'active' && days != null && days >= 0 && days <= 30
    }).length

    return {
      totalAthletes,
      activeAthletes,
      avgAttendance,
      coachesCount: coaches.data.length,
      teamsCount: teamRows.length,
      expiringSoon,
    }
  }, [athletes.data, attendanceByAthlete, coaches.data.length, teamRows.length, memberships.data])

  const profileAthlete = profileAthleteId ? athletesById[profileAthleteId] : null
  const profileCoach = profileCoachId ? coachesById[profileCoachId] : null
  const hasActiveFilters = Boolean(query || sportFilter || teamFilter || statusFilter)

  // Handlers
  const contactByAthlete = useMemo(() => Object.fromEntries(contacts.data.map((c) => [c.athlete_id, c])), [contacts.data])

  /** Everything the profile and forms need beyond the athlete row: position, contact details and notes. */
  const athleteMetaFor = (athlete) => {
    if (!athlete) return {}
    const contact = contactByAthlete[athlete.id]
    return {
      phone: contact?.phone ?? '',
      emergency_contact: contact?.emergency_contact ?? '',
      position: athlete.position ?? '',
      coach_feedback: notes.data
        .filter((n) => n.athlete_id === athlete.id)
        .map((n) => ({ id: n.id, text: n.body, at: n.created_at, source: n.author_name ? `Coach feedback, ${n.author_name}` : 'Coach feedback' })),
    }
  }

  const handleSaveAthlete = async (payload, meta) => {
    setActionError('')
    const row = { ...payload, position: meta.position || null }
    const saved = athleteModalState.athlete?.id
      ? await athleteActions.update(athleteModalState.athlete.id, row)
      : await athleteActions.create(row)
    if (saved?.id && isStaff) {
      const details = { phone: meta.phone || null, emergency_contact: meta.emergency_contact || null }
      const existing = contactByAthlete[saved.id]
      if (existing) await contactActions.update(existing.id, details)
      else if (details.phone || details.emergency_contact) await contactActions.create({ athlete_id: saved.id, ...details })
    }
  }

  const handleDeleteAthlete = async (id) => {
    setActionError('')
    await athleteActions.remove(id)
    if (profileAthleteId === id) setProfileAthleteId(null)
  }

  const handleAddFeedback = async (athleteId, text) => {
    setActionError('')
    try {
      await noteActions.create({ athlete_id: athleteId, author_name: user?.full_name ?? null, body: text })
    } catch (err) {
      setActionError(err?.message || 'Could not save the note.')
    }
  }

  const handleSaveCoach = async (payload, meta) => {
    setActionError('')
    const row = { ...payload, phone: meta.phone || null, experience: meta.experience || null }
    if (coachModalState.coach?.id) await coachActions.update(coachModalState.coach.id, row)
    else await coachActions.create(row)
  }

  const handleDeleteCoach = async (id) => {
    setActionError('')
    await coachActions.remove(id)
    if (profileCoachId === id) setProfileCoachId(null)
  }

  const handleSaveTeam = async (payload) => {
    setActionError('')
    if (teamModalState.team?.id) {
      await teamActions.update(teamModalState.team.id, payload)
    } else {
      await teamActions.create(payload)
    }
  }

  const handleDeleteTeam = async (id) => {
    setActionError('')
    await teamActions.remove(id)
  }

  const handleSaveMembership = async (payload, paymentStatus) => {
    setActionError('')
    const existing = membershipModalState.membership
    const saved = existing?.id
      ? await membershipActions.update(existing.id, payload)
      : await membershipActions.create(payload)

    // Sync athlete membership_status with the membership
    if (payload.athlete_id && payload.status) {
      await athleteActions.update(payload.athlete_id, { membership_status: payload.status })
    }

    // Record or update simulated membership transaction for payment tracking
    if (saved?.id) {
      const athlete = athletesById[payload.athlete_id]
      const existingTx = txByMembership[saved.id]
      const txPayload = {
        athlete_id: payload.athlete_id,
        membership_id: saved.id,
        type: 'income',
        category: 'membership',
        description: `${payload.plan}, ${athlete?.full_name || 'Athlete'}`,
        amount: payload.price,
        currency: payload.currency || 'GBP',
        status: paymentStatus || (payload.status === 'active' ? 'paid' : 'pending'),
        occurred_at: new Date().toISOString(),
      }
      if (existingTx?.id) {
        await transactionActions.update(existingTx.id, {
          status: txPayload.status,
          amount: txPayload.amount,
          description: txPayload.description,
        })
      } else {
        await transactionActions.create(txPayload)
      }
    }
  }

  const handleDeleteMembership = async (id) => {
    setActionError('')
    await membershipActions.remove(id)
  }

  const handleRenewMembership = async (membership, months = 1) => {
    setActionError('')
    try {
      const today = todayDateString()
      const baseDate = membership.end_date && membership.end_date > today ? membership.end_date : today
      const nextEndDate = addMonthsToDateString(baseDate, months)
      await membershipActions.update(membership.id, {
        status: 'active',
        end_date: nextEndDate,
      })
      if (membership.athlete_id) {
        await athleteActions.update(membership.athlete_id, { membership_status: 'active' })
      }
      const athlete = athletesById[membership.athlete_id]
      await transactionActions.create({
        athlete_id: membership.athlete_id,
        membership_id: membership.id,
        type: 'income',
        category: 'membership',
        description: `Renewal · ${membership.plan}, ${athlete?.full_name || 'Athlete'}`,
        amount: Number(membership.price) || 0,
        currency: membership.currency || 'GBP',
        status: 'paid',
        occurred_at: new Date().toISOString(),
      })
    } catch (err) {
      setActionError(err?.message || 'Unable to renew membership.')
    }
  }

  const handleSimulatePayment = async (membership, existingTx) => {
    setActionError('')
    try {
      if (existingTx?.id) {
        await transactionActions.update(existingTx.id, {
          status: 'paid',
          occurred_at: new Date().toISOString(),
        })
      } else {
        const athlete = athletesById[membership.athlete_id]
        await transactionActions.create({
          athlete_id: membership.athlete_id,
          membership_id: membership.id,
          type: 'income',
          category: 'membership',
          description: `${membership.plan}, ${athlete?.full_name || 'Athlete'}`,
          amount: Number(membership.price) || 0,
          currency: membership.currency || 'GBP',
          status: 'paid',
          occurred_at: new Date().toISOString(),
        })
      }
      if (membership.status !== 'active') {
        await membershipActions.update(membership.id, { status: 'active' })
      }
      if (membership.athlete_id) {
        await athleteActions.update(membership.athlete_id, { membership_status: 'active' })
      }
    } catch (err) {
      setActionError(err?.message || 'Unable to record simulated payment.')
    }
  }

  if (athletes.error) return <ErrorState error={athletes.error} onRetry={athletes.refresh} />

  const headerActions = (
    <>
      {tab === 'athletes' && isStaff && (
        <Button icon={UserPlus} onClick={() => setAthleteModalState({ open: true, athlete: null })}>
          Add athlete
        </Button>
      )}
      {tab === 'coaches' && isAdmin && (
        <Button icon={UserPlus} onClick={() => setCoachModalState({ open: true, coach: null })}>
          Add coach
        </Button>
      )}
      {tab === 'teams' && isAdmin && (
        <Button icon={Plus} onClick={() => setTeamModalState({ open: true, team: null })}>
          Add team
        </Button>
      )}
      {tab === 'memberships' && isAdmin && (
        <Button
          icon={CreditCard}
          onClick={() =>
            setMembershipModalState({
              open: true,
              membership: null,
              athleteId: athletes.data[0]?.id || '',
            })
          }
        >
          New membership
        </Button>
      )}
    </>
  )

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="People and membership"
        title="People"
        description="Athletes, coaches, squads and memberships across every configured sport."
        actions={headerActions}
      />

      {/* KPI overview */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Athletes"
          value={kpis.totalAthletes}
          icon={Users}
          hint={`${kpis.activeAthletes} active`}
        />
        <StatCard
          label="Attendance rate"
          value={kpis.avgAttendance != null ? formatPercent(kpis.avgAttendance) : '—'}
          icon={Activity}
          hint="across active records"
        />
        <StatCard
          label="Coaches"
          value={kpis.coachesCount}
          icon={UserCheck}
          hint={`across ${clubSports.length} sports`}
        />
        <StatCard
          label={isAdmin ? 'Expiring soon' : 'Teams & squads'}
          value={isAdmin ? kpis.expiringSoon : kpis.teamsCount}
          icon={isAdmin ? CreditCard : Shield}
          hint={isAdmin ? 'memberships within 30d' : `${clubSports.length} sports`}
        />
      </div>

      {actionError && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
          <span>{actionError}</span>
          <IconButton icon={X} label="Dismiss error" size="sm" onClick={() => setActionError('')} />
        </div>
      )}

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'athletes', label: 'Athletes', count: athletes.data.length },
          { value: 'coaches', label: 'Coaches', count: coaches.data.length },
          { value: 'teams', label: 'Teams', count: teamRows.length },
          {
            value: 'memberships',
            label: 'Memberships',
            count: isAdmin || memberships.data.length > 0 ? memberships.data.length : undefined,
          },
        ]}
      />

      {tab === 'athletes' && (
        <Card padding="none">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <Input
              icon={Search}
              placeholder="Search name, email, team or pass ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="sm:min-w-[220px] sm:flex-1"
            />
            <Select
              value={sportFilter}
              onChange={(e) => {
                setSportFilter(e.target.value)
                setTeamFilter('')
              }}
              placeholder="All sports"
              options={clubSports.map((s) => ({ value: s.slug, label: s.name }))}
              className="sm:w-44"
            />
            <Select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              placeholder="All teams"
              options={filterTeamOptions}
              className="sm:w-48"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              placeholder="All statuses"
              options={MEMBERSHIP_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
              className="sm:w-40"
            />
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                onClick={() => {
                  setQuery('')
                  setSportFilter('')
                  setTeamFilter('')
                  setStatusFilter('')
                }}
              >
                Clear
              </Button>
            )}
          </div>

          <DataTable
            loading={athletes.loading}
            rows={filteredAthletes}
            emptyIcon={Users}
            emptyTitle="No athletes match"
            emptyDescription="Try clearing a filter or register a new athlete."
            onRowClick={(a) => setProfileAthleteId(a.id)}
            columns={[
              {
                key: 'full_name',
                header: 'Athlete',
                sortable: true,
                render: (a) => (
                  <AvatarLabel
                    name={a.full_name}
                    src={a.avatar_url}
                    secondary={a.email || formatPassCode('ATH', a.id)}
                  />
                ),
              },
              {
                key: 'sport',
                header: 'Sport',
                sortable: true,
                render: (a) => humanize(a.sport),
              },
              {
                key: 'team_id',
                header: 'Team',
                hideOnMobile: true,
                sortValue: (a) => teamsById[a.team_id]?.name || '',
                sortable: true,
                render: (a) => teamsById[a.team_id]?.name || 'Unassigned',
              },
              {
                key: 'skill_level',
                header: 'Skill',
                hideOnMobile: true,
                sortable: true,
                render: (a) => <Badge status={a.skill_level} />,
              },
              {
                key: 'attendance_rate',
                header: 'Attendance',
                align: 'right',
                hideOnMobile: true,
                sortable: true,
                sortValue: (a) => attendanceByAthlete[a.id]?.rate ?? -1,
                render: (a) => {
                  const rate = attendanceByAthlete[a.id]?.rate
                  return rate != null ? formatPercent(rate) : '—'
                },
              },
              {
                key: 'membership_status',
                header: 'Status',
                align: 'right',
                sortable: true,
                render: (a) => <Badge status={a.membership_status} dot />,
              },
              {
                key: 'actions',
                header: '',
                align: 'right',
                width: '56px',
                render: (a) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <Dropdown
                      trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${a.full_name}`} size="sm" />}
                      items={[
                        {
                          label: 'View profile & Sports ID',
                          icon: IdCard,
                          onSelect: () => setProfileAthleteId(a.id),
                        },
                        ...(isStaff
                          ? [
                              {
                                label: 'Edit athlete',
                                icon: Pencil,
                                onSelect: () => setAthleteModalState({ open: true, athlete: a }),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      {tab === 'coaches' && (
        <CoachesTab
          coaches={coaches.data}
          loading={coaches.loading}
          teams={teamRows}
          sessions={sessions.data}
          sports={clubSports}
          coachesMeta={coachesById}
          isAdmin={isAdmin}
          onViewCoach={(c) => setProfileCoachId(c.id)}
          onEditCoach={(c) => setCoachModalState({ open: true, coach: c })}
        />
      )}

      {tab === 'teams' && (
        <TeamsTab
          teams={teamRows}
          loading={teamsLoading}
          athletes={athletes.data}
          coachesById={coachesById}
          attendanceByAthlete={attendanceByAthlete}
          sports={clubSports}
          isAdmin={isAdmin}
          onSelectTeamRoster={(team) => {
            setSportFilter('')
            setTeamFilter(team.id)
            setTab('athletes')
          }}
          onEditTeam={(team) => setTeamModalState({ open: true, team })}
        />
      )}

      {tab === 'memberships' && (
        <MembershipsTab
          memberships={memberships.data}
          loading={memberships.loading}
          athletesById={athletesById}
          transactionsByMembership={txByMembership}
          transactionsByAthlete={txByAthlete}
          isAdmin={isAdmin}
          saving={membershipActions.saving || transactionActions.saving || athleteActions.saving}
          onEditMembership={(m) =>
            setMembershipModalState({ open: true, membership: m, athleteId: m.athlete_id })
          }
          onRenewMembership={handleRenewMembership}
          onSimulatePayment={handleSimulatePayment}
          onViewAthlete={(a) => setProfileAthleteId(a.id)}
        />
      )}

      {/* Athlete Profile Modal */}
      <AthleteProfileModal
        open={Boolean(profileAthlete)}
        onClose={() => setProfileAthleteId(null)}
        athlete={profileAthlete}
        athleteMeta={athleteMetaFor(profileAthlete)}
        team={profileAthlete?.team_id ? teamsById[profileAthlete.team_id] : null}
        headCoach={
          profileAthlete?.team_id && teamsById[profileAthlete.team_id]?.head_coach_id
            ? coachesById[teamsById[profileAthlete.team_id].head_coach_id]
            : null
        }
        membership={profileAthlete ? membershipByAthlete[profileAthlete.id] || null : null}
        latestTransaction={
          profileAthlete
            ? (membershipByAthlete[profileAthlete.id]?.id
                ? txByMembership[membershipByAthlete[profileAthlete.id].id]
                : null) || txByAthlete[profileAthlete.id]
            : null
        }
        club={club}
        isStaff={isStaff}
        isAdmin={isAdmin}
        onEditAthlete={(a) => setAthleteModalState({ open: true, athlete: a })}
        onManageMembership={(a, m) =>
          setMembershipModalState({ open: true, membership: m || null, athleteId: a.id })
        }
        onAddFeedback={handleAddFeedback}
      />

      {/* Add / Edit Athlete Modal */}
      <AthleteModal
        open={athleteModalState.open}
        onClose={() => setAthleteModalState({ open: false, athlete: null })}
        athlete={athleteModalState.athlete}
        initialMeta={athleteMetaFor(athleteModalState.athlete)}
        sports={clubSports}
        teams={teamRows}
        saving={athleteActions.saving}
        onSave={handleSaveAthlete}
        onDelete={isStaff ? handleDeleteAthlete : undefined}
      />

      {/* Coach Profile & Edit Modals */}
      <CoachProfileModal
        open={Boolean(profileCoach)}
        onClose={() => setProfileCoachId(null)}
        coach={profileCoach}
        coachMeta={profileCoach || {}}
        assignedTeams={
          profileCoach ? teamRows.filter((t) => t.head_coach_id === profileCoach.id) : []
        }
        sessionsCount={
          profileCoach ? sessions.data.filter((s) => s.coach_id === profileCoach.id).length : 0
        }
        isAdmin={isAdmin}
        onEdit={(c) => setCoachModalState({ open: true, coach: c })}
      />

      <CoachModal
        open={coachModalState.open}
        onClose={() => setCoachModalState({ open: false, coach: null })}
        coach={coachModalState.coach}
        initialMeta={coachModalState.coach || {}}
        sports={clubSports}
        saving={coachActions.saving}
        onSave={handleSaveCoach}
        onDelete={isAdmin ? handleDeleteCoach : undefined}
      />

      {/* Team Modal */}
      <TeamModal
        open={teamModalState.open}
        onClose={() => setTeamModalState({ open: false, team: null })}
        team={teamModalState.team}
        sports={clubSports}
        coaches={coaches.data}
        saving={teamActions.saving}
        onSave={handleSaveTeam}
        onDelete={isAdmin ? handleDeleteTeam : undefined}
      />

      {/* Membership Modal */}
      <MembershipModal
        open={membershipModalState.open}
        onClose={() => setMembershipModalState({ open: false, membership: null, athleteId: '' })}
        membership={membershipModalState.membership}
        defaultAthleteId={membershipModalState.athleteId}
        athletes={athletes.data}
        existingPaymentStatus={
          membershipModalState.membership?.id
            ? txByMembership[membershipModalState.membership.id]?.status
            : undefined
        }
        saving={membershipActions.saving || transactionActions.saving || athleteActions.saving}
        onSave={handleSaveMembership}
        onDelete={isAdmin ? handleDeleteMembership : undefined}
      />
    </div>
  )
}

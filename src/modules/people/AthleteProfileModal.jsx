import { useEffect, useMemo, useState } from 'react'
import { Award, CalendarCheck, CreditCard, IdCard, MessageSquarePlus, Pencil, TrendingUp, User } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, LoadingState, Modal, Select, Tabs, Textarea } from '@/components/ui'
import { TrendChart } from '@/components/charts'
import { useCollection, useLookup } from '@/hooks'
import { formatCurrency, formatDate, formatPercent, formatShortDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import DigitalSportsIdCard from './DigitalSportsIdCard'
import { calculateAge, computeAttendanceByAthlete, summarizeAthletePerformance } from './peopleUtils'

function DetailItem({ label, value }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-elevated/50 px-3.5 py-2.5">
      <p className="text-[11px] font-medium tracking-wide text-subtle uppercase">{label}</p>
      <div className="mt-1 text-sm text-fg">{value ?? '—'}</div>
    </div>
  )
}

export default function AthleteProfileModal({
  open,
  onClose,
  athlete,
  athleteMeta = {},
  team,
  headCoach,
  membership,
  latestTransaction,
  club,
  isStaff = false,
  isAdmin = false,
  onEditAthlete,
  onManageMembership,
  onAddFeedback,
}) {
  const [tab, setTab] = useState('overview')
  const [selectedMetric, setSelectedMetric] = useState('')
  const [feedbackDraft, setFeedbackDraft] = useState('')

  const enabled = Boolean(open && athlete?.id)
  const attendance = useCollection('attendance', {
    filters: { athlete_id: athlete?.id },
    orderBy: 'created_at',
    ascending: false,
    enabled,
  })
  const performance = useCollection('performance_records', {
    filters: { athlete_id: athlete?.id },
    orderBy: 'recorded_at',
    ascending: true,
    enabled,
  })
  const achievements = useCollection('achievements', {
    filters: { athlete_id: athlete?.id },
    orderBy: 'awarded_at',
    ascending: false,
    enabled,
  })
  const { byId: sessionsById } = useLookup('training_sessions', { enabled })
  const { byId: eventsById } = useLookup('events', { enabled })

  useEffect(() => {
    if (open) {
      setTab('overview')
      setFeedbackDraft('')
    }
  }, [open, athlete?.id])

  const attendanceSummary = useMemo(() => {
    const map = computeAttendanceByAthlete(attendance.data)
    return map[athlete?.id] || { total: 0, present: 0, late: 0, absent: 0, excused: 0, rate: null }
  }, [attendance.data, athlete?.id])

  const perfSummary = useMemo(() => summarizeAthletePerformance(performance.data), [performance.data])

  useEffect(() => {
    if (!perfSummary.length) {
      setSelectedMetric('')
      return
    }
    if (!perfSummary.some((m) => m.metric === selectedMetric)) {
      setSelectedMetric(perfSummary[0].metric)
    }
  }, [perfSummary, selectedMetric])

  const activeMetricSummary = useMemo(
    () => perfSummary.find((m) => m.metric === selectedMetric) || perfSummary[0] || null,
    [perfSummary, selectedMetric],
  )

  const chartData = useMemo(() => {
    if (!activeMetricSummary) return []
    return activeMetricSummary.rows.map((r) => ({
      date: formatShortDate(r.recorded_at),
      value: Number(r.value),
    }))
  }, [activeMetricSummary])

  const coachFeedbackList = useMemo(() => {
    const dbNotes = performance.data
      .filter((r) => r.notes)
      .map((r) => ({
        id: r.id,
        text: r.notes,
        at: r.recorded_at,
        source: 'Performance note',
      }))
    const localNotes = Array.isArray(athleteMeta?.coach_feedback) ? athleteMeta.coach_feedback : []
    return [...localNotes, ...dbNotes].sort((a, b) => new Date(b.at) - new Date(a.at))
  }, [performance.data, athleteMeta])

  if (!athlete) return null

  const age = calculateAge(athlete.date_of_birth)
  const paymentStatus = latestTransaction?.status || (membership?.status === 'active' ? 'paid' : membership?.status === 'pending' ? 'pending' : null)

  const handleSaveFeedback = (e) => {
    e.preventDefault()
    const note = feedbackDraft.trim()
    if (!note) return
    onAddFeedback?.(athlete.id, note)
    setFeedbackDraft('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={athlete.full_name}
      description={`${humanize(athlete.sport)}${team?.name ? ` · ${team.name}` : ''} · Joined ${formatDate(athlete.joined_at)}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isStaff && onEditAthlete && (
              <Button
                variant="secondary"
                size="sm"
                icon={Pencil}
                onClick={() => {
                  onClose?.()
                  onEditAthlete(athlete)
                }}
              >
                Edit athlete
              </Button>
            )}
            {isAdmin && onManageMembership && (
              <Button
                variant="secondary"
                size="sm"
                icon={CreditCard}
                onClick={() => {
                  onClose?.()
                  onManageMembership(athlete, membership)
                }}
              >
                {membership ? 'Manage membership' : 'Assign membership'}
              </Button>
            )}
          </div>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      {/* Profile header summary */}
      <div className="mb-5 flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-elevated/40 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <Avatar name={athlete.full_name} src={athlete.avatar_url} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-base font-semibold text-fg">{athlete.full_name}</p>
              <Badge status={athlete.membership_status} dot />
              <Badge status={athlete.skill_level} />
            </div>
            <p className="mt-1 truncate text-xs text-muted">{athlete.email || 'No email on file'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-right">
          <div>
            <p className="text-subtle">Attendance</p>
            <p className="tabular mt-0.5 text-base font-semibold text-fg">
              {attendanceSummary.rate != null ? formatPercent(attendanceSummary.rate) : '—'}
            </p>
          </div>
          <div>
            <p className="text-subtle">Achievements</p>
            <p className="tabular mt-0.5 text-base font-semibold text-fg">{achievements.data.length}</p>
          </div>
        </div>
      </div>

      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: 'Overview', icon: User },
          { value: 'journey', label: 'Athlete journey', icon: TrendingUp },
          { value: 'sports_id', label: 'Digital Sports ID', icon: IdCard },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Personal details */}
          <div>
            <h3 className="mb-1 text-sm font-semibold text-fg">Personal details</h3>
            <p className="mb-3 text-xs text-subtle">Phone and emergency contact are saved on this device only.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem label="Full name" value={athlete.full_name} />
              <DetailItem label="Email" value={athlete.email || '—'} />
              <DetailItem label="Phone" value={athleteMeta.phone || 'Not on file'} />
              <DetailItem
                label="Date of birth"
                value={
                  athlete.date_of_birth
                    ? `${formatDate(athlete.date_of_birth)}${age != null ? ` (${age} yrs)` : ''}`
                    : '—'
                }
              />
              <DetailItem
                label="Emergency contact"
                value={athleteMeta.emergency_contact || 'Not on file'}
              />
            </div>
          </div>

          {/* Sporting details */}
          <div>
            <h3 className="mb-1 text-sm font-semibold text-fg">Sporting details</h3>
            <p className="mb-3 text-xs text-subtle">Position is saved on this device only.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem label="Sport" value={humanize(athlete.sport)} />
              <DetailItem
                label="Team / squad"
                value={
                  team
                    ? `${team.name}${headCoach ? ` · Coach ${headCoach.full_name}` : ''}`
                    : 'Unassigned'
                }
              />
              <DetailItem label="Position / event" value={athleteMeta.position || 'Not set'} />
              <DetailItem label="Skill level" value={<Badge status={athlete.skill_level} />} />
              <DetailItem label="Joining date" value={formatDate(athlete.joined_at)} />
            </div>
          </div>

          {/* Membership */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-fg">Membership</h3>
            {membership ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <DetailItem
                  label="Membership plan"
                  value={
                    <span>
                      {membership.plan} ({formatCurrency(membership.price, membership.currency)})
                    </span>
                  }
                />
                <DetailItem label="Start date" value={formatDate(membership.start_date)} />
                <DetailItem label="Expiry date" value={formatDate(membership.end_date)} />
                <DetailItem
                  label="Payment status"
                  value={paymentStatus ? <Badge status={paymentStatus} dot /> : <Badge status={membership.status} dot />}
                />
              </div>
            ) : (
              <Card>
                <p className="text-sm text-muted">
                  {isAdmin
                    ? 'No membership plan assigned yet. Use "Assign membership" below to set up a plan.'
                    : 'Membership billing details are visible to club administrators or the athlete owner.'}
                </p>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === 'journey' && (
        <div className="space-y-6">
          {/* Attendance summary + recent history */}
          <Card
            title="Attendance"
            description={
              attendanceSummary.total
                ? `${attendanceSummary.present} present · ${attendanceSummary.late} late · ${attendanceSummary.absent} absent · ${attendanceSummary.excused} excused`
                : 'Session check-in history'
            }
            actions={
              attendanceSummary.rate != null && (
                <Badge tone="accent">{formatPercent(attendanceSummary.rate)} rate</Badge>
              )
            }
          >
            {attendance.loading ? (
              <LoadingState rows={3} />
            ) : attendance.data.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="No attendance records yet" description="Session registers marked in Training will appear here." />
            ) : (
              <div className="space-y-2">
                {attendance.data.slice(0, 6).map((row) => {
                  const session = sessionsById[row.session_id]
                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line bg-elevated/40 px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-fg">{session?.title || 'Training session'}</p>
                        <p className="text-xs text-muted">
                          {session?.start_time ? formatDate(session.start_time) : formatDate(row.created_at)}
                        </p>
                      </div>
                      <Badge status={row.status} dot />
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Performance summary + trend */}
          <Card
            title="Performance summary"
            description="Personal bests and trend across recorded metrics"
            actions={
              perfSummary.length > 1 && (
                <Select
                  value={activeMetricSummary?.metric || ''}
                  onChange={(e) => setSelectedMetric(e.target.value)}
                  options={perfSummary.map((m) => ({ value: m.metric, label: m.label }))}
                  className="w-44"
                />
              )
            }
          >
            {performance.loading ? (
              <LoadingState rows={3} />
            ) : perfSummary.length === 0 ? (
              <EmptyState icon={TrendingUp} title="No performance tests yet" description="Measurements logged in Performance will appear here." />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {perfSummary.map((m) => (
                    <div
                      key={m.metric}
                      className="rounded-[var(--radius-control)] border border-line bg-elevated/50 p-3.5"
                    >
                      <p className="text-xs text-muted">{m.label}</p>
                      <p className="tabular mt-1 text-lg font-semibold text-fg">
                        {m.bestValue} {m.unit}
                      </p>
                      <p className="mt-1 text-[11px] text-subtle">
                        Personal best · Latest: {m.latestValue} {m.unit}
                      </p>
                    </div>
                  ))}
                </div>
                {activeMetricSummary && chartData.length > 1 && (
                  <TrendChart
                    data={chartData}
                    xKey="date"
                    height={210}
                    series={[{ key: 'value', name: activeMetricSummary.label }]}
                    valueFormatter={(v) => `${v} ${activeMetricSummary.unit}`}
                  />
                )}
              </div>
            )}
          </Card>

          {/* Achievements & Coach feedback */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Achievements" description="Awards, milestones and competition honours">
              {achievements.loading ? (
                <LoadingState rows={2} />
              ) : achievements.data.length === 0 ? (
                <EmptyState icon={Award} title="No achievements recorded" description="Honours and personal milestones will show here." />
              ) : (
                <div className="space-y-2.5">
                  {achievements.data.map((ach) => {
                    const ev = ach.event_id ? eventsById[ach.event_id] : null
                    return (
                      <div
                        key={ach.id}
                        className="rounded-[var(--radius-control)] border border-line bg-elevated/40 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-fg">{ach.title}</p>
                          <span className="shrink-0 text-xs text-subtle">{formatDate(ach.awarded_at)}</span>
                        </div>
                        {ach.description && <p className="mt-1 text-xs text-muted">{ach.description}</p>}
                        {ev && <p className="mt-1 text-[11px] text-accent">{ev.title}</p>}
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>

            <Card title="Coach feedback" description="Observations from training and testing. Saved on this device only.">
              <div className="space-y-3">
                {isStaff && (
                  <form onSubmit={handleSaveFeedback} className="space-y-2">
                    <Textarea
                      rows={2}
                      placeholder="Add coach observation or technical feedback..."
                      value={feedbackDraft}
                      onChange={(e) => setFeedbackDraft(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" variant="secondary" icon={MessageSquarePlus} disabled={!feedbackDraft.trim()}>
                        Add note
                      </Button>
                    </div>
                  </form>
                )}

                {coachFeedbackList.length === 0 ? (
                  <p className="text-sm text-muted">No coach feedback recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {coachFeedbackList.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[var(--radius-control)] border border-line bg-elevated/40 p-3 text-xs"
                      >
                        <p className="text-sm text-fg">{item.text}</p>
                        <p className="mt-1.5 text-subtle">
                          {item.source || 'Coach note'} · {formatDate(item.at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'sports_id' && (
        <DigitalSportsIdCard
          athlete={athlete}
          team={team}
          membership={membership}
          club={club}
        />
      )}
    </Modal>
  )
}

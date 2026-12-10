import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, ClipboardCheck, Pencil, Plus, QrCode } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton } from '@/components/ui'
import { formatDate, formatShortDate, formatTimeRange } from '@/lib/format'
import { cn, humanize } from '@/lib/utils'
import { addDays, dateKey, isToday, startOfWeekMonday } from './scheduleUtils'

export default function WeeklyCalendar({
  weekStart,
  onChangeWeek,
  sessions = [],
  coachesById = {},
  facilitiesById = {},
  teamsById = {},
  attendanceBySession = {},
  isStaff,
  onCreateOnDate,
  onEditSession,
  onOpenAttendance,
  onOpenQrCheckIn,
}) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  const sessionsByDay = useMemo(() => {
    const map = {}
    for (const d of days) map[dateKey(d)] = []
    for (const s of sessions) {
      const k = dateKey(s.start_time)
      if (map[k]) map[k].push(s)
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    }
    return map
  }, [days, sessions])

  const weekEnd = days[6]
  const totalInWeek = Object.values(sessionsByDay).reduce((sum, list) => sum + list.length, 0)

  return (
    <Card
      title="Weekly schedule"
      description={`${formatShortDate(weekStart)} – ${formatDate(weekEnd)} · ${totalInWeek} session${totalInWeek === 1 ? '' : 's'}`}
      actions={
        <div className="flex items-center gap-1.5">
          <IconButton
            icon={ChevronLeft}
            label="Previous week"
            size="sm"
            onClick={() => onChangeWeek(addDays(weekStart, -7))}
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onChangeWeek(startOfWeekMonday(new Date()))}
          >
            This week
          </Button>
          <IconButton
            icon={ChevronRight}
            label="Next week"
            size="sm"
            onClick={() => onChangeWeek(addDays(weekStart, 7))}
          />
        </div>
      }
    >
      {totalInWeek === 0 ? (
        <EmptyState
          title="No sessions scheduled this week"
          description="Adjust your filters, jump to another week, or schedule a new training session."
          action={
            isStaff && (
              <Button size="sm" icon={Plus} onClick={() => onCreateOnDate(dateKey(weekStart))}>
                Schedule session
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
          {days.map((day) => {
            const key = dateKey(day)
            const list = sessionsByDay[key] || []
            const today = isToday(day)
            const weekdayName = new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(day)
            const dayNum = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(day)

            return (
              <div
                key={key}
                className={cn(
                  'flex min-w-0 flex-col rounded-[var(--radius-control)] border p-3',
                  today ? 'border-accent/50 bg-accent-soft/30' : 'border-line bg-elevated/50',
                )}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-line pb-2">
                  <div className="min-w-0">
                    <p className={cn('text-xs font-semibold uppercase tracking-wide', today ? 'text-accent' : 'text-muted')}>
                      {weekdayName} {today ? '· Today' : ''}
                    </p>
                    <p className="text-sm font-medium text-fg">{dayNum}</p>
                  </div>
                  {isStaff && (
                    <IconButton
                      icon={Plus}
                      label={`Add session on ${dayNum}`}
                      size="sm"
                      onClick={() => onCreateOnDate(key)}
                    />
                  )}
                </div>

                {list.length === 0 ? (
                  <p className="py-4 text-center text-xs text-subtle">No sessions</p>
                ) : (
                  <div className="space-y-2.5">
                    {list.map((s) => {
                      const att = attendanceBySession[s.id]
                      const facility = facilitiesById[s.facility_id]
                      const coach = coachesById[s.coach_id]
                      const team = teamsById[s.team_id]
                      return (
                        <div
                          key={s.id}
                          className={cn(
                            'rounded-lg border border-line bg-surface p-2.5 transition-colors hover:border-line-strong',
                            s.status === 'cancelled' && 'opacity-65',
                          )}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="tabular text-[11px] font-medium text-muted">
                              {formatTimeRange(s.start_time, s.end_time)}
                            </span>
                            <Badge status={s.status} />
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-fg">{s.title}</p>
                          <p className="mt-1 truncate text-[11px] text-muted">
                            {team ? team.name : humanize(s.sport)}
                            {facility ? ` · ${facility.name}` : ''}
                          </p>
                          <p className="truncate text-[11px] text-subtle">
                            {coach ? coach.full_name : 'Coach unassigned'}
                            {att ? ` · ${att.present}/${att.total} att.` : s.capacity ? ` · Cap ${s.capacity}` : ''}
                          </p>

                          {isStaff && (
                            <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={ClipboardCheck}
                                onClick={() => onOpenAttendance(s)}
                                className="h-7 px-2 text-[11px]"
                              >
                                Register
                              </Button>
                              {s.status !== 'cancelled' && (
                                <IconButton
                                  icon={QrCode}
                                  label="QR Check-in"
                                  size="sm"
                                  onClick={() => onOpenQrCheckIn(s)}
                                />
                              )}
                              <IconButton
                                icon={Pencil}
                                label="Edit session"
                                size="sm"
                                onClick={() => onEditSession(s)}
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

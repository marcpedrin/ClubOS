import { cn, humanize } from '@/lib/utils'

const TONES = {
  neutral: 'bg-elevated text-muted border-line',
  accent: 'bg-accent-soft text-accent border-accent/25',
  success: 'bg-success-soft text-success border-success/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  danger: 'bg-danger-soft text-danger border-danger/25',
  info: 'bg-info-soft text-info border-info/25',
}

/**
 * THE status colour mapping for the whole product. Add new statuses here, not in modules.
 */
export const STATUS_TONES = {
  // membership
  active: 'success', pending: 'warning', expired: 'neutral', suspended: 'danger',
  // sessions / events
  scheduled: 'info', upcoming: 'info', in_progress: 'accent', live: 'accent', completed: 'neutral', cancelled: 'danger',
  // attendance
  present: 'success', late: 'warning', absent: 'danger', excused: 'neutral',
  // facilities / bookings
  available: 'success', maintenance: 'warning', closed: 'danger', confirmed: 'success',
  // finance
  paid: 'success', overdue: 'danger', refunded: 'neutral', income: 'success', expense: 'neutral',
  // skill
  beginner: 'neutral', intermediate: 'info', advanced: 'accent', elite: 'warning',
}

/**
 * <Badge tone="success">Paid</Badge>
 * <Badge status="in_progress" />   -> tone from STATUS_TONES, label "In progress"
 */
export function Badge({ tone, status, dot = false, className, children }) {
  const resolved = tone || STATUS_TONES[status] || 'neutral'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        TONES[resolved],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children ?? humanize(status)}
    </span>
  )
}

import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * KPI tile.
 * <StatCard label="Active athletes" value="48" icon={Users} delta={+4.2} deltaLabel="vs last month" />
 * glow: burgundy spotlight for ONE featured KPI per page.
 * `delta` is a percentage number; positive = good unless `invertDelta` is set (e.g. costs).
 */
export function StatCard({ label, value, icon: Icon, delta, deltaLabel, invertDelta = false, hint, glow = false, className }) {
  const hasDelta = typeof delta === 'number' && !Number.isNaN(delta)
  const good = hasDelta && (invertDelta ? delta <= 0 : delta >= 0)
  const Arrow = hasDelta && delta >= 0 ? ArrowUpRight : ArrowDownRight

  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] border border-line bg-surface p-5',
        glow && 'border-brand-line/40 shadow-[0_0_48px_-16px_var(--color-brand)]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-muted">
            <Icon size={16} strokeWidth={2} />
          </span>
        )}
      </div>
      <p className="tabular mt-3 text-[28px] leading-none font-semibold tracking-tight text-fg">{value}</p>
      {(hasDelta || hint) && (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          {hasDelta && (
            <span className={cn('inline-flex items-center gap-0.5 font-medium', good ? 'text-success' : 'text-danger')}>
              <Arrow size={14} />
              {Math.abs(delta).toFixed(1)}%
            </span>
          )}
          {(deltaLabel || hint) && <span className="text-subtle">{deltaLabel || hint}</span>}
        </div>
      )}
    </div>
  )
}

import { cn } from '@/lib/utils'

/**
 * The one card surface. Optional header via title/description/actions.
 * <Card title="Upcoming sessions" actions={<Button size="sm">View all</Button>}>...</Card>
 * padding: "md" (default) | "none" (for tables that run edge to edge)
 * glow: burgundy spotlight for ONE featured card per page (e.g. the headline KPI)
 */
export function Card({ title, description, actions, padding = 'md', glow = false, className, bodyClassName, children, ...props }) {
  const hasHeader = title || actions
  return (
    <section
      className={cn(
        'rounded-[var(--radius-card)] border border-line bg-surface',
        glow && 'border-brand-line/40 shadow-[0_0_48px_-16px_var(--color-brand)]',
        className,
      )}
      {...props}
    >
      {hasHeader && (
        <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4">
          <div className="min-w-0">
            {title && <h3 className="text-[15px] font-semibold text-fg">{title}</h3>}
            {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(padding === 'md' && (hasHeader ? 'px-5 pb-5' : 'p-5'), bodyClassName)}>{children}</div>
    </section>
  )
}

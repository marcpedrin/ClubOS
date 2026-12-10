import { cn } from '@/lib/utils'

/**
 * Controlled tabs. Use for sub-views inside a module (NOT for global navigation).
 * <Tabs value={tab} onChange={setTab} items={[{ value: 'roster', label: 'Roster', count: 48 }, { value: 'teams', label: 'Teams' }]} />
 */
export function Tabs({ items, value, onChange, className }) {
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              '-mb-px flex cursor-pointer items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
              active ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg',
            )}
          >
            {item.icon && <item.icon size={16} />}
            {item.label}
            {item.count != null && (
              <span
                className={cn(
                  'tabular rounded-full px-1.5 py-px text-[11px]',
                  active ? 'bg-accent-soft text-accent' : 'bg-elevated text-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

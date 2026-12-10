import { cn } from '@/lib/utils'

/**
 * Controlled pill tabs. Use for sub-views inside a module (NOT for global navigation).
 * <Tabs value={tab} onChange={setTab} items={[{ value: 'roster', label: 'Roster', count: 48 }, { value: 'teams', label: 'Teams' }]} />
 */
export function Tabs({ items, value, onChange, className }) {
  return (
    <div
      role="tablist"
      className={cn('flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1', className)}
    >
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
              'flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              active ? 'bg-brand text-white shadow-[0_0_24px_-8px_var(--color-brand-line)]' : 'text-muted hover:bg-elevated hover:text-fg',
            )}
          >
            {item.icon && <item.icon size={16} />}
            {item.label}
            {item.count != null && (
              <span
                className={cn(
                  'tabular rounded-full px-1.5 py-px text-[11px]',
                  active ? 'bg-white/20 text-white' : 'bg-elevated text-muted',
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

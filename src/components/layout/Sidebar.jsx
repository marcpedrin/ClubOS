import { NavLink } from 'react-router-dom'
import { FlaskConical, X } from 'lucide-react'
import { visibleNavItems } from '@/app/navigation'
import { useApp } from '@/app/AppProvider'
import { CAN_GO_LIVE } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { IconButton } from '@/components/ui'
import { Logo } from './Logo'

/** The ONLY sidebar in the app. Modules never render their own. */
export function Sidebar({ open, onClose }) {
  const { role, demoMode, club } = useApp()
  const items = visibleNavItems(role)

  return (
    <>
      {/* mobile backdrop */}
      <div
        className={cn('fixed inset-0 z-30 bg-black/60 lg:hidden', open ? 'block' : 'hidden')}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[var(--spacing-sidebar)] flex-col border-r border-line bg-sidebar transition-transform duration-200',
          'lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[var(--spacing-topbar)] items-center justify-between px-5">
          <Logo />
          <IconButton icon={X} label="Close menu" size="sm" onClick={onClose} className="lg:hidden" />
        </div>

        <div className="px-3 pt-2 pb-3">
          <div className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5">
            <p className="truncate text-[13px] font-semibold text-fg">{club?.name ?? 'No club selected'}</p>
            <p className="truncate text-xs text-muted">{club?.city ?? '—'}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.id}>
                <NavLink
                  to={item.path}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-brand-soft text-fg ring-1 ring-brand-line/50 shadow-[0_0_28px_-10px_var(--color-brand-line)]'
                        : 'text-muted hover:bg-surface hover:text-fg',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon size={18} strokeWidth={2} className={isActive ? 'text-accent' : ''} />
                      {item.label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {demoMode && (
          <div className="m-3 rounded-[var(--radius-control)] border border-accent/20 bg-accent-soft p-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-accent">
              <FlaskConical size={14} /> Demo mode
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Sample data, no login. Changes are kept until you reload the page.
              {CAN_GO_LIVE ? (
                <>
                  {' '}
                  <a href="/?demo=0" className="font-medium text-accent hover:underline">
                    Switch to the live club
                  </a>
                  .
                </>
              ) : (
                ' Add Supabase keys to go live.'
              )}
            </p>
          </div>
        )}
      </aside>
    </>
  )
}

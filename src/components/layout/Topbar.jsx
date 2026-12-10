import { Building2, ChevronDown, FlaskConical, LogOut, Menu, Moon, ShieldCheck, Sun, UserCog } from 'lucide-react'
import { useApp } from '@/app/AppProvider'
import { ROLES } from '@/lib/contracts'
import { humanize } from '@/lib/utils'
import { Avatar, Badge, Button, Dropdown, IconButton } from '@/components/ui'

/** Global top bar: page title, club switcher, role, demo indicator, user menu. */
export function Topbar({ title, onOpenMenu }) {
  const { user, club, clubs, setClubId, role, setDemoRole, demoMode, theme, toggleTheme, signOut } = useApp()

  return (
    <header className="sticky top-0 z-20 flex min-w-0 h-[var(--spacing-topbar)] items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <IconButton icon={Menu} label="Open menu" onClick={onOpenMenu} className="-ml-2 lg:hidden" />
      <p className="min-w-0 truncate text-sm font-medium text-muted">
        <span className="hidden sm:inline">{club?.name} / </span>
        <span className="text-fg">{title}</span>
      </p>

      <div className="ml-auto flex items-center gap-2">
        {demoMode && (
          <span className="hidden sm:inline-flex">
            <Badge tone="accent">
              <FlaskConical size={12} /> Demo mode
            </Badge>
          </span>
        )}

        {clubs.length > 1 && (
          <span className="hidden md:inline-flex">
          <Dropdown
            label="Switch club"
            trigger={
              <Button variant="secondary" size="sm" icon={Building2} iconRight={ChevronDown}>
                <span className="max-w-[160px] truncate">{club?.name}</span>
              </Button>
            }
            items={clubs.map((c) => ({ label: c.name, selected: c.id === club?.id, onSelect: () => setClubId(c.id) }))}
          />
          </span>
        )}

        <Button
          variant="secondary"
          size="sm"
          icon={theme === 'light' ? Moon : Sun}
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to night mode' : 'Switch to light mode'}
          title={theme === 'light' ? 'Switch to night mode' : 'Switch to light mode'}
        >
          <span className="hidden sm:inline">{theme === 'light' ? 'Night' : 'Light'}</span>
        </Button>

        {demoMode ? (
          <Dropdown
            label="Preview as role (demo only, not access control)"
            trigger={
              <Button variant="secondary" size="sm" icon={UserCog} iconRight={ChevronDown} aria-label={`Preview role: ${humanize(role)}`}>
                <span className="hidden sm:inline">{humanize(role)}</span>
              </Button>
            }
            items={ROLES.map((r) => ({ label: humanize(r), selected: r === role, onSelect: () => setDemoRole(r) }))}
          />
        ) : (
          <Badge tone="neutral">
            <ShieldCheck size={12} /> {humanize(role)}
          </Badge>
        )}

        <Dropdown
          label={user?.email}
          trigger={
            <button type="button" className="ml-1 cursor-pointer rounded-full" aria-label="Account menu">
              <Avatar name={user?.full_name} size="sm" />
            </button>
          }
          items={[
            ...(clubs.length > 1
              ? clubs.map((c) => ({ key: c.id, label: c.name, icon: Building2, selected: c.id === club?.id, onSelect: () => setClubId(c.id) }))
              : []),
            ...(clubs.length > 1 ? [{ type: 'separator' }] : []),
            { label: demoMode ? 'Sign out (disabled in demo)' : 'Sign out', icon: LogOut, disabled: demoMode, onSelect: signOut },
          ]}
        />
      </div>
    </header>
  )
}

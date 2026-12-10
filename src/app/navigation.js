/**
 * GLOBAL NAVIGATION — OWNED BY DEVELOPER 1. Other developers: request changes, don't edit.
 *
 * Each item maps a URL to a module and the `activeSection` that module receives.
 * One module can serve several sections (e.g. Intelligence serves Performance, Competitions, Finance
 * and Club Intelligence).
 *
 * `roles` (optional) hides the item from other roles in the UI. This is a UX convenience only;
 * Supabase RLS is what actually protects the data.
 */
import {
  Activity,
  Building2,
  CalendarDays,
  LayoutDashboard,
  Megaphone,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react'

export const MODULES = Object.freeze({
  commandCenter: 'command-center',
  people: 'people',
  operations: 'operations',
  intelligence: 'intelligence',
})

export const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    path: '/overview',
    icon: LayoutDashboard,
    module: MODULES.commandCenter,
    description: 'Club health at a glance',
  },
  {
    id: 'people',
    label: 'People',
    path: '/people',
    icon: Users,
    module: MODULES.people,
    description: 'Athletes, coaches, teams and memberships',
  },
  {
    id: 'training',
    label: 'Training',
    path: '/training',
    icon: CalendarDays,
    module: MODULES.operations,
    description: 'Sessions, schedules and attendance',
  },
  {
    id: 'competitions',
    label: 'Competitions',
    path: '/competitions',
    icon: Trophy,
    module: MODULES.intelligence,
    description: 'Fixtures, tournaments and results',
  },
  {
    id: 'performance',
    label: 'Performance',
    path: '/performance',
    icon: Activity,
    module: MODULES.intelligence,
    description: 'Athlete metrics and progress',
  },
  {
    id: 'facilities',
    label: 'Facilities',
    path: '/facilities',
    icon: Building2,
    module: MODULES.operations,
    description: 'Venues, courts and bookings',
  },
  {
    id: 'finance',
    label: 'Finance',
    path: '/finance',
    icon: Wallet,
    module: MODULES.intelligence,
    roles: ['owner', 'admin'],
    description: 'Fees, payments and club finances',
  },
  {
    id: 'communication',
    label: 'Communication',
    path: '/communication',
    icon: Megaphone,
    module: MODULES.commandCenter,
    description: 'Announcements and club messaging',
  },
  {
    id: 'intelligence',
    label: 'Club Intelligence',
    path: '/intelligence',
    icon: Sparkles,
    module: MODULES.intelligence,
    description: 'AI insights across the club',
  },
]

export const DEFAULT_PATH = NAV_ITEMS[0].path

export const findNavItem = (pathname) =>
  NAV_ITEMS.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))

export const visibleNavItems = (role) => NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role))

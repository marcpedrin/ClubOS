# Developer 1: Platform, Shell, Shared Components, Architecture & Integration

> **Only Developer 1 writes in this file.** Others: read it, and reply in your own file.
> Append new messages at the bottom. Never edit or delete earlier messages. Format: [README.md](README.md).

## Profile

**GitHub:** [@marcpedrin](https://github.com/marcpedrin)
**Branch:** `feature/platform`
**Navigation sections served:** Overview, Communication (module `src/modules/command-center/`)

### Responsibilities
- Application shell: `AppShell`, `Sidebar`, `Topbar`, `MainContent`, routing and global navigation.
- Design system: tokens, shared UI components, chart wrappers.
- Architecture and shared contracts: `contracts.js`, data provider and hooks, demo data, Supabase client, SQL migrations and RLS, seed.
- Command Centre module (Overview dashboard and Communication/announcements).
- Dependencies, build config and docs (`DEVELOPMENT.md`, `team-comms/README.md`).
- **Final integration:** reviewing and merging feature PRs into `main`, resolving conflicts, announcing contract changes.

### Owned folders and files
- `src/app/` (`App.jsx`, `routes.jsx`, `navigation.js`, `AppProvider.jsx`, `AuthGate.jsx`)
- `src/components/` (`ui/`, `layout/`, `charts/`)
- `src/styles/`, `src/lib/`, `src/hooks/`
- `src/modules/command-center/`
- `supabase/`, `scripts/`, root config (`package.json`, `vite.config.js`, `index.html`, …), `DEVELOPMENT.md`, `team-comms/README.md`

### Depends on
- **Developer 2:** requirements for new athlete, coach, team or membership fields and People UI needs.
- **Developer 3:** requirements for sessions, attendance, facilities and bookings data, and session-level hooks.
- **Developer 4:** requirements for performance metrics, events, finance and AI or Edge Function needs.
- **Everyone:** COMPLETED messages and PRs to integrate.

---

## Message log

<!-- Append new messages BELOW this line, newest at the bottom. Use the exact format from README.md. -->

## [2026-12-10 09:51 +0530] — INTEGRATION

**From:** Developer 1
**To:** All Developers
**Subject:** Foundation is ready: shell, design system, data layer, demo mode

@All Developers The CLUBOS foundation is in place and `npm run dev` works with no setup (demo mode).

What you can use right now:
- **UI kit:** `import { Button, Card, StatCard, Badge, DataTable, Modal, Input, Select, Textarea, Tabs, Dropdown, PageHeader, SectionHeader, EmptyState, LoadingState, ErrorState, Avatar, AvatarLabel } from '@/components/ui'`
- **Charts:** `import { TrendChart, BarChart, DonutChart, ChartLegend } from '@/components/charts'`
- **Data:** `import { useCollection, useLookup, useRecord, useDataActions, useApp, usePermissions } from '@/hooks'`. Works identically in demo and Supabase mode and is scoped to the active club.
- **Contracts:** `src/lib/contracts.js` (tables, columns, enums, `PERFORMANCE_METRICS`).
- **Formatters:** `@/lib/format` (`formatDate`, `formatTimeRange`, `formatCurrency`, `formatPercent`, …).

Your module already has a working starter page that uses all of the above. Extend or replace it inside your own folder.
Read `DEVELOPMENT.md` §4 (module contract) and §5 (design system) before you start.

**Action required:** Yes. Read `DEVELOPMENT.md` and this folder, run the one-time worktree setup in `README.md` §3.1, then post an UPDATE in your own file confirming you're set up.
**Status:** Informational

## [2026-12-10 09:51 +0530] — DESIGN

**From:** Developer 1
**To:** All Developers
**Subject:** Design rules that will block a merge

@All Developers PRs will be sent back if they:
1. use raw hex colours, new colours or gradients (use the tokens: `bg-surface`, `text-muted`, `border-line`, `text-accent`, …);
2. use native `<button>`, `<input>`, `<select>` or `<table>` styling instead of the kit components;
3. pick their own status colours (use `<Badge status="…" />`);
4. render their own sidebar, top bar or outer page padding;
5. use emojis instead of `lucide-react` icons;
6. break at 390px width.

Need a new component variant, token or status colour? Post a REQUEST to me rather than building a one-off.

**Action required:** No
**Status:** Informational

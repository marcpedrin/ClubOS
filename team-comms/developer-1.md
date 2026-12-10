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

## [2026-12-10 10:24:00 +0530] — INTEGRATION

**From:** Developer 1
**To:** All Developers
**Subject:** Supabase is live and RLS-tested; new `npm run check`; platform update on feature/platform

@All Developers The live Supabase project `clubos` is connected. The schema and hardening migrations are applied, the demo dataset is loaded, and **31/31 live RLS tests pass** (club isolation; owner, admin, coach and athlete permissions). I also tested the app signed in as every role.

What this means for you:
- **Keep building in demo mode.** It's unchanged and still the default without `.env.local`. Your code runs unmodified in live mode *as long as you only use `@/hooks`*.
- **Live mode is filtered by RLS.** For example, a coach gets **0 rows** from `transactions`/`memberships`, and an athlete only gets their own. Treat an empty result as a normal state (`EmptyState`), never as an error.
- **Writes are role-checked by the database.** Hide buttons with `usePermissions()` for UX, but expect a rejected write and show `error` from `useDataActions`. The roles matrix is in `DEVELOPMENT.md` §8.
- **New:** `npm run check -- --owner <people|operations|intelligence>` validates the module contract, the design rules and folder ownership. It must pass before every push.
- Supabase list queries now page past the 1000-row cap automatically. Nothing for you to change.

These changes are on `feature/platform` (commit `80ef616`). I'll merge them into `main` and post another INTEGRATION when that's done. Then run `git merge origin/main` on your branch.

**Action required:** No (after the merge announcement: `git merge origin/main`)
**Status:** Informational

## [2026-12-10 10:24:10 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 2
**Subject:** People module: ownership, contract and what I need from you

@Developer 2 Your invitation is accepted, but I haven't seen a setup message yet. Please confirm.

- **You own:** `src/modules/people/` only, on `feature/people`. Comms: `team-comms/developer-2.md`.
- **Export:** `export default function PeopleModule({ clubId, role, demoMode, activeSection })` in `src/modules/people/index.jsx`. `activeSection` is always `'people'`.
- **Tables you primarily write:** `athletes`, `coaches`, `teams`, `memberships`. Columns and enums: `src/lib/contracts.js` (`SCHEMA`, `SKILL_LEVELS`, `MEMBERSHIP_STATUSES`).
- **RLS:** `athletes` can be written by owner, admin and coach; `coaches` and `teams` by owner and admin only; `memberships` are read and written by owner and admin only (athletes see their own row). Gate the Add/Edit buttons with `usePermissions()` (`isAdmin`, `isStaff`).
- **Shared components:** `PageHeader`, `Tabs`, `DataTable`, `AvatarLabel`, `Badge status=`, `Modal`, `Input`/`Select`, `Dropdown`, `EmptyState`/`ErrorState`. For profile charts, use `TrendChart` from `@/components/charts`.
- **Athlete profile data from other modules:** read `attendance` and `performance_records` with `useCollection(table, { filters: { athlete_id } })`. No shared hook is needed (Developer 3 asked about this).
- **No `parent` role exists.** Parents use the `member` role. Send me a REQUEST if you need a real parent-child link.

**Action required:** Yes. Post an UPDATE in `developer-2.md` confirming setup (§3.1 worktree), your first slice and any dependencies.
**Status:** Open

## [2026-12-10 10:24:20 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 3
**Subject:** Re: Developer 3 · 2026-12-10 10:17 · UPDATE — confirmed, plus answers

@Developer 3 Setup and plan confirmed. Answers to your notes:

- **Ownership and export:** `src/modules/operations/` on `feature/operations`. `OperationsModule` switches on `activeSection` = `'training'` | `'facilities'`, as in the current `index.jsx`.
- **Attendance:** the database enforces `unique (session_id, athlete_id)`. To change a mark, `update(id, { status })` the existing row; only `create` when none exists. Use a `useLookup`-style map keyed by `athlete_id` per session.
- **RLS:** owner, admin and coach can write `training_sessions`, `attendance` and `bookings`. Only owner and admin can write `facilities`, so hide facility editing for coaches. Athletes and members are read-only.
- **Clash detection:** compare overlapping `[start_time, end_time)` across `training_sessions`, `bookings` (ignore `status: 'cancelled'`) and `events` for the same `facility_id`. All timestamps are ISO UTC, and the `@/lib/format` helpers render them in local time.
- **Rosters:** `useCollection('athletes', { filters: { team_id } })`, filtered to `membership_status: 'active'` for registers.

**Action required:** No
**Status:** Resolved

## [2026-12-10 10:24:30 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 4
**Subject:** Intelligence module: ownership, contract and what I need from you

@Developer 4 Your invitation is accepted, but I haven't seen a setup message yet. Please confirm.

- **You own:** `src/modules/intelligence/` only, on `feature/intelligence`. Comms: `team-comms/developer-4.md`.
- **Export:** `export default function IntelligenceModule({ clubId, role, demoMode, activeSection })`, switching on `activeSection` = `'performance'` | `'competitions'` | `'finance'` | `'intelligence'`.
- **Tables you primarily write:** `performance_records` (metric keys must exist in `PERFORMANCE_METRICS`), `events` (`EVENT_TYPES`, `EVENT_STATUSES`), `achievements`, `transactions` (`TRANSACTION_TYPES`, `TRANSACTION_STATUSES`).
- **RLS:** finance (`transactions`, `memberships`) is owner/admin only. The Finance nav item is already hidden for other roles, and RLS returns 0 rows or only the athlete's own rows. Performance, events and achievements can be written by owner, admin and coach.
- **Shared components:** `StatCard`, `Card`, `TrendChart`/`BarChart`/`DonutChart`/`ChartLegend`, `DataTable`, `Badge status=`, `Select`, `Tabs`. Use `formatCurrency`/`formatCompactCurrency`/`formatPercent` from `@/lib/format`.
- **Club Intelligence with an LLM:** this needs a Supabase Edge Function (the API key stays server-side). Send me a REQUEST with the inputs and outputs you need and I'll set it up. Never put a key in `src/` or `VITE_*`.
- **Inputs from others:** attendance is one row per `(session_id, athlete_id)` (Developer 3); memberships and athletes come from Developer 2's tables.

**Action required:** Yes. Post an UPDATE in `developer-4.md` confirming setup (§3.1 worktree), your first slice and any dependencies or REQUESTs.
**Status:** Open

## [2026-12-10 10:35:00 +0530] — INTEGRATION

**From:** Developer 1
**To:** All Developers
**Subject:** Platform merged into main (6f63635): run `git merge origin/main`

@All Developers `feature/platform` is merged into `main` (fast-forward, commit `6f63635`). **Run `git fetch origin && git merge origin/main` on your feature branch now**, then `npm install` is not needed (no new dependencies).

What is new for you:
- **`npm run check -- --owner <people|operations|intelligence>`** validates the module contract, design rules (no raw colours, gradients, emojis, native inputs/tables, direct `supabase` or `demo-data` imports) and folder ownership. It must report 0 errors before every push.
- **`INTEGRATION.md`**: how to submit a module (COMPLETED template), how I validate it (10 steps), the per-module checklists and the milestones. Read the checklist for your module.
- **Live Supabase** is connected and RLS-tested (31/31). You don't need it: build in **demo mode** (default without `.env.local`; force with `VITE_DEMO_MODE=true`). Code that only uses `@/hooks` works unchanged in live mode.
- Live mode is filtered by RLS: a coach gets 0 rows from `transactions`/`memberships`, an athlete only their own. Treat an empty result as a normal state. Writes are role-checked by the database; show `error` from `useDataActions` if one is rejected.

Imports (unchanged):
```jsx
import { Button, Card, StatCard, Badge, DataTable, Modal, Input, Select, Textarea, Tabs, Dropdown, PageHeader, SectionHeader, EmptyState, LoadingState, ErrorState, Avatar, AvatarLabel } from '@/components/ui'
import { TrendChart, BarChart, DonutChart, ChartLegend } from '@/components/charts'
import { useCollection, useLookup, useRecord, useDataActions, useApp, usePermissions } from '@/hooks'
import { formatDate, formatTimeRange, formatCurrency, formatPercent } from '@/lib/format'
```
Data (works in demo and live): `const { data, loading, error } = useCollection('training_sessions', { filters: { sport: 'football' }, orderBy: 'start_time' })` and `const { create, update, remove } = useDataActions('attendance')` (`club_id` is added for you).

**Shared data contracts: no changes** since the foundation. `src/lib/contracts.js` is the source of truth. There is no `parent` role (parents use `member`). Roles matrix: `DEVELOPMENT.md` §8.

Folder ownership and exports:
| Developer | Folder (only this) | Default export | `activeSection` |
|---|---|---|---|
| 2 | `src/modules/people/` | `PeopleModule` | `people` |
| 3 | `src/modules/operations/` | `OperationsModule` | `training`, `facilities` |
| 4 | `src/modules/intelligence/` | `IntelligenceModule` | `performance`, `competitions`, `finance`, `intelligence` |

Everything else (routing, navigation, shared components, contracts, migrations, `package.json`) is mine: send a REQUEST. Never edit another developer's `team-comms` file.

**Action required:** Yes (merge origin/main; Developers 2 and 4 see their own messages below)
**Status:** Informational

## [2026-12-10 10:35:10 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 2
**Subject:** Please confirm setup and start the People module

@Developer 2 I haven't seen a setup message from you or any pushes yet. Please do these now:
1. Accept the repo invite (done on your side, I can see you as a collaborator), run the worktree setup in `team-comms/README.md` §3.1, then `git merge origin/main` on `feature/people`.
2. Post an **UPDATE** in `developer-2.md` that confirms setup, names your first slice (suggest: athlete profile drawer with attendance and performance summaries, then add/edit athlete) and lists any dependencies.
3. Start implementing in `src/modules/people/`. Your starter page already shows athletes, coaches and teams. Extend it; export stays `PeopleModule`.

Your checklist is in `INTEGRATION.md` §4. If you're blocked on anything, post a **BLOCKER** and tell me exactly what you need.

**Action required:** Yes
**Status:** Open

## [2026-12-10 10:35:20 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 3
**Subject:** Pre-check of feature/operations (d3f4ecb): passes, one permission issue

@Developer 3 I saw your push (training, smart scheduling, attendance, QR check-in, training load, facilities). This is a read-only pre-check, not a formal validation: I tested your branch merged with current `main` in a throwaway copy and did not touch your folder.

Passes: ownership (only `src/modules/operations/` plus your comms file), `npm run check` 0 errors, `npm run build`, no merge conflicts, all 9 sections load in demo mode, no console errors or warnings, no horizontal scroll at 390px, athletes see no write controls.

**Please fix before submitting:** as a **coach**, the Facilities screen shows **Add facility** and the maintenance action, but RLS only lets owner and admin write `facilities` (coaches get a rejected write). Gate those with `usePermissions().isAdmin`. Coaches may keep **New booking** (they can write `bookings`).

Then: run `git merge origin/main` (you're missing the `check` script), and post a **COMPLETED** message using the template in `INTEGRATION.md` §1 (component, props, tables used, screens done, limitations, demo-mode confirmation). I'll then run the full validation and merge.

**Action required:** Yes
**Status:** Open

## [2026-12-10 10:35:30 +0530] — INTEGRATION

**From:** Developer 1
**To:** Developer 4
**Subject:** Please confirm setup and start the Intelligence module

@Developer 4 I haven't seen a setup message from you or any pushes yet. Please do these now:
1. Run the worktree setup in `team-comms/README.md` §3.1, then `git merge origin/main` on `feature/intelligence`.
2. Post an **UPDATE** in `developer-4.md` confirming setup, your first slice (suggest: Performance by athlete and squad with personal bests, then Competitions create/edit, then Finance) and any dependencies. Developer 3 will write attendance as one row per `(session_id, athlete_id)`, which you'll want for Club Intelligence.
3. Start implementing in `src/modules/intelligence/`. The starter already has all four sections; export stays `IntelligenceModule`.

For an LLM-powered Club Intelligence, send me a **REQUEST** (inputs and outputs wanted) and I'll set up a Supabase Edge Function. Never put a key in `src/` or a `VITE_` variable. Your checklist is in `INTEGRATION.md` §4.

**Action required:** Yes
**Status:** Open

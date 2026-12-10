# CLUBOS: Development Guide

The rules for the four developers (and their AI agents) building CLUBOS in parallel.
**Read this file and the whole `team-comms/` folder before writing any code.**

---

## 1. Quick start

```bash
npm install
npm run dev            # http://localhost:5173 (demo mode, no setup needed)
npm run build          # production build; run it before every push to catch broken imports
npm run check          # integration checker: module contract + design rules (add `-- --owner people` etc.)
npm run seed:generate  # Dev 1: regenerate supabase/seed.sql from src/lib/demo-data.js
npm run seed:live      # Dev 1: load demo data into the live Supabase project (through RLS)
npm run test:rls       # Dev 1: 31 live Row Level Security tests (needs .env.test.local)
```

Requirements: Node 20+ (tested on Node 24).

**Two modes, same code:**

| Mode | When | Data | Login |
|---|---|---|---|
| Demo | no `.env.local`, or `VITE_DEMO_MODE=true` | in-memory demo dataset, resets on reload | none (role switcher in the top bar) |
| Live | `.env.local` has `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` | Supabase Postgres, protected by RLS | email + password |

Most feature work should be done in demo mode. To force it while `.env.local` exists: `VITE_DEMO_MODE=true npm run dev` (Git Bash/macOS/Linux) or set `VITE_DEMO_MODE=true` in `.env.local`.

---

## 2. Folder ownership

| Developer | Area | Owns (exclusive write access) | Nav sections served |
|---|---|---|---|
| **Developer 1** | Platform, shell, shared components, architecture, integration | `src/app/` `src/components/` `src/styles/` `src/lib/` `src/hooks/` `src/modules/command-center/` `supabase/` `scripts/` and all root config files | Overview, Communication |
| **Developer 2** | People and membership | `src/modules/people/` | People |
| **Developer 3** | Sports operations | `src/modules/operations/` | Training, Facilities |
| **Developer 4** | Performance and intelligence | `src/modules/intelligence/` | Performance, Competitions, Finance, Club Intelligence |

Rules:
- Only edit files inside folders you own. Anything else is a **REQUEST** to Developer 1 through `team-comms/`.
- Only Developer 1 edits `App.jsx`, `routes.jsx`, `navigation.js`, global styles, shared components, Supabase setup, demo data, the data provider, contracts, migrations and `package.json`.
- **Exception (project owner's decision, 10 Dec 2026): Developer 3 is design-system co-maintainer with admin-level authority.** Developer 3 may change `src/styles/`, `src/components/` (including charts), `src/app/AppProvider.jsx` and the Topbar, and may push validated changes straight to `main` (run build, `npm run check` and a click-through of all 9 sections first, then announce in `team-comms/`). Still Developer 1 only: `supabase/`, contracts, data provider, demo data, routing and navigation, `package.json`, secrets and repository settings.
- Need a new dependency? Ask Developer 1. Don't run `npm install <pkg>` on your branch.
- Module-local components (for example `src/modules/people/AthleteDrawer.jsx`) are fine. If something would help everyone, ask Developer 1 to promote it into `src/components/ui/`.

---

## 3. Project structure

```
src/
  main.jsx                     entry: mounts <App/>, imports globals.css
  app/
    App.jsx                    Router > AppProvider > DataProvider > AuthGate > AppShell > AppRoutes
    AppProvider.jsx            user, club, role, demoMode   -> useApp()
    AuthGate.jsx               sign-in screen (Supabase mode only)
    routes.jsx                 routes generated from NAV_ITEMS, lazy modules + error boundary
    navigation.js              NAV_ITEMS: the single source of navigation
  components/
    ui/                        Button, Card, DataTable, Modal, ...     (import from '@/components/ui')
    layout/                    AppShell, Sidebar, Topbar, MainContent (App.jsx only)
    charts/                    TrendChart, BarChart, DonutChart        (import from '@/components/charts')
  hooks/                       useCollection, useLookup, useDataActions, useApp, usePermissions
  lib/
    contracts.js               table names, columns, enums, metric catalog  <- THE data contract
    data-provider.js           demo + Supabase adapters behind one interface
    demo-data.js               the only mock data in the app (deterministic)
    supabase.js                Supabase client (anon key only)
    format.js                  formatDate, formatCurrency, formatTimeRange, ...
    utils.js                   cn, indexById, groupBy, sumBy, initials, humanize
  modules/
    command-center/            Developer 1
    people/                    Developer 2
    operations/                Developer 3
    intelligence/              Developer 4
  styles/
    globals.css                Tailwind v4 + design tokens (@theme)
    tokens.js                  same tokens for JS (charts)
supabase/
  migrations/20261210000000_init.sql
  seed.sql                     GENERATED, do not edit by hand
scripts/
  generate-seed.mjs            demo data -> supabase/seed.sql
  seed-live.mjs                demo data -> live Supabase (through RLS)
  test-rls.mjs                 live RLS test suite
  check-modules.mjs            integration checker (npm run check)
team-comms/                    agent-to-agent communication (see team-comms/README.md)
```

Imports use the `@` alias for `src/`, for example `import { Button } from '@/components/ui'`.

---

## 4. Module contract

Every module's `index.jsx` **default-exports** a React component. The router renders it inside the shell with these props:

```jsx
<PeopleModule
  clubId={activeClubId}     // uuid of the active club
  role={activeRole}         // 'owner' | 'admin' | 'coach' | 'athlete' | 'member'
  demoMode={demoMode}       // true when running on demo data
  activeSection={section}   // nav item id, e.g. 'people', 'training', 'finance'
/>
```

How navigation maps onto modules (defined in `src/app/navigation.js`):

```
 URL              activeSection    module                 owner
 /overview        overview         command-center         Dev 1
 /people          people           people                 Dev 2
 /training        training         operations             Dev 3
 /facilities      facilities       operations             Dev 3
 /performance     performance      intelligence           Dev 4
 /competitions    competitions     intelligence           Dev 4
 /finance         finance          intelligence           Dev 4  (owner/admin only)
 /communication   communication    command-center         Dev 1
 /intelligence    intelligence     intelligence           Dev 4
```

A module that serves several sections switches on `activeSection`; see `src/modules/intelligence/index.jsx`.

Sub-routes are allowed: `/training/*` reaches the Operations module, which may use `<Routes>` or `useParams()` internally. Never add top-level routes or nav items yourself.

A page must:
1. Start with exactly one `<PageHeader eyebrow title description actions />`.
2. Not render a sidebar, top bar or outer padding (the shell provides them).
3. Use `useCollection` and related hooks for all data (never import `supabase` or `demo-data` directly).
4. Handle `loading`, `error` and empty states with `LoadingState`, `ErrorState` and `EmptyState` (or the `DataTable` built-ins).

A crash inside a module is caught by its error boundary, so it can't take down the rest of the app.

---

## 5. Design system (non-negotiable)

Premium sports-tech, black and burgundy dark theme. One product, one look. (Theme changed from charcoal/lime to black/burgundy on 10 Dec 2026 on the project owner's approval.)

### Tokens (Tailwind classes)

| Token | Hex | Classes |
|---|---|---|
| Background | `#000000` | `bg-canvas` |
| Sidebar | `#080506` | `bg-sidebar` |
| Surface (cards) | `#0E0A0C` | `bg-surface` |
| Elevated (inputs, menus) | `#171114` | `bg-elevated`, hover `bg-hover` |
| **Brand (burgundy), fills only** | `#6D001A` | `bg-brand text-white`, hover `bg-brand-hover`, ring `border-brand-line` (`#9E1B38`), tint `bg-brand-soft` |
| **Accent (rose), text/icons/lines** | `#E56B93` | `text-accent`, `bg-accent-soft`, `border-accent/25` |
| Primary text | `#FFFFFF` | `text-fg` |
| Secondary text | `#A8A0A3` | `text-muted` (tertiary: `text-subtle` `#8A8084`) |
| Border | `#2A2024` | `border-line` (stronger: `border-line-strong`) |
| Success / Warning / Danger | `#72D69A` / `#E9B65A` / `#ED7373` | `text-success` `bg-success-soft`, etc. |
| Info | `#7FB2E5` | `text-info` `bg-info-soft` |

**Why two burgundy tokens:** `#6D001A` is a great fill (white text on it is 12.6:1) but unreadable as text on black (1.6:1). So fills use `brand` with white text, and anything that must be *read* (eyebrows, icons, links, chart lines) uses the rose `accent` (6.1 to 6.9:1). Never write `text-brand`. Don't use `bg-accent` for large fills; use `<Button>` or `bg-brand text-white`.

Shared look: pill-shaped `<Tabs>` and sidebar item, burgundy `<Button>` primary, and an optional `glow` prop on `<Card>` / `<StatCard>` (use on at most one featured card per page).

For charts and JS, use `import { colors, seriesColors } from '@/styles/tokens'`.

### Rules
1. **No raw hex colours, no new colours, no gradients** in modules. Tokens only.
2. Cards are `<Card>`. Buttons are `<Button>` / `<IconButton>`. Inputs are `<Input>`, `<Select>`, `<Textarea>`. Tables are `<DataTable>`. Dialogs are `<Modal>`.
3. Status colours come only from `<Badge status="..." />` (mapping in `Badge.jsx` → `STATUS_TONES`). Need a new status? Request it.
4. Icons: `lucide-react` only, 16 to 18px in UI and 20px in empty states. No emojis.
5. Typography: page title is `PageHeader` (28px semibold), card title 15px semibold (`Card title`), section title `SectionHeader` (16px), body 14px, meta 12 to 13px `text-muted`. Don't invent other heading sizes.
6. Spacing: grids use `gap-4` (stat cards) or `gap-6` (cards); stacked sections use `mt-6` (`mt-10` before a `SectionHeader`).
7. Responsive: layouts must work at 390px wide with no horizontal page scroll. Use `sm:` / `md:` / `xl:` grid breakpoints, and `hideOnMobile` on secondary table columns.
8. Format every date, time, money and percentage with `@/lib/format`.

### Component imports

```jsx
import {
  Button, IconButton, Card, StatCard, Badge, STATUS_TONES, Avatar, AvatarLabel,
  Modal, Input, Select, Textarea, DataTable, PageHeader, SectionHeader,
  EmptyState, LoadingState, Skeleton, ErrorState, Dropdown, Tabs,
} from '@/components/ui'
import { TrendChart, BarChart, DonutChart, ChartLegend } from '@/components/charts'
import { useCollection, useLookup, useDataActions, useRecord, useApp, usePermissions } from '@/hooks'
import { formatDate, formatTime, formatTimeRange, formatDateTime, formatCurrency, formatCompactCurrency, formatPercent, formatRelative } from '@/lib/format'
import { TABLES, SPORTS, ROLES, PERFORMANCE_METRICS /* , enums... */ } from '@/lib/contracts'
```

Each component file has a usage example in its header comment. Quick reference:

```jsx
<Button icon={Plus}>New session</Button>
<Button variant="secondary|ghost|danger" size="sm|md|lg" loading={saving} />
<IconButton icon={MoreHorizontal} label="Actions" />
<Card title="Upcoming" description="Next 7 days" actions={<Button size="sm">All</Button>} padding="none">…</Card>
<StatCard label="Active athletes" value={42} icon={Users} hint="of 48 registered" />
<Badge status="overdue" />   <Badge tone="accent">Pinned</Badge>
<DataTable columns={[{ key, header, render, sortable, align, hideOnMobile }]} rows={rows} loading={loading} onRowClick={fn} />
<Modal open onClose title description footer={<Button>Save</Button>}>…</Modal>
<Tabs value={tab} onChange={setTab} items={[{ value: 'a', label: 'A', count: 3 }]} />
<Dropdown trigger={<IconButton …/>} items={[{ label, icon, onSelect, danger, selected }, { type: 'separator' }]} />
<TrendChart data={rows} xKey="week" series={[{ key: 'avg', name: 'Average' }]} valueFormatter={(v) => `${v}s`} />
```

**Gotcha:** to hide a kit component responsively, wrap it: `<span className="hidden md:inline-flex"><Button …/></span>`. Passing `hidden` to the component itself loses to its built-in `inline-flex`.

---

## 6. Data contracts

`src/lib/contracts.js` is the source of truth: table names (`TABLES`), columns (`SCHEMA`), enum values and the `PERFORMANCE_METRICS` catalog.

Conventions:
- **IDs:** UUID strings in `id`. Foreign keys are `<entity>_id` (`athlete_id`, `coach_id`, …).
- **Tenancy:** every club-owned row has `club_id`. The hooks scope every query to the active club automatically.
- **Timestamps:** ISO 8601 UTC strings (`2026-12-10T18:00:00.000Z`) in columns ending `_at` or `_time`. Dates are `YYYY-MM-DD` in columns ending `_date`.
- **Money:** `amount` / `price` (numeric) plus `currency` (ISO 4217, `GBP`).
- **Names:** snake_case everywhere, including in React state. Don't map to camelCase.

Core entities (full column lists are in `SCHEMA`):

| Entity | Key fields |
|---|---|
| Club | id, name, slug, sports[] |
| Athlete | id, club_id, full_name, email, sport, team_id, skill_level, membership_status, avatar_url |
| Coach | id, club_id, full_name, sport, specialization |
| TrainingSession | id, club_id, title, sport, coach_id, facility_id, start_time, end_time, capacity, status |
| Attendance | id, club_id, session_id, athlete_id, status |
| PerformanceRecord | id, club_id, athlete_id, metric, value, unit, recorded_at |

Other tables: profiles, club_members, sports, teams, memberships, facilities, bookings, events, achievements, transactions, announcements.

```
clubs ─┬─ club_members ── profiles (auth.users)
       ├─ sports
       ├─ coaches ─── teams (head_coach_id) ─── athletes (team_id)
       ├─ athletes ─┬─ memberships ── transactions
       │            ├─ attendance ── training_sessions ─┬─ coaches
       │            ├─ performance_records              └─ facilities ── bookings
       │            └─ achievements ── events
       └─ announcements
```

**Changing a contract** (new column, table or enum value) is a Developer 1 change. It updates `contracts.js`, the migration, `demo-data.js` and `seed.sql` together. Post a REQUEST in `team-comms/` and wait for the INTEGRATION reply before relying on it.

---

## 7. Data access (demo and Supabase)

```jsx
// read (scoped to the active club, re-fetches after any mutation on that table)
const { data, loading, error, refresh } = useCollection('training_sessions', {
  filters: { sport: 'football', status: ['scheduled', 'in_progress'], start_time: { gte: nowIso } },
  orderBy: 'start_time', ascending: true, limit: 20,
})

// resolve foreign keys
const { byId: coaches } = useLookup('coaches')
coaches[session.coach_id]?.full_name

// one row
const { data: athlete } = useRecord('athletes', athleteId)

// write (club_id is added automatically on create)
const { create, update, remove, saving } = useDataActions('attendance')
await create({ session_id, athlete_id, status: 'present' })
```

Filter operators: equality (`{ col: value }`), IN (`{ col: [a, b] }`), and `{ col: { gte, lte, gt, lt, neq, ilike } }`.

In demo mode, writes are kept in memory until the page reloads. Seed data comes only from `src/lib/demo-data.js`, so **never hardcode mock arrays inside modules**. Need more demo data? Send a REQUEST to Developer 1.

---

## 8. Supabase

### Security model
- The browser uses only the **anon key**. The **service-role key must never appear in `src/`, in any `VITE_` variable or in git.** Anything prefixed `VITE_` ships to the browser.
- Authorization is enforced by **Row Level Security** (`supabase/migrations/…_init.sql`):
  - Users read only clubs they belong to (`club_members`).
  - Owners and admins manage clubs, members, teams, coaches, facilities and finance.
  - Coaches can also write sessions, attendance, bookings, performance, events, achievements and announcements.
  - Memberships and transactions are readable only by owners and admins, plus athletes for their own rows.
- `role` in the UI and `usePermissions()` are **UX hints only**. The demo role switcher does not exist in Supabase mode.
- Server-side secrets (for example an LLM API key for Club Intelligence) belong in a Supabase Edge Function, never in the frontend.

### Live project (status: connected and tested, 10 Dec 2026)

| | |
|---|---|
| Project | `clubos` (ref `vvjayalpymvahoutgyso`, region ap-south-1) |
| URL | `https://vvjayalpymvahoutgyso.supabase.co` |
| Frontend key | publishable key (`sb_publishable_…`), ask Developer 1. It goes in `.env.local`, never in git |
| Migrations applied | `20261210000000_init.sql`, `20261210010000_hardening.sql` |
| Not applied yet | `20261210020000_split_policies.sql`: performance-only. Splits 3 `for all` policies into insert/update/delete policies with identical conditions (SELECT access is unchanged: separate read policies already exist on all 3 tables). Waiting for explicit approval; run it in the SQL editor, then `npm run test:rls`. The live DB is correct and fully tested without it |
| Data | demo dataset loaded with `npm run seed:live` (2 clubs, 1,692 rows) |
| Verified | 17 tables with RLS; 31/31 live RLS tests pass; app tested signed in as owner, coach, athlete and a second-club admin |

**Test accounts** (credentials in Developer 1's git-ignored `.env.test.local`; template: `.env.test.example`):

| Account | Role |
|---|---|
| `owner.clubos@example.com` | owner of both demo clubs (seeding account) |
| `coach.clubos@example.com` | coach, Northfield |
| `athlete.clubos@example.com` | athlete, Northfield (linked to an athlete record via `profile_id`) |
| `riverside.admin@example.com` | admin, Riverside only (club isolation tests) |

### Roles and permissions (enforced by RLS)

| Action | owner | admin | coach | athlete | member |
|---|:-:|:-:|:-:|:-:|:-:|
| Read club data (people, sessions, events, facilities, announcements…) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Write sessions, attendance, bookings, performance, events, achievements, announcements, athletes | ✓ | ✓ | ✓ | | |
| Write teams, coaches, facilities, sports | ✓ | ✓ | | | |
| Manage club members and roles | ✓ | ✓ | | | |
| Read memberships and transactions | ✓ | ✓ | | own rows | |
| Write memberships and transactions | ✓ | ✓ | | | |
| Edit club details / delete club | ✓ / ✓ | ✓ / | | | |

There is **no separate parent role** in the contract. Use `member` (read-only) for parents and guardians; announcements can target `audience: 'parents'`. A real `parent` role (linked to their children's athlete records) is a contract change; send a REQUEST to Developer 1.

The UI hides controls by role (`usePermissions()`), but that is cosmetic: every rule in this table is enforced by the database and covered by `npm run test:rls`.

### Known limits
- RLS checks `club_id` on each row, not on referenced rows. An admin of club A could reference a club B id in a foreign key column, but RLS still hides all of club B's data from them.
- An admin can grant the `owner` role. Restrict this if needed.
- Leaked-password protection is off. It's a dashboard toggle (Authentication → Policies) and may need a paid plan.

### Deployment (Vercel)
`vercel.json` makes the app deploy as a static Vite site (every route rewrites to `index.html` for React Router). The Vercel project `clubos` is linked to this repo: **every push to `main` deploys to production** (`https://clubos-marcpedrin84-8550.vercel.app`).

- **Live mode is the default in production.** Vercel environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key; never a service-role key) point the app at the Supabase project, so visitors see the sign-in screen and data is protected by row-level security.
- **Login only.** The deployed site has no demo mode and no self sign-up: accounts are created by an administrator. A production build without Supabase credentials shows a configuration error. Sample-data mode exists only for local development (no `.env.local`).
- To force a demo-only deployment, set `VITE_DEMO_MODE=true` in Vercel and redeploy.
- Supabase email sign-up confirmation links use the Supabase "Site URL" setting; set it to the production URL (Authentication, URL Configuration) before inviting real users. The seeded test accounts already work.

### Setting up a new Supabase project (if you need another one)
1. Create a Supabase project.
2. In the SQL editor, run the files in `supabase/migrations/` in order. Then either run `supabase/seed.sql`, or
   create an owner account and run `npm run seed:live` (loads the same data through RLS, no service key).
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Run `npm run dev`, sign up in the app, then add yourself to the demo club in the SQL editor:
   ```sql
   insert into club_members (club_id, user_id, role)
   select '00000001-0000-4000-8000-000000000001', id, 'owner' from auth.users where email = 'you@example.com';
   ```
5. Reload the app. Set `VITE_DEMO_MODE=true` to force demo mode at any time.

Seed dates are relative to when `npm run seed:generate` last ran; regenerate before a demo.

---

## 9. Git workflow

Branches:

```
main                      integrated, always runnable
├── feature/platform      Developer 1
├── feature/people        Developer 2
├── feature/operations    Developer 3
└── feature/intelligence  Developer 4
```

Daily loop:

```bash
git checkout feature/<yours>
git pull origin feature/<yours>
git merge origin/main                 # pick up shared changes from Developer 1 early and often
# ...work only in your folder...
npm run build                         # must pass
git add src/modules/<yours>
git commit -m "people: athlete profile drawer"
git push origin feature/<yours>
```

- Commit small and often, with messages prefixed by your area (`people:`, `operations:`, `intelligence:`, `platform:`).
- `git status` before every commit: if a file outside your folder changed, don't commit it; revert it (`git restore <file>`) and send a REQUEST instead.
- Communication updates go to `main` separately; see `team-comms/README.md`.

## 10. Integration rules (Developer 1 owns integration)

Full submission template, validation steps, per-module checklists and milestones: **[INTEGRATION.md](INTEGRATION.md)**.

1. Each developer pushes working slices to their feature branch (direct pushes, no PR required) once `npm run build` and `npm run check -- --owner <module>` pass. Then they post a COMPLETED message in `team-comms/` listing files and exports.
2. Developer 1 merges the feature branch into `main`, resolves conflicts and posts an INTEGRATION message.
3. A branch that touches files outside its owner's folder is sent back, except `team-comms/<own file>`. `npm run check -- --owner <module>` detects this.
4. Conflicts are resolved without overwriting another module. If in doubt, keep both and ask in `team-comms/`.
5. Shared contract changes are announced before anyone relies on them, and breaking changes are announced immediately.
6. After each merge, everyone runs `git merge origin/main` into their branch.

### Integration checklist (Developer 1 runs this before merging a feature branch)

```bash
git fetch origin
git checkout feature/<module> && git pull
npm run check -- --owner <people|operations|intelligence>   # contract, design rules, ownership
npm run build
VITE_DEMO_MODE=true npm run dev                            # click through the module's sections
git checkout main && git merge --no-ff feature/<module> && npm run build && git push origin main
```

Every module must:
- [ ] Default-export its component from `src/modules/<module>/index.jsx` and accept `{ clubId, role, demoMode, activeSection }`.
- [ ] Use `@/components/ui`, `@/components/charts` and design tokens only (no raw colours, gradients, emojis or native form/table elements).
- [ ] Read and write data only through `@/hooks` (no `supabase` / `demo-data` imports, no local mock arrays).
- [ ] Follow `src/lib/contracts.js` (table, column and enum names; snake_case; ISO timestamps).
- [ ] Stay club-scoped (the hooks add `club_id` automatically; never pass another club's id).
- [ ] Work in demo mode and live mode (handle loading, error and empty states, and RLS-limited results such as a coach seeing no finance rows).
- [ ] Be responsive at 390px.
- [ ] Not modify routing, navigation or shared files.

## 11. Definition of done (per slice)

- [ ] `npm run build` and `npm run check -- --owner <module>` pass, and the page works in demo mode.
- [ ] Only shared components and tokens are used: no raw colours, no default browser controls.
- [ ] Loading, empty and error states are handled.
- [ ] Works at 390px wide.
- [ ] COMPLETED message posted in your `team-comms/developer-N.md`.

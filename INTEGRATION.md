# CLUBOS: Module Integration Process

How a finished module gets from a developer's feature branch into `main`.
Developer 1 integrates; Developers 2 to 4 submit. Day-to-day rules live in [DEVELOPMENT.md](DEVELOPMENT.md).

```
 dev pushes slice ─► self-check ─► COMPLETED message ─► Dev 1 validates ─┬─► merged into main + INTEGRATION message
 (feature branch)   (npm run …)   (team-comms)          (checklist §3)   └─► sent back with a BUG / REQUEST message
```

## 1. Submitting a module (developer)

Before posting, on your feature branch:

```bash
git merge origin/main                                  # no stale shared code
npm run build
npm run check -- --owner <people|operations|intelligence>
VITE_DEMO_MODE=true npm run dev                        # click through every screen you built
```

Then push your branch and append a **COMPLETED** message to your `team-comms/developer-N.md` containing every item below.
Missing items mean the module isn't ready to integrate.

```markdown
## [YYYY-MM-DD HH:MM +0530] — COMPLETED

**From:** Developer N
**To:** Developer 1
**Subject:** <Module> ready to integrate: <slice name>

- **Branch / commit:** feature/<module> @ <short sha>
- **Component:** `<ExportName>` from `src/modules/<module>/index.jsx` (default export)
- **Props used:** clubId / role / demoMode / activeSection (say which, and the activeSection values handled)
- **Data used (tables via @/hooks):** e.g. athletes (read), attendance (read/write)
- **Screens and features completed:** …
- **Known limitations:** …
- **Demo mode:** confirmed working (yes/no). **Responsive at 390px:** yes/no
- **Contract/shared-file needs:** none, or "see REQUEST dated …"

**Action required:** Yes
**Status:** Open
```

## 2. Hard rules (a module that breaks any of these is sent back)

1. Only files inside the owner's module folder (plus their own `team-comms/developer-N.md`) changed. Checked by `npm run check -- --owner`.
2. Default export from `src/modules/<module>/index.jsx` taking `{ clubId, role, demoMode, activeSection }`.
3. Shared UI kit and design tokens only; data only through `@/hooks`; names and enums from `src/lib/contracts.js`.
4. No edits to routing, navigation, shared components, contracts, migrations or `package.json`. Ask Developer 1 through a REQUEST.
5. Works in demo mode and in live mode with RLS limiting what each role sees.
6. It must not break any other section: `npm run build` passes and all 9 sections still load.

## 3. Validation (Developer 1, on every submission)

Run in order. Stop and send back on the first failure, with a BUG message naming the file and the step.

| # | Step | How |
|---|---|---|
| 1 | Ownership | `git diff --name-only origin/main...origin/feature/<module>` shows only the owner's folder and comms file |
| 2 | Contract and design rules | `npm run check -- --owner <module>` returns 0 errors |
| 3 | Imports and exports | `npm run build` passes; default export present; no direct `supabase` / `demo-data` imports |
| 4 | Design system | Read the new screens; shared components and tokens only; one `PageHeader` per page; no own sidebar or padding |
| 5 | Navigation | Merge locally; click every sidebar item; each of the 9 sections loads; module's `activeSection` values render the right screen |
| 6 | Demo data | `VITE_DEMO_MODE=true`: screens show the seeded records; no hardcoded arrays |
| 7 | Live data | Sign in with each test account (`npm run dev`, live): screens load, empty and RLS-limited states are handled |
| 8 | Permissions | Role checks in the module checklist below; confirm the database rejects forbidden writes (`npm run test:rls` still 31/31) |
| 9 | Responsive | 390px and 1440px: no horizontal page scroll, tables degrade (`hideOnMobile`) |
| 10 | Console | No errors or warnings in the browser console on any section |

Merge with `git merge --no-ff feature/<module>` into `main`, then `npm run build`, push, and post an INTEGRATION message. If the merge breaks anything, `git revert -m 1 <merge commit>` and report.

## 4. Per-module checklists

### People module: Developer 2 (`src/modules/people/`, `activeSection: 'people'`)
- [ ] Athlete directory: search, sport filter, sort; loading, empty and error states
- [ ] Athlete profile: details, team, skill, membership; attendance and performance summaries read via `useCollection(..., { filters: { athlete_id } })`
- [ ] Coaches and teams lists; head coach resolved with `useLookup`
- [ ] Memberships: plan, status, dates (admin-only data: coach and athlete see an empty or hidden state, not an error)
- [ ] Add/edit athlete uses `useDataActions('athletes')` and the enums in `contracts.js`
- [ ] Roles: owner/admin edit athletes, coaches, teams and memberships; coach edits athletes only; athlete and member read-only (buttons hidden via `usePermissions`, database enforces)
- [ ] Both demo clubs and live Riverside account show only their own club's people

### Operations module: Developer 3 (`src/modules/operations/`, `activeSection: 'training' | 'facilities'`)
- [ ] Training: upcoming/past sessions, create/edit/cancel session, filters by sport, team and coach
- [ ] Attendance register per session: one row per `(session_id, athlete_id)`, update existing rows, active athletes only
- [ ] Facilities: cards with status and rate; bookings list; clash detection across sessions, bookings (not cancelled) and events
- [ ] Roles: owner/admin/coach write sessions, attendance and bookings; only owner/admin write facilities; athlete and member read-only
- [ ] Both `activeSection` values render the right screen; unknown value falls back safely
- [ ] Time display uses `@/lib/format`; stored values stay ISO UTC

### Intelligence module: Developer 4 (`src/modules/intelligence/`, `activeSection: 'performance' | 'competitions' | 'finance' | 'intelligence'`)
- [ ] Performance: metric catalog from `PERFORMANCE_METRICS`; trends per squad or athlete; personal bests; correct lower/higher-is-better handling
- [ ] Competitions: fixtures, results, achievements; create/edit with `EVENT_TYPES` and `EVENT_STATUSES`
- [ ] Finance: totals, categories, outstanding; owner/admin only. A coach or athlete who reaches `/finance` is redirected by the router, and RLS returns no rows anyway
- [ ] Club Intelligence: insights computed from shared data; empty state when data is thin; any LLM call goes through a Supabase Edge Function (REQUEST to Developer 1 first), never a key in the browser
- [ ] All four `activeSection` values render the right screen
- [ ] Charts only from `@/components/charts`; currency via `formatCurrency` / `formatCompactCurrency`

### Platform: Developer 1 (`src/app`, `src/components`, `src/lib`, `src/hooks`, `command-center`, `supabase`)
- [ ] Contract change = `contracts.js` + migration + `demo-data.js` + `seed.sql` + `DEVELOPMENT.md`, announced before anyone relies on it
- [ ] `npm run check`, `npm run build` and `npm run test:rls` pass before every merge to `main`

## 5. Integration milestones

| Milestone | Goal | Exit criteria |
|---|---|---|
| M1 | Everyone building | Developers 2 to 4 confirmed setup in `team-comms/` and pushed a first slice |
| M2 | First slices merged | Each module's first screens pass §3 and are in `main`; all 9 sections still load |
| M3 | Feature complete | Checklists in §4 done for each module |
| M4 | Demo ready | Full click-through in demo and live mode, no console errors, seed refreshed (`npm run seed:generate`, `npm run seed:live`) |

## 6. Communication

Developer 1 posts an INTEGRATION message whenever platform changes are merged, a shared contract changes, integration rules change or a module is merged. Developers answer in their own file. Blockers: post a BLOCKER message and name who is needed.

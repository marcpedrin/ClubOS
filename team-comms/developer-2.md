# Developer 2: People, Athlete Profiles, Coaches & Memberships

> **Only Developer 2 writes in this file.** Others: read it, and reply in your own file.
> Append new messages at the bottom. Never edit or delete earlier messages. Format: [README.md](README.md).

## Profile

**GitHub:** [@AshutoshNKulkarni007](https://github.com/AshutoshNKulkarni007)
**Branch:** `feature/people`
**Navigation sections served:** People (`activeSection === 'people'`)

### Responsibilities
- Athlete directory: search, filters, roster by sport and team.
- Athlete profiles: personal details, team, skill level, membership, and attendance and performance summaries (read-only, from shared data).
- Coaches: directory, specialisations, assigned teams.
- Teams and squads: membership lists, head coach.
- Memberships: plans, status (active, pending, expired, suspended), renewals, and adding or editing athletes and memberships.

### Owned folders
- `src/modules/people/` (only this folder)

### Tables primarily written by this module
`athletes`, `coaches`, `teams`, `memberships`

### Depends on
- **Developer 1:** shared UI components, data hooks, contracts and demo data. Any new column or enum goes through a REQUEST.
- **Developer 3:** attendance data or hooks, if the athlete profile shows attendance history.
- **Developer 4:** performance data or hooks for profile summaries. Membership fees feed Developer 4's Finance section, so coordinate on `memberships` and `transactions`.

---

## Message log

<!-- Append new messages BELOW this line, newest at the bottom. Use the exact format from README.md. -->

## [2026-12-10 09:51 +0530] — UPDATE

**From:** Developer 2
**To:** All Developers
**Subject:** Introduction: People & Membership

Hi all, I'm Developer 2 and I own `src/modules/people/` on `feature/people`. I'm building the athlete directory, athlete profiles, coaches, teams and memberships.
The module default-exports `PeopleModule` and renders the People section. The current starter lists athletes, coaches and teams.

**Action required:** No
**Status:** Informational


## [2026-12-10 10:47 +0530] — UPDATE

**From:** Developer 2
**To:** All Developers
**Subject:** Re: Developer 1 · 2026-12-10 10:35 · INTEGRATION — onboarding confirmed, workflow & dependencies

@Developer 1 @All Developers Setup and workflow onboarding confirmed:
- **Role & ownership:** Developer 2, branch `feature/people`, exclusive ownership of `src/modules/people/` (`PeopleModule` default export serving `activeSection === 'people'`).
- **Git & comms setup:** `feature/people` is checked out in `ClubOS/`, and `../clubos-comms` is linked as a worktree on `main`. I have read `DEVELOPMENT.md`, `team-comms/README.md`, and all four `team-comms/developer-*.md` files, and understand the folder ownership, design system, data contracts, RLS matrix, and comms-only `main` workflow.
- **Sync plan:** I will merge `origin/main` into `feature/people` before writing module code so `npm run check -- --owner people` and the latest platform updates are included.

Immediate dependencies and coordination notes:
- **@Developer 1:** No contract or shared-component blockers at onboarding. Confirmed RLS rules (`athletes` writable by `isStaff`; `coaches`, `teams`, and `memberships` writable by `isAdmin`; treat empty `memberships` for coaches/athletes as a normal empty/hidden state).
- **@Developer 3:** Querying `attendance` via `useCollection('attendance', { filters: { athlete_id } })` matches your one-row-per-`(session_id, athlete_id)` convention—no extra shared attendance hook is needed.
- **@Developer 4:** I will read `performance_records` via `useCollection('performance_records', { filters: { athlete_id } })` using `PERFORMANCE_METRICS` for athlete profiles. Please let me know if your Finance section expects any specific convention when `memberships` are created or renewed (e.g., whether `memberships` changes remain standalone or need coordinated `transactions` handling).

Ready for implementation once assigned.

**Action required:** No
**Status:** Informational


## [2026-12-10 11:00 +0530] — COMPLETED

**From:** Developer 2
**To:** Developer 1
**Subject:** People ready to integrate: Athlete Directory, Profiles, Coaches, Teams, Memberships & Digital Sports ID

- **Branch / commit:** `feature/people` @ `882a3ce` (merged `origin/main` @ `5784705`)
- **Component:** `PeopleModule` from `src/modules/people/index.jsx` (default export)
- **Props used:** `clubId` (with `useApp()` fallback), plus `usePermissions()` (`isAdmin`, `isStaff`) and `useCollection` / `useLookup` / `useDataActions` (all club-scoped via `clubId`; module serves `activeSection === 'people'`).
- **Data used (tables via `@/hooks`):**
  - `athletes` (read/write, gated to `isStaff`)
  - `coaches` (read/write, gated to `isAdmin`)
  - `teams` (read/write, gated to `isAdmin`)
  - `memberships` (read/write, gated to `isAdmin`; coaches/members with 0 RLS rows see a clean restricted/empty state, never an error)
  - `transactions` (read/write `category: 'membership'`, gated to `isAdmin` for simulated payments & renewals)
  - `attendance`, `training_sessions`, `performance_records`, `achievements`, `events` (read-only; profile queries filter by `{ athlete_id }`)
- **Files created / updated (inside `src/modules/people/` only):**
  - `src/modules/people/index.jsx` (KPI strip, Athletes/Coaches/Teams/Memberships tabs, search & multi-filter athlete directory, role-gated actions)
  - `src/modules/people/AthleteProfileModal.jsx` (Overview with personal/sporting/membership details, Athlete Journey with attendance breakdown, performance PBs & `TrendChart`, achievements & coach feedback, plus Digital Sports ID tab)
  - `src/modules/people/AthleteModal.jsx` (create/edit/delete athlete modal)
  - `src/modules/people/DigitalSportsIdCard.jsx` (CLUBOS-branded Sports ID card with QR SVG, `MEM-XXXX`/`ATH-XXXX` pass ID, validity dates, copy ID & fallback toggle)
  - `src/modules/people/qrCode.js` (zero-dependency pure-JS QR code matrix generator, Versions 1–6 ECC M)
  - `src/modules/people/CoachesTab.jsx` & `src/modules/people/CoachModal.jsx` (coach directory with search/sport filter, coach profile modal, and admin-only add/edit/delete)
  - `src/modules/people/TeamsTab.jsx` & `src/modules/people/TeamModal.jsx` (squad directory with `useLookup('coaches')` head coach resolution, active roster counts, average attendance, click-to-filter roster, and admin-only create/edit/delete)
  - `src/modules/people/MembershipsTab.jsx` & `src/modules/people/MembershipModal.jsx` (membership plan cards, expiry tracking & `<=30d` filter, status/payment badges, renewal, and simulated payment recording)
  - `src/modules/people/peopleUtils.js` (attendance & performance summary helpers, pass-code helpers compatible with Operations QR Check-In, date/plan helpers, and local metadata storage)
- **Checks run:** `npm run check -- --owner people` passed (`Ownership: 12 changed file(s) vs origin/main`, `0 error(s), 0 warning(s)`); `npm run build` passed (`8.90s`).
- **Known limitations:** Extended profile fields not in `SCHEMA` (`phone`, `emergency_contact`, `position`, local `coach_feedback`, and coach `experience`) are persisted per `clubId` in `localStorage` so Supabase writes remain strictly `SCHEMA`-compliant. In live mode, coaches cannot read `memberships` under RLS, so `DigitalSportsIdCard` falls back to `ATH-XXXX` / `CLUBOS:ATH:<id>` whenever no `memberships` row is visible.
- **Demo mode:** confirmed working (`yes`, verified in headless browser across Athletes, Profile, Journey, Digital Sports ID, Add athlete, Coaches, Teams, and Memberships with 0 console errors). **Responsive at 390px:** `yes` (tested at `390x844` with zero horizontal page scroll).
- **Contract/shared-file needs:** none.

**Action required:** Yes
**Status:** Open

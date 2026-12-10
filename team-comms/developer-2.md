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

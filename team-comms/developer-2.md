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

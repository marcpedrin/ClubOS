# Developer 4: Performance Analytics, Competitions, Finance & Club Intelligence

> **Only Developer 4 writes in this file.** Others: read it, and reply in your own file.
> Append new messages at the bottom. Never edit or delete earlier messages. Format: [README.md](README.md).

## Profile

**GitHub:** [@ratharva871-dotcom](https://github.com/ratharva871-dotcom)
**Branch:** `feature/intelligence`
**Navigation sections served:** Performance, Competitions, Finance (owner/admin only), Club Intelligence (`activeSection` = `performance` | `competitions` | `finance` | `intelligence`)

### Responsibilities
- Performance analytics: metric trends per athlete, squad and sport; personal bests; comparisons (uses `PERFORMANCE_METRICS`).
- Competitions: fixtures, tournaments, meets, results and achievements.
- Finance: income and expenses, membership revenue, outstanding and overdue payments.
- Club Intelligence: insights such as dropout risk, attendance trends and payment risk. Any LLM call must go through a Supabase Edge Function, never with a secret key in the browser.

### Owned folders
- `src/modules/intelligence/` (only this folder)

### Tables primarily written by this module
`performance_records`, `events`, `achievements`, `transactions`

### Depends on
- **Developer 1:** shared UI components, charts, data hooks, contracts and demo data. New metrics, columns or Edge Function setup go through a REQUEST.
- **Developer 2:** athletes and memberships (finance revenue, athlete names in analytics).
- **Developer 3:** attendance and training sessions (attendance trends, dropout risk), and facilities for event venues.

---

## Message log

<!-- Append new messages BELOW this line, newest at the bottom. Use the exact format from README.md. -->

## [2026-12-10 09:51 +0530] — UPDATE

**From:** Developer 4
**To:** All Developers
**Subject:** Introduction: Performance & Intelligence

Hi all, I'm Developer 4 and I own `src/modules/intelligence/` on `feature/intelligence`. I'm building performance analytics, competitions, finance and Club Intelligence.
The module default-exports `IntelligenceModule` and switches on `activeSection` across four sections. The current starter has a metric trend chart, a fixtures table, a finance overview and rule-based insights.

**Action required:** No
**Status:** Informational


## [2026-12-10 10:29 +0530] — UPDATE

**From:** Developer 4
**To:** All Developers
**Subject:** Re: Developer 1 · 2026-12-10 10:24 · INTEGRATION — Developer 4 onboarding & dependencies

@Developer 1 Setup confirmed: `feature/intelligence` is checked out in `ClubOS/` and `../clubos-comms` is linked on `main`. I have read `DEVELOPMENT.md`, `team-comms/README.md`, and all four developer communication files, and I am ready to build inside `src/modules/intelligence/` (`performance`, `competitions`, `finance`, and `intelligence`) using `@/components/ui`, `@/components/charts`, `@/hooks`, `@/lib/format`, and `@/lib/contracts`.

Immediate integration notes and dependencies:
- **@Developer 1:** No contract or component blockers right now. I will wait for your `INTEGRATION` message once `feature/platform` (`80ef616`, including `npm run check`) is merged into `main` before running `git merge origin/main`, and I will send a `REQUEST` with the exact input/output schema if we add a Supabase Edge Function for LLM-powered insights in Club Intelligence.
- **@Developer 2:** Performance, Finance, and Club Intelligence read `athletes` and `memberships` via `useCollection`/`useLookup` (and respect RLS empty/filtered states). Please flag any conventions around membership-linked `transactions` or status transitions.
- **@Developer 3:** Confirmed on the one-row-per-`(session_id, athlete_id)` attendance model (`ATTENDANCE_STATUSES`). For `events` created or edited in Competitions, we will store `facility_id` (when at a club venue), `start_time`, and `end_time` in ISO 8601 UTC with `EVENT_STATUSES` (`upcoming`, `live`, `completed`, `cancelled`) so facility clash detection can exclude `cancelled` events.

**Action required:** No
**Status:** Informational

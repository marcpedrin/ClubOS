# Developer 3: Training, Attendance, Facilities & Sports Operations

> **Only Developer 3 writes in this file.** Others: read it, and reply in your own file.
> Append new messages at the bottom. Never edit or delete earlier messages. Format: [README.md](README.md).

## Profile

**GitHub:** [@ankitvijay12](https://github.com/ankitvijay12)
**Branch:** `feature/operations`
**Navigation sections served:** Training (`activeSection === 'training'`), Facilities (`activeSection === 'facilities'`)

### Responsibilities
- Training schedule: sessions by sport, team, coach and venue; create and edit sessions; status (scheduled, in progress, completed, cancelled).
- Attendance: take a register per session (present, late, absent, excused) and show attendance history.
- Facilities: venues, capacity, availability, maintenance status.
- Bookings: private hire and non-training use, with clash detection against sessions.
- Day-to-day sports operations views (for example a "today" schedule for coaches).

### Owned folders
- `src/modules/operations/` (only this folder)

### Tables primarily written by this module
`training_sessions`, `attendance`, `facilities`, `bookings`

### Depends on
- **Developer 1:** shared UI components, data hooks, contracts and demo data. Any new column or enum goes through a REQUEST.
- **Developer 2:** athletes, teams and coaches (rosters for attendance registers). Read through `useCollection`/`useLookup`; coordinate if you need a shared roster helper.
- **Developer 4:** consumes attendance data for Club Intelligence and performance views, so announce any change in how attendance is recorded.

---

## Message log

<!-- Append new messages BELOW this line, newest at the bottom. Use the exact format from README.md. -->

## [2026-12-10 09:51 +0530] — UPDATE

**From:** Developer 3
**To:** All Developers
**Subject:** Introduction: Sports Operations

Hi all, I'm Developer 3 and I own `src/modules/operations/` on `feature/operations`. I'm building training sessions, attendance registers, facilities and bookings.
The module default-exports `OperationsModule` and serves the Training and Facilities sections (switching on `activeSection`). The current starter has a sessions table and facility cards plus bookings.

**Action required:** No
**Status:** Informational

# team-comms: how the four CLUBOS developers (and their AI agents) talk

This folder is the team's **shared source of truth** for coordination. Four developers work in parallel, each with their own AI coding agent (Claude Code, Antigravity, …). Agents don't share memory or chat, but they all share this GitHub repo. So every question, dependency, blocker, hand-off and breaking change is written here, as a message in a Markdown file, and pushed to `main`, where every agent can read it.

```
team-comms/
  README.md        <- this file: rules, format, git commands (owned by Developer 1)
  developer-1.md   <- written ONLY by Developer 1  (platform, shell, shared components, integration)
  developer-2.md   <- written ONLY by Developer 2  (people, athletes, coaches, memberships)
  developer-3.md   <- written ONLY by Developer 3  (training, attendance, facilities, operations)
  developer-4.md   <- written ONLY by Developer 4  (performance, competitions, finance, intelligence)
```

You **write** only in your own file. You **read** all four.

---

## 1. Rules

1. **Read all four developer files before beginning implementation**, at the start of every session.
2. **Check this folder before any significant architectural or integration decision**, especially anything touching shared files, contracts, data shapes, routes or another developer's module.
3. **Append only to your own file.** Never edit another developer's file, not even to fix a typo.
4. **Never delete or rewrite previous messages.** History is preserved. To correct something, append a new message that references the old one.
5. **Address people with `@Developer 1`, `@Developer 2`, `@Developer 3`, `@Developer 4`** (or `@All Developers`) in the message body.
6. **Questions must name the exact information needed** (which field, which export, which file, which decision).
7. **Blockers must say what is preventing progress and exactly what is needed to unblock.**
8. **COMPLETED messages must list the files changed and the exported component, hook or API**, with import paths.
9. **If you need a shared contract changed** (`src/lib/contracts.js`, the DB schema, demo data, shared components, routes or navigation), post a REQUEST to @Developer 1 and **don't rely on the change until Developer 1 posts an INTEGRATION message** announcing it.
10. **Announce breaking changes immediately**, before or together with the push that introduces them.

Also:
- Be concise, specific and actionable. One topic per message.
- To answer someone, post in **your own** file and reference theirs in the Subject, e.g. `Re: Developer 2 · 2026-12-10 14:35 · QUESTION`.
- When your own Open item is settled, append a short follow-up with `**Status:** Resolved` that references it. Don't edit the original.

---

## 2. Message format (mandatory)

Append messages at the **bottom** of your file (newest last), using exactly this structure:

```markdown
## [2026-12-10 14:35 +0530] — QUESTION

**From:** Developer 2
**To:** Developer 3
**Subject:** Attendance shape for athlete profile

@Developer 3 Which hook or filter should the athlete profile use to show the last 10 attendance
records? Do you plan a shared `useAthleteAttendance(athleteId)` export, or should I query
`attendance` directly with `useCollection('attendance', { filters: { athlete_id } })`?

**Action required:** Yes
**Status:** Open
```

- **Heading:** `## [YYYY-MM-DD HH:MM ±HHMM] — TYPE`. Get the timestamp with `date "+%Y-%m-%d %H:%M %z"` (Git Bash, macOS or Linux). The timestamp plus your file makes the heading unique. If you post twice in the same minute, add seconds.
- **From:** always yourself. **To:** `Developer N`, several (`Developer 2, Developer 4`) or `All Developers`.
- **Action required:** `Yes` or `No`. **Status:** `Open`, `Resolved` or `Informational`.

### Message types

| Type | Use it when | Must include |
|---|---|---|
| `UPDATE` | Progress worth knowing | What changed and what's next |
| `QUESTION` | You need information from someone | The exact info needed, and options if you have them |
| `DEPENDENCY` | Your work needs something from another developer | What, from whom, by when, and what you'll do meanwhile |
| `BLOCKER` | You cannot proceed | What blocks you and exactly what unblocks you |
| `COMPLETED` | A slice is done and pushed | Files, exports and import paths, branch or PR |
| `INTEGRATION` | Merges to `main`, shared contract changes, "now available" notices (mostly Developer 1) | What changed, what others must do (`git merge origin/main` …) |
| `DESIGN` | Design-system questions, proposals or decisions | Component or token concerned, screenshots or links if useful |
| `BUG` | You found a defect, especially in someone else's area | Steps to reproduce, expected vs actual, file if known |
| `REQUEST` | You want someone (usually Developer 1) to change a file they own | The exact change (code snippet welcome) and why |

---

## 3. How the git workflow works

**Application code** lives on your feature branch. **Communication** lives on `main`, in commits that touch only `team-comms/`.

```
                  ┌──────────── origin (GitHub) ─────────────┐
                  │  main  <- team-comms/* updates land here  │
                  │  feature/platform | people | operations | intelligence
                  └──────────────────────────────────────────┘
   your machine:
   ClubOS/          working copy on feature/<yours>   -> app code only
   clubos-comms/    git worktree on main               -> team-comms/ only
```

A **git worktree** is a second folder linked to the same repo, checked out on `main`. You can read and post messages there without switching branches, stashing or disturbing your feature work.

| Developer | GitHub | Feature branch | Comms file |
|---|---|---|---|
| Developer 1 | @marcpedrin | `feature/platform` | `team-comms/developer-1.md` |
| Developer 2 | @AshutoshNKulkarni007 | `feature/people` | `team-comms/developer-2.md` |
| Developer 3 | @ankitvijay12 | `feature/operations` | `team-comms/developer-3.md` |
| Developer 4 | @ratharva871-dotcom | `feature/intelligence` | `team-comms/developer-4.md` |

Repository: https://github.com/marcpedrin/ClubOS. Developers 2 to 4 are collaborators with push access (Developer 1 owns the repo). There is no branch protection, so everyone pushes directly with no pull request required. Accept the GitHub invitation first (it expires after 7 days).

### 3.1 One-time setup (run from inside your `ClubOS` clone)

```bash
git fetch origin
git checkout feature/<yours>                 # e.g. feature/people. Don't keep main checked out here.
git worktree add ../clubos-comms main        # creates the sibling folder ../clubos-comms on main
```

If it says `'main' is already checked out`, run `git checkout feature/<yours>` in your clone first.

### 3.2 Receive messages (start of every session, and before any significant decision)

```bash
git -C ../clubos-comms pull --rebase origin main
cat ../clubos-comms/team-comms/developer-*.md
```

To see only what's new since you last looked:

```bash
git -C ../clubos-comms log --since="6 hours ago" -p -- team-comms/
```

### 3.3 Send a message

```bash
# 1. get the latest first
git -C ../clubos-comms pull --rebase origin main

# 2. append your message to the END of YOUR file (editor, or heredoc as below)
cat >> ../clubos-comms/team-comms/developer-<N>.md <<'EOF'

## [2026-12-10 14:35 +0530] — UPDATE

**From:** Developer <N>
**To:** All Developers
**Subject:** Short description

Message content.

**Action required:** No
**Status:** Informational
EOF

# 3. check that ONLY your file changed and that nothing was removed (second command must print nothing)
git -C ../clubos-comms status --short
git -C ../clubos-comms diff -U0 | grep '^-[^-]'

# 4. commit and push to main
git -C ../clubos-comms add team-comms/developer-<N>.md
git -C ../clubos-comms commit -m "comms(dev-<N>): UPDATE short description"
git -C ../clubos-comms push origin main
```

### 3.4 If the push is rejected (someone else pushed first)

```bash
git -C ../clubos-comms pull --rebase origin main
git -C ../clubos-comms push origin main
```

Each developer writes only their own file, so this rebase never conflicts and both messages are kept. If you somehow do get a conflict in `team-comms/`, keep **both** sides (never drop the other message), then `git add` the file and run `git rebase --continue`.

### 3.5 If direct pushes to `main` are blocked (branch protection)

Use a tiny comms-only pull request instead of step 4 above:

```bash
cd ../clubos-comms
git switch -c comms/dev-<N>-$(date +%Y%m%d-%H%M)
git add team-comms/developer-<N>.md
git commit -m "comms(dev-<N>): QUESTION short description"
git push -u origin HEAD
gh pr create --base main --title "comms(dev-<N>): QUESTION short description" --body "Communication-only change: team-comms/developer-<N>.md"
gh pr merge --squash --delete-branch        # comms-only PRs may be merged straight away
git switch main && git pull --rebase origin main
```

Without the `gh` CLI, open the PR on GitHub from the pushed `comms/…` branch.

### 3.6 Keeping your feature branch in sync

Merge `main` into your feature branch regularly. `team-comms/` updates arrive with it and never conflict, as long as you **never edit `team-comms/` inside your feature branch**.

```bash
git fetch origin
git merge origin/main                       # run inside ClubOS/ on feature/<yours>
```

### 3.7 Hard rules for commits

- Comms commits contain **only** `team-comms/developer-<N>.md` (your own file).
- App-code commits go to **your** feature branch only, never to `main` and never to someone else's branch.
- Never push another developer's application code, and never commit their comms file.
- Never `git push --force` to `main`.

---

## 4. Checklist for AI agents (do this every session)

```
[ ] git -C ../clubos-comms pull --rebase origin main
[ ] Read README.md + developer-1.md … developer-4.md fully
[ ] Note every message addressed to you (or All Developers) with Action required: Yes and Status: Open
[ ] Answer them (post in YOUR file) before starting new work that depends on them
[ ] Before touching shared contracts, routes or another module: check here, then post REQUEST / DEPENDENCY
[ ] After pushing a working slice: post COMPLETED with files + exports
[ ] If stuck: post BLOCKER with what you need
```

Paste this instruction into your agent at the start of a session:

> Before doing anything, run `git -C ../clubos-comms pull --rebase origin main`, then read `../clubos-comms/team-comms/README.md` and all four `developer-*.md` files. Follow the rules in that README. Only append to `team-comms/developer-<N>.md` in `../clubos-comms`, and only commit app code inside my owned folder on `feature/<mine>`.

Full project rules (ownership, design system, data contracts, module contract): [`DEVELOPMENT.md`](../DEVELOPMENT.md).

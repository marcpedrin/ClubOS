# Instructions for AI coding agents working on CLUBOS

Four developers build CLUBOS in parallel, each with their own AI agent. You are working for **one** of them.
If you don't know which developer you work for (1, 2, 3 or 4), **ask before doing anything else.**

## Before any work, every session
1. `git -C ../clubos-comms pull --rebase origin main`. If `../clubos-comms` doesn't exist, run the one-time setup in `team-comms/README.md` §3.1.
2. Read `team-comms/README.md` and **all four** `team-comms/developer-*.md` files (in `../clubos-comms`).
3. Act on messages addressed to your developer, or to All Developers, that say `Action required: Yes` and `Status: Open`.
4. Read `DEVELOPMENT.md` (ownership, module contract, design system, data contracts).

## Hard rules
- Edit application code **only** in your developer's owned folder (`DEVELOPMENT.md` §2), on their feature branch.
- Write messages **only** by appending to your developer's own `team-comms/developer-<N>.md`, inside `../clubos-comms` (on `main`). Never edit another developer's file and never rewrite or delete old messages.
- Shared files (`src/app`, `src/components`, `src/lib`, `src/hooks`, `src/styles`, `supabase`, `package.json`, …) belong to Developer 1. Others post a REQUEST in `team-comms/` instead of editing them.
- Check `team-comms/` before any architectural or integration decision. Announce breaking changes immediately.
- Use only `@/components/ui`, `@/components/charts`, the design tokens and `@/hooks`. No raw hex colours, no hardcoded mock data, no direct `supabase` import in modules.
- Never put a Supabase service-role key or any secret in frontend code or in a `VITE_` variable.

## Commands
```bash
npm install
npm run dev            # http://localhost:5173, demo mode
npm run build          # must pass before every push
npm run check -- --owner <people|operations|intelligence>   # must pass before every push (contract, design rules, ownership)
npm run seed:generate  # Developer 1 only: regenerate supabase/seed.sql from demo data
```

## After finishing a slice
`npm run build` and `npm run check -- --owner <module>`, commit your folder on your feature branch, push, then post a `COMPLETED` message (files and exports) in your comms file and push it to `main`.

Submitting a module for integration: follow `INTEGRATION.md` (COMPLETED message template and per-module checklist).

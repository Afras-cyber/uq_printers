# CLAUDE.md

This file provides guidance to Claude Code (and compatible AI coding agents) when working on **Unique Printers (`uniqueprinters.lk`)**.

## Primary Workflow & Tracking
- **Start at `docs/PROJECT_TRACKER.md` §0 (Handoff)**, then follow the tracker as the execution queue. Work one step (`S<phase>.<step>`) at a time in dependency order.
- **Read `AGENTS.md` in full** — it holds the Next.js `16.5.1` rules (must stay preserved), hard project invariants, multi-agent coordination rules, the Definition of Done, and the commands that work on this machine (§6).
- **Read `docs/Unique Printers – Technical Architecture & Build Plan.md`** (Sections 1–4 + the section referenced by your active step) and check `docs/figma/` PNG exports before building any UI.
- **Verify Next.js `16.5.1` APIs** in `node_modules/next/dist/docs/` instead of assuming older Next.js patterns (`proxy.ts`, `cacheComponents`, `'use cache'`, 2-arg `revalidateTag`, async `cookies()`/`params`/`searchParams`).

## Multi-Agent Working Rules
1. **Claim before editing:** Check the **Active Multi-Agent Claims** table in `docs/PROJECT_TRACKER.md` before starting. A `[-]` row marked **(released)** is free to continue. Mark your step with your agent/branch name and owned directories.
2. **Respect file ownership:** Keep edits scoped to your feature folder (`src/features/<name>/`) and route files. Coordinate updates to shared files (`package.json`, `src/messages/en.json`, `supabase/migrations/`, `src/types/database.ts`, `docs/PROJECT_TRACKER.md`) sequentially through the coordinator or one owner at a time.
3. **Database changes:** Every schema/RLS/RPC change requires a new timestamped file in `supabase/migrations/`, pgTAP coverage in `supabase/tests/`, `pnpm gen:types`, and `pnpm db:test`.
4. **Close the loop:** Before finishing a step, run the verification gate (`pnpm lint`, `pnpm typecheck`, `pnpm test`, and Playwright/pgTAP as required), update `docs/PROJECT_TRACKER.md` (`[x]`), and fix any drifted docs or ADRs (`docs/decisions/`) / issue notes (`docs/issues/`).

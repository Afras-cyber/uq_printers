---
name: execute-tracker-step
description: >-
  Execute a specific phase step (S<phase>.<step>) from docs/PROJECT_TRACKER.md
  with pre-flight checks, multi-agent claim safety, verification gates, and
  mandatory doc synchronization. Use when implementing any tracked step or
  coordinating multiple agents across steps.
---

# Execute Tracker Step

Follow this procedure whenever implementing a step from `docs/PROJECT_TRACKER.md`.

## 1. Pre-Flight Check
1. Read `docs/PROJECT_TRACKER.md` (§0 Handoff + Discrepancy Register + Active Multi-Agent Claims + target step).
2. Confirm all dependency phases/steps are marked `[x]` and the target step is `[ ]` (not already claimed `[-]` by another agent), or `[-]` with a **(released)** claim row.
3. Read `docs/Unique Printers – Technical Architecture & Build Plan.md` Sections 1–4 plus the section(s) named in the step.
4. If the step touches Next.js routing, caching, cookies, or `proxy.ts`, read the relevant doc in `node_modules/next/dist/docs/`.

## 2. Claim the Step (Multi-Agent Safety)
1. Update `docs/PROJECT_TRACKER.md`:
   - Change the target step from `[ ]` to `[-]`.
   - Add a row to **Active Multi-Agent Claims** (`Step ID`, `Agent/Owner`, `Branch`, `Owned Paths`, `Started`).
2. Keep edits strictly inside your owned paths. If you are a parallel worker and need keys in `src/messages/en.json` or doc updates, collect them in your final report unless you hold the lock on those shared files.

## 3. Implement
1. Follow `AGENTS.md` invariants (TypeScript `strict`, server-first, shared `zod` schemas, CSS variable tokens, `src/messages/en.json`, `Asia/Colombo` time, LKR integer cents).
2. Build in small commits/edits. Do not start the next phase early.

## 4. Verify Gate
Run the checks applicable to the step (all must pass with zero errors):
- Always: `pnpm lint` and `pnpm typecheck` and `pnpm test`
- If SQL/RLS/RPC changed: push dry run, type generation and pgTAP against the hosted dev DB (commands in `AGENTS.md` §6; never `supabase db reset`, ADR-003)
- If UI/routes changed: Playwright tests on both `mobile` (`390x844`) and `desktop` (`1440x900`), plus `axe` checks in light and dark modes.

## 5. Update & Fix Documents
1. Mark the step `[x]` in `docs/PROJECT_TRACKER.md` and remove/complete its row in **Active Multi-Agent Claims**.
2. If you resolved a discrepancy (`D1`–`D10`), mark it `[x]` and update `docs/Unique Printers – Technical Architecture & Build Plan.md`.
3. Record any architectural trade-off in `docs/decisions/` and any resolved bug/gotcha in `docs/issues/`.

# Antigravity Workspace Workflow – Unique Printers

This rule supplements `AGENTS.md` for Antigravity sessions (single agent, subagents, or `/swarm` workers).

## Tracker & Step Discipline
1. Always inspect `docs/PROJECT_TRACKER.md`, starting at §0 (Handoff), at the start of a task to identify the active phase, open discrepancies (`D1`–`D10`), and current step claims.
2. Never start a step whose dependencies in `docs/PROJECT_TRACKER.md` are still `[ ]`, or a step already claimed as `[-]` by another agent. A `[-]` step marked **(released)** is free to continue.
3. Use the project skills in `.agents/skills/` when relevant:
   - `execute-tracker-step` for running any `S<phase>.<step>` cleanly.
   - `figma-screen-build` for implementing UI screens/components from `docs/figma/`.
   - `supabase-migration-rls` for database migrations, RLS policies, RPCs, and pgTAP tests.

## Multi-Agent & Subagent Coordination
- **Scope isolation**: When delegating with `invoke_subagent` or `/swarm`, assign each worker a distinct step or feature folder (`src/features/<name>`) and explicit non-overlapping files.
- **Shared-file bottleneck**: Only the coordinator (or one designated worker at a time) should modify `docs/PROJECT_TRACKER.md`, `package.json`, `src/messages/en.json`, `src/types/database.ts`, or create `supabase/migrations/` files. Workers should return message/tracker/doc deltas if running in parallel.
- **Windows shell**: Use PowerShell 5.1 syntax (`;` instead of `&&`) and run `pnpm` package-changing commands outside sandbox if required by environment rules.

## Mandatory Close-Out
Before reporting any step complete:
- Run the step's verification gate (`pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm db:test` / Playwright when applicable; commands in `AGENTS.md` §6).
- Update `docs/PROJECT_TRACKER.md` (`[x]`, notes) and fix any drifted sections in `docs/Unique Printers – Technical Architecture & Build Plan.md`, `docs/decisions/`, or `docs/issues/`.

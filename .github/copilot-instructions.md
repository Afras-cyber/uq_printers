# GitHub Copilot Repository Instructions – Unique Printers

Follow these instructions for all code, SQL, tests, and documentation changes in this repository:

1. **Tracker-Driven Execution**: Read `docs/PROJECT_TRACKER.md` §0 (Handoff) first; it says what to continue. Implement only the current step (`S<phase>.<step>`), respect phase dependencies, and update `docs/PROJECT_TRACKER.md` (and any affected docs in `docs/`) when completing the step.
2. **Follow `AGENTS.md` & Architecture Plan**: Adhere to all rules in `AGENTS.md` and `docs/Unique Printers – Technical Architecture & Build Plan.md` (Sections 1–4 + active phase section). Use the database and Playwright commands in `AGENTS.md` §6; the `pnpm db:*` scripts do not run on the current machine. Compare UI work against `docs/figma/*.png`.
3. **Next.js `16.5.1` Compliance**: Before writing routing, caching, or proxy/middleware code, check `node_modules/next/dist/docs/` (`cacheComponents: true` is enabled in `next.config.ts`). Do not remove the `nextjs-agent-rules` block from `AGENTS.md`.
4. **Architecture & Security Invariants**:
   - TypeScript `strict`, no `any`, feature-first structure (`src/features/<name>/`).
   - Server Components by default; `"use client"` only for interactive islands.
   - Shared `zod` schemas for form + server validation.
   - Public writes only through server actions → `security definer` Postgres RPCs (`src/lib/supabase/admin.ts` marked `"server-only"`). Never trust client prices, discounts, delivery fees, or stock.
   - Money in integer LKR cents; business hours/closures in `Asia/Colombo`.
   - RLS enabled on every `public` table; append-only migrations + pgTAP tests + `pnpm gen:types`.
   - No hard-coded visible strings (use `src/messages/en.json`) and no hex colours in components (use CSS variable tokens for light & dark modes).
   - Mobile-first (`360px`+), and every `/admin/*` view must work on both mobile (cards + bottom bar) and desktop (TanStack Table + sidebar).
5. **Multi-Agent Safety**: Check `docs/PROJECT_TRACKER.md` §6 before modifying shared files (`package.json`, `src/messages/en.json`, `supabase/migrations/`, `src/types/database.ts`). Keep changes scoped to your claimed step. A `[-]` step marked **(released)** is free to continue; any other `[-]` step is taken.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Unique Printers (`uniqueprinters.lk`) – Agent Rules

## 1. Source of Truth & Execution Loop
Always read before coding:
1. **`docs/PROJECT_TRACKER.md`** — Start at §0 (Handoff): what is done, what is next, what is blocked. Then current phase, step status (`[ ]` / `[-]` / `[x]`), active multi-agent claims, and open discrepancies (`D1`–`D10`).
2. **`docs/Unique Printers – Technical Architecture & Build Plan.md`** — Sections 1–4 plus the section(s) referenced by your active step.
3. **`docs/figma/`** — Reference PNGs for the screen/component you are building (do not invent layouts for designed screens; derive undesigned/dark screens from Section 4 tokens).
4. **`node_modules/next/dist/docs/`** — Verify Next.js `16.5.1` APIs (`proxy.ts`, `cacheComponents`, `'use cache'`, 2-arg `revalidateTag`, async Request APIs) before writing routing/caching code.

Follow the **Unbreakable Loop** for every step (`S<phase>.<step>`):
1. **Claim**: Check `docs/PROJECT_TRACKER.md` §6 (Active Multi-Agent Claims) so no two agents edit the same files/step. Mark your step `[-]` and list your owned paths.
2. **Build**: Implement only the claimed step inside the defined folder structure (`src/features/<name>`).
3. **Verify**: Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and (for DB/UI steps) `pnpm db:test` + Playwright (`390x844` mobile & `1440x900` desktop).
4. **Sync Docs**: Mark the step `[x]` in `docs/PROJECT_TRACKER.md`, release the claim, and immediately fix/update the Architecture Plan, `docs/decisions/` (ADRs), or `docs/issues/` if any spec gap or behavior changed.

## 2. Hard Invariants (Never Break)
- **TypeScript strict**: No `any`. No unused code. Small single-purpose files in `src/features/<name>/`.
- **Server-first**: React Server Components by default; add `"use client"` only for interactive islands.
- **Shared validation**: One `zod` schema per form in `schemas.ts`; used by `react-hook-form` AND re-validated on the server.
- **Public writes via RPC only**: Customer mutations go through server actions (`src/lib/action.ts`: zod → Turnstile → rate limit → idempotency → Postgres RPC via `src/lib/supabase/admin.ts` with `import "server-only"`). Never trust browser prices, discounts, delivery fees, or stock.
- **Money & time**: Integer cents in LKR (`100` = Rs. 1.00). Timestamps in UTC; shop hours/closures evaluated in `Asia/Colombo`.
- **Database security**: RLS enabled on every `public` table. New table/column = append-only migration in `supabase/migrations/` + RLS policies + pgTAP test in `supabase/tests/` + `pnpm gen:types`. Never edit an applied migration.
- **No customer accounts**: Customers verify orders with normalized E.164 phone + order code (`up_order_{code}` signed HttpOnly cookie). Staff-only `customers` table is never readable by `anon`.
- **No WhatsApp ordering & no past-paper downloads**: WhatsApp is for questions only. Past papers are physical printed products only.
- **i18n & Design tokens**: All visible copy in `src/messages/en.json` (no hard-coded UI strings). Colours strictly via CSS variable tokens (light + dark; zero hex values in components).
- **Mobile-first & Accessible**: Build for `360px–430px` first, then `md`/`lg`. Admin screens must work cleanly on both phone and desktop (`ResponsiveList`: cards on mobile, TanStack Table on desktop). Labels, `44px` tap targets, visible focus rings, status by text + icon (not colour alone).

## 3. Never
- Expose `SUPABASE_SERVICE_ROLE_KEY` to client code or `NEXT_PUBLIC_*` variables.
- Read `process.env` directly outside `src/lib/env.ts` and `src/lib/env.server.ts` (secrets).
- Log phone numbers, addresses, or payment slip contents in logs or Sentry.
- Use `dangerouslySetInnerHTML` without sanitization.
- Add a dependency without recording the reason in the step notes / PR.

## 4. Multi-Agent Coordination Rules
- **One step = one owner**: Never start a step already claimed as `[-]` in `docs/PROJECT_TRACKER.md`, unless its claim row says **(released)**: then put your name in the row and continue it.
- **Handing over**: When you stop with work unfinished, update tracker §0, mark your claim row **(released)** with what is left, and list uncommitted files. Put anything the next agent needs in the repo, not in one tool's private memory.
- **Parallel-safe phases**: Only run steps concurrently when dependency order allows (e.g., `P3`, `P4`, `P5` after `P2`; `P9` alongside `P6` after `P1`+`P2`).
- **Shared-file discipline**: Avoid simultaneous edits to `package.json`, `src/messages/en.json`, `src/types/database.ts`, and `docs/PROJECT_TRACKER.md`. When running parallel agents, each worker edits only its feature folder (`src/features/<name>`) and returns message/type/tracker deltas to the coordinator (or merges sequentially).
- **Migration serialization**: Only one agent may create a `supabase/migrations/<timestamp>_*.sql` file at a time so timestamps and `src/types/database.ts` never collide.

## 5. Definition of Done
1. Matches the mapped `docs/figma/*.png` screen (or Section 4 token pattern) in light and dark modes.
2. `pnpm lint && pnpm typecheck && pnpm test` pass (plus `pnpm db:test` and Playwright mobile/desktop checks when DB or UI changed).
3. Loading, empty, and error states implemented; no console errors.
4. `docs/PROJECT_TRACKER.md` updated and any spec/ADR/issue docs fixed.

## 6. Commands on the Current Dev Machine (Windows)
- **Secrets are in `.env`**; there is no `.env.local`. Next.js reads `.env` itself, but the `pnpm db:*` and `gen:types` scripts, the Playwright specs and `test:integration` look for `.env.local`. Never print or commit the values.
- **Database:** the `pnpm db:*` and `pnpm gen:types` scripts do not run from the Windows shell. Call the CLI from Git Bash:
  ```bash
  set -a; . ./.env; set +a
  pnpm exec supabase migration list --remote="$SUPABASE_DB_URL"
  pnpm exec supabase db push --remote="$SUPABASE_DB_URL" --dry-run
  pnpm exec supabase test db --remote="$SUPABASE_DB_URL" --yes
  # Types: write to a temporary file first, so a failed run cannot empty the real one
  pnpm exec supabase gen types --lang=typescript --remote="$SUPABASE_DB_URL" --schema public > "$TEMP/database.ts" \
    && cp "$TEMP/database.ts" src/types/database.ts && pnpm exec prettier --write src/types/database.ts
  ```
  The database is a shared hosted project (ADR-003). Never run `supabase db reset`. A real `db push` needs the owner's approval each time.
- **Playwright:** its own browsers are not installed, so use system Edge. After `pnpm build`, in Git Bash:
  ```bash
  PLAYWRIGHT_PORT=3200 node --env-file=.env ./node_modules/@playwright/test/cli.js test -c pw-edge.tmp.config.ts --workers=3 [spec]
  ```
  More than 3 workers overloads the dev database and causes false timeouts. Rerun a failure alone before blaming your change (issue 005). Do not use `--repeat-each` on admin specs.
- **Formatting:** `pnpm format:check` lists every file because of CRLF line endings. For real problems, run `pnpm exec prettier --end-of-line auto --check "src/**/*.{ts,tsx,css,json}"`.

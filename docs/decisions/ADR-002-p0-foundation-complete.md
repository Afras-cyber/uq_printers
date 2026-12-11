# ADR-002: P0 Foundation Complete

- **Status:** Accepted (Steps `S0.4`, `S0.5`)
- **Date:** 2026-12-11

## Context
Phase P0 closes with the acceptance gate in `docs/PROJECT_TRACKER.md` (`S0.5`). This ADR records what is in place and the decisions made while verifying it.

## In Place
- `pnpm` + `src/` layout, Next.js `16.5.1` with `cacheComponents` and `partialPrefetching`.
- `src/lib/env.ts`: `publicEnv` (zod-validated `NEXT_PUBLIC_*`, build-safe placeholder defaults) and `getServerEnv()` (lazy, throws in the browser). `.env.example` is committed (`!.env.example` in `.gitignore`); real values live in `.env.local`.
- Tokens: `docs/figma/tokens.json` ↔ `:root` / `.dark` CSS variables + `@theme inline` in `src/app/globals.css`; Inter via `next/font/google`.
- Providers: `next-themes` (class strategy), TanStack Query, `nuqs`, `sonner`, `next-intl`.
- `/api/health`, token smoke page `/`, CI on `master` (format, lint, typecheck, test, build, service-role bundle check).

## Decisions
1. **Static `en` locale.** `src/i18n/request.ts` returns `en` without reading cookies, because calling `cookies()` there would make every route dynamic under `cacheComponents`. Switch to a `NEXT_LOCALE` cookie when a second locale ships.
2. **`success` token darkened** from `#12805C` to `#107A57` (light theme). `axe` flagged `success` on `success-soft` at 4.27:1 (needs 4.5:1). New ratios: 4.62 on `success-soft`, 5.33 on white. Updated in `globals.css`, `tokens.json`, and Plan §4. Other pairs below AA are tracked in `docs/issues/001-token-contrast.md`.
3. **Vitest config is `vitest.config.mts`** so Vite loads it as ESM without warnings.

## Gate Results (2026-12-11)
`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`: pass, no warnings. `pnpm test:e2e`: 2/2 pass (mobile `390x844`, desktop `1440x900`; axe zero violations in light and dark; theme toggle; `/api/health` 200). `pnpm dev` serves `/` and `/api/health`.

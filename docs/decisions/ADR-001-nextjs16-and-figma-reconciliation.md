# ADR-001: Next.js 16.5.1 Alignment & Figma Design Reconciliation

- **Status:** Accepted (Step `S0.1`)
- **Date:** 2026-12-11

## Context
During Phase P0 pre-flight inspection, cross-checking `docs/Unique Printers – Technical Architecture & Build Plan.md`, the 27 PNG exports in `docs/figma/`, and the initialized `next@16.5.1` repository surfaced discrepancies `D1`–`D10` documented in `docs/PROJECT_TRACKER.md`.

## Decisions
1. **Navigation & Chrome (`D1`, `D2`, `D7`)**: Follow the exported Figma UI (`docs/figma/Components.png`): 5-tab mobile `BottomNav` (`Home`, `Services`, `Shop`, `Track`, `Cart`), top `Services | Gallery` segmented switcher on `/services` and `/gallery`, `TopBar` with logo + `Open/Closed` pill + theme toggle + cart badge, and floating WhatsApp question FAB on public browsing/detail/tracking pages (hidden on `/cart` and `/checkout`).
2. **Uploads & Gallery UX (`D3`, `D4`, `D5`, `D6`)**:
   - Print/quote uploads allow up to **20 MB** (`PDF, PNG, JPG, AI, PSD, CDR`, plus `XLSX/CSV` for certificate names lists); payment slip uploads allow up to **10 MB** (`PDF, PNG, JPG`).
   - Gallery supports `Trending`, `Newest`, and `Popular` sorts, Grid/List toggle, and "Load more designs" pagination.
   - Quote ready tracking supports `Ask for changes`; Mobile Reload supports `I will visit the shop`; Checkout preserves Figma layout while including server-computed COD fee lines, free delivery reasons, and the unticked `marketing_opt_in` checkbox.
3. **Repository & Git Tracking (`D8`)**: Remove `/docs` from `.gitignore` so the Architecture Plan, `docs/PROJECT_TRACKER.md`, `docs/figma/`, `docs/decisions/`, and `docs/issues/` stay versioned. Standardize on `pnpm` and `src/` layout.
4. **Next.js `16.5.1` APIs (`D9`)**: Use `src/proxy.ts` instead of `middleware.ts`, `cacheComponents: true` (`'use cache'`, `cacheLife`, `cacheTag`), 2-argument `revalidateTag(tag, 'max')` / `updateTag(tag)`, and async `cookies()`, `headers()`, `params`, and `searchParams`. Preserve the Next.js blocks in `AGENTS.md`.

# Unique Printers (`uniqueprinters.lk`) – Project Execution Tracker

> **Master Spec:** [Unique Printers – Technical Architecture & Build Plan.md](./Unique%20Printers%20%E2%80%93%20Technical%20Architecture%20%26%20Build%20Plan.md)
> **Design Exports:** `docs/figma/` (27 PNG files — Figma file `Niaqy0T5VQrQ9GPjebXX2Q`)
> **Issue Logs:** `docs/issues/`
> **Architecture Decision Records:** `docs/decisions/` 
> **Last Updated:** 2026-12-11

---

## 1. How We Work This Project ("Unbreakable Loop")

Every section and step below follows one strict execution loop so code, database, Figma UI, and documentation never drift out of sync:

1. **Pre-Check:** Read the relevant sections of the Architecture Plan, inspect the mapped Figma PNG(s) in `docs/figma/`, and check `node_modules/next/dist/docs/` for Next.js `16.5.1` APIs before coding.
2. **Implement Small:** Complete only the current step (`S<phase>.<step>`). Never start the next phase until the current phase's acceptance criteria pass.
3. **Verify Gate:** Run the step's checks (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm db:test`, Playwright mobile `390x844` + desktop `1440x900`, `axe` where applicable).
4. **Update & Fix Docs:**
   - Update step status in this tracker (`[ ]` → `[x]`, record commit/notes).
   - If implementation revealed a spec gap, Figma mismatch, or new decision, **update the Architecture Plan** (or add an ADR in `docs/decisions/`) and log resolved issues in `docs/issues/` immediately before moving on.

### Status Legend
- `[ ]` Pending
- `[-]` In Progress
- `[x]` Done & Verified
- `[!]` Blocked / Needs Decision

---

## 2. Current Workspace Baseline (Audited 2026-12-11)

| Area | Current State in Repo | Target State in Architecture Plan |
| --- | --- | --- |
| **Next.js / React** | `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `cacheComponents` + `partialPrefetching` | Next.js App Router, React Server Components, TS `strict` |
| **Styling** | `tailwindcss@4.3.3`, token CSS variables (`:root` / `.dark`) + `@theme inline`, Inter | Tailwind v4 with CSS-variable tokens from Section 4 |
| **Package Manager** | `pnpm@10` + `pnpm-lock.yaml` | `pnpm` + `pnpm-lock.yaml` only |
| **Directory Layout** | `src/` (`app`, `components`, `features`, `i18n`, `lib`, `messages`, `types`), `@/*` → `./src/*` | Same |
| **Env** | `src/lib/env.ts` (zod), committed `.env.example`, secrets in `.env.local` | Same |
| **Tests / CI** | Vitest (`vitest.config.mts`), Playwright mobile + desktop with axe, CI on `master` | Same + pgTAP |
| **Supabase** | Hosted dev project `ahvfnoagfcbirugyjayr` via pooler URL (ADR-003); migration `20261211120000_extensions_enums` applied | Hosted project + migrations + pgTAP |

---

## 3. Document & Design Reconciliation Register (Fix Before/During P0–P1)

These concrete discrepancies were found by cross-checking `Unique Printers – Technical Architecture & Build Plan.md`, `docs/figma/*.png`, and the current Next.js `16.5.1` workspace. Review and resolve each one in the corresponding step so the documents become 100% consistent:

| ID | Topic | Architecture Plan Says | Figma PNG / Current Repo Shows | Recommended Resolution & Where to Fix | Status |
| --- | --- | --- | --- | --- | --- |
| S4.3 | Claude (Opus 5.5) | `phase-01-claude` | `src/app/(public)/{offers,contact,faq,about,privacy,terms,refunds,delivery}/`, `src/app/{sitemap,robots,manifest}.ts`, `src/features/content/`, `src/lib/seo.ts`, `e2e/content.spec.ts`, `src/messages/en.json` | 2026-12-13 | Built; awaiting Lighthouse gate |
| **D1** | **BottomNav 5th Tab** | Sections 4 & 10: `Home, Services, Gallery, Shop, Track` | `Components.png` & all 27 screens: **`Home, Services, Shop, Track, Cart`** (with `Services \| Gallery` segmented switch on Services & Gallery pages) | Adopt Figma (`Home, Services, Shop, Track, Cart` + `Services \| Gallery` top toggle) and update Plan Sections 4 & 10 | `[x]` |
| **D2** | **TopBar Contents** | Section 10: `logo, search, theme toggle, cart` | `Components.png` & all screens: `Unique Printers` logo + **`• Open/Closed` status pill** + **theme toggle** + **cart badge** (search is on `/shop`) | Adopt Figma TopBar (`Logo`, `Open/Closed pill`, `Theme toggle`, `Cart`); update Plan Section 10 | `[x]` |
| **D3** | **Upload Size & Allowed Types** | Sections 6 & 9: `10 MB` max, `PDF, PNG, JPG, AI, PSD, CDR` | `Service – Invitations/Photocopy/Other`: **`PDF, JPG or PNG · up to 20 MB`**; `Service – Certificates`: **`Excel, CSV, PDF, JPG or PNG · up to 20 MB`**; `Bank transfer`: **`JPG, PNG or PDF · up to 10 MB`** | Standardize per purpose: `10 MB` for payment slips (`PDF, JPG, PNG`); `20 MB` for print/quote uploads (`PDF, JPG, PNG, AI, PSD, CDR` + `XLSX/CSV` for Certificates names list). Update Plan Sections 6 & 9 + `incoming` bucket limit (`20 MB`) | `[x]` |
| **D4** | **Gallery Sort & View Toggle** | Section 8.9: sort `trending`, `newest` | `Gallery – Light.png` & `Filters sheet`: sort **`Trending, Newest, Popular`**, plus **Grid/List toggle** and **"Load more designs"** button | Support `trending`, `newest`, `popular` (views/quotes), Grid/List toggle, and "Load more" (or infinite scroll with button fallback). Update Plan Section 8.9 | `[x]` |
| **D5** | **Reload & Quote UI Extras** | Sections 8.1, 8.7, 9 | `Mobile reload`: has **`I will visit the shop`** button; `Track order – Quote ready`: has **`Ask for changes`** button; `Invitations`: has **`Event date`** & **`Notes`** (no email field visible) | Keep `email` optional/expandable; implement `Ask for changes` (opens message box to shop) and `I will visit the shop` (creates shop-pay reload or informational flow — clarify!). Update Plan Sections 8.7, 9, 10 | `[x]` |
| **D6** | **Checkout New Fields vs Figma** | Sections 6.1, 8.4a, 10: `COD handling charge` line, `Free delivery` reason, `marketing_opt_in` checkbox | `Checkout – Light.png` omits COD fee line and `marketing_opt_in` checkbox (added later in spec) | Keep Figma visual style and add COD fee line (when applicable), Free delivery reason, and unticked `marketing_opt_in` checkbox cleanly. Note in Plan Section 4 | `[x]` |
| **D7** | **Floating WhatsApp FAB** | Section 10: "small floating WhatsApp button appears on service and product pages only" | Figma shows floating green WhatsApp FAB on **Home**, **Services**, **Gallery**, **Product detail**, **Track**, **Bank transfer** | Decide exact pages for floating FAB vs inline WhatsApp button (e.g., show on public info/service/product/track pages, hide on checkout/cart) and align Plan Section 10 | `[x]` |
| **D8** | **Repo Path & Package Manager** | Sections 3 & 5: `pnpm`, `src/` directory, `figma/`, `docs/architecture.md` | Currently `npm` (`package-lock.json`), root `app/`, `docs/figma/`, `docs/Unique Printers – Technical Architecture & Build Plan.md` | Convert to `pnpm-lock.yaml`, migrate `app/` → `src/app/`, keep/symlink or standardize `docs/figma/` vs `figma/`, update `.gitignore` if `docs/` should be tracked | `[x]` |
| **D9** | **Next.js 16.5.1 Breaking APIs** | Plan mentions `middleware.ts`, `revalidateTag(tag)`, `revalidate` exports | Next.js `16.5.1` uses `proxy.ts`, `cacheComponents: true` (`'use cache'`, `cacheLife`, `cacheTag`), 2-arg `revalidateTag`, async `cookies()`/`params` | Read `node_modules/next/dist/docs/` in Step `S0.1` and document exact Next 16 conventions in `AGENTS.md` + Architecture Plan | `[x]` |
| **D10** | **`tokens.json` Missing** | Section 3 & 4: `figma/tokens.json` is exported truth | `docs/figma/` has 27 PNGs only, no `tokens.json` | Generate `tokens.json` from Section 4 token table during P0 (`S0.3`) and verify against `Components.png` | `[x]` |

---

## 4. Figma Asset Inventory (`docs/figma/`)

All 27 exported PNGs and their target implementation phase:

- **Shared Components (P2):** `Components.png`
- **Home (P3):** `Home – Light – Open.png`, `Home – Light – Closed.png`, `Home – Dark – Open.png` *(outdated dark frame — verify via tokens)*, `Home – Dark – Closed.png` *(outdated dark frame)*
- **Services & Quote/Reload Forms (P4 / P7):** `Services – Landing – Light.png`, `Service – Invitations – Light.png`, `Service – Invitations – Dark.png` *(outdated)*, `Service – Certificates – Light.png`, `Service – Photocopy & Laminating – Light.png`, `Service – Other printing – Light.png`, `Service – Mobile reload – Light.png`
- **Shop & Product Detail (P4):** `Shop – Light.png`, `Shop – Dark.png` *(outdated)*, `Product detail – Light.png`
- **Gallery (P5):** `Gallery – Light.png`, `Gallery – Filtered – Light.png`, `Gallery – Filters sheet – Light.png`, `Gallery – No results – Light.png`, `Gallery – Design detail – Light.png`
- **Checkout & Order Confirmation (P6):** `Checkout – Light.png`, `Checkout – Dark.png` *(outdated)*, `Order confirmation – Light.png`
- **Tracking & Bank Slip Upload (P8):** `Track order – Light.png`, `Track order – Dark.png` *(outdated)*, `Track order – Quote ready – Light.png`, `Bank transfer – Upload slip – Light.png`
- **Undesigned Screens (build from Section 4 tokens & nearest Figma pattern):** `/cart`, `/offers`, `/contact`, `/faq`, `/about`, `/privacy`, `/terms`, `/refunds`, `/delivery`, `404`/`error`, tablet/desktop layouts, and **all `/admin/*` screens**.

---

## 5. Master Phase Overview

| Section | Phase(s) | Focus | Depends On | Status |
| --- | --- | --- | --- | --- |
| **Section 1** | **P0** | Foundation, Next.js 16 Alignment, Tooling & Tokens | — | `[x]` |
| **Section 2** | **P1** | Database Schema, RLS, Storage, Seed & pgTAP | Section 1 | `[x]` |
| **Section 3** | **P2** | Design System, Shell (`TopBar`, `BottomNav`, `OfferBar`) & Shared UI | Section 1 | `[ ]` |
| **Section 4** | **P3, P4, P5** | Public Storefront: Home, Services, Shop & Gallery | Sections 2 & 3 | `[ ]` |
| **Section 5** | **P6, P7, P8** | Customer Transactional Flows: Cart, Checkout, Quotes, Uploads, Reload & Tracking | Section 4 | `[ ]` |
| **Section 6** | **P9, P10, P11** | Staff Admin Panel (Mobile + Desktop): Auth, Orders, Quotes, Slips, Catalogue, Customers & Settings | Sections 2 & 3 (P9 can parallel P6) | `[ ]` |
| **Section 7** | **P12, P13** | Hardening, Email/Monitoring, Staging Verification & Production Go-Live | Sections 5 & 6 | `[ ]` |

---

## 6. Multi-Agent Coordination & Active Claims

Use this table whenever multiple agents or developers work concurrently so edits never collide.

### Active Multi-Agent Claims
| Step ID | Agent / Owner | Branch / Workspace | Owned Paths (Exclusive) | Claimed At | Status |
| --- | --- | --- | --- | --- | --- |

### Parallel-Safe Rules
1. **Claim before coding:** Mark your step `[-]` below and add a row above with your exclusive paths before editing files.
2. **Safe parallel splits:**
   - After **Section 3 (P2)** completes: **P3** (`src/features/shop-status/`, `src/app/(public)/page.tsx`), **P4** (`src/features/catalog/`, `src/app/(public)/services/`, `src/app/(public)/shop/`), and **P5** (`src/features/gallery/`, `src/app/(public)/gallery/`) can run in parallel.
   - After **Section 2 (P1)** + **Section 3 (P2)** complete: **P9** (`src/app/(admin)/`, `src/features/admin/`) can run in parallel with **P6** (`src/features/cart/`, `src/features/checkout/`).
3. **Serialized shared files (one writer at a time):**
   - `docs/PROJECT_TRACKER.md`, `package.json`, `pnpm-lock.yaml`, `src/messages/en.json`, `src/types/database.ts`, `supabase/migrations/` (never create two migrations simultaneously).
   - Parallel workers should hand back message keys or tracker notes to the coordinator if another worker currently owns a shared file.

---

## Section 1: Foundation, Next.js 16 Alignment, Tooling & Tokens (Phase P0)

**Goal:** Align the existing Next.js `16.5.1` scaffold with the architecture, resolve P0 document discrepancies, install core dependencies, and get a clean, tested, dark/light-capable shell running locally.

- [x] **S0.1 – Audit Next.js 16.5.1 Docs & Resolve Repo/Doc Discrepancies**
  - Read `node_modules/next/dist/docs/` for `proxy.ts`, `cacheComponents`, `'use cache'`, `revalidateTag`, and async Request APIs.
  - Confirm decisions for **D1–D10** with the project owner and update `docs/Unique Printers – Technical Architecture & Build Plan.md` + `.gitignore` (track `docs/` if desired, or keep canonical `docs/architecture.md`).
  - Create `docs/decisions/` folder with `ADR-001-nextjs16-and-figma-reconciliation.md`.
- [x] **S0.2 – Normalize Repo Structure & Package Manager (`pnpm` + `src/`)**
  - Remove `package-lock.json`, generate `pnpm-lock.yaml`, pin versions.
  - Move `app/` → `src/app/` and update `tsconfig.json` (`@/*` → `./src/*`, verify `strict: true`).
  - Create empty feature/lib scaffolding from Section 3 (`src/features/`, `src/components/shared/`, `src/lib/`, `src/messages/en.json`, `src/types/`).
  - Update `AGENTS.md`: **preserve** `nextjs-agent-rules` & `nextjs-agent-upgrade` blocks, append Unique Printers rules from Plan Section 18.
- [x] **S0.3 – Install Core Dependencies & Configure Tooling**
  - Install runtime packages: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@tanstack/react-query`, `@tanstack/react-table`, `zustand`, `nuqs`, `next-intl`, `next-themes`, `sonner`, `date-fns`, `date-fns-tz`, `libphonenumber-js`, `lucide-react`, `server-only`.
  - Install dev packages: `supabase`, `vitest`, `@testing-library/react`, `@playwright/test`, `prettier`, `@types/node`, `@axe-core/playwright`.
  - Initialize `shadcn/ui`, configure ESLint (`eslint-plugin-jsx-a11y`), Prettier, `vitest.config.ts`, `playwright.config.ts` (mobile `390x844` + desktop `1440x900`), and `package.json` scripts (`typecheck`, `test`, `test:e2e`, `db:*`, `gen:types`).
- [x] **S0.4 – Environment Validation, Design Tokens, Fonts & Theme Plumbing**
  - Create `.env.example` and `src/lib/env.ts` (zod-validated env vars; never read `process.env` elsewhere).
  - Create `docs/figma/tokens.json` from Section 4 tokens.
  - Replace default Geist/CSS in `src/app/layout.tsx` & `src/app/globals.css` with `Inter` (`next/font/google`, weights 400/500/600/700, `display: swap`), `:root` + `.dark` CSS variables, `@theme` mappings, and `next-themes` provider.
  - Configure `next-intl` (cookie-based `en` locale, `src/messages/en.json`) and `QueryClientProvider`.
  - Build a minimal token/theme smoke page + `/api/health` stub + CI workflow skeleton (`.github/workflows/ci.yml` including `SUPABASE_SERVICE_ROLE_KEY` client-bundle check).
- [x] **S0.5 – P0 Acceptance Gate & Doc Sync**
  - Verify `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` all pass with zero warnings/errors.
  - Verify light & dark toggle works on smoke page.
  - Update this tracker and record P0 completion note in `docs/decisions/`.
  - *Done 2026-12-11 (`phase-01-claude`, took over S0.4 from `gemini`): see `docs/decisions/ADR-002-p0-foundation-complete.md`. `success` token darkened for AA; open contrast follow-up in `docs/issues/001-token-contrast.md` (S2.2).*

---

## Section 2: Database Schema, RLS, Storage, Seed & pgTAP (Phase P1)

**Goal:** Build the entire Postgres schema, security model, storage buckets, seed data, and pgTAP test suite locally using Supabase CLI. *(Ref: Sections 6, 6.1, 7, 8.2, 8.3, 15)*

- [x] **S1.1 – Initialize Supabase Local Stack & Base Extensions/Enums**
  - Run `supabase init`, configure `supabase/config.toml` (disable public sign-ups, set auth rules, `pg_cron` / `pg_net` readiness).
  - Migration 1: Extensions (`pgcrypto`, `pg_trgm`, `pgtap` in test/extensions schema) + all enums (`order_kind`, `order_status`, `payment_method`, `payment_status`, `fulfilment`, `product_kind`, `offer_kind`, `staff_role`, `offer_target_type`, `closure_kind`, `order_file_kind`, `design_event_kind`) + `updated_at` trigger helper + `order_code_seq` (`UP-1001`).
  - *Done 2026-12-11 (`phase-01-claude`): hosted dev DB instead of local stack (ADR-003); `supabase/config.jsonc` (CLI v3) with `enable_signup: false`; pgTAP `00_extensions_enums` 19/19; types generated. `pgtap` is preinstalled on hosted. `pg_cron`/`pg_net` to be enabled when first needed (S5.1 / S12.1).*
- [x] **S1.2 – Catalogue, Gallery & Offers Migrations**
  - Migration 2 (Catalogue): `categories`, `products` (with `name_i18n`, `search tsvector` GIN, `stock_qty`, `low_stock_at`, book/past-paper columns), `product_images`, `services` (`config jsonb`, `name_i18n`).
  - Migration 3 (Gallery): `gallery_designs` (GIN-indexed arrays `sizes`, `papers`, `finishes`, `languages`, `colours`, `occasions`, `pinned`, `trend_score`), `design_images`, `design_events`.
  - Migration 4 (Offers & Coupons): `offers` (including `max_discount_cents`, `stackable_with_free_delivery`, `auto_apply`), `offer_targets` (`target_type`, `target_ref`, `is_exclusion`, non-exclusion check), `coupons`, `coupon_redemptions`.
  - *Done 2026-12-11 (`phase-01-claude`): migrations `20261211130000_catalogue`, `…130100_gallery`, `…130200_offers_coupons`; pgTAP `01_catalogue_gallery_offers` 39/39; Supabase security advisor clean. Notes: RLS is **enabled at table creation** (hosted API exposes `public` immediately; no policies = closed until S1.4). Also added `categories.parent_id` (category tree), `old_slugs text[]` on products/designs (301s, §12), `services.summary_i18n`, `gallery_designs.title_i18n`, `design_events.count` (one row per design/kind/day), keyset indexes for trending/newest/popular. "≥1 non-exclusion target" is a deferred constraint trigger (`assert_offer_has_target`). `coupon_redemptions.order_id` FK to `orders` is added in S1.3.*
- [x] **S1.3 – Settings, Customers, Orders & Support Tables Migrations**
  - Migration 5 (Settings): `shop_settings` (with COD fee & free-delivery columns from 6.1), `opening_hours`, `closures`, `delivery_areas` (with `cod_fee_cents`, `free_delivery_eligible`), public vs private bank-details view.
  - Migration 6 (Customers & Staff): `staff_profiles`, `customers` (`phone_e164` unique, spend counters, `marketing_opt_in`, `is_blocked`, `anonymized_at`), `customer_notes`.
  - Migration 7 (Orders & Lifecycle): `order_transitions`, `orders` (with `customer_id`, `cod_fee_cents`, `fee_note`, `pricing_snapshot`, check constraint on `total_cents`), `order_items`, `quotes`, `quote_lines`, `order_files`, `payments`, `order_events`, `order_messages`.
  - Migration 8 (Support): `audit_log`, `rate_limits`, `idempotency_keys`, `notification_outbox`.
  - *Done 2026-12-11 (`phase-01-claude`): migrations `20261211140000_settings`, `…140100_customers_staff`, `…140200_orders`, `…140300_support`; pgTAP `02_settings_customers_orders_support` 59/59 (117 total); security advisor clean. Decisions: bank details are a separate staff-only `bank_details` table (not a view) so `shop_settings` can be public-read in S1.4; `shop_settings` also holds reload providers/limits, `quote_valid_days`, `unpaid_expiry_days`, `customer_retention_years`; `order_transitions` (59 rows, seeded in the migration) carries `allowed_roles`, `customer_allowed`, `system_allowed`; `orders` adds `delivery_fee_pending` (courier TBC), `reload_provider`/`reload_phone`, `courier_name`/`tracking_number`, `expires_at`; `order_events` uses `actor_type` + `actor_id`; `prevent_mutation()` makes `order_events` and `audit_log` append-only. Dev DB note: `UP-1001` was consumed by a test (sequences don't roll back); production starts fresh.*
- [x] **S1.4 – RLS Policies, Storage Buckets & Core Helper Functions**
  - Migration 9: Enable RLS on **every** table in `public` (S1.2+ tables already enable it at creation — add policies only); implement `is_staff()` and `staff_role_of()`; apply exact policy matrix from Sections 6 & 6.1 (zero `anon` access on `orders`, `customers`, `coupons`, `staff_profiles`, `audit_log`, `bank_details`).
  - Migration 10: Storage buckets (`catalog` public 2 MB, `incoming` private 20 MB per D3, `orders` private) + storage RLS policies.
  - Migration 11: Status-change guard trigger (blocks direct `orders.status` updates outside `set_order_status`), customer-counter triggers, and `get_shop_status(now)` SQL function.
  - *Done 2026-12-11 (`phase-01-claude`): migrations `20261211150000_rls_policies`, `…150100_storage`, `…150200_order_guard_counters_shop_status`; pgTAP `03_rls_storage_status_guard` 69/69 (186 total); security advisor clean; live REST probe with the publishable key: public tables readable, `orders`/`customers`/`bank_details`/`staff_profiles`/`audit_log` → 42501, `transition_order` not exposed. Decisions: helpers `is_staff()`, `staff_role_of()`, `current_staff_id()`, `has_staff_role(roles)`; anon has **no table privileges** on non-public tables and only `select` on public ones; TRUNCATE revoked from anon/authenticated; default privileges give future tables/functions no anon access (public RPCs must `grant execute` explicitly); owner-only `shop_settings` fields enforced by trigger `guard_shop_settings_owner_fields`; staff can read all staff profiles (needed for actor names) — deviation from §6 "own row"; customer spend columns are visible to all staff at the DB level — hide from `staff` role in the admin UI/RPC (S11.2). Status changes only via internal `transition_order(order, to, actor_type, actor_id, note)` (not callable by anon/authenticated); orders must be inserted as `received`; every change writes `order_events`. `get_shop_status` returns `is_open, reason, message, closes_at, next_open_at`. Storage: `catalog` (public, 2 MB, webp/jpeg/png), `incoming` + `orders` (private, 20 MB, octet-stream allowed for AI/PSD/CDR pending S7.1 magic-byte checks).*
- [x] **S1.5 – Seed Data, Type Generation & pgTAP Security Suite**
  - Create `supabase/seed.sql` (5 services, category tree, sample products incl. out-of-stock & low-stock, 10 gallery designs, default hours with Friday closed, sample delivery areas, 2 sample offers, `shop_settings`).
  - Run `supabase db reset` and `pnpm gen:types` → `src/types/database.ts`.
  - Write `supabase/tests/` pgTAP suite: RLS checks for `anon` vs `staff`/`manager`/`owner` on all tables, `get_shop_status` precedence (emergency > closure > Friday/hours), status transition guard.
  - **Gate & Doc Sync:** `supabase db reset && pnpm db:test && pnpm typecheck` pass; update Section 6/19 docs if any column/enum changed.
  - *Done 2026-12-11 (`phase-01-claude`): idempotent `supabase/seed.sql` (Figma-based sample data) loaded with `pnpm db:seed`: 1 settings row (placeholder contacts), hours 08:30–18:30 Friday closed, 3 delivery areas, 5 services, 8 categories, 12 products (2 out-of-stock, 2 low-stock, 2 unlimited, 1 draft), 10 designs, 2 offers + `SCHOOL10` coupon. No bank details or Poya closures (owner enters). Gate on the hosted dev DB (no `db reset`, ADR-003): `pnpm db:test` 186/186 before and after seeding; tests clear seed-owned tables inside their rolled-back transaction so they don't depend on the seed; `pnpm typecheck`/`lint`/`test` pass; types current.*

---

## Section 3: Design System, Shell & Shared UI (Phase P2)

**Goal:** Build pixel-accurate, token-driven shared components matching `docs/figma/Components.png` and verify light/dark contrast, keyboard navigation, and accessibility. *(Ref: Sections 4, 10, 14)*

- [x] **S2.1 – Core Utilities & Supabase Clients**
  - `src/lib/supabase/client.ts`, `server.ts`, `admin.ts` (`import "server-only"`), `proxy.ts` (Next 16 equivalent of middleware).
  - `src/lib/money.ts` (integer cents LKR formatting `Rs. 1,250.00`), `src/lib/phone.ts` (`libphonenumber-js` LK E.164 normalization), `src/lib/dates.ts` (`Asia/Colombo` helpers), `src/lib/cookies.ts` (HMAC order cookie), `src/lib/action.ts` (shared `ActionResult<T>` pipeline skeleton).
  - Unit tests in Vitest for money, phone, and date helpers.
  - *Done 2026-12-11 (`phase-01-claude`): `src/lib/supabase/{client,server,admin,proxy}.ts`, `src/proxy.ts`, `src/lib/{money,phone,dates,order-token,cookies,action}.ts`; 26 Vitest tests (money, phone, dates, order token, action pipeline, en.json error keys); Playwright 8/8 incl. new `e2e/admin-gate.spec.ts`; build shows `Proxy`; no secrets in `.next/static`. Decisions: proxy matcher is **`/admin` only** (customers never have a Supabase session, so public pages skip auth work) and sets `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow`; it uses `auth.getClaims()` (verified JWT) and redirects to `/admin/login?next=…`. Order cookie = pure `order-token.ts` (HMAC-SHA256, `code.exp.sig`, 7 days, timing-safe) + server-only `cookies.ts` (`setOrderAccessCookie`, `hasOrderAccess`; `Secure` in production via `isProduction` from `env.ts`). `ActionResult.message` is an i18n key (`errors.<code>`, added to en.json); `createAction(schema, handler)` = zod → handler → generic `server` failure that logs only the error class (no PII); Turnstile/rate-limit/idempotency steps join it in S6.2. `playwright.config.ts` accepts `PLAYWRIGHT_PORT` (default 3000) so e2e can run while a dev server holds 3000; the theme smoke test can fail against `next dev` (click before hydration) — run e2e against the production build.*
- [x] **S2.2 – Base UI Primitives & Tokens**
  - Restyle `src/components/ui/*` (Button, Input, Badge, Card, Sheet, Dialog, Skeleton, Toast/Sonner) strictly with CSS variable tokens (no hex values).
  - Implement Primary, Secondary, and WhatsApp buttons, `Chip` (default / selected / removable), and `Input` with icon + `danger` error state (`aria-describedby`, never colour alone).
  - *Done 2026-12-11 (`phase-01-claude`): `src/components/ui/{button,input,field,badge,card,chip,skeleton,modal,dialog,sheet,toaster}.tsx`, `src/components/shared/whatsapp-button.tsx` + `src/lib/whatsapp.ts` (wa.me, questions only); showcase at `/ui` (`src/app/(dev)/ui/`, `noindex`; reused by S2.4 axe checks — remove or gate before launch). Tests: 37 Vitest (incl. Field/Chip/Dialog components, `cn`, `whatsappHref`), Playwright 16/16 incl. `e2e/ui-showcase.spec.ts` (axe light+dark, phone error wiring, dialog Esc + focus return, sheet). Decisions: **no new dependency** — Dialog/Sheet use the native modal `<dialog>` (focus trap, Esc, inert background, focus return; scroll lock via `html:has(dialog[open]:modal)`) instead of Radix; `buttonVariants()` styles `<Link>`/`<a>` instead of an `asChild` Slot. Type scale is now token utilities (`text-h1` … `text-logo` in `@theme`), registered in `cn.ts` so tailwind-merge doesn't drop them next to `text-text-primary`. New `overlay` token (modal backdrop). `Field` is a render-prop (`{(control) => <Input {...control} />}`) that wires `id`, `aria-describedby` (error, then hint) and `aria-invalid`; errors show icon + text. Chips are `min-h-11` (44px tap target, slightly taller than Figma). Sonner keeps `richColors` with its CSS variables mapped to tokens and translated aria labels. `vitest.setup.ts` now registers Testing Library `cleanup` (globals are off). Issue 001 resolved: text on `brand-soft` uses `accent`; `whatsapp` light → `#0F7A3D`.*
- [x] **S2.3 – Navigation Shell & Shared Cards**
  - `OfferBar` (dismissible countdown banner driven by server `ends_at`, polite live region, `prefers-reduced-motion`).
  - `TopBar` (sticky, "Unique Printers" bold text logo, `Open`/`Closed` status pill, Theme toggle, Cart button with live count badge; desktop nav links at `md+`).
  - `BottomNav` (mobile `< md`, fixed with safe-area padding & 44px tap targets: `Home`, `Services`, `Shop`, `Track`, `Cart` per D1).
  - `ShopStatus` banner (open / closed states), `ServiceTile`, `OfferCard`, `ProductCard` (discount badge, out-of-stock, low-stock, add-to-cart), `GalleryCard` (Trending badge, specs), floating WhatsApp question FAB, Footer.
  - *Done 2026-12-11 (`phase-01-claude`): `src/components/shared/{offer-bar,countdown,top-bar,desktop-nav,bottom-nav,nav-items,section-switcher,cart-button,shop-status-pill,shop-status,service-tile,offer-card,product-card,gallery-card,card-link,whatsapp-fab,footer}.tsx`, `src/hooks/use-now.ts`, `src/lib/countdown.ts`; customer shell `src/app/(public)/layout.tsx` (TopBar → content → Footer, BottomNav `< md`, header nav `md+`); foundation placeholder moved to `src/app/(public)/page.tsx` (S3.2 replaces it). Tests: 48 Vitest (+countdown, nav matching, ProductCard states, OfferBar dismissal, Countdown ended status), Playwright 20/20 incl. new `e2e/shell.spec.ts` (one visible "Main" nav per viewport, `aria-current`, FAB link, footer, axe) and showcase offer-bar dismissal; `/ui` shows every new component (axe light + dark). Decisions: components are **presentational** (props, no data fetching) — S3.x passes live data: `TopBar status={<ShopStatusPill isOpen />}` and the `OfferBar` go inside `<Suspense>`; `cartCount` gets wired to the cart store in S6.2. Countdown reads time only on the client through one shared 15 s clock (`useNow`, `useSyncExternalStore` with a `null` server snapshot) so nothing time-based prerenders under `cacheComponents`; the ticking text is not a live region — only "This offer has ended." goes to a polite `role=status`. OfferBar dismissal is per offer for the tab session (`sessionStorage`, in-memory fallback). Cards use a stretched title link (`card-link.ts`) so the whole card is clickable and the add-to-cart action is a separate focus target; the card shows the focus ring via `has-[a:focus-visible]`. Bottom nav keeps **Services** active on `/gallery/*`, **Cart** on `/checkout`, **Track** on `/order/*`. The WhatsApp FAB renders inside `<footer>` (axe `region`: content must sit in a landmark; it is `position: fixed` so placement is visual-only) and is hidden on `/cart` and `/checkout`. Footer year comes from a `'use cache'` + `cacheLife('days')` helper. Added `SectionSwitcher` (`Services | Gallery`, Plan §4) for S4.1/S5.2. `next.config.ts`: `images.remotePatterns` allows only `<SUPABASE_URL>/storage/v1/object/public/catalog/**` (via `env.ts`). Footer links (`/offers`, `/contact`, legal…) 404 until S4.3.*
- [x] **S2.4 – Error Boundaries, Skeletons & Accessibility Verification**
  - Create `src/app/not-found.tsx`, `src/app/error.tsx`, and route group `loading.tsx` skeletons.
  - Component tests (Vitest + Testing Library) for status chip, buttons, form error display.
  - Playwright + `axe-core` check on component showcase / shell in both light & dark modes at `390x844` and `1440x900`.
  - **Gate & Doc Sync:** Visual check against `docs/figma/Components.png`; `pnpm lint && pnpm typecheck && pnpm test` pass.
  - *Done 2026-12-11 (`phase-01-claude`): `src/app/{not-found,error,global-error}.tsx`, `src/app/(public)/{error,loading}.tsx`, `src/app/(dev)/loading.tsx`, `src/components/shared/{error-state,route-error,page-skeleton,public-shell}.tsx`; copy under `pages.*` in en.json. Tests: 57 Vitest (+`ShopStatusPill`, `Button`, `RouteError`; form error display already covered by `field.test.tsx`), Playwright 26/26 incl. new `e2e/errors.spec.ts` (home shell + 404 axe light/dark at 390×844 and 1440×900, 404 status + `noindex`, error boundary + retry via dev page `/ui/error-demo`). No Figma frame exists for 404/error — built from Section 4 tokens (icon in `brand-soft` circle, `text-h1`, primary + secondary actions); visually checked light/dark, mobile/desktop. Decisions: the root `not-found.tsx` renders outside the `(public)` group, so the customer shell was extracted into `PublicShell` and reused there (admin gets its own not-found in P9). Error boundaries use the Next 16 `retry()` prop and `error: unknown`. Two layers: `(public)/error.tsx` keeps the shell for page errors; root `error.tsx` catches group-layout errors; `global-error.tsx` brings its own document, globals.css, messages and `next-themes` provider. `RouteError` logs only error class + digest (no PII), shows the digest as a reference, and its home link is a plain `<a>` on purpose (full reload discards the broken tree; one scoped eslint-disable). `PageSkeleton` is `aria-busy` with a visually hidden `role=status` label. `/ui/error-demo` is dev-only like `/ui` — remove or gate both before launch.*

---

## Section 4: Public Storefront – Home, Services, Shop & Gallery (Phases P3, P4, P5)

*(After Section 3, Phases P3, P4, and P5 are independent and can be executed sequentially or in parallel.)*

### Phase P3 – Home & Live Shop Status
- [x] **S3.1 – Shop Status & Home Data Queries**
  - Implement `src/features/shop-status/queries.ts` calling `get_shop_status` + `opening_hours` + `closures` (`Asia/Colombo`).
  - Implement home queries (`src/features/catalog/queries.ts`, `offers/queries.ts`, `gallery/queries.ts`) using Next 16 caching (`'use cache'` / `cacheTag` / `cacheLife`).
  - *Done 2026-12-11 (`phase-01-claude`): `src/features/shop-status/{types,mappers,queries}.ts` (`getShopStatus`, `getShopInfo`), `src/features/catalog/…` (`getServices`, `getCategories`, `getFeaturedProducts`), `src/features/offers/…` (`getActiveOffers`, pure `pickBannerOffer(offers, now)`), `src/features/gallery/…` (`getTrendingDesigns`); shared `src/lib/supabase/public.ts` (cookie-less anon client, safe in `'use cache'`, RLS as `anon`), `src/lib/cache-tags.ts` (`shop-info`, `services`, `catalog`, `gallery`, `offers`, `product:{id}`, `design:{id}` — admin actions in P9 must `revalidateTag(tag, 'max')` these), `src/lib/storage.ts` (`catalogImageUrl`), `src/lib/query-error.ts` (`QueryError`: query name + PostgREST code, no row data). Tests: 77 Vitest (+mappers for all four features, storage URL), new `pnpm test:integration` (`vitest.integration.config.mts`, 7 tests against the hosted dev DB as `anon`, loads only `NEXT_PUBLIC_*` from `.env.local`, stubs `next/cache`/`next/server`/`server-only`); production build checked with a throwaway page (cached data + live status correct: Friday → `closed_day`, next open Sat 08:30 Colombo); Playwright 26/26 unchanged. Decisions: **shop status is dynamic** (`connection()` + RPC per request, no cache) so open/closed flips exactly on time and on DB edits; everything else is `'use cache'` — `cacheLife('hours')` for services/catalog/gallery/shop info (trend_score is recalculated hourly), `cacheLife('minutes')` for offers because RLS filters by the date window at fetch time (`pickBannerOffer` re-checks the window against `now`; `place_order` re-checks on the server). The RPC row is parsed with zod (generated types wrongly mark its columns non-null) into a discriminated `ShopStatus` union. **No featured flag exists**: `getFeaturedProducts` = discounted first (highest `compare_at_cents`), then newest — add an `is_featured` column later if the owner wants to curate. `services.config` price hints are read defensively (malformed JSON → no hint). Display names use `name`/`title` (en); `*_i18n` columns are unused until Sinhala/Tamil ship. Option values on designs stay slugs; S3.2/S5 map them to labels via messages.*
- [x] **S3.2 – Home Page (`/`) & Quick Track Form**
  - Build `src/app/(public)/page.tsx` matching `Home – Light – Open.png` & `Home – Light – Closed.png`: `ShopStatus`, Hero CTA + WhatsApp question CTA + trust chips, Printing services 2-col grid, Trending designs horizontal strip (placeholder/live), Offers & deals strip, Shop category quick links + featured products, "How ordering works", inline "Track your order" shortcut, Delivery & payment card, Visit us card.
  - Wrap dynamic sections in `<Suspense>` with matching-size skeletons (zero CLS).
  - *Done 2026-12-13 (`phase-01-claude`): `src/app/(public)/page.tsx` composes feature sections — `features/home/components/{hero,home-section,how-it-works,delivery-card,visit-us-card}`, `features/catalog/components/{service-tiles,category-links,featured-products}`, `features/gallery/components/trending-strip`, `features/offers/components/{offers-strip,live-offer-bar,offer-copy}`, `features/shop-status/components/{shop-status-banner,live-shop-status-pill}`, `features/tracking/{schemas,prefill}.ts` + `components/quick-track-form.tsx`. `PublicShell` now streams the live `OfferBar` and TopBar status pill in `<Suspense>` on every public page. Pure helpers: `shop-status/summary.ts` (`nextOpenDay`, `summarizeHours` → "Open Sat – Thu · 8:30 AM – 6:30 PM"), `offers/display.ts` (`offerHref`, `discountPercent`). Tests: 96 Vitest (+order-code/schema, hours summary, offer href/discount, QuickTrackForm), integration 7/7, Playwright 34/34 incl. new `e2e/home.spec.ts` (sections, status, quick-track validation + handoff, axe light/dark on both viewports); production build shows `/` as partial prerender (1h). Decisions: cached sections (services, trending, categories, products, delivery, visit us) prerender into the static shell; **shop status and offers are dynamic** (time-dependent, `cacheLife('minutes')` offers are a dynamic hole anyway) and stream with same-size skeletons; the OfferBar fallback is empty (an offer may not exist), so it can still shift the page slightly when it streams in. `getShopStatus` is wrapped in React `cache()` so the pill and banner share one RPC. Layout widgets (pill, offer bar) catch query errors (`unstable_rethrow` first) and render nothing; page sections fall through to `(public)/error.tsx`. next-intl now uses `timeZone: Asia/Colombo` (server config + client provider). Home service tiles follow Figma (6 tiles over 5 services: photocopy & laminating share `/services/photocopy-laminating`, posters → `/services/other-printing`); tiles for inactive services are hidden. Open-state copy changed from Figma's "Order in-store, online or on WhatsApp" to "Order online any time, or visit us in Avissawella." (WhatsApp is never an ordering channel). `OfferBar`/`OfferCard` accept `endsAt: null` (open-ended offers show "Ongoing offer"). **Quick track hand-off:** the form validates with the shared `trackOrderSchema` (E.164 phone, `UP-####` code normalised from "up1042"/"1042"), stores `{phone, code}` in `sessionStorage['up_track_prefill']` (keeps the phone out of URLs and logs) and goes to `/track` — **S8 must read and clear that key** (or switch the form to call the track action directly). Featured product cards have no add-to-cart action yet (S6.2 wires `action`). `/services/*`, `/shop`, `/gallery`, `/offers`, `/track` 404 until S4/S5/S8.*
- [x] **S3.3 – P3 Verification & Doc Sync**
  - Verify flipping `opening_hours`, `closures`, or `emergency_closed` in DB switches Home open/closed state.
  - Add Playwright + `axe` tests for `/` (open, closed, light, dark).
  - *Done 2026-12-13 (`phase-01-claude`): new `e2e/home-status.spec.ts` + `e2e/support/db.ts` (service-role client loaded from `.env.local` for test tooling only; Colombo date/weekday helper). The spec snapshots today's `opening_hours` row and `shop_settings` emergency fields, then on the hosted dev DB forces **open** (today 00:00–23:59 → "Open now · closes 11:59 PM", pill Open), a **closure** today ("Closed today · <reason>", still-order note), a **weekly closed day** ("Closed today") and an **emergency closure** ("Closed right now" + staff message), reloading `/` after each change; axe runs at 390×844 and 1440×900 in light and dark for the open and closed states. Verified: status follows each DB edit on the next request (no cache). Every change is restored in `finally` (checked afterwards: seed hours, no emergency, no E2E closures). Rows written by the test are tagged `E2E status check` and cleaned up before the snapshot, so an interrupted run leaves nothing behind. Safety: runs in the desktop project only (it also covers the mobile viewport itself) so the two projects never race on shared rows; it skips itself without the service key, within 10 min of Colombo midnight, or if a real closure exists today. The parallel `home.spec.ts` accepts any status title, so it is unaffected. Gates: lint, typecheck, format, Vitest 96/96, Playwright 35 passed + 1 intentional skip (the mobile copy of the DB spec). Plan §5 (`test:e2e`) and §10 (Home behaviour, quick-track hand-off) updated. Note: `getShopInfo` (Visit us hours) is cached for 1 h, so hour edits show in that card only after P9 admin actions call `revalidateTag('shop-info', 'max')`; the live status never waits.*

### Phase P4 – Services, Shop Catalogue, Product Detail & SEO
- [x] **S4.1 – Services Landing (`/services`) & Service Info Shells (`/services/[slug]`)**
  - Build `/services` matching `Services – Landing – Light.png` (`Services | Gallery` segmented switcher, 5 service rows, Trending strip, Books & stationery card, "Need something else?" dark CTA card).
  - Build `/services/[slug]` shells & static content/price tables matching `Service – Invitations`, `Service – Certificates`, `Service – Photocopy & Laminating`, `Service – Other printing`, `Service – Mobile reload` (form submission wires up in Section 5 / P7).
  - *Done 2026-12-13 (`phase-01-claude`): routes `src/app/(public)/services/page.tsx` (landing) and `services/[slug]/page.tsx` (`generateStaticParams` from active services, `generateMetadata`, `notFound()` for unknown/inactive slugs). New feature folder `src/features/services/` — `components/{service-page,service-row,service-header,service-icon,option-groups,option-pickers,service-pickers,price-table,recent-work,request-slot,job-types,info-banner}.tsx`, `types.ts`. Data: `features/catalog/service-config.ts` (zod parser for `services.config`, each field falls back on its own), `getService(slug)` (cached, `services` tag), `ServiceSummary.popular`, `getServiceDesigns(slug)` in gallery (cached, `gallery` + `design:{id}` tags). Shared: `HomeSection` → `components/shared/page-section.tsx` (`PageSection`), `features/gallery/labels.ts` (`optionLabel`, `humanizeSlug`), `features/shop-status/format.ts` (weekday/time/closed-days formatting, reused by Visit us) and `components/closed-days-note.tsx`. **Seed/data:** `supabase/seed.sql` services `config` now carries the Figma option lists, `occasions`, `price_tables` (certificates per-certificate tiers, photocopying, laminating), the 8 other-printing `types`; the same JSON was applied to the hosted dev DB (`services.config` only, by slug). Each service page follows its Figma section order (per-slug layout list; unknown services get a generic layout). Option/occasion/network/amount choices are native radio groups styled as chips/cards, kept in the URL via `nuqs` (`?occasion=&size=&paper=&finish=&network=&amount=`, `history: replace`) inside `<Suspense>` with a same-markup static fallback (no CLS) — **S7.3 forms should read these params as defaults** (also usable for the gallery "Request a quote with this design" prefill). Finish lists get a leading "None". **Request slot:** where Figma shows the quote/file/reload form, a temporary card says online requests open soon and offers a WhatsApp *question* button — **S7.3 replaces `RequestSlot` with the real forms**. Tests: Vitest 99/99 (+`service-config`), integration 7/7, Playwright 55 passed + 1 intentional skip, incl. new `e2e/services.spec.ts` (landing rows/links/Popular, every service page with axe light+dark on both viewports, picker URL sync + reload + arrow keys, reload pickers from URL, price table order, unknown slug). Notes: an unknown slug streams after the prerendered shell, so its HTTP status can be 200 with a streamed `noindex` not-found page (documented Cache Components behaviour; a hard 404 would need a proxy check, and the proxy is `/admin`-only per ADR-002). `'use cache'` entries survive rebuilds locally: after changing `services.config` shape, `rm -rf .next` (prod uses `revalidateTag('services', 'max')` from P9 admin actions). Recent work on a service is not filtered by occasion (certificate designs are not tagged school/university/…).*
- [x] **S4.2 – Shop Listing (`/shop`) & Product Detail (`/shop/[slug]`)**
  - Build `/shop` matching `Shop – Light.png`: URL-synced filters (`nuqs`) for search, category chips (`School books`, `Story books`, `Past papers`, `Stationery`), past-paper sub-filters (grade, subject, year, medium), sort, out-of-stock & low-stock badges, floating cart summary bar.
  - Build `/shop/[slug]` matching `Product detail – Light.png`: image gallery, price/compare-at/offer badge, "Printed copy only. We do not sell digital downloads." callout for past papers, specs table, qty stepper, add-to-cart, delivery note, "You may also need".
  - *Done 2026-12-13 (`phase-01-claude`): routes `src/app/(public)/shop/page.tsx` (dynamic: URL filters; filter bar and listing each in `<Suspense>`) and `shop/[slug]/page.tsx` (`generateStaticParams` from published slugs, `generateMetadata` with OG image, `notFound()`, `permanentRedirect` from `old_slugs`). Catalog: `shop-params.ts` (nuqs parsers shared by server `createLoader` and client `useQueryStates`: `q, category, grade, subject, medium, year, sort (popular|newest|price-asc|price-desc), page`; `toShopQuery` drops past-paper filters outside Past papers and caps at 4×24 items; `toPrefixTsQuery` prefix-matches each word on the `search` tsvector, keeping Sinhala/Tamil vowel signs `\p{M}`), queries `getProducts` (one cache entry per filter set; top-level category includes children), `getPastPaperFacets` (options from data), `getProduct` (+ old-slug redirect), `getRelatedProducts` (same category, then same kind), `getProductsByIds`, `getProductSlugs`; `ProductSummary.maxQty`, `ProductDetail`, `toPastPaperFacets`; components `shop-filters`, `shop-sort`, `shop-results` (`ShopProductCard`, sr-only "Products" h2 for heading order, empty state, "Show more"), `product-gallery`, `product-specs` (only facts that exist; no pages/binding columns), `stock-badge`, `share-button` (Web Share, clipboard fallback). Home featured products now use `ShopProductCard` (add-to-cart). **Pulled forward from S6.2** (needed by this Figma): `src/features/cart/` — `items.ts` (pure add/set/parse, zod-validated storage), `store.ts` (Zustand `persist`, key `up_cart`, version 1, ids + qty only, `skipHydration` + `CartHydrator` in Providers, cross-tab sync), `use-cart-lines.ts` (TanStack Query → new read-only `GET /api/cart/lines?ids=` returning fresh prices/stock, max 50 uuids, 400 otherwise), components `add-to-cart-button` (caps at stock, toast; visible label + sr-only product name), `qty-stepper`, `product-purchase`, `cart-bar` (floating "N items · Rs. X · View cart", server prices), `live-cart-button`. `TopBar` now takes a `cart` slot (shell: live count; `/ui`: static). `globals.css` lifts the WhatsApp FAB above the cart bar with an **unlayered** `body:has([data-cart-bar])` rule (a rule in `@layer base` loses to Tailwind utilities). Tests: Vitest 109 (+cart items, shop params, facets, maxQty), integration 14 (+7 shop queries against the dev DB), Playwright 71 + 1 intentional skip (new `e2e/shop.spec.ts`: stock/discount states, search/category/past-paper filters in URL + reload, price sort order, empty state, add-to-cart badge/bar/reload persistence, FAB clear of bar, cart-lines API validation, PDP callout/details/stepper/related, out-of-stock, unknown slug; axe light+dark). Notes: "Popular" = discounted then newest (no public sales data). Listing/product caches are `hours` and tagged `product:{id}` — **S6.1 `place_order` stock changes must `revalidateTag(productTag(id), 'max')`** so stock badges stay current; checkout re-checks stock regardless. `/cart` links 404 until S6.2.*
- [-] **S4.3 – Static Content Pages & Catalogue SEO**
  - Build `/offers`, `/contact` (embedded map + directions), `/faq`, `/about`, `/privacy`, `/terms`, `/refunds`, `/delivery` using `messages/en.json` and Section 4 patterns.
  - Add `generateMetadata`, `BreadcrumbList`, `LocalBusiness`, `Product`, and `FAQPage` JSON-LD.
  - **Gate & Doc Sync:** Playwright shop filtering + past-paper non-download check + Lighthouse mobile check (≥ 90).
  - *Built 2026-12-13 (`phase-01-claude`), gate pending:* routes `src/app/(public)/{offers,contact,faq,about,privacy,terms,refunds,delivery}/page.tsx`; `src/app/{sitemap,robots,manifest}.ts`. `src/features/content/` — `policy-values.ts` (`getPolicyValues`: quote validity, unpaid expiry, retention years, courier hint and weekly closed days read from `shop_settings` / `opening_hours`, so policy copy matches what the DB enforces; `ShopInfo` gained `quoteValidDays`, `unpaidExpiryDays`, `customerRetentionYears`), `components/{content-page,faq-list,map-embed}.tsx` (copy in `messages.content.*`; FAQ as native `<details>`; contact map is **click-to-load**, no Google iframe/cookies until asked, plus a Google Maps directions link). SEO: `src/lib/seo.ts` (`siteUrl`, `absoluteUrl`, `serializeJsonLd` escaping `<`, `breadcrumbJsonLd`, `faqJsonLd`, `pageMetadata` with canonical + OG), `components/shared/json-ld.tsx`, `features/shop-status/json-ld.ts` (`Store`: NAP, hours grouped by identical times, upcoming closures as `specialOpeningHoursSpecification`), `features/catalog/json-ld.ts` (`Product`, LKR offer, In/LimitedAvailability/OutOfStock). Placed: `Store` on home + contact, `Product` + `BreadcrumbList` on product pages, `BreadcrumbList` on service pages, `FAQPage` on /faq. Root layout `metadataBase` + OG defaults (`en_LK`); canonical on every public page; `/shop` canonical drops filters except a bare main category (`?category=past-papers`), per Plan §13. `getProductSlugs` → `getProductIndex` (slug + `updated_at` for sitemap `lastModified`). `OffersStrip` gained a `grid` layout for /offers. Sitemap excludes private routes and gallery designs (until P5 builds `/gallery/[slug]`); robots disallows `/admin, /api, /track, /order, /checkout, /cart, /ui`. Owner inputs logged in `docs/issues/002` (legal review, refund window, coordinates/geo, sameAs, priceRange, real NAP, CSP frame-src for the map). Tests: Vitest 114 (+seo, Store, Product JSON-LD), integration 14, Playwright 101 + 1 intentional skip (new `e2e/content.spec.ts`: all 8 pages h1/title/canonical/description + axe light/dark, policy values interpolated, FAQPage JSON-LD, contact map on request + directions + Store, offers list, home Store hours, Product + BreadcrumbList, **past-paper non-download check** (no `download` attr, `.pdf` link, or download button/link), shop canonical rules, robots/sitemap/manifest). Shop filtering gate already covered by `e2e/shop.spec.ts` (S4.2). **Pending: Lighthouse mobile ≥ 90** (home, shop, product; gallery after P5) — the ad-hoc `npx lighthouse` run was blocked by the agent permission policy; run it locally (command in the S4.3 hand-off) and mark `[x]` if all ≥ 90.*

### Phase P5 – Design Gallery & Trending Engine
- [x] **S5.1 – `design_events` & `refresh_trending` SQL + pgTAP**
  - Migration: `refresh_trending()` SQL function (`1000 * pinned + 5 * quotes_last_30d + 1 * views_last_30d`), `record_design_view()` / rate-limited cookie check, `pg_cron` hourly schedule.
  - pgTAP tests proving pinning and quote/view events change `trend_score` order.
  - *Done 2026-12-13 (`phase-01-claude`): migration `20261213120000_trending.sql` (pushed to the hosted dev DB with owner consent; `pnpm gen:types` updated `database.ts`). `pg_cron` enabled; job `refresh-trending` at `5 * * * *`. Server-only RPCs (revoked from `anon`/`authenticated`, granted to `service_role`): `record_design_event(design_id, kind)` (upserts the Colombo-day counter in `design_events`; `false` for missing/unpublished designs; no per-visitor rows), `refresh_trending()` (`1000·pinned + 5·quotes_30d + views_30d`, today included; also recomputes all-time `view_count`/`quote_count` for the Popular sort; only rewrites rows whose numbers changed), `consume_rate_limit(key, limit, window_seconds)` (fixed-window counter on `rate_limits`; **reuse it for S6.2's rate-limit helper**). Triggers: `gallery_designs_touch` replaces `set_updated_at` on `gallery_designs` so stats refreshes never bump `updated_at` (sitemap `lastModified`), content edits still do; `gallery_designs_pin_score` applies ±1000 at once when staff pin/unpin. Backfill: existing counters became today's events (migration + `seed.sql`), so the ranking is unchanged on day one (dev: `floral-gold-foil` 1610 = 1000 + 5·38 + 420). pgTAP `04_trending` 24/24 (210 total): privileges, schedule, daily aggregation, unpublished ignored, ordering (pinned > quote > views), 30-day window, all-time counts, `updated_at` untouched by refresh, instant pin, content edit bumps `updated_at`, rate limiter. The once-per-visitor-per-day view cookie and the calling route are app-side in S5.2. App caches (`gallery` tag, `hours`) mean a new ranking can take up to ~2 h to show; pinning from admin (P9) should `revalidateTag('gallery', 'max')`.*
- [x] **S5.2 – Gallery Page (`/gallery`), Filter Sheet & Design Detail (`/gallery/[slug]`)**
  - Build `/gallery` matching `Gallery – Light.png`, `Gallery – Filtered – Light.png`, `Gallery – Filters sheet – Light.png`, `Gallery – No results – Light.png`: `Services | Gallery` switcher, quick occasion chips, Trending strip, Sort (`Trending`, `Newest`, `Popular`) + Filters button with active count, removable filter pills, Grid/List toggle, TanStack Query `Load more designs` / keyset pagination, empty state with "Clear all filters" + "Ask on WhatsApp".
  - Build `/gallery/[slug]` matching `Gallery – Design detail – Light.png`: image carousel, specs table, "Get a quote for this design" CTA (links to `/services/[slug]?design=[slug]`), "Ask about this design" WhatsApp link, "Similar designs".
  - Wire live Trending strip onto Home (`/`) and Services (`/services`).
  - **Gate & Doc Sync:** Playwright gallery filter combinations, URL persistence, empty state, and view-event tracking.
  - *Done 2026-12-13 (`phase-01-claude`): routes `src/app/(public)/gallery/page.tsx` (listing streams from URL params; canonical `/gallery` except a single `?occasion=`) and `gallery/[slug]/page.tsx` (`generateStaticParams`, OG image, old-slug `permanentRedirect`, `CreativeWork` + `BreadcrumbList` JSON-LD); API `GET /api/gallery` (Load more pages + `count=1` for the sheet) and `POST /api/gallery/view`. Gallery feature: `gallery-params.ts` (nuqs: `service, occasion, size, paper, finish, colour, language` comma lists — OR within, AND across via `&&` on the GIN columns — plus `sort`, `view`; `toGalleryQuery` keeps valid slugs, deduped/sorted for stable cache keys), `cursor.ts` (keyset cursor; untrusted, so only a finite number / ISO timestamp + uuid are accepted before it goes into the PostgREST `or=()`), queries `getGalleryPage` (keyset on `(trend_score,id)`, `(created_at,id)`, `(view_count,id)` — **Popular = all-time views**, PostgREST cannot order by `view_count + quote_count`), `getGalleryFacets` (options from published data, chip order, unknown values alphabetical, "other" last), `getDesign`, `getSimilarDesigns`, `getDesignIndex`; `view-cookie.ts` + view route (counted once per browser per Colombo day via `up_dv` HttpOnly cookie, bots/headless/Lighthouse skipped, `consume_rate_limit` 120/h per HMAC-hashed IP — no raw address stored or logged, `record_design_event` via the service-role client, always 204). Components: `gallery-browser`, `occasion-chips`, `gallery-toolbar` (sort, Filters + active count, removable pills, Clear all, count, grid/list toggle in URL without a server round trip), `filter-sheet` (draft until "Show N designs" with a live count; colour swatches from `--swatch-*` CSS variables in `globals.css`, each with a text name), `gallery-results` (server-rendered first page, TanStack `useInfiniteQuery` Load more, empty state with Clear all filters + WhatsApp), `design-view-beacon`; `GalleryCard` gained a `row` layout; `ProductGallery` a `placeholder`; `ShareButton` a `label`. "Get a quote for this design" links to `/services/<service>?design=&occasion=&size=&paper=&finish=` so the S4.1 pickers arrive pre-selected (**S7.3: read `design` to attach it to the quote and record a `quote` event**). Sitemap lists `/gallery` and every design. Home/Services Trending strips were already live (S3.2/S4.1). Tests: Vitest 124 (+params, cursor tampering, facets, view cookie/bots), integration 21 (+7: keyset pages cover every design exactly once for all three sorts, OR/AND facets, empty result, facets, detail/similar), Playwright 121 + 3 intentional skips (new `e2e/gallery.spec.ts`: default + axe, occasion chips, sheet live count/apply/pills/reload/remove/clear, empty state + axe, grid/list in URL, sort, tampered cursor, design detail + JSON-LD + quote prefill landing on checked pickers, sitemap; desktop-only DB tests: **Load more** over 13 temporary designs under a per-run occasion, **view counted once per day** with a real-browser UA — both clean up). Fixed: the Filters button's accessible name now contains its visible text ("Filters 2 active", WCAG 2.5.3). Note: one cold-start run logged transient `getShopStatus failed` (no Postgres code; not reproducible under 150 concurrent RPCs) — the pill hid itself as designed.*

---

## Section 5: Customer Transactional Flows (Phases P6, P7, P8)

**Goal:** Implement rock-solid server-authoritative pricing, stock locking, customer upsert, file uploads, quote requests, mobile reload, order tracking, and bank slip uploads. *(Ref: Sections 7, 8.1–8.12, 9, 10)*

### Phase P6 – Cart, Pricing Engine & Shop Checkout
- [ ] **S6.1 – Pricing, Offer Scope, COD Fee, Free Delivery & `place_order` SQL**
  - Migration: SQL functions `compute_order_pricing(...)` (matching lines, best auto/coupon discount with `max_discount_cents` & exclusions, free delivery global/offer rules, COD fee & waive thresholds), `preview_totals(...)`, and `place_order(...)` (idempotency check, blocked customer check, `SELECT ... FOR UPDATE` stock lock & decrement, customer upsert by E.164 phone, `orders` + `order_items` + `payments` + `order_events` + `coupon_redemptions` + `notification_outbox` insert).
  - Migration: stock-return trigger when a `shop` order moves to `cancelled` or `expired`.
  - pgTAP tests: price tampering impossible, concurrent stock race rejected cleanly, coupon `max_uses` & `per_phone_limit`, COD fee only on `local_delivery` + `cod`, free delivery windows & area opt-outs, offer exclusions, idempotency replay.
- [ ] **S6.2 – Cart Store, `/cart` Page & Live `previewTotals` Action**
  - ~~Zustand `cart` store (`productId`, `qty`, persisted `localStorage` with schema version).~~ Done early in S4.2 (`src/features/cart/`, plus `useCartLines` + `GET /api/cart/lines` for fresh prices); reuse it here.
  - Build `/cart` page fetching fresh DB prices + running `previewTotals` server action.
  - Implement Turnstile verification (`src/lib/turnstile.ts`) and Postgres rate-limit helper (`src/lib/rate-limit.ts`).
- [ ] **S6.3 – Checkout (`/checkout`) & Order Confirmation (`/order/[code]/confirmed`)**
  - Build `/checkout` matching `Checkout – Light.png`: item qty steppers, coupon apply + best-offer message, customer details (`zod` shared schema), delivery area selector (Avissawella vs Outside Avissawella), dynamic payment methods (COD disabled for courier), closed-shop notice, live price lines (subtotal, offer savings, delivery / free delivery / TBC, COD handling charge, total), `marketing_opt_in` unticked checkbox, idempotency key per mount.
  - `placeShopOrder` server action sets signed `up_order_{code}` HttpOnly cookie.
  - Build `/order/[code]/confirmed` matching `Order confirmation – Light.png` (for COD) or redirecting/linking to `/order/[code]/payment` (for bank transfer).
  - **Gate & Doc Sync:** Playwright E2E placing COD and Bank Transfer shop orders + tampered price test; update Section 8.4a/8.5a if edge cases arose.

### Phase P7 – Quote Requests, File Uploads & Mobile Reload
- [ ] **S7.1 – Signed Upload Flow & File Security**
  - `createUploadUrl` server action (`incoming/{uuid}`, size/MIME validation per purpose: 10 MB slips, 20 MB print files/CSV/Excel).
  - Supabase Edge Function (or server verification) checking file magic bytes + moving attached files to `orders/{order_id}/`.
  - `/api/cron/cleanup` route handler (`CRON_SECRET`) to delete unattached `incoming/` files > 24h and stale `rate_limits`.
- [ ] **S7.2 – `submit_quote` & `place_reload` SQL + pgTAP**
  - Migration: `submit_quote(...)` (creates `orders` kind `quote`, `quotes`, `order_files`, `design_events` if `designId`, customer upsert, `notification_outbox`) and `place_reload(...)` (validates provider & min/max limits from `shop_settings`, creates `orders` kind `reload`).
  - pgTAP tests for quote creation, file linkage, reload limits, and customer upsert.
- [ ] **S7.3 – Service Quote Forms, Gallery Prefill & Mobile Reload UI**
  - Wire interactive quote forms on `/services/invitations`, `/services/certificates`, `/services/photocopy-laminating`, `/services/other-printing` (multi-step or saved `sessionStorage` state, upload progress bar, Turnstile, quote confirmation view).
  - Wire `/gallery/[slug]` → `/services/[slug]?design=[slug]` prefill.
  - Wire `/services/mobile-reload` matching `Service – Mobile reload – Light.png` (network cards, preset/custom amounts, phone input, `Request reload` + `I will visit the shop`).
  - **Gate & Doc Sync:** Playwright E2E for quote submission with file upload, gallery-to-quote prefill, and reload order.

### Phase P8 – Order Tracking, Quote Acceptance & Bank Slip Upload
- [ ] **S8.1 – `track_order`, `customer_quote_action`, `attach_slip`, `customer_cancel` SQL + pgTAP**
  - Migration: RPCs enforcing phone+code match, safe public projection (no internal notes/staff IDs), quote expiry check, valid transitions for accept/decline/cancel, and slip attachment moving order to `payment_review`.
  - pgTAP tests for wrong phone, invalid transitions, and expired quote rejection.
- [ ] **S8.2 – Track Landing (`/track`) & Track Detail (`/track/[code]`)**
  - Build `/track` matching `Track order – Light.png`: phone + order ID form, rate limit (5 attempts / 15 min per IP & phone), Turnstile after 3 failures, generic error message, sets `up_order_{code}` cookie.
  - Build `/track/[code]` matching `Track order – Light.png` & `Track order – Quote ready – Light.png`: status chip, `Quote ready` breakdown with `Accept quote & pay`, `Ask for changes` (writes `order_messages`), `Decline quote`, status progress timeline, messages thread, cancel button (before `payment_confirmed`), TanStack Query 30s visibility polling.
- [ ] **S8.3 – Bank Transfer Slip Upload (`/order/[code]/payment`)**
  - Build `/order/[code]/payment` matching `Bank transfer – Upload slip – Light.png`: cookie check, order amount & courier-fee TBC notice, bank account details with copy button, signed upload + `attachPaymentSlip` action.
  - **Gate & Doc Sync:** Playwright E2E for wrong-phone generic error, rate limiting, quote accept → bank slip upload → `payment_review`, and customer message.

---

## Section 6: Staff Admin Panel – Mobile & Desktop (Phases P9, P10, P11)

**Goal:** Build a first-class mobile-and-desktop staff panel under `/admin` protected by 3-layer auth (proxy, server layout, RLS) and audited in `audit_log`. *(Ref: Sections 7, 8.12, 9, 11)*

### Phase P9 – Admin Auth, Responsive Shell & Dashboard
- [ ] **S9.1 – Staff Auth, 3-Layer Gate, `seed:admin` & Audit Helper**
  - Build `seed:admin` script to create initial `owner` account locally.
  - Implement `/admin/login` (email + password, TOTP 2FA support, rate limit) and `requireStaff(minRole)` helper.
  - Enforce auth in `src/proxy.ts` (`Cache-Control: no-store`, `X-Robots-Tag: noindex`), `(admin)/admin/layout.tsx`, and RLS.
  - Implement `audit_log` writer helper/triggers for all admin mutations.
- [ ] **S9.2 – Responsive Admin Shell, PWA & Dashboard (`/admin`)**
  - Mobile shell (`< 768px`): bottom tab bar (Dashboard, Orders, Quotes, More) + full-screen More sheet; offline banner.
  - Desktop shell (`>= 1024px`): collapsible left sidebar + top bar with global search & account/theme menu; keyboard shortcuts (`/` search, `g o` orders).
  - PWA manifest & icons for installable counter-phone usage.
  - Dashboard (`/admin`): today's action counters, low-stock alerts, 60-day closures warning, failed-email outbox banner (`attempts >= 5`), quick toggles (Emergency closed, Free delivery, COD fee), revenue cards (owner/manager only).
  - **Gate & Doc Sync:** Playwright tests blocking unauthenticated/non-staff at all 3 layers; admin layout verified at `390x844`, `768x1024`, `1440x900`.

### Phase P10 – Order Processing, Quotes, Slip Review, Realtime & Print
- [ ] **S10.1 – Admin Order RPCs (`set_order_status`, Courier Fee, Payment Review, Quote Pricing) + pgTAP**
  - Migration: `set_order_status(order_id, to_status, note)`, `set_order_fees(...)` (audited), `review_payment(...)` (approve/reject with reason), `send_quote(...)` (saves `quote_lines`, `valid_until`, moves to `quote_ready`), `merge_customers(...)`.
  - pgTAP tests verifying role restrictions (e.g. `staff` cannot cancel after `printing` or alter fees) and illegal transition rejection.
- [ ] **S10.2 – Responsive Orders List (`/admin/orders`) & Order Detail (`/admin/orders/[id]`)**
  - Build `ResponsiveList` (mobile cards with swipe/quick action + bottom filter sheet; desktop TanStack Table with URL-synced filters, saved filters, column chooser).
  - Build `/admin/orders/[id]`: mobile collapsible sections + sticky bottom next-status bar; desktop 2-col view; valid-transition action buttons, courier fee & fee-override modal, customer messages & internal notes, signed-URL design/proof/slip viewer, quick `tel:` / WhatsApp / copy buttons.
  - Build `/admin/orders/[id]/print` (A5 packing slip + courier label with QR code).
- [ ] **S10.3 – Quote Queue (`/admin/quotes`), Slip Queue (`/admin/payments`) & Realtime**
  - Build `/admin/quotes` (spec viewer, line-item builder, validity date, send/decline/extend).
  - Build `/admin/payments` (slip image zoom preview, approve or reject with reason).
  - Wire Supabase Realtime on `orders` & `payments` updating TanStack Query cache + toast + optional chime + 30s fallback polling.
  - **Gate & Doc Sync:** Playwright E2E in **both** `mobile` (`390x844`) and `desktop` (`1440x900`) viewports completing one `shop`, one `quote`, and one `reload` order end-to-end.

### Phase P11 – Catalogue, Gallery, Offers, Customers, Settings & Reports
- [ ] **S11.1 – Products (`/admin/products`), Categories (`/admin/categories`) & Gallery (`/admin/gallery`)**
  - Product CRUD, camera/gallery WebP compression & upload (max 1600px, quality 80), image reorder, quick stock adjust with reason, bulk price update, CSV import/export (UTF-8 BOM), `revalidateTag` on save.
  - Category CRUD & ordering.
  - Gallery design CRUD with all filter attributes, pin/unpin trending toggle, view/quote stats.
- [ ] **S11.2 – Offers Scope Builder (`/admin/offers`) & Customers (`/admin/customers`, `/admin/customers/[id]`)**
  - Build `/admin/offers`: percent/fixed/free-delivery, auto vs coupon, **Applies to** multi-target + exclusion builder with live match count preview, active/upcoming calendar, coupon usage stats.
  - Build `/admin/customers` & `/admin/customers/[id]` (per role matrix 11.3a: `staff` sees contact/notes/counts; `owner`/`manager` see spend/tags/block/merge/CSV export; `owner` only can anonymise).
- [ ] **S11.3 – Settings, Staff, Reports & Audit Log**
  - `/admin/settings/hours` (weekly hours, Friday closed, emergency closed switch + message).
  - `/admin/settings/closures` (Poya days & holidays CRUD).
  - `/admin/settings/delivery` (areas, COD allowed, area fees, COD handling charge rules, global free-delivery rules).
  - `/admin/settings/shop` (shop info, WhatsApp number, reload min/max, bank details `owner` only).
  - `/admin/staff` (`owner` only: invite, change role, deactivate) & `/admin/audit` (`owner`/`manager` view).
  - `/admin/reports` & `/admin/reports/customers` (Top 10 customers, new vs returning, spend per service, revenue charts via dynamic import, UTF-8 BOM CSV export).
  - **Gate & Doc Sync:** Verify every Section 11.2/11.3 permission in pgTAP + Playwright mobile/desktop; verify public site updates within seconds after admin edit.

---

## Section 7: Hardening, Staging Verification & Production Go-Live (Phases P12, P13)

**Goal:** Complete transactional emails, observability, SEO, security, performance budgets, staging dry-run, and production launch on `uniqueprinters.lk`. *(Ref: Sections 7, 12, 13, 14, 15, 16)*

### Phase P12 – Hardening & Launch Preparation
- [ ] **S12.1 – Email Outbox Worker & Cron Jobs**
  - Supabase Edge Function draining `notification_outbox` via Resend (Inbucket locally) with retry backoff for all 6 templates (received, quote ready, slip rejected, payment confirmed, dispatched, ready for pickup).
  - `/api/cron/expire` (`CRON_SECRET`) expiring unpaid orders (3 days) & expired quotes (returning stock) + nightly customer retention anonymization job (3 years default).
- [ ] **S12.2 – Full Security, i18n, Dark Mode, Accessibility & Performance Audits**
  - CSP (with nonce), HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` in `next.config.ts` / `proxy.ts`.
  - Sentry setup with `beforeSend` scrubbing PII (phones, addresses, slips), Vercel Analytics & Speed Insights.
  - i18n audit (zero hard-coded visible strings outside `src/messages/en.json`), dark-mode contrast audit across every public & admin screen, full `axe` pass, bundle analyzer check (≤ 150 KB gzipped public first load), Lighthouse CI ≥ 90 on all 4 categories.
  - Complete `sitemap.ts`, `robots.ts`, `manifest.ts`, slug redirects, and Google Rich Results validation.
- [ ] **S12.3 – Staging Supabase & Vercel Preview Verification + Runbook**
  - Create hosted staging Supabase project (Singapore) + `supabase db push` + `seed.production.sql` (no test data).
  - Write `docs/runbook.md` (backups, tested restore drill, key rotation, emergency rollback, annual Poya calendar reminder).
  - Run full pgTAP + Playwright smoke suite against staging; verify Go-Live Checklist (Section 16).

### Phase P13 – Production Launch & Aftercare
- [ ] **S13.1 – Production Provisioning & DNS (`uniqueprinters.lk`)**
  - Create hosted production Supabase project (Singapore, paid plan / daily backups), `supabase db push`, `seed.production.sql`, disable sign-ups, enable `pg_cron` + `pg_net`, deploy Edge Functions, set secrets.
  - Configure Vercel production env vars, add `uniqueprinters.lk` + `www` redirect + `uniqueprinters.vercel.app` 301 redirect, Cloudflare DNS, Resend SPF/DKIM/DMARC (`orders@uniqueprinters.lk`).
- [ ] **S13.2 – Real Data Entry, Smoke Test & Handover**
  - Create `owner` account (enrol mandatory TOTP 2FA) and invite staff; enter real shop info, bank details, WhatsApp number, Poya closures for next 12 months, services, products, and 10+ gallery designs.
  - Run end-to-end test orders on production (shop COD, shop bank transfer, quote, reload) and clean up test orders.
  - Submit `sitemap.xml` to Google Search Console & Bing Webmaster Tools; verify Google Business Profile NAP match; activate UptimeRobot/Better Stack on `/api/health`; train staff on phone & desktop.
  - **Final Gate:** Production live, monitoring green, Go-Live Checklist 100% signed off.

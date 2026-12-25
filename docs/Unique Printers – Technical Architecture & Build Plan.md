# Unique Printers – Technical Architecture & Build Plan

Dec 11, 2026 · @Aroos

## 1. Overview & scope

This document is the single build specification for **uniqueprinters.lk**: a mobile-first website where customers order and request quotes online, track orders with their phone number and order ID, and where staff run the whole shop from an admin panel. Every decision below is meant to be followed by a coding agent without further questions; anything undecided is listed in section 19 with a default.

### What we are building

| Item | Decision |
| --- | --- |
| Business | Unique Printers, Avissawella, Western Province, Sri Lanka |
| Main services | Invitation printing, certificate printing, photocopy and laminating, other printing (posters, flyers, banners, business cards), mobile reload |
| Products | Stationery, school books, story books, past papers (printed copies only, no digital downloads) |
| Ordering | Online only. Shop items go through cart and checkout. Printing jobs go through a quote request, a quote the customer accepts on the site, then payment |
| Customer accounts | No login. A customer is identified by phone number + order ID. Staff see a customer list built automatically from orders (section 8.12) |
| Payment | Cash on delivery (Avissawella area only) or bank transfer (slip uploaded on the site) |
| Delivery | Avissawella area: local delivery or pickup. Everywhere else: courier, prepaid by bank transfer, fee set by staff (usually Rs. 300 to 500) |
| WhatsApp | Questions and discussion only. It is never an ordering channel |
| Shop hours | Closed every Friday and on Poya days. Admin manages hours and extra closures. When closed, the site says so and still accepts orders for the next working day |
| Offers | Admin-managed discounts, countdown banners and coupon codes |
| Gallery | Filterable design gallery with a Trending sort and a Trending strip |
| Languages | English now. Sinhala and Tamil later, so the code must be i18n-ready from day one |
| Themes | Light and dark, driven by design tokens |

### Rules that must never be broken

1. All orders and quote requests are created through the website. WhatsApp links are for questions only.
2. The browser never decides a price, a discount, a delivery fee or stock. The server recalculates everything.
3. No customer accounts and no customer login. The only customer data store is the staff-only \`customers\` list (section 8.12), keyed by phone number, which no public role can read. Customers reach their own orders only through verified phone + order code.
4. Row Level Security is enabled on every table in the `public` schema. Public writes go through one audited server path (section 9).
5. Money is stored as integer cents in LKR. Times are stored in UTC and interpreted in `Asia/Colombo` (UTC+05:30).
6. Past papers are physical products. Never build a download feature for them.
7. The admin panel must be fully usable on both mobile and desktop. Staff will often process orders from a phone at the counter, so every admin screen is designed mobile-first and then enhanced for desktop (section 11 has the exact layout rules). A feature that only works on desktop is not done.

### How to use this document

- Read sections 1 to 4 before writing any code, then follow the phases in section 17 in order.
- The design source is the Figma file `Niaqy0T5VQrQ9GPjebXX2Q` ([open](https://www.figma.com/design/Niaqy0T5VQrQ9GPjebXX2Q)). Section 4 maps each screen to a route and a Figma node ID. Exported images and tokens live in `docs/figma/`.
- Screens that are not designed yet (offers page, contact, FAQ, cart page, legal pages, 404, all admin screens) must be built from the same tokens and components, following the patterns of the designed screens.
- Dark mode is defined by tokens. Only some screens exist in dark in Figma, so derive dark from the token set, not from those frames.

## 2. Tech stack & key decisions

Versions are the minimums to start with. Pin exact versions in `package.json` and commit the lockfile.

| Layer | Choice | Why / rule |
| --- | --- | --- |
| Framework | Next.js (App Router), React Server Components, TypeScript `strict` | Server rendering keeps the public site fast on weak mobile networks. Client components only where interaction needs them. |
| Runtime / tooling | Node 22 LTS, pnpm, ESLint, Prettier | One package manager, one lockfile. |
| Styling | Tailwind CSS v4 with CSS-variable design tokens | Tokens in section 4 become CSS variables, so light and dark are a variable swap, not duplicated classes. |
| UI primitives | shadcn/ui (Radix), lucide-react, sonner (toasts), next-themes | Accessible by default. Components are copied into `src/components/ui` and restyled with tokens. |
| Forms | react-hook-form + `@hookform/resolvers` + zod | One zod schema per form, shared by the browser form and the server action. |
| Validation | zod | Single source of truth for input shape. Never trust the browser: parse again on the server. |
| Database / backend | Supabase: Postgres, Auth (staff only), Storage, Realtime, Edge Functions, pg\_cron | Runs locally with the Supabase CLI first, then moves to a hosted project. |
| Supabase clients | `@supabase/supabase-js`, `@supabase/ssr` | Three clients: `server`, `browser`, `admin` (service role, server only). |
| Server state | TanStack Query | Only for client-side interactions: order tracking poll, gallery infinite scroll, admin lists with realtime. Do not use it for data that a server component can fetch. |
| Admin tables | TanStack Table | Sorting, filtering and column visibility; renders as cards on mobile (section 11). |
| Client state | Zustand (cart only, persisted in `localStorage`), `nuqs` (filters in the URL) | Filters in the URL make gallery and shop views shareable and back-button safe. |
| i18n | `next-intl`, English only at launch | All copy lives in message files from day one. |
| Utilities | date-fns + date-fns-tz, libphonenumber-js | Phone numbers are stored as E.164 (`+947XXXXXXXX`). |
| Bot protection | Cloudflare Turnstile | On quote, checkout and tracking forms. |
| Email | Resend (SMTP/API) | Local development uses Inbucket from the Supabase stack. |
| Monitoring | Sentry (errors), Vercel Analytics + Speed Insights | See section 15. |
| Testing | Vitest, Playwright, pgTAP | Unit, end-to-end and database policy tests. |
| Hosting | Vercel (app), Supabase hosted (data), Cloudflare (DNS) | Domain `uniqueprinters.lk`. |

### Key decisions and the reasons behind them

1. **Server actions + Postgres functions for every public write.** The anonymous browser has read-only access to published catalogue data and no direct write access to anything. Orders, quotes, tracking and uploads go through server actions that validate with zod, check Turnstile and rate limits, then call a Postgres function (`place_order`, `track_order`, and so on) using the service-role client. This keeps all money and stock logic in one transactional place.
2. **No customer accounts.** A customer proves ownership of an order with phone number + order code. After a successful check the server sets a short-lived signed HttpOnly cookie so the customer can open the order page without retyping.
3. **Staff use real Supabase Auth.** Email + password, with optional TOTP two-factor. Roles come from `staff_profiles`, never from a client-side claim.
4. **Business rules live in the database.** The status machine, stock decrement, coupon limits and order code generation are SQL, covered by pgTAP tests. TypeScript mirrors the rules for display only.
5. **Server components first, TanStack Query second.** Pages render on the server and stream. Query is used where a user action must refresh data without a page load.
6. **One design-token source.** `docs/figma/tokens.json` is the exported truth; `globals.css` defines the CSS variables from it. Components never hard-code a hex value.
7. **Mobile-first everywhere, including admin.** Base styles target a 360 px wide phone. Wider layouts are added with `md:` and `lg:` breakpoints.

### Architecture at a glance

```
Customer phone/desktop            Staff phone/desktop
        |                                  |
        v                                  v
  Vercel (Next.js App Router)  <--  same app, /admin routes (auth required)
   |  RSC pages + server actions + route handlers
   |        |                        |
   |        | anon key (read only)   | staff session (RLS: is_staff())
   |        v                        v
   |   Supabase Postgres  <--- RLS on every table ---> Realtime (admin only)
   |        ^
   |        | service-role key (server only): place_order, track_order, uploads
   |        v
   |   Supabase Storage (public: products, gallery; private: slips, design files)
   |
   +--> Resend (email)   +--> Turnstile (bot check)   +--> Sentry

pg_cron: refresh trending score hourly, expire old quotes, purge old rate-limit rows
```

## 3. Repository structure

One repository, one Next.js app, one Supabase project folder. No monorepo tooling is needed.

```
unique-printers/
├─ AGENTS.md                  # rules for coding agents (section 18)
├─ README.md
├─ package.json  pnpm-lock.yaml  tsconfig.json  next.config.ts
├─ .env.example               # every variable, no secrets (section 5)
├─ docs/
│  ├─ Unique Printers – Technical Architecture & Build Plan.md
│  ├─ PROJECT_TRACKER.md       # sectioned step-by-step execution tracker
│  ├─ figma/                   # design handoff, read-only for the app
│  │  ├─ tokens.json           # colours (light + dark), spacing, radius, type
│  │  └─ *.png                 # Figma screen & component PNG exports
│  ├─ decisions/               # one short ADR per big change
│  ├─ issues/                  # issue notes & resolutions
│  └─ runbook.md               # backups, restore, rotate keys, go-live checklist
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/             # timestamped SQL, the only way the schema changes
│  ├─ seed.sql                # categories, services, sample products, settings
│  ├─ functions/              # Edge Functions (email sender, scheduled jobs)
│  └─ tests/                  # pgTAP: RLS, status machine, place_order
├─ e2e/                       # Playwright tests
├─ public/                    # favicon, og image, robots handled by code
└─ src/
   ├─ app/
   │  ├─ (public)/            # customer site: home, services, gallery, shop, cart, checkout, track
   │  ├─ (admin)/admin/       # staff panel, behind auth (section 11)
   │  ├─ api/                 # route handlers: webhooks, cron, health
   │  ├─ layout.tsx  globals.css  not-found.tsx  error.tsx  global-error.tsx
   │  ├─ sitemap.ts  robots.ts  manifest.ts
   ├─ features/               # one folder per business area
   │  ├─ catalog/  gallery/  quotes/  checkout/  tracking/
   │  ├─ offers/  shop-status/  cart/
   │  └─ admin/               # orders, quotes, products, gallery, offers, settings, staff
   │      each feature holds: components/  actions.ts  queries.ts  schemas.ts  types.ts
   ├─ components/
   │  ├─ ui/                  # shadcn primitives
   │  └─ shared/              # TopBar, BottomNav, ShopStatus, OfferBar, cards, chips
   ├─ lib/
   │  ├─ supabase/            # server.ts  client.ts  admin.ts (server only)  proxy.ts
   │  ├─ money.ts  phone.ts  dates.ts  rate-limit.ts  turnstile.ts  cookies.ts
   ├─ messages/en.json        # all UI text (si.json, ta.json later)
   ├─ types/database.ts       # generated by `supabase gen types`, never edited
   └─ proxy.ts                # Next.js 16 proxy (/admin only): session refresh, admin gate; locale is static (ADR-002)
```

### Conventions

- **Feature folders own their code.** A route file under `app/` stays thin: it imports from `features/<name>`.
- **`schemas.ts` is shared.** The same zod schema is used by the react-hook-form resolver and by the server action.
- **Server-only files** start with `import "server-only"`. `lib/supabase/admin.ts` must never be importable from a client component.
- **Naming.** Files `kebab-case`, components `PascalCase`, database columns `snake_case`, enums `snake_case` values.
- **Imports** use the `@/` alias for `src/`. No relative paths that climb more than one level.
- **Migrations are append-only.** Never edit a migration that has been applied; add a new one.
- **Generated files** (`types/database.ts`) are committed, regenerated after every migration, and never edited by hand.

## 4. Design system & screen-to-route map

### Design tokens

Define each token as a CSS variable in `globals.css` (`:root` for light, `.dark` for dark) and map them in Tailwind with `@theme`. Never write a hex value inside a component. The palette comes from the owner's brand analysis: dominant cream `#FFFBF5`, secondary near-black `#121212`, accent caramel `#9A652F`.

| Token | Light | Dark |
| --- | --- | --- |
| `bg-page` | `#FFFBF5` | `#121212` |
| `bg-surface` | `#FFFFFF` | `#1C1A17` |
| `bg-surface-alt` | `#F7EFE3` | `#26221D` |
| `text-primary` | `#121212` | `#FFFBF5` |
| `text-secondary` | `#6B6257` | `#B7AB9B` |
| `border` | `#E9DFD0` | `#3A332B` |
| `brand` (primary) | `#9A652F` | `#D9A56A` |
| `brand-soft` | `#F3E7D8` | `#3A2C1C` |
| `accent` | `#7A4B1E` | `#E0B070` |
| `on-brand` / `on-accent` | `#FFFBF5` | `#121212` |
| `success` / `success-soft` | `#107A57` / `#E2F3E8` | `#5BD39A` / `#14352A` |
| `danger` / `danger-soft` | `#B3261E` / `#FBE9E4` | `#FF8A7A` / `#3D1F1B` |
| `warning` / `warning-soft` | `#8A5A00` / `#FFF0D1` | `#FFD36B` / `#3A2E12` |
| `whatsapp` / `on-whatsapp` | `#0F7A3D` / `#FFFFFF` | `#3DDC84` / `#06210F` |
| `offer-bg` / `offer-text` | `#121212` / `#FFFBF5` | `#2A241C` / `#FFFBF5` |
| `offer-badge` / `on-offer-badge` | `#E0B070` / `#121212` | same |
| `overlay` (modal backdrop) | `rgba(18,18,18,.5)` | `rgba(0,0,0,.7)` |

Contrast rule: text on `brand-soft` uses `accent`, not `brand` (`brand` on `brand-soft` is 4.03:1, below AA). `brand` text is fine on `bg-page` / `bg-surface` (≥ 4.76:1).

| Group | Values |
| --- | --- |
| Font | Inter (load with `next/font`, no external request) |
| Type scale (size/line, weight; Tailwind `text-h1` … `text-logo`) | H1 28/34 bold, H2 22/28 semibold, H3 17/24 semibold, Body large 16/24, Body 14/20, Small 12/16, Caption 12/16 medium, Button 15/20 semibold, Overline 11/14 semibold uppercase +6% tracking, Price 16/20 bold, Logo 20/24 bold |
| Spacing (px) | 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40 |
| Radius (px) | 4, 8, 12, 16, 20, 24, 999 (pill) |
| Shadow | `0 4px 12px rgba(0,0,0,.22)` |
| Logo | Text only: "Unique Printers" in Inter bold. No image logo yet |

The design was drawn at 390 px wide. Build for 360 to 430 px first, then scale up.

### Shared components (Figma components frame `2:2`)

Primary, Secondary and WhatsApp buttons; ShopStatus (open / closed); OfferBar with countdown; ServiceTile; OfferCard; ProductCard; GalleryCard; Chip (selected / default); TopBar; BottomNav (Home, Services, Shop, Track, Cart) + `Services | Gallery` segmented switcher; Input. Build each once in `components/shared` and reuse it.

### Screen to route map

| Screen | Route | Figma node (light) |
| --- | --- | --- |
| Home, shop open | `/` | `4:5` |
| Home, shop closed | `/` (same page, closed state) | `4:357` |
| Services landing | `/services` | `62:2863` |
| Invitations | `/services/invitations` | `5:347` |
| Certificates | `/services/certificates` | `56:2143` |
| Photocopy & laminating | `/services/photocopy-laminating` | `56:2351` |
| Other printing | `/services/other-printing` | `56:2509` |
| Mobile reload | `/services/mobile-reload` | `56:2730` |
| Gallery (default, filtered, empty) | `/gallery` | `19:1459`, `19:1734`, `19:1945` |
| Gallery filter sheet | `/gallery` (bottom sheet) | `43:1814` |
| Gallery design detail | `/gallery/[slug]` | `43:2019` |
| Shop | `/shop` | `5:544` |
| Product detail | `/shop/[slug]` | `58:2534` |
| Checkout | `/checkout` | `6:583` |
| Order confirmation | `/order/[code]/confirmed` | `58:2728` |
| Bank slip upload | `/order/[code]/payment` | `58:2865` |
| Track order | `/track` | `6:809` |
| Track order, quote ready | `/track/[code]` | `62:3072` |

Older dark frames exist for Home (`6:974`, `6:1302`), Invitations `6:1630`, Shop `6:1827`, Checkout `6:2043` and Track `6:2269`. They are outdated (no Trending strip, older wording). Use the token table above for dark mode, not those frames.

### Screens that are not designed yet

Build these from the same tokens and components, using the nearest designed screen as the pattern: Offers page (`/offers`), Contact (`/contact`), FAQ (`/faq`), About (`/about`), Cart (`/cart`), quote request confirmation, legal pages (`/privacy`, `/terms`, `/refunds`, `/delivery`), 404 and error pages, tablet and desktop layouts, and every admin screen.

## 5. Local environment setup

Development runs entirely on the developer's machine with the Supabase local stack (Docker). Nothing touches the hosted project until section 16.

### Prerequisites

Node 22, pnpm, Docker Desktop (or Docker Engine), Supabase CLI, Git.

### First-time setup

```bash
pnpm create next-app@latest unique-printers --ts --tailwind --app --src-dir --eslint --use-pnpm
cd unique-printers
pnpm add @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers \
  @tanstack/react-query @tanstack/react-table zustand nuqs next-intl next-themes sonner \
  date-fns date-fns-tz libphonenumber-js lucide-react server-only
pnpm add -D supabase vitest @playwright/test prettier @types/node
npx shadcn@latest init

# This repo uses a hosted dev project instead of `supabase start` (see docs/decisions/ADR-003).
# Put SUPABASE_DB_URL (session pooler) + API keys in .env.local, then:
#   pnpm db:push:dry && pnpm db:push && pnpm db:seed && pnpm db:test && pnpm gen:types
supabase init                 # creates supabase/ folder
supabase start                # starts Postgres, Auth, Storage, Realtime, Studio, Inbucket
cp .env.example .env.local    # then paste the keys printed by `supabase status`
supabase db reset             # applies migrations + seed.sql
pnpm gen:types                # regenerates src/types/database.ts
pnpm dev
```

### Local ports (Supabase defaults)

| Service | URL |
| --- | --- |
| Next.js app | `http://localhost:3000` |
| Supabase API (REST, Auth, Storage) | `http://127.0.0.1:54321` |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Studio (database UI) | `http://127.0.0.1:54323` |
| Inbucket (catches all emails) | `http://127.0.0.1:54324` |

### Environment variables (`.env.example`)

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | public | `http://localhost:3000` locally, `https://uniqueprinters.lk` in production |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Local API URL, later the hosted project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Safe to expose; RLS protects data |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Bypasses RLS. Never prefix with `NEXT_PUBLIC_`. Used only in `lib/supabase/admin.ts` |
| `ORDER_COOKIE_SECRET` | server only | 32+ random bytes, signs the order-access cookie |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | public / server | Cloudflare test keys locally |
| `RESEND_API_KEY`, `MAIL_FROM` | server only | Locally, send through Inbucket SMTP instead |
| `CRON_SECRET` | server only | Protects `/api/cron/*` route handlers |
| `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | server / build | Optional locally |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | public | Placeholder until the real number is known; used for question links only |

`src/lib/env.ts` parses every variable with zod at startup and throws a readable error if one is missing. Never read `process.env` anywhere else.

### npm scripts

| Script | Does |
| --- | --- |
| `dev` | Next.js dev server |
| `build` / `start` | Production build and server |
| `lint`, `typecheck` | ESLint and `tsc --noEmit` |
| `test` | Vitest unit tests |
| `test:integration` | Vitest feature queries against the hosted dev DB as `anon` (needs `.env.local`; select syntax, RLS, mapping) |
| `test:e2e` | Playwright against a local build. `e2e/home-status.spec.ts` flips `opening_hours`, `closures` and `emergency_closed` on the hosted dev DB with the service-role key from `.env.local` (desktop project only, restored afterwards; skipped without the key) |
| `db:start`, `db:stop`, `db:reset` | Wrap the Supabase CLI |
| `db:test` | `supabase test db` (pgTAP) |
| `db:diff` | `supabase db diff -f <name>` to create a migration from Studio changes |
| `gen:types` | `supabase gen types typescript --local > src/types/database.ts` |
| `seed:admin` | Creates the first owner account locally |

### Local to hosted, the safe path

Because every schema change is a migration file, moving to hosted is: create the hosted project, `supabase link --project-ref <ref>`, `supabase db push`, then set the hosted keys in Vercel. Never change the hosted schema by hand in Studio. Full steps are in section 16.

## 6. Database schema & RLS

All tables are in the `public` schema and created by migrations in this order: extensions and enums, catalogue, content, offers and settings, orders, support tables, policies, functions, seed. Every table has `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()` and, where edited, `updated_at` maintained by a trigger.

### Enums

```sql
create type order_kind      as enum ('shop','quote','reload');
create type order_status    as enum ('received','quote_ready','quote_accepted','awaiting_payment',
  'payment_review','payment_confirmed','confirmed','proofing','printing','packing','ready',
  'dispatched','delivered','completed','cancelled','declined','expired');
create type payment_method  as enum ('cod','bank_transfer');
create type payment_status  as enum ('pending','slip_uploaded','confirmed','rejected','refunded');
create type fulfilment      as enum ('pickup','local_delivery','courier');
create type product_kind    as enum ('stationery','school_book','story_book','past_paper');
create type offer_kind      as enum ('percent','fixed','free_delivery');
create type staff_role      as enum ('owner','manager','staff');
```

### Tables

| Group | Table | Key columns and notes |
| --- | --- | --- |
| Catalogue | `categories` | `slug`, `name`, `kind product_kind`, `sort`, `is_active` |
|  | `products` | `slug`, `name`, `category_id`, `kind`, `description`, `price_cents`, `compare_at_cents`, `stock_qty` (null = unlimited), `low_stock_at`, `is_published`, `search tsvector` (GIN index). Grade, medium, subject and year as nullable columns for books and past papers |
|  | `product_images` | `product_id`, `path`, `alt`, `sort` |
|  | `services` | `slug`, `name`, `summary`, `config jsonb` (option lists, price hints), `is_active`. `config` keys (parsed defensively by `features/catalog/service-config.ts`; a bad field falls back to empty): `from_cents`, `price_unit`, `popular`, `occasions`, `sizes`, `papers`, `finishes`, `types` (other printing), `providers` + `preset_amounts_cents` (reload), `price_tables` as an **array** `[{key, rows:[{label, cents, unit?}]}]` (jsonb reorders object keys; the array order is the page order) |
| Gallery | `gallery_designs` | `slug`, `title`, `service_slug`, arrays `sizes text[]`, `papers text[]`, `finishes text[]`, `languages text[]`, `colours text[]`, `occasions text[]` (all GIN indexed), `pinned bool`, `trend_score numeric`, `view_count`, `quote_count`, `is_published` |
|  | `design_images` | `design_id`, `path`, `alt`, `sort` |
|  | `design_events` | `design_id`, `kind` (`view` or `quote`), `day date`. Aggregated counters, not per-visitor rows |
| Offers | `offers` | `title`, `kind offer_kind`, `value`, `starts_at`, `ends_at`, `show_banner`, `banner_text`, `min_subtotal_cents`, `is_active` |
|  | `offer_targets` | `offer_id`, `target_type` (`all`, `category`, `product`, `service`), `target_id` |
|  | `coupons` | `code` (unique, upper case), `offer_id`, `max_uses`, `used_count`, `per_phone_limit`, `is_active` |
|  | `coupon_redemptions` | `coupon_id`, `order_id`, `phone` |
| Settings | `shop_settings` | Single row: shop name, phone, address, `courier_fee_hint`, `emergency_closed bool`, `emergency_message`, WhatsApp number, reload providers and limits, quote validity / unpaid expiry / retention periods |
|  | `bank_details` | Single row, staff only: `bank_name`, `branch`, `account_name`, `account_number` |
|  | `opening_hours` | `weekday 0..6`, `opens`, `closes`, `is_closed` (Friday defaults to closed) |
|  | `closures` | `date`, `reason`, `kind` (`poya`, `holiday`, `other`). Entered by admin |
|  | `delivery_areas` | `name`, `cod_allowed bool`, `local_delivery bool`, `fee_cents`. Avissawella and nearby areas have `cod_allowed = true` |
| Orders | `orders` | `code` (`UP-` + sequence from 1001), `kind`, `status`, `phone` (E.164), `name`, `email` (optional), `fulfilment`, `address jsonb`, `delivery_area_id`, `subtotal_cents`, `discount_cents`, `delivery_fee_cents`, `total_cents`, `coupon_id`, `payment_method`, `idempotency_key` (unique), `notes`, `placed_at` |
|  | `order_items` | `order_id`, `product_id`, snapshot of `name`, `unit_price_cents`, `qty`, `line_total_cents` |
|  | `quotes` | `order_id`, `service_slug`, `spec jsonb` (size, paper, finish, qty, language, deadline), `status`, `valid_until` |
|  | `quote_lines` | `quote_id`, `label`, `amount_cents`. Staff-entered price breakdown |
|  | `order_files` | `order_id`, `path` (private bucket), `kind` (`design`, `slip`, `proof`), `mime`, `size` |
|  | `payments` | `order_id`, `method`, `status`, `amount_cents`, `slip_file_id`, `reviewed_by`, `reviewed_at`, `reject_reason` |
|  | `order_events` | `order_id`, `from_status`, `to_status`, `actor` (staff id or `system` or `customer`), `note`, `created_at`. Append only |
|  | `order_messages` | `order_id`, `from_staff bool`, `body`. Shown on the track page |
| Staff | `staff_profiles` | `user_id` (references `auth.users`), `name`, `role staff_role`, `is_active` |
| Support | `audit_log` | `actor`, `action`, `table_name`, `row_id`, `diff jsonb`. Append only |
|  | `rate_limits` | `key`, `window_start`, `count` |
|  | `idempotency_keys` | `key`, `response jsonb`, `created_at` |
|  | `notification_outbox` | `order_id`, `channel` (`email`), `template`, `payload`, `status`, `attempts` |

### 6.1 Additions: fees, free delivery, offer scope and customers

These columns and tables **extend and override** the table above wherever they overlap (for example `offer_targets`, `orders` and `shop_settings`). Add them in the same migrations that create those tables.

| Table | Added columns and notes |
| --- | --- |
| `shop_settings` | COD fee: `cod_fee_enabled bool default false`, `cod_fee_cents int default 0`, `cod_fee_waive_above_cents int null` (waived when the discounted subtotal is at least this), `cod_fee_waived_with_free_delivery bool default false`. Free delivery: `free_delivery_enabled bool default false`, `free_delivery_min_subtotal_cents int null`, `free_delivery_starts_at timestamptz null`, `free_delivery_ends_at timestamptz null`, `free_delivery_fulfilment fulfilment[] default {local_delivery,courier}`, `free_delivery_banner text null` |
| `delivery_areas` | `cod_fee_cents int null` (null = use the global fee), `free_delivery_eligible bool default true` |
| `orders` | `customer_id` (references `customers`), `cod_fee_cents int default 0`, `fee_note text` (reason when staff change a fee), `pricing_snapshot jsonb` (which offer, coupon and free-delivery rule applied). Total rule: `total_cents = subtotal_cents - discount_cents + delivery_fee_cents + cod_fee_cents` (check constraint) |
| `offers` | `max_discount_cents int null` (cap for percent offers), `stackable_with_free_delivery bool default true`, `auto_apply bool` (true = automatic, false = needs a coupon code) |
| `offer_targets` | `target_type` enum: `all`, `all_services`, `all_products`, `service`, `product_kind`, `category`, `product`, `design`; `target_ref text` (service slug, product kind, or id); `is_exclusion bool default false`. An offer must have at least one non-exclusion target |
| `customers` | See below. Staff only |
| `customer_notes` | `customer_id`, `staff_id`, `body`, `created_at` |

#### `customers` table (staff-only customer list)

| Column | Notes |
| --- | --- |
| `phone_e164` | Unique. This is the identity: `0771234567` and `+94771234567` become the same customer after normalisation |
| `name`, `email` | Latest values from the most recent order |
| `whatsapp_phone` | Null means the same as `phone_e164`; staff can set a different number |
| `first_order_at`, `last_order_at` | Maintained by trigger |
| `orders_count`, `completed_orders_count`, `cancelled_orders_count` | Maintained by trigger |
| `lifetime_spend_cents`, `largest_order_cents` | Counted only when an order reaches `completed`; subtracted if a completed order is later refunded |
| `tags text[]` | Free tags such as `vip`, `school`, `church`, `wholesale` |
| `marketing_opt_in bool default false` | Set only by an unticked-by-default checkbox at checkout |
| `is_blocked bool`, `blocked_reason` | For repeated fake orders. `place_order` rejects blocked numbers with a generic message |
| `anonymized_at` | Set by the retention job or by the owner on a deletion request; name, email and notes are cleared, the phone is replaced by a hash |

RLS: **no policy for `anon`**. Staff roles get `select`; `owner` and `manager` can update tags, notes, block and merge. The row is created or updated inside `place_order`, `submit_quote` and `place_reload` (service-role), never by the browser.

### Key SQL

```sql
create sequence order_code_seq start 1001;
-- orders.code default: 'UP-' || nextval('order_code_seq')

create function is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_profiles where user_id = auth.uid() and is_active)
$$;

create function staff_role_of() returns staff_role language sql stable security definer set search_path = public as $$
  select role from staff_profiles where user_id = auth.uid() and is_active
$$;
```

### Row Level Security policy matrix

Enable RLS on every table, then add only the policies below. A table with no matching policy is closed to that role.

| Table group | `anon` (public browser) | `authenticated` staff (`is_staff()`) |
| --- | --- | --- |
| categories, products, product\_images, services, gallery\_designs, design\_images | `select` where published / active | full access; delete only for `owner` and `manager` |
| offers, offer\_targets | `select` where active and inside the date window | full access |
| coupons, coupon\_redemptions | none (validated inside `place_order`) | full access |
| shop\_settings, opening\_hours, closures, delivery\_areas | `select` (bank details are in the separate staff-only `bank_details` table) | `update` for `owner` and `manager` |
| bank\_details | none (shown to customers only through server-side RPCs) | `select` for staff; `update` for `owner` only |
| orders, order\_items, quotes, quote\_lines, payments, order\_files, order\_events, order\_messages | **none** | `select` and status updates through RPC only; direct `update` of `status` is blocked by trigger |
| staff\_profiles | none | `select` own row; full access for `owner` |
| audit\_log, rate\_limits, idempotency\_keys, notification\_outbox | none | `select` on audit\_log for `owner` and `manager` |

The service-role key (server only) bypasses RLS and is used by the public server actions for `place_order`, `submit_quote`, `track_order` and file handling. Customers never get a Supabase session.

### Storage buckets

| Bucket | Visibility | Contents | Limits |
| --- | --- | --- | --- |
| `catalog` | public read | product and gallery images (WebP/JPEG) | 2 MB |
| `incoming` | private | customer uploads before an order exists | up to 20 MB for print/quote files (PDF/PNG/JPEG/AI/PSD/CDR, plus Excel/CSV for certificate names lists); 10 MB for payment slips (JPG/PNG/PDF); auto-deleted after 24 hours |
| `orders` | private | design files, slips and proofs moved to `orders/{order_id}/` | staff read through signed URLs |

### Seed data

`seed.sql` inserts the five services, the category tree, sample products with out-of-stock and low-stock examples, ten sample gallery designs with different filter values, default opening hours (Friday closed), two sample offers, and the shop settings row. A separate `seed:admin` script creates the first owner account.

## 7. Security

The site takes phone numbers, addresses, uploaded files and payment slips, so security is part of every phase, not a final step.

### Threat model in one table

| Risk | Control |
| --- | --- |
| Someone reads or edits another customer's order | No public table access. Orders reachable only through `track_order(phone, code)` on the server, rate limited, with a signed HttpOnly cookie afterwards. Order codes are not secret, the phone number is the second factor. |
| Guessing order codes (`UP-1001`, `UP-1002`, ...) | Per-IP and per-phone rate limit on `/track` (5 attempts per 15 minutes), generic error message that does not reveal whether a code exists, Turnstile after 3 failures. |
| Price or discount tampering | The server recalculates from database prices in `place_order`. The browser only sends product ids, quantities and the coupon code. |
| Fake or duplicate orders, spam | Turnstile on checkout and quote forms, idempotency key per submit, rate limit per IP and phone, honeypot field. |
| Malicious uploads | Signed upload URLs to a private bucket, size and MIME allow-list checked client and server, file extension checked against magic bytes in an Edge Function, files never served from the same origin, 24-hour cleanup of unattached uploads. |
| Stolen staff account | Strong password rules, optional TOTP 2FA (required for `owner`), session timeout of 12 hours, audit log of every admin write, login rate limit. |
| Service-role key leak | Used only in `lib/supabase/admin.ts` with `import "server-only"`, stored only in Vercel and local `.env.local`, rotated on any suspicion. A CI check fails the build if the string `SERVICE_ROLE` appears in client code. |
| XSS | React escaping, no `dangerouslySetInnerHTML` except for sanitised admin rich text (DOMPurify), strict CSP. |
| CSRF | Server actions use Next.js origin checks; cookies are `SameSite=Lax`; admin mutations require the Supabase session. |
| SQL injection | Only parameterised queries and RPCs; no string-built SQL. |
| Data exposure | Select only the columns a page needs; bank details and staff data are never in public views. |

### Authentication and roles (staff only)

- Supabase Auth with email + password. Public sign-up is **disabled** in `config.toml` and in the hosted dashboard. Staff are invited by an `owner` from the admin panel.
- `src/proxy.ts` (Next.js 16 proxy) refreshes the session and redirects any `/admin/*` request without a valid staff session to `/admin/login`. The check is repeated in the admin layout (server) and again by RLS, so one layer failing does not open the panel.
- Roles: `owner` (everything, staff management, settings, bank details), `manager` (orders, catalogue, offers, gallery, settings except bank and staff), `staff` (view and process orders, update stock, reply to customers). Exact permissions are in section 11.
- Implementation (S9.1, ADR-004): the session age is counted from the JWT `amr` sign-in time (12 h, enforced in the proxy and the layout); login limits are 10 attempts per address and 5 failures per email per 15 minutes; owners must set up TOTP at first sign-in (`/admin/login/setup`); a role below a page's minimum gets a 404; every staff-writable table has an `audit_staff_write` trigger, and service-role admin writes call `write_audit`. `pnpm seed:admin` creates the first owner.

### Order access without accounts

1. Customer enters phone + order code on `/track`.
2. Server action normalises the phone to E.164, applies rate limits, calls `track_order`.
3. On success it returns a trimmed order view and sets a cookie `up_order_{code}` containing a signed token (HMAC with `ORDER_COOKIE_SECRET`), HttpOnly, Secure, SameSite=Lax, valid for 7 days, scoped to that order.
4. Pages like `/order/[code]/payment` check the cookie before rendering. After checkout the same cookie is set automatically, so the confirmation and slip pages work without retyping.

### HTTP security headers (`next.config.ts`)

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; `img-src 'self' data: blob: <supabase host>`; `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com` (no nonce: it is incompatible with partial prerendering, ADR-014); `style-src 'self' 'unsafe-inline'`; `connect-src 'self' <supabase host> wss://<supabase host>` (add Sentry when it is set up); `frame-src https://challenges.cloudflare.com https://maps.google.com https://www.google.com`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `X-Frame-Options` | `DENY` (also covered by `frame-ancestors`) |

Admin routes also send `Cache-Control: no-store` and `X-Robots-Tag: noindex`.

### Secrets and configuration

- Secrets only in Vercel environment variables and `.env.local`. `.env*` is in `.gitignore`; only `.env.example` is committed.
- Separate local, preview and production values. Preview deployments must never use the production service-role key.
- Run `gitleaks` (or GitHub secret scanning) in CI.
- Rotate: service-role key, cookie secret and Resend key every 6 months or when a developer leaves.

### Privacy (Sri Lanka)

The Personal Data Protection Act, No. 9 of 2022, applies to personal data collected from customers. Practical rules: collect only name, phone, delivery address and optional email; state why in the privacy policy; do not use phone numbers for marketing unless the customer ticks an opt-in box; delete or anonymise order personal data after a retention period set by the owner (default 3 years); allow a customer to request correction or deletion through the contact page. Have the final privacy policy text reviewed by a lawyer before launch.

The staff-only `customers` list holds personal data, so: it is never exposed through any public query, view or API; staff roles see only what section 11.3 allows; every CSV export and every block, merge or anonymise action is written to `audit_log`; phone numbers are used for marketing only when `marketing_opt_in` is true; and a nightly job anonymises customers whose last order is older than the retention period.

### Logging and audit

Every admin write inserts a row in `audit_log` (who, what, before and after). Never log phone numbers, addresses or slip contents in application logs or Sentry; Sentry `beforeSend` strips request bodies.

## 8. Core business logic

Implement each rule below in SQL (functions and triggers) with a pgTAP test, and mirror only the display logic in TypeScript.

### 8.1 Order kinds

| Kind | Created by | Flow |
| --- | --- | --- |
| `shop` | Checkout with cart items (stationery, books, past papers) | Price is known at checkout, so the order goes straight to payment |
| `quote` | Quote request on a service page (invitations, certificates, photocopy and laminating, other printing) with specs and optional file | Staff prices it, the customer accepts on the site, then pays |
| `reload` | Mobile reload form (provider, number, amount) | Fixed price, prepaid by bank transfer, staff tops up and marks done |

### 8.2 Status machine

The allowed transitions live in a SQL table `order_transitions(kind, from_status, to_status, allowed_roles)`. A trigger on `orders` rejects any status change not in that table and writes an `order_events` row. The TypeScript copy only decides which buttons to show.

| Kind | Path (happy flow) | Side exits |
| --- | --- | --- |
| `shop`, bank transfer | received → awaiting\_payment → payment\_review → payment\_confirmed → packing → ready or dispatched → delivered or completed | cancelled (any time before packing), payment rejected returns to awaiting\_payment, expired after 3 days unpaid |
| `shop`, COD (Avissawella only) | received → confirmed → packing → ready or dispatched → delivered → completed | cancelled before packing |
| `quote` | received → quote\_ready → quote\_accepted → awaiting\_payment → payment\_review → payment\_confirmed → proofing → printing → packing → ready or dispatched → delivered or completed | declined by the shop if it cannot do the job, cancelled by either side before printing, expired when `valid_until` passes. COD quotes skip the payment steps: quote\_accepted → confirmed → proofing |
| `reload` | received → awaiting\_payment → payment\_review → payment\_confirmed → completed | cancelled, expired |

Rules: every transition records who and when; `completed` and `cancelled` are final; moving a `shop` order to `cancelled` returns stock; only `owner` or `manager` can cancel after `printing` starts; customers can only trigger `quote_accepted`, `cancelled` (before payment confirmed) and slip upload, through server actions.

### 8.3 Shop open or closed

Resolve the current state in this precedence, always in `Asia/Colombo`:

1. `shop_settings.emergency_closed = true` means closed with the emergency message.
2. A row in `closures` for today means closed with its reason (Poya days, holidays).
3. `opening_hours` for today's weekday: `is_closed` (Friday) or outside `opens`..`closes` means closed.
4. Otherwise open.

A single function `get_shop_status(now)` returns `{ open, reason, next_open_at }`. The home page and the checkout page show "Closed today, orders are accepted and handled on the next working day" when closed. Poya dates are entered by an admin from the official calendar once a year; never hard-code them. The admin dashboard warns when no closure exists for the next 60 days.

### 8.4 Pricing, delivery and payment matrix

| Customer location | Fulfilment | Allowed payment | Delivery fee |
| --- | --- | --- | --- |
| Pickup at shop | `pickup` | COD (pay at pickup) or bank transfer | 0 |
| Inside a delivery area with `cod_allowed` (Avissawella and nearby, set by admin) | `local_delivery` | COD or bank transfer | `delivery_areas.fee_cents` (may be 0) |
| Anywhere else in Sri Lanka | `courier` | **Bank transfer only, prepaid** | Set by staff. The site only says "usually Rs. 300 to 500". Order total is final after staff confirm the fee, then the status moves to `awaiting_payment` |

For courier orders the customer sees "Delivery fee to be confirmed" at checkout. Staff enter the fee in admin, the customer gets an email and the track page shows the final amount and the bank details.

### 8.4a COD handling charge and free delivery (admin controlled)

**Order total, always computed on the server in this order:**

1. `subtotal` = sum of current database prices (shop items) or the accepted quote lines.
2. `discount` = best applicable offer or coupon (8.5a), capped by `max_discount_cents`.
3. `delivery_fee` = area fee or staff-set courier fee, or 0 when free delivery applies.
4. `cod_fee` = COD handling charge, only when the payment method is COD **and** the fulfilment is `local_delivery`. Pickup orders paid at the shop have no COD fee.
5. `total = subtotal - discount + delivery_fee + cod_fee`.

**COD handling charge rules**

- Admin sets it in `/admin/settings/delivery`: an on/off switch, a flat amount in Rs., an optional per-area override and an optional "waive when the order is at least Rs. X" threshold. Default is **off**.
- The charge is shown to the customer as its own line ("COD handling charge Rs. 100") as soon as COD is selected at checkout, computed by the server preview action, never in the browser. Choosing bank transfer shows "No handling charge".
- It is stored on the order (`cod_fee_cents`), so later changes to the setting never alter old orders.
- If a customer switches an unpaid order from COD to bank transfer (or the reverse), the server recalculates and the total updates.
- A manager or owner may waive or change the fee on one order with a reason (`fee_note`); this is audited.

**Free delivery rules**

- Two independent sources, either one makes the delivery fee 0:
  1. **Global switch** in `/admin/settings/delivery` (also a one-tap toggle on the dashboard): on or off, optional start and end time, optional minimum subtotal, which fulfilments it covers (local delivery, courier, or both), and a banner text for the home page and checkout ("Free delivery this week").
  2. **Free-delivery offers** (`offer_kind = free_delivery`) from the offers module, which can be limited to a coupon code, a service, a category or a date range.
- Areas can opt out with `free_delivery_eligible = false`.
- When free delivery applies to a courier order, the delivery fee is 0 and the order goes straight to `awaiting_payment`; staff do not need to enter a courier fee. When it does not apply, behaviour is as in 8.4.
- Free delivery does not waive the COD charge unless `cod_fee_waived_with_free_delivery` is on.
- The checkout shows "Free delivery" with the reason, and the server re-checks the switch, window and minimum at the moment the order is placed.

### 8.5 Offers and coupons

- An offer has a kind (`percent`, `fixed`, `free_delivery`), a date window, optional minimum subtotal and targets (all, a category, a product or a service).
- **Automatic offers** apply when the cart matches the targets. **Coupon offers** apply only when the customer enters a valid code. Admin chooses per offer.
- If several discount offers apply, the customer gets the single best one; discount offers never stack with each other. One free-delivery benefit may combine with one discount (they change different lines of the total). The full scope and stacking rules are in 8.5a.
- The countdown banner (OfferBar) shows the active offer with `show_banner = true` whose `ends_at` is soonest. The countdown runs client side from a server-sent `ends_at`; the server rechecks the window when the order is placed.
- Coupons enforce `max_uses` and `per_phone_limit` inside `place_order` with row locking so two simultaneous orders cannot overspend a limit.

### 8.5a Offer scope: which services and products an offer covers

An offer can cover the whole site, some services, a type of product, or specific items. The admin picks this in an **Applies to** field built from the target types below; one offer may have several targets.

| Applies to (admin wording) | `target_type` | Matches |
| --- | --- | --- |
| Everything | `all` | All shop products and all printing services. **Does not include mobile reload** unless reload is targeted explicitly |
| All services | `all_services` | Every quote-based printing service |
| Selected services | `service` | One or more of invitations, certificates, photocopy and laminating, other printing, mobile reload |
| All shop products | `all_products` | Every product in the shop |
| Product type | `product_kind` | Stationery, school books, story books or past papers |
| Categories | `category` | One or more product categories |
| Specific items | `product`, `design` | Individual products, or individual gallery designs (a quote started from that design) |
| Excluding | `is_exclusion = true` | Removes items from a broader target, for example "All shop products except past papers" |

**How the discount is calculated**

- The discount applies only to the **matching lines**. For shop orders each cart line is tested against the targets. For quote orders the whole accepted quote total is tested against its service (or the starting design). Delivery fees, COD fees and courier fees are never discounted.
- Percent offers use the matching subtotal and respect `max_discount_cents`. Fixed offers apply once per order and never exceed the matching subtotal. Minimum subtotal is checked against the matching lines.
- **Automatic** offers (`auto_apply`) apply as soon as the cart or quote matches. **Coupon** offers apply only with a valid code. Admin chooses per offer.
- Stacking: the customer gets the single best discount. If a coupon is entered while a better automatic offer is already applied, the checkout says "A better offer is already applied". A free-delivery benefit may combine with the one discount.
- For quotes, the discount is computed when the customer accepts and shown as its own line on the quote, so the customer sees the saving.

**Admin experience:** presets for the common choices (Everything, All services, One service, Product type, Specific items), a live preview ("Applies to 42 products and 3 services"), a warning when an offer matches nothing, and a calendar of active and upcoming offers.

**Customer experience:** matching service pages, product cards and gallery designs show a small offer badge ("10% off until 31 Dec"); the OfferBar countdown shows the offer with `show_banner` and the nearest end time; the cart and checkout show the applied offer name and the saving.

> **Implemented in S11.2 (ADR-008):** the admin saves through `save_offer` / `delete_offer` (offer and targets in one transaction, one coupon per offer, a used offer can only be switched off). The live preview runs in the browser with the same rules as `offer_covers_product` and counts published products and designs and active services.

### 8.6 Stock

- `stock_qty = null` means unlimited (services). A number means counted stock.
- `place_order` locks the product rows (`select ... for update`), rejects the order if any line exceeds stock and decrements stock in the same transaction.
- Out-of-stock products are **shown** with an "Out of stock" badge and a disabled add-to-cart button. Low stock (`stock_qty <= low_stock_at`) shows "Only N left". Admin gets a low-stock list.
- Cancelled and expired shop orders return stock through a trigger.

### 8.7 Quotes

- A quote request stores the spec (service, size, paper, finish, quantity, language, deadline, notes) and optional uploaded design files.
- Staff add `quote_lines` with a label and amount, set `valid_until` (default 7 days) and send. The customer is emailed and the track page shows the breakdown with Accept and Decline buttons.
- A gallery design can be the starting point: the quote form is pre-filled with the design and its options, and `design_events` records a `quote` event for trending.

### 8.8 Trending designs

`trend_score = 1000 * pinned + 5 * quotes_last_30d + 1 * views_last_30d`, recalculated hourly by `pg_cron` from `design_events`. The gallery "Trending" sort orders by `trend_score desc`, and the home Trending strip shows the top 6. Admin can pin or unpin a design, which overrides the ranking. Views are counted once per visitor per day using a first-party cookie, never a raw per-request counter. Implemented in S5.1: `record_design_event`, `refresh_trending` (also recomputes all-time counts for Popular), hourly `pg_cron` job `refresh-trending`, and a pin trigger so pinning reorders immediately; stats refreshes never change `gallery_designs.updated_at`.

### 8.9 Gallery filters

Filters are URL parameters handled by `nuqs`: service, occasion, size, paper, finish, language, colour, sort (`trending`, `newest`, `popular`), plus grid/list view toggle and "Load more designs" pagination. The query uses array overlap (`&&`) on the GIN-indexed columns. Filter option lists come from the data (distinct values), so adding a new paper type in admin needs no code change.

### 8.10 File upload flow

1. Client asks `createUploadUrl` for a file; the server validates size and type and returns a signed URL for `incoming/{uuid}`.
2. Client uploads directly to Supabase Storage with a progress bar.
3. When the order or quote is submitted, `place_order` or `submit_quote` receives the file ids, verifies they exist, and the server moves them to `orders/{order_id}/` and writes `order_files`.
4. Files not attached within 24 hours are deleted by a scheduled job.

Implementation (S7.1): `src/features/uploads/`. The file id is the object path `incoming/<purpose>/<uuid>.<ext>` (`print` or `slip`), issued only by `createUploadUrl`. After the browser upload, `verifyUpload` (and again `attachUploads` at submit) checks the stored size against the purpose limit and the first 4 KB against the extension's magic bytes, deleting files that fail. This runs in the Next.js server rather than an Edge Function. `attachUploads` moves files to `orders/<order_id>/` and writes `order_files`, returning the new `order_files` ids (S8.3 passes the slip's id to `attach_slip`). `/api/cron/cleanup` (Bearer `CRON_SECRET`) removes unattached uploads older than 24 hours and rate-limit windows older than a day.

### 8.11 Notifications

On each relevant status change a row is written to `notification_outbox`; an Edge Function sends the email through Resend and retries with backoff. Emails: order received, quote ready, slip rejected, payment confirmed, dispatched with courier details, ready for pickup. WhatsApp is used by staff for conversation only and is not an automated channel.

### 8.12 Customer list and analytics (staff only)

Customers never register. The `customers` table (section 6.1) is built automatically from orders so the shop can answer questions such as "Who are our top 10 customers?".

**How it is filled**

1. `place_order`, `submit_quote` and `place_reload` normalise the phone to E.164, then upsert the customer by phone and set `orders.customer_id`. The name and email are updated to the latest values.
2. Triggers keep `orders_count`, `last_order_at` and cancellation counts current.
3. A sale is counted in `lifetime_spend_cents` only when the order reaches `completed`. This works the same for COD and bank transfer, and ignores cancelled and expired orders.
4. If the owner enters a customer's second number (for example a different WhatsApp number), it is stored in `whatsapp_phone`. Staff can merge two customer records (`mergeCustomers`), which moves their orders and sums the counters, audited.

**What staff can do (section 11.2)**

- Search by phone, name or order code; filter by segment; sort by spend, orders, last order.
- Segments: **New** (1 order), **Repeat** (2 or more), **Lapsed** (no order in 90 days), **VIP** (tag), **Blocked**.
- Open a customer to see all orders, services bought, total spend, average order, notes and tags.
- Quick actions: call, open a WhatsApp chat for a question, copy the number.
- Reports: **Top 10 customers by spend** (this month, 90 days, this year, all time), top by number of orders, new versus returning customers per month, average order value, and spend per service. CSV export.

**Query shape.** Reports use RPCs such as `top_customers(from, to, limit, order_by)` and `customer_summary(id)` so the heavy aggregation stays in Postgres, with indexes on `orders(customer_id, status, placed_at)` and `customers(lifetime_spend_cents desc)`.

**Access.** Staff-only; see 11.3 for what each role sees. No public page, search or API ever returns a customer record.

> **Implemented in S11.2 (ADR-009):** `/admin/customers` and `/admin/customers/[id]`. Spend is left out of the staff role's queries (staff already see order totals, so RLS would add nothing); `customer_summary(id)` returns services bought and, for owner and manager, spend. `anonymize_customer(id)` (owner, no open orders) hashes the phone with random bytes, clears the customer's contact data on the customer row and their orders, deletes their notes and redacts the audit entries that copied those values (the only change `audit_log` allows). CSV exports are audited.

## 9. Server layer & API contracts

There is no separate backend service. The server layer is Next.js server actions, a few route handlers, Postgres functions and Edge Functions.

### Action result pattern

Every server action returns the same shape so forms and tests are uniform:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: 'validation' | 'rate_limited' | 'bot_check' | 'closed' | 'out_of_stock'
      | 'invalid_coupon' | 'not_found' | 'forbidden' | 'conflict' | 'server';
      message: string; fieldErrors?: Record<string, string[]> };
```

Every public action runs the same pipeline: parse with zod → verify Turnstile → check rate limit and idempotency key → call the Postgres function with the admin client → map the result to `ActionResult`. Put the pipeline in one helper (`lib/action.ts`) so no action can skip a step. Implementation: `createAction(schema, handler, { guards })` runs zod, then server-only guards from `lib/action-guards.ts` in order (`rateLimitByIp`, `turnstile`), then the handler; `rpcFailure` maps the RPC's `P0001` code to the result. The idempotency key is checked inside `place_order` itself. Display-only `previewTotals` is rate limited but has no Turnstile step (it runs on every cart change).

### Public actions

| Action | Input (zod schema) | Calls | Returns |
| --- | --- | --- | --- |
| `placeShopOrder` | name, phone, email?, items\[{productId, qty}\], fulfilment, address, deliveryAreaId, paymentMethod, couponCode?, notes, idempotencyKey, turnstileToken | RPC `place_order` | order code, totals, next step |
| `submitQuoteRequest` | service, spec fields, name, phone, email?, fileIds\[\], designId?, idempotencyKey, turnstileToken | RPC `submit_quote` | order code |
| `submitReloadOrder` | provider, mobile number, amount, name, phone, idempotencyKey, turnstileToken | RPC `place_reload` | order code, bank details |
| `validateCoupon` | code, cart summary | RPC `preview_totals` (`coupon.status`) | discount preview (display only, final check happens in `place_order`) |
| `trackOrder` | phone, code, turnstileToken? | RPC `track_order` | trimmed order view + sets cookie |
| `acceptQuote` / `declineQuote` | code (cookie required) | RPC `customer_quote_action` | new status |
| `createUploadUrl` | filename, mime, size, purpose | Storage signed upload URL | signed URL, file id |
| `attachPaymentSlip` | code (cookie required), fileId | RPC `attach_slip` | status `payment_review` |
| `cancelOrder` | code (cookie required) | RPC `customer_cancel` | new status |

### Admin actions

All admin actions first call `requireStaff(minRole)` which reads the Supabase session, loads the role and throws `forbidden` if it is too low. Writes use the **staff-session** client, not the service role, so RLS also applies. Status changes use the RPC `set_order_status(order_id, to_status, note)`; deleting is soft (`is_published = false` or `is_active = false`) wherever an order might reference the row.

| Area | Actions |
| --- | --- |
| Orders | `setOrderStatus`, `setCourierFee`, `confirmPayment`, `rejectPayment(reason)`, `addOrderMessage`, `addInternalNote`, `cancelOrder`, `getSignedFileUrl` |
| Quotes | `saveQuoteLines`, `sendQuote`, `extendQuote`, `declineQuoteRequest` |
| Catalogue | `upsertProduct`, `adjustStock(delta, reason)`, `bulkPriceUpdate`, `upsertCategory`, `reorderImages` |
| Gallery | `upsertDesign`, `pinDesign`, `uploadDesignImages` |
| Offers | `upsertOffer`, `upsertCoupon`, `toggleOffer` |
| Settings | `updateHours`, `addClosure`, `removeClosure`, `setEmergencyClosed`, `upsertDeliveryArea`, `updateBankDetails`, `updateShopInfo` |
| Staff | `inviteStaff`, `changeRole`, `deactivateStaff` |

#### Additional actions for fees, free delivery, offers and customers

| Area | Action | Notes |
| --- | --- | --- |
| Public | `previewTotals` | Input: cart or quote id, fulfilment, area, payment method, coupon. Output: subtotal, discount, delivery fee, COD fee, total and the applied offer names. Used live by checkout; display only |
| Settings | `updateCodFee`, `updateFreeDelivery` | Switch, amount, schedule, minimum, banner; owner and manager |
| Orders | `setOrderFees(orderId, deliveryFeeCents, codFeeCents, reason)` | Only before `payment_confirmed`; reason required; audited |
| Offers | `upsertOffer` with targets | Validates that the offer has at least one non-exclusion target and returns the match preview |
| Customers | `addCustomerNote`, `setCustomerTags`, `blockCustomer`, `unblockCustomer`, `mergeCustomers`, `anonymizeCustomer`, `exportCustomersCsv` | Roles in 11.3 |
| Customers | `getTopCustomers`, `getCustomerSummary` | Read RPCs for the reports |

### Postgres functions (RPC)

All are `security definer`, set `search_path = public`, validate their inputs again, and are callable only by `service_role` (public ones) or by staff (admin ones). `revoke execute ... from public, anon, authenticated` first, then grant narrowly.

| Function | Core responsibilities |
| --- | --- |
| `preview_totals` | Display-only totals for cart and checkout through the shared `compute_order_pricing` (subtotal, best discount, coupon status, free delivery, delivery and COD fees). Errors in all order RPCs use the `ActionResult` code as the message (`validation`, `out_of_stock`, `invalid_coupon`, `forbidden`, `conflict`) |
| `place_order` | Check idempotency key; check shop rules and payment matrix; lock products; validate stock; recompute prices; apply best offer or coupon; create `orders`, `order_items`, `payments`, `order_events`; decrement stock; enqueue email; return code and totals |
| `submit_quote` | Validate service and spec, check the uploaded file ids exist in `incoming` (the action then moves them and writes `order_files`), create `orders` (kind `quote`) and `quotes`, bump `design_events` if from a design |
| `place_reload` | Validate provider, Sri Lankan mobile number and whole-rupee amount within the admin limits, create the order (bank transfer only) in `awaiting_payment` with an expiry |
| `track_order` | Find by code, compare phone (unknown code and wrong phone give the same `not_found`), return the safe fields only (no internal notes, no staff data) plus `can_cancel` / `can_accept` / `can_upload_slip` |
| `customer_quote_action` | Accept (payment method; COD rules as §8.4; COD charge as §8.4a) or decline (a customer cancel; the quote is marked declined) |
| `attach_slip` | Slip already moved into `order_files` by the action; latest payment → `slip_uploaded`, order → `payment_review` |
| `customer_cancel` | Only where `order_transitions.customer_allowed`; reason kept as the event note |
| `set_order_status` | Staff session (`authenticated`; the role is checked inside, so are the other staff RPCs below, which also write `audit_log`). Check transition table and role, write event (cancel and decline need a reason), return stock on cancel. Refuses moves that belong to another RPC (`quote_ready` → `send_quote`; slip decisions → `review_payment`; `payment_review` → customer slip; `expired` → system) and asking for payment while a courier fee is pending. Optional courier name and tracking number on `dispatched`; queues the dispatched / ready-for-pickup emails; confirms the COD payment on `completed` |
| `set_courier_fee` | Any staff, only while `delivery_fee_pending`: sets the fee and total; a bank-transfer order that was waiting only for it moves to `awaiting_payment` with a fresh expiry |
| `set_order_fees` | Owner and manager (§11.3a): delivery fee and COD charge on one order with a reason (`fee_note`), until the customer has paid against the total (not from `payment_review` on; COD orders until they close) |
| `review_payment` | Any staff: approve a slip (→ `payment_confirmed`, email) or reject it with a reason (→ `awaiting_payment`, fresh expiry, email) |
| `send_quote` | Any staff: 1–30 lines, validity (default `quote_valid_days`, at most 90 days), delivery fee (area fee for local delivery; courier stays pending unless given); `received → quote_ready` and the quote email. Calling it again on `quote_ready` revises or extends the quote |
| `merge_customers` | Owner and manager: moves orders and notes, adds the counters, unions tags, keeps the merged phone as the WhatsApp number when none is set, deletes the merged row |
| `get_shop_status` | Implements section 8.3 |
| `refresh_trending` | Section 8.8, run by cron |

### Route handlers

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Uptime check, returns 200 and the database status |
| `POST /api/cron/expire` | Expire unpaid orders and old quotes; requires `CRON_SECRET` |
| `POST /api/cron/cleanup` | Delete stale uploads and old rate-limit rows |
| `GET /sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | Generated by `sitemap.ts`, `robots.ts`, `manifest.ts` |

### Validation rules worth fixing now

| Field | Rule |
| --- | --- |
| Phone | Sri Lankan mobile or landline, normalised to E.164 with `libphonenumber-js` (default country `LK`) |
| Name | 2 to 80 characters |
| Email | Optional, valid format |
| Quantity | Integer 1 to 10,000 for print runs; 1 to 99 for shop items |
| Reload amount | Integer within admin-set minimum and maximum |
| Upload | Print/quote: up to 20 MB each, max 5 files (PDF, PNG, JPG, AI, PSD, CDR; plus XLSX/CSV for certificate names list). Payment slip: up to 10 MB (PDF, PNG, JPG) |
| Text fields | Trimmed, length capped, no HTML |

## 10. Customer app

### Layout

Mobile first: a sticky `TopBar` (logo, `Open`/`Closed` status pill, theme toggle, cart badge) and a fixed `BottomNav` (Home, Services, Shop, Track, Cart) up to the `md` breakpoint, plus a `Services | Gallery` segmented switcher on Services and Gallery pages. From `md` upwards the bottom nav becomes a header navigation and pages use a centred container (max width 1200 px) with multi-column grids. Minimum tap target 44 px. A small floating WhatsApp "Ask a question" FAB appears on public browsing/detail/tracking pages (hidden on cart and checkout); it opens a pre-filled chat for questions and never for orders.

### Routes and rendering

| Route | Rendering | Data and notes |
| --- | --- | --- |
| `/` | `'use cache'` (`cacheLife`) shell + dynamic `<Suspense>` shop status and offer bar | Trending strip, services, offers, featured products |
| `/services` and `/services/[slug]` | `'use cache'` (`cacheLife`) static shell + client quote/reload islands | Service copy + options; quote form is a client island |
| `/gallery` | Server component reading URL filters, load-more pagination via TanStack Query | Filter sheet on mobile, sidebar on desktop |
| `/gallery/[slug]` | `'use cache'` with `generateStaticParams` | "Request a quote with this design" button |
| `/shop` | Server component reading URL filters | Category chips, search, stock badges |
| `/shop/[slug]` | `'use cache'` tagged `product:{id}` (`cacheTag`) | Out-of-stock state; add to cart |
| `/cart` | Client | Zustand cart, live totals preview |
| `/checkout` | Client form island inside a server page | react-hook-form + zod; delivery and payment options depend on the address; COD fee & `marketing_opt_in` |
| `/order/[code]/confirmed` | Dynamic, cookie required | Shows order code, next steps |
| `/order/[code]/payment` | Dynamic, cookie required | Bank details, slip upload |
| `/track` | Dynamic | Phone + order code form |
| `/track/[code]` | Dynamic, cookie required | Timeline, quote breakdown (Accept / Ask for changes / Decline), messages |
| `/offers`, `/contact`, `/faq`, `/about`, legal pages | Static (`'use cache'`) | Content from `messages/` or small CMS tables |

Use two-argument `revalidateTag(tag, 'max')` (or `updateTag(tag)` in Server Actions when immediate freshness is needed) from admin actions so a price or stock change reaches customers within seconds without redeploying.

### Forms

- One zod schema per form in `features/*/schemas.ts`. The client uses `zodResolver`; the server action calls `schema.safeParse` again.
- Use `Controller` only for custom inputs; prefer `register`. Submit buttons show a pending state and are disabled while submitting to prevent double orders. Generate the idempotency key once per form mount.
- Show field errors under inputs in `danger` colour with an icon, never colour alone. Focus the first invalid field.
- Long forms (quote request) are split into steps with a progress indicator, with the state kept in the form and saved to `sessionStorage` so a refresh does not lose it. Implemented (S7.3) as one short form per service, matching Figma, with typed answers saved to `sessionStorage['up_request_<slug>']`; picker choices and a starting gallery design live in the URL (`?design=&size=&paper=&finish=&occasion=`), so the gallery's quote button pre-fills the form. Every request form asks for the customer's name (the RPCs need it, even where Figma omits it); the reload form's single number is both the reloaded and the tracking number.

### Cart

Zustand store persisted to `localStorage` with a version number: items hold only `productId` and `qty`. Prices shown in the cart come from a fresh fetch of those ids on page load, never from storage. The server recomputes everything at checkout. Implementation: `src/features/cart/store.ts` (key `up_cart`, version 1, rehydrated after mount by `CartHydrator`), fresh prices via `useCartLines()` → read-only `GET /api/cart/lines?ids=` (≤ 50 uuids, cached `minutes`, tagged `product:{id}`). The store also keeps the typed coupon code (`coupon`), shared by `/cart` and `/checkout`; whether it applies is always decided by `previewTotals` and again by `place_order`. Totals on `/cart` say "Total (excl. delivery)" because delivery is chosen at checkout.

### Data fetching rules

| Situation | Use |
| --- | --- |
| Page content known at request time | Server component with the Supabase server client |
| Public catalogue and content (services, categories, products, gallery, offers, shop info) | `'use cache'` query in `src/features/<name>/queries.ts` using the cookie-less anon client `src/lib/supabase/public.ts`, tagged from `src/lib/cache-tags.ts` |
| Live shop status | `getShopStatus()` (`connection()` + `get_shop_status` RPC), never cached; render inside `<Suspense>` |
| Content that changes by user interaction without navigation (gallery infinite scroll, coupon preview, tracking refresh) | TanStack Query with `staleTime` 30 s; one `QueryClientProvider` in the app layout |
| Order tracking page | Query with `refetchInterval` 30 s while the tab is visible |
| Mutations | Server actions called inside `useTransition` or Query `useMutation`; invalidate the related query on success |

### Key screens and behaviours

- **Home:** shop status chip (open or closed with next open time), offer countdown bar, service tiles, Trending designs strip, offers, featured products. Closed state changes the chip and checkout notice only; the rest of the page is unchanged. The TopBar status pill and the offer countdown bar stream on every public page (`PublicShell`); a failed status or offer query hides them instead of failing the page. Open-state copy never invites WhatsApp ordering. The home "Track your order" shortcut validates with the shared `trackOrderSchema` (`features/tracking/schemas.ts`) and hands `{phone, code}` to `/track` through `sessionStorage['up_track_prefill']`, never the URL; `/track` reads and clears it.
- **Gallery:** filter chips (service, occasion, size, paper, finish, language, colour), sort (Trending, Newest), no-results state with a "Request a custom design" button, design detail with spec and quote button.
- **Shop:** category chips, search, out-of-stock badge, low-stock hint, past papers filtered by grade, subject, year and medium.
- **Checkout:** contact details, fulfilment choice, address, area check (shows COD or prepaid rules immediately), coupon field, order summary with totals, shop-closed notice, submit.
- **Track:** phone + code form, status timeline, quote breakdown with Accept or Decline, messages from shop, payment slip upload when required.

**Checkout price lines.** The order summary lists subtotal, offer discount, delivery (or "Free delivery" with the reason, or "To be confirmed" for courier), COD handling charge (only when COD is chosen, with the amount), and the total. Every change to address, payment method or coupon calls `previewTotals` and updates these lines. A small unticked checkbox asks whether the shop may send offers to the phone number (`marketing_opt_in`). At submit the coupon is sent only while its live verdict is `applied` or `better_offer_applied` (anything else would make `place_order` fail with `invalid_coupon`); if `place_order` still rejects it, checkout removes the coupon and shows the new total. Choosing a delivery option that does not allow COD clears a selected COD. The server derives `local_delivery` vs `courier` from the chosen delivery area, never from the browser.

## 11. Admin panel

The admin panel lives in the same Next.js app under `/admin`, protected by staff authentication (section 7). It uses the same tokens and component library as the customer site, so it has light and dark mode too.

### 11.1 Mobile and desktop requirement (mandatory)

Staff will use the panel on a **phone at the counter and on a desktop or laptop in the back office**. Both are first-class. The admin is built mobile-first, then enhanced for larger screens. Every admin feature must be reviewed at 360 px, 768 px and 1280 px wide before it is called done.

| Area | Mobile (below 768 px) | Desktop (1024 px and above) |
| --- | --- | --- |
| Navigation | Bottom tab bar with 4 main items (Dashboard, Orders, Quotes, More) and a full-screen "More" menu for the rest | Fixed left sidebar with all modules, collapsible to icons; top bar with search and account menu |
| Lists (orders, quotes, products) | **Cards**, one per item, showing code, name, status chip, total, time and the next action button. Filters in a bottom sheet. Pull to refresh; infinite scroll | **Data table** with sortable columns, column chooser, saved filters, bulk selection and a row-click side drawer |
| Order detail | Single column of collapsible sections; sticky bottom action bar with the next valid status button | Two columns: timeline, items and files on the left; customer, payment and actions on the right |
| Forms (product, offer, settings) | Single column, one section per screen step, sticky Save bar at the bottom, large inputs (min 44 px) | Two-column form, sticky Save button in the header, keyboard shortcuts for save |
| Dialogs | Full-screen sheets that slide up | Centred modals and right-side drawers |
| Images and files | Camera and gallery upload buttons so staff can photograph a product or a proof directly from the phone; tap to zoom | Drag and drop, multi-select |
| Quick actions | Call customer (`tel:`), open WhatsApp chat for a question (`https://wa.me/`), copy order code | Same, plus hover tooltips and right-click copy |
| Touch and keyboard | Swipe on an order card for the next status; no hover-only controls | Full keyboard navigation, `/` to focus search, `g o` to go to orders |

Build rules for the admin:

1. Use one responsive component per concept (for example `ResponsiveList` that renders cards below `md` and a TanStack Table at `md` and up) so logic is not duplicated.
2. No horizontal page scrolling at any width. Wide tables must switch to cards, not shrink.
3. All primary tasks must be possible on a phone: process an order, confirm or reject a slip, send a quote, adjust stock, mark a day closed, create an offer.
4. Playwright runs the admin smoke tests in two viewports: a mobile project (390 × 844) and a desktop project (1440 × 900).
5. The admin is installable as a PWA (`display: standalone`, icon, theme colour) so staff can add it to the phone home screen. No offline writes; show a clear offline banner.
6. Admin text size never below 14 px; status is shown by text and icon, not only colour.

Implementation (S9.2, ADR-005): `src/features/admin/shell/` (role-filtered `nav.ts`, `shortcuts.ts`); the sidebar is icons-only from 768 to 1023 px and collapsible from 1024 px; unknown `/admin/*` paths render the admin 404 inside the shell; the admin PWA manifest is `/admin.webmanifest` (outside `/admin`, so the browser can fetch it without cookies); the dashboard's failed-email count is the one read that uses the service role.

### 11.2 Routes and modules

| Route | Module | What it does |
| --- | --- | --- |
| `/admin/login` | Login | Email + password, 2FA code if enabled, rate limited |
| `/admin` | Dashboard | Today's counts (new orders, awaiting payment, payments to review, ready for pickup, quotes to price), low stock alerts, shop status toggle, revenue today and this week, closures warning |
| `/admin/orders` | Orders | Filter by status, kind, date, payment method, text search by code, name, phone; saved filters ("To pack today", "Slips to review") |
| `/admin/orders/[id]` | Order detail | Items or quote spec, customer details, files (signed URLs), payment and slip review, status buttons limited to valid transitions, courier fee entry, messages to customer, internal notes, event timeline, print label or packing slip |
| `/admin/quotes` | Quote queue | Requests waiting for a price, with spec and files; build `quote_lines`, set validity, send |
| `/admin/payments` | Slip review | Queue of slips with image preview, approve or reject with reason |
| `/admin/products` | Catalogue | Create, edit, publish, stock adjust with reason, bulk price update, CSV import and export, image reorder |
| `/admin/categories` | Categories | Add, rename, reorder |
| `/admin/gallery` | Gallery | Upload designs with all filter attributes, pin as trending, publish, see views and quote counts |
| `/admin/offers` | Offers and coupons | Create offers (percent, fixed, free delivery), choose automatic or coupon, targets, date window, banner text with live countdown preview |
| `/admin/settings/hours` | Opening hours | Weekly hours, Friday closed default, emergency closed switch and message |
| `/admin/settings/closures` | Closures | Add Poya days and holidays from the official calendar, with reason |
| `/admin/settings/delivery` | Delivery areas | Areas, COD allowed flag, local delivery fee, courier fee hint text |
| `/admin/settings/shop` | Shop info and bank | Phone, address, WhatsApp number, bank details (owner only), reload limits |
| `/admin/staff` | Staff | Invite, change role, deactivate (owner only) |
| `/admin/reports` | Reports | Orders and revenue by day and by service, top products, top designs, export CSV |
| `/admin/audit` | Audit log | Who changed what (owner and manager) |

#### 11.2a Additional modules (customers, fees, free delivery)

| Route | Module | What it does |
| --- | --- | --- |
| `/admin/customers` | Customer list | Cards on mobile and table on desktop. Search, segment filters, sort by spend, orders or last order. Quick call and WhatsApp-question buttons |
| `/admin/customers/[id]` | Customer detail | Order history, spend and average order, notes, tags, block, merge, anonymise |
| `/admin/reports/customers` | Customer reports | Top 10 customers, repeat rate, new versus returning, spend per service, CSV export |
| `/admin/settings/delivery` (extended) | Delivery, COD fee and free delivery | COD handling charge switch, amount, per-area override and waive threshold; free delivery switch with schedule, minimum, covered fulfilments and banner text; per-area free-delivery eligibility |
| `/admin` dashboard (extended) | Quick toggles | One-tap Free delivery on or off, COD fee on or off, shop emergency closed |
| `/admin/offers` (extended) | Offer scope | The **Applies to** picker, match preview and active or upcoming calendar from 8.5a |

All of these follow the mobile and desktop rules in 11.1.

### 11.3 Permissions

| Capability | owner | manager | staff |
| --- | --- | --- | --- |
| View and process orders, send messages | yes | yes | yes |
| Confirm or reject payment slips | yes | yes | yes |
| Price and send quotes | yes | yes | yes |
| Cancel an order after printing started | yes | yes | no |
| Adjust stock | yes | yes | yes |
| Create or edit products, gallery, offers | yes | yes | no |
| Opening hours, closures, emergency closed | yes | yes | no (view only) |
| Delivery areas and courier fee text | yes | yes | no |
| Bank details, shop info | yes | no | no |
| Staff management, audit log | yes | audit view only | no |
| Reports with revenue | yes | yes | no |

#### 11.3a Permissions for the added features

| Capability | owner | manager | staff |
| --- | --- | --- | --- |
| See customer list: name, phone, order count, last order, notes | yes | yes | yes |
| See customer spend, rankings and customer reports | yes | yes | no |
| Add customer notes | yes | yes | yes |
| Edit tags, block, merge customers | yes | yes | no |
| Export customer CSV | yes | yes | no |
| Anonymise a customer | yes | no | no |
| Change COD fee and free delivery settings | yes | yes | no (view only) |
| Change fees on a single order | yes | yes | no |
| Create and edit offers and their scope | yes | yes | no |

### 11.4 Realtime and notifications

- Subscribe to Supabase Realtime on `orders` (inserts and status changes) and `payments` for staff only. A new order shows a toast, increments the dashboard counters and plays a short sound if the staff member turned it on.
- Realtime updates patch the TanStack Query cache, so lists update without a refetch. If the socket drops, the app polls every 30 seconds and shows a small "reconnecting" indicator.
- Optional later: Web Push notifications to the installed PWA for new orders and slips. Not required for launch.

> **Implemented in S10.3 (ADR-007):** `orders` and `payments` are in the `supabase_realtime` publication; the admin shell subscribes with the staff JWT, toasts new orders and slips (optional per-device chime), and re-renders the open page with a debounced `router.refresh()` instead of patching a TanStack Query cache, because the admin lists are Server Components. The quote builder lives on the order page; `/admin/quotes` and `/admin/payments` are the queues.

### 11.5 Printing and exports

An order has a print view (`/admin/orders/[id]/print`) with a compact A5 packing slip and a courier label (name, phone, address, order code, QR code to the admin page). Lists export to CSV (UTF-8 with BOM so Excel opens Sinhala text correctly).

> **Implemented in S10.2 (ADR-006):** the label is on its own A5 page; the QR code is a server-drawn SVG (`qrcode` module matrix). Staff-only notes live in `order_notes` (append-only), and `staff_directory()` gives staff the names for the timeline. Order CSV export is not built yet (product and customer exports are S11.1/S11.2).

### 11.6 Admin UX details that matter

- Status chips use fixed colours from tokens (`warning` waiting on customer, `brand` in progress, `success` done, `danger` cancelled or rejected).
- Destructive actions (cancel, reject, deactivate) always ask for confirmation and, for orders, a reason.
- Every list remembers its last filter in the URL so the back button restores the view.
- Empty states explain what to do next. Loading states are skeletons, not spinners.
- The dashboard is useful at a glance on a phone: counters first, then the "needs action" list.

## 12. Performance & smoothness

Most customers will arrive on mobile data in Sri Lanka, so the site is built for slow and unstable networks.

### Budgets (measured on a mid-range Android, 4G throttled)

| Metric | Budget |
| --- | --- |
| Largest Contentful Paint | 2.5 s or less |
| Interaction to Next Paint | 200 ms or less |
| Cumulative Layout Shift | 0.1 or less |
| JavaScript on first load (public pages) | 150 KB gzipped or less |
| Lighthouse mobile score (home, gallery, shop, product) | 90 or more for Performance, Accessibility, SEO, Best Practices |

### Rules

1. **Server components by default.** Mark a component `"use client"` only when it needs state, effects or browser APIs, and keep those islands small.
2. **Images.** Use `next/image` with explicit width and height, `sizes`, AVIF/WebP, blur placeholders and `priority` only on the first visible image. Resize and compress on upload (maximum 1600 px long edge, quality 80) and store WebP. Use Supabase image transformations or a Vercel image loader.
3. **Fonts.** Inter through `next/font`, self-hosted, `display: swap`, only the weights used (400, 500, 600, 700) and the Latin subset. Add the Sinhala and Tamil subsets only when those languages ship.
4. **Caching.** With Next.js 16 `cacheComponents: true`, use `'use cache'`, `cacheLife`, and `cacheTag` for catalogue and content, with two-argument `revalidateTag(tag, 'max')` (or `updateTag`) called by admin actions. Wrap dynamic user/request sections (`/track`, `/order`, `/admin`, live shop status) in `<Suspense>` with matching skeletons.
5. **Streaming.** Wrap slow sections (trending strip, offers) in `<Suspense>` with skeletons that match the final size to avoid layout shift. Add `loading.tsx` to every route group.
6. **Bundle hygiene.** Dynamic import heavy or rarely used code: the filter sheet, image zoom, charts in admin reports, rich text editor. Analyse with `@next/bundle-analyzer` in CI and fail the build on regressions beyond 10 percent.
7. **Database.** Add indexes for every filter and sort path (`orders(status, placed_at)`, `orders(phone)`, GIN on gallery arrays, `products(category_id, is_published)`). Use keyset pagination, not offset, for long lists. Select only needed columns. Check slow queries with `explain` during each phase.
8. **Network.** Use `next/link` prefetching for primary nav; avoid third-party scripts except Turnstile (loaded only on pages with forms) and analytics (deferred).
9. **Perceived speed.** Optimistic UI for cart and admin status changes, skeleton states, page transitions that do not block, no layout jumps, and `prefers-reduced-motion` respected.
10. **Small touches.** Offline-friendly shell via the web manifest, `viewport-fit=cover`, safe-area padding for the bottom nav, `touch-action: manipulation` to remove tap delay.

### How performance is enforced

Lighthouse CI runs on every pull request against a production build and compares to the budgets above. Vercel Speed Insights tracks real-user Web Vitals after launch (section 15).

## 13. SEO & analytics

Goal: people in Sri Lanka searching for "invitation printing Avissawella", "certificate printing", "past papers printed" and similar find the site, and the shop appears in Google Maps results.

### Technical SEO

| Item | Rule |
| --- | --- |
| Metadata | Every public route exports `generateMetadata` with a unique title (under 60 characters, "Page |
| Rendering | Public pages are server rendered or static, so crawlers get full HTML without running JavaScript |
| `sitemap.ts` | Lists static pages, services, every published product and gallery design with `lastModified`. Excludes `/admin`, `/track`, `/order`, `/cart`, `/checkout` |
| `robots.ts` | Allow all public pages; disallow `/admin`, `/api`, `/track`, `/order`, `/checkout`, `/cart`. Point to the sitemap |
| Admin and private pages | `noindex, nofollow` through metadata and the `X-Robots-Tag` header |
| URLs | Short, lowercase, readable slugs (`/shop/grade-5-past-papers-2024`). A changed slug keeps a 301 from the old one (store `old_slugs` or a redirects table) |
| Canonical and filters | Gallery and shop filter URLs set a canonical to the unfiltered page unless the filter is a main category; pagination uses `rel=prev/next` free approach with `?page=` |
| Images | Descriptive `alt` text required in admin forms for every image; file names kept readable |
| Internal links | Breadcrumbs on service, gallery and product pages; related designs and products at the bottom |
| Domain | `https://uniqueprinters.lk` is canonical. Redirect `www` to the apex (or the reverse, pick one) and redirect `uniqueprinters.vercel.app` to the new domain with a 301 |
| Language tags | `<html lang="en">` now; `hreflang` alternates are added when Sinhala and Tamil ship |

### Structured data (JSON-LD)

- `LocalBusiness` (type `Store` or `PrintShop`) on the home and contact pages: name, address (Avissawella, Western Province, LK), phone, opening hours from the database (including special closures), geo coordinates, price range, `sameAs` links.
- `Product` with `offers` (price, currency `LKR`, availability `InStock` or `OutOfStock`) on product pages.
- `BreadcrumbList` on nested pages, `FAQPage` on the FAQ page, `ImageObject` or `CreativeWork` on gallery designs.
- Validate with Google's Rich Results Test before launch.
- Implemented in S4.3: builders in `src/lib/seo.ts`, `features/shop-status/json-ld.ts` (`Store`) and `features/catalog/json-ld.ts`, rendered by `components/shared/json-ld.tsx` (escapes `<`). `geo`, `sameAs` and `priceRange` wait for owner data (`docs/issues/002`).

### Local SEO

Create and verify a Google Business Profile (category: Printing shop, with hours, Poya closures, photos, products, the website link and WhatsApp number). Keep the NAP (name, address, phone) identical on the site, the profile and social pages. Add an embedded map and "Get directions" link on the contact page. Ask happy customers for reviews with a link on the order-complete email.

### Content plan for ranking

One landing page per main service with real content (what is offered, paper and size options, turnaround, example designs, FAQ); gallery pages for each occasion (wedding, birthday, baby shower, school, corporate); a FAQ explaining payment, delivery and quote steps. Write the first drafts in English; Sinhala and Tamil versions follow with i18n.

### Analytics and tracking

- Vercel Web Analytics (privacy friendly, no cookie banner needed) plus Speed Insights. Optionally Google Analytics 4 behind a consent banner.
- Custom events: `gallery_filter_used`, `design_viewed`, `quote_started`, `quote_submitted`, `add_to_cart`, `checkout_started`, `order_placed`, `slip_uploaded`, `track_opened`. Never send names, phone numbers or addresses in events.
- Submit the sitemap in Google Search Console and Bing Webmaster Tools on launch day and check coverage weekly in the first month.

## 14. i18n, dark mode & accessibility

### Internationalisation (ready now, translated later)

- Use `next-intl` with the locale in a cookie at launch (English only), so URLs do not change when Sinhala and Tamil are added. If separate locale URLs are wanted later, add a `[locale]` segment in a single migration step.
- **No hard-coded visible text.** Every string comes from `messages/en.json`, grouped by feature (`home.*`, `checkout.*`). Dates, numbers and currency go through `Intl` helpers; money formats as `Rs. 1,250.00`.
- Database content that must be translated (product names, gallery titles, service text) uses a JSONB column pattern `name_i18n jsonb` with `{ "en": "..." }`, falling back to English when a key is missing. Add the columns now so no data migration is needed later.
- Layout must survive longer Sinhala and Tamil text: no fixed-width buttons, labels wrap, line height 1.5 or more for those scripts, and fonts `Noto Sans Sinhala` and `Noto Sans Tamil` added when the languages ship.
- Admin remains in English at launch.

### Dark and light mode

- `next-themes` with `attribute="class"`, `defaultTheme="system"`, and a toggle in the TopBar and admin header. Store the choice in `localStorage`; set the class before paint to avoid a flash.
- All colours come from the tokens in section 4. Check contrast of both palettes: body text at least 4.5:1, large text and UI borders at least 3:1.
- Images with white backgrounds sit on `bg-surface` cards with a small radius so they do not glare in dark mode. Shadows are replaced by borders in dark mode where they would disappear.
- Dark screens beyond Home, Invitations, Shop, Checkout and Track are not drawn in Figma. Derive them from the tokens; do not invent new colours.

### Accessibility (target WCAG 2.2 AA)

| Area | Rule |
| --- | --- |
| Structure | One `h1` per page, logical heading order, landmarks (`header`, `nav`, `main`, `footer`), skip-to-content link |
| Keyboard | Everything usable with a keyboard, visible focus ring using the `brand` token, no focus traps except modals and sheets that return focus on close |
| Touch | Targets at least 44 × 44 px with spacing; no hover-only functions |
| Forms | Every input has a visible label, `aria-describedby` for hints and errors, error summary at the top of long forms, correct `inputmode` and `autocomplete` (phone uses `tel`) |
| Status and colour | Order and stock status use text and an icon as well as colour |
| Motion | Respect `prefers-reduced-motion`; the offer countdown updates text only, no flashing; announce changes with polite live regions |
| Images | Meaningful `alt` text; decorative images use empty `alt` |
| Testing | `eslint-plugin-jsx-a11y`, `axe` in Playwright on every main page in light and dark, and a manual screen reader pass (TalkBack on Android) before launch |

## 15. Testing, CI/CD & observability

### Test pyramid

| Level | Tool | What to cover | When it runs |
| --- | --- | --- | --- |
| Database | pgTAP (`supabase test db`) | Every RLS policy (anon cannot read orders; staff roles behave as in section 11.3), status machine transitions, `place_order` (price recompute, stock decrement and rollback, coupon limits, idempotency), `track_order` wrong phone, `get_shop_status` precedence including Friday, Poya closure and emergency | Every pull request |
| Unit | Vitest | zod schemas, money and phone helpers, shop-status display logic, cart store, filter parsing | Every pull request |
| Component | Vitest + Testing Library | Forms show field errors, cart totals, status chip text, filter chips | Every pull request |
| End to end | Playwright (Chromium, plus WebKit for one smoke test) | Customer: browse, filter gallery, add to cart, checkout (bank transfer and COD), request a quote, upload slip, track order. Admin: login, process an order to completion, review a slip, send a quote, close the shop for a day | Pull request (smoke), nightly (full) |
| Viewports | Playwright projects | `mobile` 390 × 844 and `desktop` 1440 × 900. **Admin tests run in both** | Pull request |
| Accessibility | axe-core in Playwright | Main pages, light and dark | Pull request |
| Performance | Lighthouse CI | Budgets from section 12 | Pull request |
| Security | `pnpm audit`, gitleaks, a test that fails if `SUPABASE_SERVICE_ROLE_KEY` appears in a client bundle | Pull request |  |

Write the pgTAP test in the same phase as the SQL it covers. A phase is not done while its tests are missing.

### CI/CD pipeline (GitHub Actions + Vercel)

1. On pull request: install with the lockfile, `lint`, `typecheck`, unit tests, start local Supabase (`supabase start`), run `db:test`, build, Playwright smoke, Lighthouse CI, security checks.
2. Vercel creates a preview deployment per pull request, using a **separate preview Supabase project** (never production).
3. On merge to `main`: CI runs migrations against production using `supabase db push` (manual approval step), then Vercel promotes the build. Migrations must be backwards compatible with the previous app version so a rollback is safe.
4. Branches: `main` (production), short-lived feature branches. Conventional commit messages. Squash merge.

### Observability

| Need | Tool |
| --- | --- |
| Errors in browser and server | Sentry with source maps; alert to the owner by email on new issues |
| Web Vitals from real users | Vercel Speed Insights |
| Uptime | UptimeRobot or Better Stack hitting `/api/health` every minute |
| Slow queries and database health | Supabase dashboard reports; review monthly |
| Business events | `order_events` and `audit_log` tables; weekly check of failed `notification_outbox` rows |

The admin dashboard shows a warning banner when emails are failing (outbox rows with 5 or more attempts) so the shop notices before customers complain.

## 16. Deployment & go-live

### Environments

| Environment | App | Database | Purpose |
| --- | --- | --- | --- |
| Local | `localhost:3000` | Supabase local stack (Docker) | Daily development, all tests |
| Preview | Vercel preview URL per pull request | Hosted **staging** Supabase project | Review and e2e before merge |
| Production | `https://uniqueprinters.lk` | Hosted **production** Supabase project | Live site |

Only create the hosted projects when phase P12 starts. Until then everything runs locally.

### Moving from local Supabase to hosted

1. Create the hosted Supabase project. Choose the region closest to Sri Lanka (Singapore or Mumbai; default Singapore). Use a strong database password stored in a password manager.
2. `supabase login`, then `supabase link --project-ref <ref>`.
3. `supabase db push` to apply all migrations. Do **not** run the local `seed.sql` on production; use a separate `seed.production.sql` with only settings, services, categories and default hours.
4. In the hosted dashboard: disable public sign-ups, set Site URL to `https://uniqueprinters.lk`, add redirect URLs, enable email OTP and password rules, enforce SSL, create the storage buckets and policies (they are created by migrations), enable the `pg_cron` and `pg_net` extensions, and deploy Edge Functions with `supabase functions deploy`.
5. Set the secrets: `supabase secrets set RESEND_API_KEY=...`.
6. Create the first owner account, enrol 2FA, then invite the other staff.
7. Put the hosted URL and keys in Vercel environment variables (production and preview separately).
8. Run the pgTAP tests and the Playwright smoke tests against the staging project before the first production push.

### Domain and DNS (uniqueprinters.lk)

1. Buy or confirm the `.lk` domain through an LK Domain Registry accredited registrar. Move DNS to Cloudflare (free plan) for speed and DDoS protection.
2. In Vercel, add `uniqueprinters.lk` and `www.uniqueprinters.lk`; follow the shown records (`A` to Vercel for the apex, `CNAME` for `www`). Set the apex as primary and redirect `www`.
3. Turn on HTTPS only and HSTS. Keep Cloudflare proxy in "DNS only" mode for the Vercel records unless a Cloudflare-specific setup is tested.
4. Redirect `uniqueprinters.vercel.app` to the new domain with a permanent 301 (in `next.config.ts` `redirects` or Vercel domain setting).

### Email deliverability

Verify the domain in Resend and add the records it gives: SPF, DKIM, and a DMARC record (`v=DMARC1; p=quarantine; rua=mailto:...`). Send from `orders@uniqueprinters.lk`. Test with mail-tester before launch. Add a staff-monitored mailbox for replies.

### Backups and recovery

- Use a Supabase plan with daily backups (paid plan) or schedule `pg_dump` to storage nightly if staying on the free tier, and **test a restore once before launch**.
- Keep a weekly copy of `orders` and `order_events` exports (CSV) in a place the owner controls.
- Keep `docs/runbook.md` with steps to restore, rotate keys and roll back a deploy.

### Go-live checklist

| Area | Check |
| --- | --- |
| Content | Real shop name, address, phone, WhatsApp number, hours, bank details, services text, 10 or more gallery designs, products with photos and stock |
| Settings | Friday closed, Poya and holiday dates for the next 12 months entered, delivery areas and COD area set, courier fee text approved, reload limits set |
| Security | Sign-ups disabled, RLS tests pass, service-role key only on the server, 2FA on owner, headers verified at securityheaders.com, no test accounts |
| Money | End-to-end test orders for each kind and payment method; coupon and offer tests; stock decrement and cancel return |
| Messages | All email templates read and approved; emails land in inbox not spam |
| SEO | Sitemap submitted, Search Console and Business Profile verified, structured data valid, old site redirected |
| Performance | Lighthouse budgets met on production, images optimised |
| Staff | Staff trained on phone and desktop, a printed one-page guide for order handling, emergency closed switch demonstrated |
| Legal | Privacy policy, terms, refund and delivery policy pages published and reviewed |
| Monitoring | Sentry, uptime check and Speed Insights active; alerts reach the owner |

### Rollback

Vercel keeps previous deployments: promote the last good one. Because migrations are backwards compatible, the database does not need to roll back. If a migration itself is faulty, write a new corrective migration; never edit applied ones.

## 17. Build phases

Build in this order. Each phase ends with a working, tested, deployable state, and the next phase starts only when the acceptance criteria pass. Phases P0 to P11 run on the **local** Supabase stack.

| Phase | Goal | Main tasks | Acceptance criteria |
| --- | --- | --- | --- |
| **P0 Foundation** | Project runs locally | Create repo, install stack (section 5), set up Tailwind tokens from section 4, shadcn base, `next-themes`, `next-intl`, `env.ts`, ESLint, Prettier, Vitest, Playwright, CI skeleton, copy Figma exports into `figma/`, `AGENTS.md` | `pnpm dev`, `lint`, `typecheck`, `test` all pass; light and dark toggle works on a test page; CI is green |
| **P1 Database core** | Schema + security base | Migrations for enums, catalogue, gallery, offers, settings, orders and support tables; `is_staff()`; RLS for all tables; storage buckets; `seed.sql`; generate types | `supabase db reset` works; pgTAP proves anon cannot read orders and can read published catalogue; types generated |
| **P2 Layout and shared UI** | Shell and components | `TopBar`, `BottomNav`, `ShopStatus`, `OfferBar`, `Chip`, `Input`, cards, buttons, skeletons, responsive container, error and 404 pages | Matches Figma components frame `2:2` at 390 px; keyboard and axe checks pass |
| **P3 Home and shop status** | Live home page | `get_shop_status`, opening hours, closures, home page (open and closed states), offer bar with countdown, Trending strip placeholder, services strip | Changing hours or adding a closure in the database flips the home state; matches `4:5` and `4:357` |
| **P4 Catalogue and shop** | Browse products | Services landing and detail pages, shop list with filters, product detail with stock states, search, SEO metadata, JSON-LD for products | Out-of-stock and low-stock shown; filters live in URL; Lighthouse budgets met |
| **P5 Gallery** | Browse designs | Gallery list with all filters, Trending sort, filter sheet, detail page, `design_events`, `refresh_trending` cron function, Trending strip on home | Filters combine correctly; Trending order changes after pinning or new quote events; empty state works |
| **P6 Cart and checkout** | Place shop orders | Cart store, `place_order` SQL with price recompute, stock lock, coupon and offer engine, payment matrix, checkout form, confirmation page, order cookie | pgTAP covers pricing, stock race, coupon limits, idempotency; e2e places COD and bank-transfer orders; browser tampering has no effect |
| **P7 Quotes, uploads, reload** | Printing and reload requests | Quote forms per service, upload flow with signed URLs, `submit_quote`, reload order form, gallery-to-quote prefill | Uploads validated and moved to the order folder; quote order created with spec and files; unattached files cleaned |
| **P8 Payment slip and tracking** | Customer follow-up | `/track` with phone + code, rate limits, Turnstile, track detail with timeline, quote accept or decline, slip upload, messages | Wrong phone shows generic error; rate limit proven; accept moves status correctly; slip goes to `payment_review` |
| **P9 Admin foundation** | Staff can sign in | Staff auth, middleware gate, admin layout with responsive nav (bottom tabs on mobile, sidebar on desktop), roles, `seed:admin`, dashboard with real counts, audit log helper | Non-staff blocked at three layers; layout verified at 390, 768 and 1440 px |
| **P10 Admin orders** | Process every order | Orders list (cards on mobile, table on desktop), order detail, status machine RPC and transition table, slip review, quote builder, courier fee, messages, realtime, print view | A full order for each kind goes from received to completed on phone and desktop viewports; illegal transitions rejected; realtime toast works |
| **P11 Admin content and settings** | Staff manage the shop | Products, categories, stock, gallery, offers and coupons, hours, closures, emergency closed, delivery areas, bank details, staff management, reports, CSV export | Every item in section 11.2 works on mobile and desktop; permissions match section 11.3; revalidation updates the public site within seconds |
| **P12 Hardening and launch prep** | Production ready | Notifications and emails, SEO complete (sitemap, JSON-LD, redirects), i18n audit (no hard-coded text), dark mode audit of every screen, accessibility pass, performance pass, security headers and CSP, Sentry, backups, runbook, create hosted staging and production projects | Go-live checklist (section 16) items all pass on staging; Lighthouse and axe in CI are green |
| **P13 Launch and aftercare** | Live on uniqueprinters.lk | Push migrations to production, DNS and domain, email records, create owner and staff, enter real content, launch, monitor, collect feedback | Real test order completed end to end on production; monitoring active; old site redirects |

**Where the added features land:** `customers`, `customer_notes`, the new columns and the extended `offer_targets` go into **P1**. `previewTotals`, COD fee, free-delivery rules and the offer scope engine (8.4a, 8.5a) go into **P6**, with pgTAP cases for fee waivers, free-delivery windows and offer scope and exclusions. Customer upsert inside the order functions goes into **P6** and **P7**. The customer list, customer detail and customer reports (8.12), the COD and free-delivery settings screens and the offer scope picker go into **P10** and **P11**, checked on phone and desktop viewports.

### Dependency order

P0 → P1 → P2 → (P3, P4, P5 can run in parallel after P2) → P6 → P7 → P8 → P9 → P10 → P11 → P12 → P13. P9 (admin foundation) can start in parallel with P6 once P1 and P2 are done if two agents work at the same time.

### Rough effort for planning

One experienced developer with a coding agent: about 10 to 14 weeks to P13. P0 to P5 about 4 weeks, P6 to P8 about 3 weeks, P9 to P11 about 4 weeks, P12 to P13 about 2 weeks. Treat these as planning figures, not commitments.

### Stretch items after launch

Sinhala and Tamil translation, Web Push for admin, WhatsApp-style status notifications through an approved API, gallery design search, printable receipts, customer reviews, loyalty offers, tablet and desktop polish for the customer site.

## 18. Coding-agent playbook

This section is written for the AI coding agent (or developer) doing the work. Copy the "AGENTS.md" block into the repository root in phase P0.

### AGENTS.md (copy as is)

```md
# Unique Printers – agent rules
Read docs/architecture.md sections 1–4 before coding. Follow phases in section 17, one at a time.

## Always
- TypeScript strict. No `any`. No unused code. Small files, feature folders (src/features/<name>).
- Server components by default; add "use client" only for interaction.
- Validate every input with zod, in the same schema the form uses; re-validate on the server.
- Public writes ONLY through server actions -> Postgres RPC (service-role client in lib/supabase/admin.ts, import "server-only").
- Never trust browser prices, discounts, delivery fees or stock. Recompute in SQL.
- Money is integer cents (LKR). Timestamps UTC; business logic in Asia/Colombo.
- Every table has RLS. New table = migration + policies + pgTAP test in the same change.
- Schema changes only via new files in supabase/migrations. Never edit an applied migration. Run `pnpm gen:types` after.
- All visible text from src/messages/en.json. No hard-coded strings.
- Colours only from design tokens (CSS variables). No hex values in components. Support light and dark.
- Mobile first (360px). Admin screens must work on phone AND desktop: cards on mobile, tables on desktop.
- Accessibility: labels, focus states, 44px tap targets, status by text+icon not colour alone.
- WhatsApp is for questions only. Never build ordering through WhatsApp.
- Past papers are printed products. No downloads.

## Never
- Expose SUPABASE_SERVICE_ROLE_KEY to client code or NEXT_PUBLIC_ variables.
- Log phone numbers, addresses or slip content.
- Use dangerouslySetInnerHTML without sanitising.
- Add a dependency without a one-line reason in the pull request.

## Definition of done (every task)
1. Matches the Figma frame (see section 4) or the nearest pattern, in light and dark.
2. `pnpm lint && pnpm typecheck && pnpm test && pnpm db:test` pass.
3. Playwright test added for the user flow; admin flows tested in mobile and desktop viewports.
4. Loading, empty and error states exist.
5. No console errors; Lighthouse budgets not regressed.
6. Docs or ADR updated if a decision changed.
```

### Working method for each phase

1. Read the phase row in section 17 and the sections it references.
2. List the files you will create; keep to the folder structure in section 3.
3. Write the migration and pgTAP tests first when the phase touches data.
4. Build the server logic, then the UI. Compare each screen with its Figma export in `figma/screens/`.
5. Run the definition of done. Commit in small steps with conventional messages.
6. Write a short phase note (what changed, what is left, any new open decision) in `docs/decisions/`.

### Prompt templates

**Start a phase:** "Implement phase P{n} from docs/architecture.md section 17. First read sections 1 to 4 and the sections the phase row names. Propose the list of files and migrations, then implement. Do not start the next phase."

**Build a screen from Figma:** "Build `{route}` to match `figma/screens/{file}.png` (Figma node `{id}` in file Niaqy0T5VQrQ9GPjebXX2Q). Use tokens and shared components only. Mobile 390 px first, then `md` and `lg`. Add loading, empty and error states and a Playwright test."

**Add a database feature:** "Create a new migration for {change}. Add RLS policies for each role in section 6, a pgTAP test for each policy, regenerate types, and update the seed."

**Review before merge:** "Review this change against AGENTS.md and sections 7 and 12. List violations only: security, validation, hard-coded text or colours, missing states, bundle size, missing tests, and admin views that break on mobile or desktop."

### Using the Figma file

The `figma/` folder holds PNG exports named by route. If more detail is needed, read the Figma file directly (file key `Niaqy0T5VQrQ9GPjebXX2Q`) with the Figma MCP tools at the node IDs in section 4. Treat Figma output as a reference to adapt to the code base, not as code to paste.

## 19. Open decisions & risks

### Open decisions (each has a default so work is never blocked)

| # | Decision | Default used until answered | Owner |
| --- | --- | --- | --- |
| 1 | Real WhatsApp number and shop phone | Placeholder number from `NEXT_PUBLIC_WHATSAPP_NUMBER` | Shop owner |
| 2 | Real opening hours | 8:30 to 18:30 on open days, Friday closed | Shop owner |
| 3 | Bank account details for transfers | Dummy account in seed, shown only after order | Shop owner |
| 4 | Which areas count as local delivery and COD | Avissawella only, staff can add more in admin | Shop owner |
| 5 | Local delivery fee | 0 (free) until set | Shop owner |
| 6 | Reload providers and min and max amounts | Dialog, Mobitel, Hutch, Airtel; Rs. 50 to Rs. 5,000 | Shop owner |
| 7 | Quote validity | 7 days | Shop owner |
| 8 | Unpaid bank-transfer order expiry | 3 days | Shop owner |
| 9 | Data retention for customer details | 3 years | Owner + lawyer |
| 10 | Supabase region | Singapore | Developer |
| 11 | Email sender address | `orders@uniqueprinters.lk` | Developer |
| 12 | Customer notifications by SMS or WhatsApp API | Email only at launch | Owner |
| 13 | Real logo | Text logo "Unique Printers" | Shop owner |
| 14 | Customer-site tablet and desktop designs | Derive from mobile patterns with the `md` and `lg` rules in section 10 | Designer |
| 15 | Admin panel visual design | Derive from tokens and section 11.1 patterns; review after P9 | Designer |
| 16 | Sinhala and Tamil translation owner and timing | After launch | Shop owner |
| 17 | Online card payments (for example PayHere) | Not at launch; the payment layer in `place_order` keeps method as an enum so it can be added | Owner |

#### Added decisions

| # | Decision | Default used until answered | Owner |
| --- | --- | --- | --- |
| 18 | COD handling charge amount | Off at launch; seed example Rs. 100 flat, delivery orders only | Shop owner |
| 19 | Waive COD charge above an order value | No threshold | Shop owner |
| 20 | Free delivery rules | Off at launch; admin switch, optional minimum and dates | Shop owner |
| 21 | Which offers include mobile reload | None (reload is excluded unless targeted explicitly) | Shop owner |
| 22 | Customer retention period before anonymising | 3 years since last order | Owner + lawyer |
| 23 | Who may see customer spend | Owner and manager only | Shop owner |
| 24 | Marketing messages to customers | None at launch; `marketing_opt_in` stored for later | Shop owner |

### Risks and how the design handles them

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Staff forget to update stock, so customers order unavailable items | High | Low-stock list on the dashboard, one-tap stock adjust on mobile, stock rejects over-orders automatically, staff can refuse an order with a reason |
| Poya or holiday dates missing | Medium | Dashboard warning when no closure exists for 60 days; reminder in the runbook each December |
| Customers share order codes or guess them | Medium | Phone is second factor, rate limit, generic errors |
| Fraudulent or reused bank slips | Medium | Staff confirm against the bank account; slip is only evidence. `payment_confirmed` is a manual staff action |
| Large print files or odd formats | Medium | Allow-list, size limit, ask for a PDF; staff can request a new file through messages |
| Free hosting limits (Supabase free tier pauses, storage size) | Medium | Use a paid Supabase plan for production; monitor storage; compress images on upload |
| Courier fee surprises | Medium | Order stays `received` until staff set the fee; the customer sees "to be confirmed" |
| Scope creep from undesigned pages | Medium | Use the pattern rule in section 4; extra pages are listed, not improvised |
| Staff on weak mobile connection | Medium | Light admin bundle, skeletons, retry logic, offline banner |
| One person holds all admin credentials | Low | Role model, 2FA, audit log, documented recovery in the runbook |

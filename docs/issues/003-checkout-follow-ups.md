# 003 – Follow-ups found while building checkout (S6.3)

- **Status:** Open
- **Found:** 2026-12-14 during `S6.3`

| Item | Current state | Fix | Owner step |
| --- | --- | --- | --- |
| E2E test orders stay on the dev DB | `e2e/checkout.spec.ts` and `e2e/requests.spec.ts` (S7.3: quotes with files in the `orders` bucket, reloads) place real orders (name `E2E …`, random phone per worker). `order_events` is append-only, so orders cannot be deleted, and `transition_order()` is not exposed, so they cannot be cancelled through the API. The spec only puts the stock back. | Cancel them in `afterAll` with `customer_cancel` (or a staff RPC) so the `orders_return_stock` trigger returns stock, and drop the manual stock update. pgTAP suites must not assume empty `orders`/`customers` or delete `delivery_areas` (fixed in S7.2 for 01–03). | S8.1 / S10.1 |
| Shared nav reads `usePathname()` outside `<Suspense>` | Dynamic `[code]` routes cannot prerender the shell, so `/order/[code]/confirmed` sets `export const instant = false`. `/order/[code]/payment` and `/track/[code]` will hit the same error. | Push the `aria-current` read into small Suspense-wrapped leaves of `BottomNav` / `DesktopNav` / `WhatsAppFab`, then remove `instant = false`. | Before S8.2 |
| Server env schema is in the client bundle | `src/lib/env.ts` defines `serverEnvSchema` next to `publicEnv`, so any client import of `publicEnv` (WhatsApp links, Turnstile widget) ships the schema with its key **names**, `SUPABASE_SERVICE_ROLE_KEY` among them. No values leak. The planned CI check "fail if `SERVICE_ROLE` appears in client code" would fail. | Move `serverEnvSchema` / `getServerEnv` to `src/lib/env.server.ts` (`import "server-only"`). | Before CI (S12.2) |
| Turnstile, uploads and CSP | The checkout loads `https://challenges.cloudflare.com/turnstile/v0/api.js`; uploads `PUT` straight to `<SUPABASE_URL>/storage/v1/object/upload/sign/…` (S7.1); there is no CSP yet. | When the CSP lands, allow `challenges.cloudflare.com` in `script-src` and `frame-src`, and the Supabase URL in `connect-src`. | S12.2 |

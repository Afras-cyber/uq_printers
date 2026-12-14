# 003 – Follow-ups found while building checkout (S6.3)

- **Status:** Open
- **Found:** 2026-12-14 during `S6.3`

| Item | Current state | Fix | Owner step |
| --- | --- | --- | --- |
| ~~E2E test orders stay on the dev DB~~ **Resolved in S8.1** | Specs cancel their own orders in `afterAll` with `cancelOrders` (`customer_cancel`); stock returns through the trigger. Orders themselves stay (append-only events) but are closed. pgTAP suites must not assume empty `orders`/`customers` or delete `delivery_areas`/`services` (01–03 fixed in S7.2/S8.1). | — | Done |
| ~~Shared nav reads `usePathname()` outside `<Suspense>`~~ **Resolved in S8.2** | Nav items read the path in a Suspense leaf; `instant = false` removed from `/order/[code]/confirmed`. | — | Done |
| Server env schema is in the client bundle | `src/lib/env.ts` defines `serverEnvSchema` next to `publicEnv`, so any client import of `publicEnv` (WhatsApp links, Turnstile widget) ships the schema with its key **names**, `SUPABASE_SERVICE_ROLE_KEY` among them. No values leak. The planned CI check "fail if `SERVICE_ROLE` appears in client code" would fail. | Move `serverEnvSchema` / `getServerEnv` to `src/lib/env.server.ts` (`import "server-only"`). | Before CI (S12.2) |
| Turnstile, uploads and CSP | The checkout loads `https://challenges.cloudflare.com/turnstile/v0/api.js`; uploads `PUT` straight to `<SUPABASE_URL>/storage/v1/object/upload/sign/…` (S7.1); there is no CSP yet. | When the CSP lands, allow `challenges.cloudflare.com` in `script-src` and `frame-src`, and the Supabase URL in `connect-src`. | S12.2 |
| Client address for rate limits | `clientIpFrom` trusts the first `x-forwarded-for` entry (the e2e specs rely on this to isolate limits). Vercel overwrites the header with the real client address, but behind another proxy a client could choose it. | Before go-live, confirm the production header chain; prefer `x-vercel-forwarded-for` / `x-real-ip` on Vercel. | S12.2 |

# 003 – Follow-ups found while building checkout (S6.3)

- **Status:** Open
- **Found:** 2026-12-14 during `S6.3`

| Item | Current state | Fix | Owner step |
| --- | --- | --- | --- |
| ~~E2E test orders stay on the dev DB~~ **Resolved in S8.1** | Specs cancel their own orders in `afterAll` with `cancelOrders` (`customer_cancel`); stock returns through the trigger. Orders themselves stay (append-only events) but are closed. pgTAP suites must not assume empty `orders`/`customers` or delete `delivery_areas`/`services` (01–03 fixed in S7.2/S8.1). | — | Done |
| ~~Shared nav reads `usePathname()` outside `<Suspense>`~~ **Resolved in S8.2** | Nav items read the path in a Suspense leaf; `instant = false` removed from `/order/[code]/confirmed`. | — | Done |
| ~~Server env schema is in the client bundle~~ **Resolved in S12.2** | `getServerEnv` is in `src/lib/env.server.ts` (`server-only`); no secret names are left in `.next/static`. | — | Done |
| ~~Turnstile, uploads and CSP~~ **Resolved in S12.2** | The CSP (ADR-014) allows Turnstile and the Supabase origin. | — | Done |
| Client address for rate limits | `clientIpFrom` trusts the first `x-forwarded-for` entry (the e2e specs rely on this to isolate limits). Vercel overwrites the header with the real client address, but behind another proxy a client could choose it. | Before go-live, confirm the production header chain; prefer `x-vercel-forwarded-for` / `x-real-ip` on Vercel. | S12.2 |
| E2E staff member on the dev DB (S8.3) | Specs that need a staff transition (e.g. `received → quote_ready` before the S10.1 quote builder exists) use `e2eStaffId` in `e2e/support/db.ts`: one active `staff_profiles` row named "E2E Staff" with an `@example.test` auth user, found or created and **kept** — `order_events` is append-only, so a staff member who acted cannot be deleted. Two extra "E2E Staff" users from the first S8.3 runs also stay. | When S9.1 `seed:admin` lands, consider a dedicated e2e staff seed; never create it in production. | S9.1 |
| E2E rate-limit isolation (S8.3) | Track lookups are limited per address **and** per phone (5 / 15 min). Specs must send their own `x-forwarded-for` per test (`track`, `payment`, `home` quick-track now use a random `2001:db8::/32` address per test) and use a fresh phone for wrong-phone cases; a fixed phone or the shared local address carries limits over between runs. | — | Done |

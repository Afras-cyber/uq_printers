# ADR-007: Quote Queue, Slip Queue and Staff Realtime

- **Status:** Accepted (Step `S10.3`)
- **Date:** 2026-12-15

## Context
Plan §8.3 and §8.6 need staff to price quote requests and review bank slips quickly, and §11.4 asks for live updates: a toast (and an optional sound) for new orders and slips, lists that update by themselves, and 30 s polling with a "reconnecting" note when the socket is down. S10.1 already has `send_quote` and `review_payment`, and S10.2 has the order page.

## Decision
- **`/admin/quotes`** is a queue with three tabs: **To price** (`received`, oldest first), **Sent** (`quote_ready`, soonest to expire first) and **Accepted** (`quote_accepted`, waiting for the customer's payment). Each card shows the service, the main spec fields and, once priced, the total and validity. A card opens the order page at `#quote-builder`.
- **The quote builder is on the order page** (`features/admin/quotes/components/quote-builder.tsx`), not on a separate quote page, so the spec, files, messages and notes are on the same screen. It has 1–30 lines (name and rupee amount), a live subtotal, a validity date (tomorrow up to 90 days ahead, Colombo days, default `quote_valid_days`, valid to 23:59:59 that day) and a delivery fee for delivery orders. The fee box starts with the area fee for local delivery. For courier it can stay empty, which keeps the fee "to be confirmed". **Extend** means choosing a later date and sending again: `send_quote` revises the quote (audit `quote.revise`, the customer gets the email again). **Decline** stays the order page's Decline button (reason required).
- **`/admin/payments`** lists every `slip_uploaded` payment whose order is in `payment_review`, oldest first, with signed links (10 min). An image slip opens full screen with a fit ↔ 2× zoom (scroll to pan). A PDF opens in a new tab. Confirm and reject reuse S10.2's `PaymentReview`. The card warns when the amount due differs from the order total.
- **Realtime** (`features/admin/realtime/`, migration `20261215120000`): `orders` and `payments` are added to the `supabase_realtime` publication. `postgres_changes` applies the subscriber's select policies, so only staff receive rows; customers and anon have no select policy. pgTAP `12` checks the publication and that contact or staff-only tables are not published. `AdminRealtime` is mounted once in the admin shell. It sets the staff JWT on the socket, then:
  - A new order shows the toast "New order UP-…". A payment moving to `slip_uploaded` shows "A new payment slip is waiting". Both chime if this device turned the sound on (account panel switch, stored in `localStorage`, sound made with Web Audio so there is no file to load).
  - Every change calls a **debounced `router.refresh()`** (800 ms), so the dashboard counters, the orders list, both queues and an open order page are re-rendered from the server.
  - When the channel is not `SUBSCRIBED`, a "Reconnecting…" status shows and the page refreshes every 30 s.
- **Deviation from the step text:** the step says Realtime should "update the TanStack Query cache". The admin lists are Server Components that read with the staff session, not TanStack Query, so a cache patch would need a second, client-side copy of every query. `router.refresh()` keeps one data path, still respects RLS, and costs one server render per burst of changes. If refreshes become heavy, scope them by path.

## Consequences
- Every staff tab holds one Realtime connection. On the free plan's 200 concurrent connections this is far more than the shop needs.
- Toasts go to every signed-in staff member, including one whose own action caused the change. That is acceptable for a small team. Filter by the actor later if it gets noisy.
- `toStaffEvent` cannot see a payment's old status (replica identity is the default, so `old` has only the key). A repeated `slip_uploaded` update without a status change would toast again, which is rare.
- The e2e gate `e2e/admin-queues.spec.ts` (both viewports) takes one shop (pickup, bank), one quote and one reload order to **Completed**. Staff steps go through the UI. Customer steps go through the same RPCs the forms use (`place_order`, `submit_quote`, `place_reload`, `customer_quote_action`, `attach_slip`), because their UI is covered by the S7/S8 specs. It also checks both Realtime toasts.
- `e2e/admin-shell.spec.ts` now checks the admin 404 on `/admin/customers`, because `/admin/orders`, `/admin/quotes` and `/admin/payments` are real pages now.

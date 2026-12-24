# ADR-008: Admin Offers Editor (S11.2, part 1)

- **Status:** Accepted (Step `S11.2`)
- **Date:** 2026-12-18

## Context
`/admin/offers` must create and edit offers with an **Applies to** scope (Plan §8.5a), choose automatic or coupon, show a live match preview, a calendar of active and upcoming offers, and coupon usage (§11.2, §11.2a). An offer needs at least one inclusion target, enforced by the deferred `offers_require_target` trigger, so the offer and its targets must be written in one transaction. The browser Supabase client cannot open a transaction.

## Decision
- **Writes go through two RPCs** (migration `20261218100000_admin_offers.sql`), called with the staff session:
  - `save_offer(p_id, p_offer, p_targets, p_coupon)` (`require_staff('manager')`): creates or updates the offer, **replaces** its targets, validates that every target names something that exists (service slug, product kind, category / product / design id), and keeps **one coupon per offer** (created or updated in place; switched off, not deleted, when the offer becomes automatic, because redemptions and orders reference it). Errors are P0001 `validation | not_found | conflict | forbidden` with a JSON `detail` naming the field (`title`, `offer`, `targets`, `code`, `coupon`); a duplicate code is `conflict {"field":"code"}`.
  - `delete_offer(p_id)`: only for an offer whose coupon was never redeemed or used on an order; otherwise `conflict {"reason":"used"}` and the admin switches the offer off instead.
  - No `write_audit` call: the S9.1 trigger already audits `offers`, `offer_targets` and `coupons` with the manager as actor.
- **Switching an offer on or off** is a direct `offers.is_active` update under the existing manager update policy.
- **The match preview runs in the browser** (`src/features/admin/offers/scope.ts`), so it updates on every change without a round trip. It mirrors `offer_covers_product` (a category also covers its child categories; an exclusion always wins) and adds the §8.5a service rules: `all` / `all_services` never cover `mobile-reload`, and a gallery design is covered by itself or by its service. It counts **published** products and designs and active services. Unit tests pin these rules; pgTAP test 13 checks the SQL side on saved offers.
- **Times** are entered as `datetime-local` and read as Colombo time (`+05:30`; Sri Lanka has no DST).
- The list has Running / Upcoming / Ended / Switched off tabs (`?tab=`), an 8-week calendar strip (Colombo days), and coupon stats per offer: redemptions, distinct phones, and the discount on orders that are not cancelled, declined or expired.
- The banner preview reuses the public `OfferBar` and `offerCopy`, so it reads exactly as customers see it.

## Consequences
- The product and design pickers are native `<select>`s (products grouped by category). That is fine for the current catalogue size; a searchable picker is a follow-up if the catalogue grows to hundreds of items.
- Quote discounts on acceptance (§8.5a "For quotes…") are still not computed (S10.1 follow-up); an offer targeting a service is stored and previewed but applied only to shop carts today.
- Saving updates the `offers` cache tag, so badges and the OfferBar refresh.

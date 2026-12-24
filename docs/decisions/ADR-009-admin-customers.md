# ADR-009: Admin Customers List and Detail (S11.2, part 2)

- **Status:** Accepted (Step `S11.2`)
- **Date:** 2026-12-24

## Context
`/admin/customers` and `/admin/customers/[id]` (Plan §8.12, §11.2a) must let every staff role find a customer, call or WhatsApp them and add notes, while only owner and manager see spend, edit tags, block, merge and export, and only the owner anonymises (§11.3a). The `customers` table, its counters, the staff read policy, the owner/manager update policy, the note insert policy and `merge_customers` already exist (S1.3–S1.4, S10.1).

## Decision
- **Spend is hidden from the `staff` role in the server code, not by RLS.** Staff already read every order total (they process the orders), so a column-level rule on `customers` would protect nothing. The list and detail queries leave out `lifetime_spend_cents` / `largest_order_cents` for staff, the spend sort falls back to "Last order", and `customer_summary` returns `spend: null` and null spend per service for staff.
- **Migration `20261224100000_admin_customers.sql`:**
  - The §8.12 indexes: `customers(lifetime_spend_cents desc)`, `customers(orders_count desc)`, `customers(whatsapp_phone)` (partial) and `orders(customer_id, status, placed_at desc)`.
  - `customer_summary(id)` (any active staff): services bought (`shop`, `mobile-reload` or the quote's service, with its name), orders and completed orders per service, and for owner/manager the spend per service plus lifetime, largest and average spend. Spend counts completed orders only (§8.12 rule 3).
  - `anonymize_customer(id)` (owner only, `require_staff('owner')`): for a deletion request. Refused while the customer has an open order (`conflict {"reason":"open_orders"}`) or is already anonymised. The phone becomes a random `anon:<sha256>` (from random bytes, so it cannot be reversed from the number); name, email, WhatsApp number, tags, opt-in and block are cleared; the same hash replaces the phone (and reload number) on their orders, whose name becomes "Anonymised" and whose email, address and checkout notes are cleared; amounts and statuses stay for the reports; staff notes are deleted.
  - **Audit redaction.** The S9.1 trigger had already copied the customer's values into `audit_log` (tag edits, block reason, WhatsApp number, notes, merge entries with the merged phone). `audit_log` stays append-only, with one exception: `audit_log_guard()` (replacing `prevent_mutation()` on this table) allows an update that only sets `diff` to `{"redacted": true}`, and only while the transaction-local flag `app.audit_redact` is on, which `anonymize_customer` sets around its redaction. It redacts entries for the customer row, its notes and the records merged into it, then writes one `customer.anonymize` entry without personal data. Deletes stay blocked.
  - `orders_reload_phone_check` now also accepts the `anon:` hash.
- **Writes:** tags (normalised to lower-case dash words, at most 10 × 24 characters), block (reason required) / unblock and the WhatsApp number are plain column updates under the existing manager policy, filtered to non-anonymised rows and audited by the S9.1 trigger. Notes use the staff insert policy (any role, as themselves). Merge is two steps in the UI (find by phone, then confirm) over `merge_customers`, keeping the open customer.
- **CSV export** (owner and manager) is a server action: the current search, segment and sort, up to 5,000 rows, UTF-8 with BOM, spend columns included, text that starts with `= + - @` prefixed with `'` (formula injection). Each export writes `customers.export` to `audit_log` with the filters and counts only.
- **List:** search by name, phone (main or WhatsApp) or order code (reusing the orders search parser); segments All / New / Repeat / Lapsed (no order in 90 days) / VIP (tag) / Blocked; sort by last order, most orders, or spend (owner/manager). Anonymised customers are left out of the list and their page is a 404. Cards below 768 px, the shared `ResponsiveList` table above, with call, WhatsApp (second number when set) and copy-number actions.
- The page title is "Customer", never the customer's name, so names do not end up in browser history.

## Consequences
- Not scrubbed by anonymise: uploaded files in storage, quote specs (which can hold names on invitations) and order message threads. The nightly retention job (S12.1) should reuse `anonymize_customer` and also delete those files.
- A blocked customer who is anonymised is unblocked, because the block is keyed by the phone that is removed.
- Owner-only anonymise is verified in pgTAP (`14_admin_customers`) but not through the UI in Playwright, because the e2e owner needs a full 2FA set-up per run; the spec checks the button is absent for a manager.
- Customer reports (`top_customers`, `/admin/reports/customers`) are S11.3.

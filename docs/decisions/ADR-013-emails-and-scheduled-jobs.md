# ADR-013: Emails and Scheduled Jobs (S12.1)

- **Status:** Accepted (Step `S12.1`)
- **Date:** 2026-12-25

## Context
Orders already queue emails in `notification_outbox`, but nothing sent them. Unpaid orders and old quotes never expired, and the retention job (Plan §7) did not exist.

## Decision
Migration `20261225110000_outbox_expiry_retention.sql`, pgTAP `18_outbox_expiry_retention`.

- **Emails:** Edge Function `supabase/functions/send-emails`, every minute, up to 20 emails. `claim_outbox` counts the attempt and sets the retry time before sending, so a crashed run retries and two runs never share an email. Retries after 2 minutes, 10 minutes, 1 hour and 6 hours; five attempts in all, then `failed` (the dashboard banner counts these). The outbox id is Resend's idempotency key. `last_error` holds only a short code.
- **Emails older than 3 days are not sent** (`stale`). Switching sending on does not mail customers about long-finished orders.
- **Copy** is in `src/messages/en.json` under `emails`; the function imports it and `formatLKR` from `src/`.
- **Expiry:** `POST /api/cron/expire` calls `expire_orders` every 15 minutes: `awaiting_payment` past `expires_at`, and `quote_ready` past `valid_until`. Stock returns through the existing trigger and the product pages are refreshed. There is no expiry email (not one of the six templates).
- **Retention:** `POST /api/cron/retention`, nightly. It anonymises customers with no order in `customer_retention_years`, then deletes the messages, quote answers and stored files of every anonymised customer. **It is off** (`shop_settings.customer_retention_enabled = false`) until the owner and lawyer confirm the period (Plan §17 #9, #22). Only the owner can change the switch; it has no screen yet.
- **Schedule:** `pg_cron` calls the routes through `pg_net`. URLs and the secret come from Vault. A job without its secrets does nothing.

## Switching on an environment
1. Function secrets: `supabase secrets set RESEND_API_KEY=... MAIL_FROM=... SITE_URL=... CRON_SECRET=...`, then `supabase functions deploy send-emails`.
2. Vault (SQL editor): `select vault.create_secret('<value>', '<name>')` for `site_url` (the deployed site), `functions_url` (`https://<ref>.supabase.co/functions/v1`) and `cron_secret` (same value as `CRON_SECRET`).
3. Retention, only after the period is confirmed: `update shop_settings set customer_retention_enabled = true`.

## Consequences
- Sending has not been tried against Resend yet: it needs an API key and a verified domain.
- Retention does not clear internal order notes or timeline notes (both append-only).
- New SQL can be tested before it is pushed by applying the migrations to a throwaway `supabase/postgres` container.

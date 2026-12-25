---
name: supabase-migration-rls
description: >-
  Create append-only Supabase Postgres migrations, RLS policies, security-definer
  RPCs, pgTAP tests, and regenerated TypeScript types for Unique Printers. Use
  whenever touching database tables, policies, functions, triggers, or storage.
---

# Supabase Migration, RLS & pgTAP Procedure

## 1. Migration Discipline
1. **Append-only**: Never edit an already-applied migration. Always create a new timestamped migration in `supabase/migrations/`.
2. **Single-writer rule**: In multi-agent workflows, serialize migration creation so timestamps and `src/types/database.ts` never conflict.
3. **Standard conventions**:
   - `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at` trigger where mutable.
   - Money stored as integer LKR cents (`*_cents`).
   - Timestamps in `timestamptz` (UTC); shop schedule logic evaluated in `Asia/Colombo`.
   - Translatable catalogue text uses `*_i18n jsonb` (`{"en": "..."}`).

## 2. Security & RLS Checklist
1. Enable RLS on every table in `public` (`alter table ... enable row level security;`).
2. Verify `anon` has **zero** direct access to `orders`, `order_items`, `quotes`, `quote_lines`, `payments`, `order_files`, `order_events`, `order_messages`, `customers`, `customer_notes`, `coupons`, `coupon_redemptions`, `staff_profiles`, `audit_log`, `rate_limits`, `idempotency_keys`, `notification_outbox`, and private bank details.
3. Every `security definer` RPC must:
   - Set `search_path = public`.
   - `revoke execute ... from public, anon, authenticated;` first, then `grant execute` narrowly to `service_role` (public server-action RPCs) or `authenticated` (admin RPCs that check `is_staff()` / `staff_role_of()`).
   - Recompute prices, discounts, fees, and stock server-side (`select ... for update` on product stock).

## 3. Verification & Sync
1. Write/update pgTAP tests in `supabase/tests/` in the **same change** as the migration (test `anon`, `staff`, `manager`, `owner`, constraints, and edge cases).
2. The dev DB is hosted (ADR-003): never run `supabase db reset`. Do a push dry run, then push only with the owner's approval (commands in `AGENTS.md` §6).
3. Run `pnpm gen:types` to update `src/types/database.ts` (never edit generated types manually).
4. Run pgTAP (`AGENTS.md` §6) and `pnpm typecheck`, and update `docs/PROJECT_TRACKER.md`.

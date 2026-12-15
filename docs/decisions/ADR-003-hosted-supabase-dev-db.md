# ADR-003: Develop Against a Hosted Supabase Project (No Local Docker Stack)

- **Status:** Accepted (Step `S1.1`)
- **Date:** 2026-12-11

## Context
Plan §5 assumes `supabase start` (local Docker stack on ports 54321–54327). The developer machine already runs another project's local Supabase stack on those ports, and it must not be disturbed. The owner provided a dedicated hosted project instead.

## Decision
- The dev database is the hosted project `ahvfnoagfcbirugyjayr` (region `ap-southeast-1`). No local `supabase start/stop/db reset` and no `db:diff` (they need Docker).
- The CLI connects through the **session pooler URL** (`SUPABASE_DB_URL` in `.env.local`), because the direct DB host is IPv6-only. `package.json` DB scripts source `.env.local` and always pass `--remote="$SUPABASE_DB_URL"`:
  - `pnpm db:migrations` (list), `pnpm db:push:dry`, `pnpm db:push`, `pnpm db:seed` (applies `seed.sql` once per content hash), `pnpm db:test` (pgTAP, files wrap in `begin … rollback`), `pnpm gen:types` (+ Prettier).
- `db:push` deliberately has no `--yes`: every hosted schema change is confirmed by a human. Run `db:push:dry` first.
- Migrations are forward-only. There is no cheap `db reset`, so a bad migration is fixed with a new migration, never by editing an applied one.
- Before the first push, the hosted `public` schema held two prototype tables (`books`: 1 row, `enquiries`: 0 rows). They were dropped on the owner's instruction on 2026-12-11; schema and data dumps were taken first.

## Consequences
- Seed data is idempotent (`on conflict do nothing`) since it cannot rely on `db reset`. pgTAP files delete seed-owned rows at the start of their transaction so results never depend on the seed.
- Staging/production (S12.3/S13.1) will be separate hosted projects; this one is dev only.
- `supabase db dump` and `supabase test db` still run `pg_dump`/`pg_prove` in a short-lived Docker container; they do not touch other projects' containers.

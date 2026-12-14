# ADR-004: Staff Sign-in, the 3-Layer Admin Gate and the Audit Log

- **Status:** Accepted (Step `S9.1`)
- **Date:** 2026-12-14

## Context
Plan §7 asks for email + password staff sign-in, optional TOTP (required for `owner`), a 12-hour session, a login rate limit, a proxy → layout → RLS gate for `/admin`, and an `audit_log` row for every admin write. Next.js 16.5.1's `forbidden()` / `unauthorized()` still need the experimental `authInterrupts` flag.

## Decision
- **Layer 1, `src/proxy.ts`** (matcher `/admin/*`): refreshes the Supabase session, checks only that verified claims exist and that the session is younger than 12 hours, signs an expired session out (`?reason=expired`), redirects to `/admin/login?next=…`, and sends `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow`.
- **Session age** is counted from the earliest `amr` timestamp in the JWT (kept across token refreshes), falling back to `iat`. No table needed, and it works on any Supabase plan.
- **Layer 2, `getStaffSession()` / `requireStaff(minRole)`** (`src/features/admin/auth/session.ts`): verified claims → active `staff_profiles` row read through RLS as the user → MFA. States: `signedOut`, `expired`, `notStaff`, `needsTotp`, `needsEnrollment` (owner without TOTP), `ok`. The panel layout **and** every admin page call `requireStaff`, and admin actions call `getActionStaff`, because layouts do not re-run on client navigation.
- **MFA level is read from verified data only:** `aal` from the verified claims, and factors from `mfa.listFactors()` (which asks the Auth server). `getAuthenticatorAssuranceLevel()` without a JWT reads `user.factors` from the session cookie, which is not verified, so an edited cookie could hide a factor and skip the code step.
- **A role below `minRole` gets `notFound()`** (stable API, noindex) instead of the experimental `forbidden()`. Pages a role cannot use do not reveal that they exist.
- **Login rate limits:** 10 attempts per address per 15 min (all attempts), and 5 **failed** attempts per email per 15 min. Wrong codes count 5 failed per account per 15 min. Successes do not count, so staff are never locked out by signing in and out. Wrong password, unknown email and a non-staff account all get one message, and a non-staff account is signed out at once.
- **Owner 2FA is enforced:** an owner without a verified TOTP factor lands on `/admin/login/setup` (QR code + key → first code → `aal2`). Optional enrolment for managers and staff comes with the S11.3 staff page; anyone who has a factor is asked for a code.
- **Layer 3, RLS** is unchanged (S1.4 policies, `is_staff()` / `has_staff_role()`).
- **Audit:** the `audit_staff_write()` AFTER trigger on the 17 staff-writable tables records actor, action, table, row id and the diff (new row / old row / changed columns only, ignoring `updated_at`). Writes without an end-user session (service role, cron) are skipped. Server code that writes through the service role (Auth admin API, exports, sign-ins) calls `recordAudit()` → `write_audit()` (service role only). Staff RPCs in S10+ call `write_audit` for tables without the trigger (orders already have `order_events`).
- **`pnpm seed:admin --email … --name …`** creates or re-activates the first owner. The password comes from `SEED_ADMIN_PASSWORD` (12+ characters) or is generated and printed once. An existing password is kept unless `--reset-password` is given.

## Consequences
- **A staff member with audit entries cannot be deleted**, because `audit_log` is append-only and its FK uses `on delete set null`. Staff are deactivated (`is_active = false`), never deleted. This matches Plan §11.2 ("deactivate").
- `pnpm db:test` needs Docker (pg_prove). While Docker is off on the dev machine, the same pgTAP files run over a plain Postgres connection; the results are the same (`begin … rollback`).
- Each admin request makes one Auth server call (`getClaims` verifies locally; `listFactors` → `getUser`) only while the session is below `aal2`.

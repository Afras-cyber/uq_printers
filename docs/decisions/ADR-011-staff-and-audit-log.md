# ADR-011: Staff Management and Audit Log (S11.3, part 2)

- **Status:** Accepted (Step `S11.3`, staff and audit part)
- **Date:** 2026-12-25

## Context
The owner invites staff, changes roles and deactivates (Plan §7, §11.2); owner and manager read the audit log (§11.3). The app sends no email until S12.1.

## Decision
- **No migration.** Profile changes use the owner's session (RLS + audit trigger). Auth accounts use the service role after an owner check, audited with `recordAudit`. pgTAP `16_admin_staff_audit`.
- **Invites are a one-time link the owner passes on**, not an email. The account is created without a password; `generateLink({ type: "recovery" })` gives a token that is shown once at `/admin/login/invite#<token>`. The same link serves a forgotten password. The token is in the URL fragment, so it reaches no server log; it is only spent when the form is submitted, so link previews cannot use it up.
- **Using the link does not sign anyone in.** `setPasswordFromLink` verifies the token in memory, sets the password (12 to 72 characters), ends all sessions and sends the person to the normal sign-in, so two-step sign-in still applies. Limited to 10 tries per address per 15 minutes.
- **Owners cannot change their own role, access or two-step sign-in**, so the acting owner always remains.
- **Deactivating** sets `is_active = false`. The session check and every RLS policy read it, so access ends on the next request.
- **Two-step sign-in:** managers and staff can set it up from the account menu (optional, as ADR-004 planned). The owner can reset it for someone who lost their phone.
- **Audit log:** newest first, 50 at a time, filtered by person, area and Colombo dates in the URL. `describeDiff` turns each stored change into field, before and after.

## Consequences
- Link lifetime is the project's "Email OTP expiration" in Supabase (default 1 hour), which the screen states as "about an hour". Update the copy if it changes.
- An email that already has a Supabase account cannot be invited. Public sign-up must be off (issue 004), or a stranger could register a staff email first.
- Two owners could demote each other at the same moment. `pnpm seed:admin` restores an owner.
- When S12.1 adds email, the same link can be emailed.

# 004 – Staff sign-in: owner actions and dev-project notes (S9.1)

- **Status:** Open
- **Found:** 2026-12-14 during `S9.1`

| Item | Current state | Needed | Owner step |
| --- | --- | --- | --- |
| **Public sign-up is enabled on the dev project** | `GET /auth/v1/settings` returns `disable_signup: false`. Anyone can create an Auth user with the public key. They get no staff access (layer 2 signs them out, and RLS shows them nothing), but Plan §7 requires sign-up off. | Supabase dashboard → Authentication → Sign In / Providers → turn off "Allow new users to sign up" on dev, staging and production. Staff are created by `seed:admin` and, later, owner invites (S11.3). | Owner, now |
| TOTP on the hosted project | Works on dev (e2e enrols and verifies). | Keep "TOTP" enabled under Authentication → Multi-Factor in every project. | S12.3 / S13.1 |
| First real owner | None yet on dev. | `SEED_ADMIN_PASSWORD='…' pnpm seed:admin --email owner@… --name "…"` per project, then sign in and set up 2FA. | S13.1 |
| E2E staff accounts on the dev project | `e2e-owner-{mobile,desktop}@example.test` (owner), `e2e-counter-…` (staff), `e2e-outsider-…` (no profile), plus the S8.3 "E2E Staff" profile. They are reused every run with a new random password, and the owner's 2FA is cleared first. They cannot be deleted once they have audit entries. | Never create them on staging/production. | — |
| Session lifetime in Supabase | The app ends staff sessions after 12 h (proxy + layout). Supabase's own refresh-token lifetime is the default. | Optionally set Authentication → Sessions → "Time-box user sessions" to 12 h on paid plans as a second check. | S12.2 |

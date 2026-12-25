# ADR-014: Security Headers and Content Security Policy (S12.2, part 1)

- **Status:** Accepted (Step `S12.2`)
- **Date:** 2026-12-25

## Context
Plan §7 lists the headers and asks for a script nonce. The Next.js 16.5.1 CSP guide says a nonce needs every page to be rendered per request and is incompatible with partial prerendering. This site prerenders its pages (`cacheComponents`), and their inline scripts are fixed at build time.

## Decision
- `src/lib/security-headers.ts`, applied to every route in `next.config.ts`: the Plan §7 headers, and `X-Powered-By` removed.
- **No nonce.** `script-src` is `'self' 'unsafe-inline'` plus Turnstile. Scripts from other sites, `eval`, plugins, framing, other form targets and requests to unknown sites are blocked.
- Extra sources: Supabase (images, requests, realtime), Turnstile, and Google Maps frames for the click-to-load map on `/contact`.
- `src/instrumentation-client.ts` turns off zod's `new Function` probe, which the policy blocked on every page.
- `getServerEnv` moved to `src/lib/env.server.ts` (`server-only`), so the names of the secrets are no longer in the browser bundle (issue 003).

## Consequences
- The policy does not stop an injected inline script. The defence there stays React's escaping and `serializeJsonLd`, the only use of `dangerouslySetInnerHTML`.
- A nonce would mean rendering every page per request. Next's experimental SRI option does not cover the inline scripts.
- A new outside service (Sentry, Vercel Analytics) must be added to the policy. `e2e/security-headers.spec.ts` fails when a page breaks it.
- HSTS covers all subdomains for two years once a browser has seen it on the live domain. Every `*.uniqueprinters.lk` site must have HTTPS before go-live.

# 005 – `payment.spec.ts` reload test fails only under parallel load

- **Status:** Open
- **Found:** 2026-12-15 (seen in `S9.2`, `S10.2` and `S10.3` runs)

| Item | Current state | Needed | Owner step |
| --- | --- | --- | --- |
| "a reload's slip moves the order to payment review" | Fails now and then when run with other specs (2 workers against the shared hosted dev DB): after the slip upload, "Track this order" still shows **Awaiting payment** instead of **Checking payment**. It passes alone every time (16/16 with `--repeat-each=2` on 2026-12-15). The DB row is already `payment_review`, so the stale value is on the read side (client router cache or the track page's cached read under load), not the upload. | Find why the track page can show the pre-upload status right after the redirect (check `router.refresh()` / `updateTag` after `attachSlip`, and the track page cache life). Then remove this note. | S12.3 (performance and caching pass), or sooner if it shows on real devices |
| `uploads.spec.ts` "type, size and count limits are enforced before uploading" (mobile) | Failed once on 2026-12-25 with 3 workers: the "file type is not accepted" message never appeared. Passed 8/8 alone right after. Possibly the file is chosen before `/ui` has hydrated (not confirmed). | Confirm the cause; if it is hydration, make the spec wait for the uploader to be ready. | S12.2 |

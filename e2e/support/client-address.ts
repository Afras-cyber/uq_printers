import { randomInt } from "node:crypto";

/**
 * `test.use(uniqueClientAddress)`: each test sends its own `x-forwarded-for` (IPv6
 * documentation range), so per-address rate limits (track, uploads, requests, checkout,
 * staff sign-in) never carry over between tests, projects or earlier runs on the dev DB.
 * Specs that open their own `browser.newContext` pass the `extraHTTPHeaders` fixture on.
 */
export const uniqueClientAddress = {
  extraHTTPHeaders: async (
    // Playwright requires a destructuring pattern here (it reads the fixture's dependencies).
    {}: object,
    provide: (headers: Record<string, string>) => Promise<void>,
  ) => {
    await provide({ "x-forwarded-for": `2001:db8::${randomInt(1, 2 ** 32).toString(16)}` });
  },
};

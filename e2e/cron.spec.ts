import { expect, test } from "@playwright/test";
import { createServiceClient } from "./support/db";

// S12.1 scheduled jobs. What they change is checked in pgTAP (18_outbox_expiry_retention).
const auth = () => ({ authorization: `Bearer ${process.env.CRON_SECRET}` });
const db = createServiceClient();

for (const job of ["expire", "retention"]) {
  test(`${job} requires the cron secret`, async ({ request }) => {
    const url = `/api/cron/${job}`;
    expect((await request.post(url)).status()).toBe(401);
    const wrong = await request.post(url, { headers: { authorization: "Bearer not-the-secret" } });
    expect(wrong.status()).toBe(401);
  });
}

test("expire closes overdue orders and reports counts", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Changes shared orders: run once.");
  test.skip(!process.env.CRON_SECRET, "needs CRON_SECRET");
  const res = await request.post("/api/cron/expire", { headers: auth() });
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ orders: expect.any(Number), quotes: expect.any(Number) });
});

test("retention does nothing while its switch is off", async ({ request }) => {
  test.skip(!db || !process.env.CRON_SECRET, "needs Supabase keys and CRON_SECRET");
  const { data, error } = await db!
    .from("shop_settings")
    .select("customer_retention_enabled")
    .single();
  expect(error).toBeNull();
  // Never run the irreversible job from a test.
  test.skip(data!.customer_retention_enabled, "retention is on in this environment");
  const res = await request.post("/api/cron/retention", { headers: auth() });
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ enabled: false, customers: 0, files: 0 });
});

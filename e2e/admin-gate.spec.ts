import { expect, test } from "@playwright/test";

test("proxy redirects signed-out /admin requests to the login page", async ({ request }) => {
  const res = await request.get("/admin/orders?status=received", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  const location = new URL(res.headers()["location"] ?? "", "http://localhost");
  expect(location.pathname).toBe("/admin/login");
  expect(location.searchParams.get("next")).toBe("/admin/orders?status=received");
  expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(res.headers()["cache-control"]).toBe("no-store");
});

test("proxy lets /admin/login through without a redirect loop", async ({ request }) => {
  const res = await request.get("/admin/login", { maxRedirects: 0 });
  expect(res.status()).not.toBe(307);
  expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("public pages are not touched by the admin proxy", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  expect(res.headers()["x-robots-tag"]).toBeUndefined();
});

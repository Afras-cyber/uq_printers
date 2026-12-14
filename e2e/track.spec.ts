import { randomInt } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cancelOrders, createServiceClient } from "./support/db";

// Orders are created straight through the service-role RPCs (as the request forms do) and
// cancelled afterwards. Each worker presents its own documentation-range address, so the
// per-address track limits and failure count are not shared with other specs.
const db = createServiceClient();
// A phone per test: the per-phone limit (5 lookups / 15 min) would otherwise span tests.
const usedPhones: string[] = [];
function newPhone() {
  const local = `077${String(randomInt(0, 10_000_000)).padStart(7, "0")}`;
  const e164 = `+94${local.slice(1)}`;
  usedPhones.push(e164);
  return { local, e164, shown: local.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3") };
}

async function newQuote(phone: string) {
  const { data, error } = await db!.rpc("submit_quote", {
    p_idempotency_key: `e2e-track-${crypto.randomUUID()}`,
    p_name: "E2E Track Customer",
    p_phone: phone,
    p_service_slug: "invitations",
    p_spec: { quantity: 120 },
  });
  if (error) throw error;
  return (data as { code: string }).code;
}

async function newReload(phone: string) {
  const { data, error } = await db!.rpc("place_reload", {
    p_idempotency_key: `e2e-track-${crypto.randomUUID()}`,
    p_name: "E2E Track Customer",
    p_phone: phone,
    p_provider: "dialog",
    p_reload_phone: phone,
    p_amount_cents: 20000,
  });
  if (error) throw error;
  return (data as { code: string }).code;
}

async function track(page: Page, phone: string, code: string) {
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Order ID").fill(code);
  await page.getByRole("button", { name: "Track order" }).click();
}

// An address per test (IPv6 documentation range), so the per-address limits and failure
// count never span tests, projects or earlier runs.
test.use({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-forwarded-for": `2001:db8::${randomInt(1, 2 ** 32).toString(16)}` });
  },
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

test.afterAll(async () => {
  if (db) for (const phone of usedPhones) await cancelOrders(db, phone);
});

test.describe("track order", () => {
  test("phone + order ID opens the order; it shows status, progress and details", async ({
    page,
  }) => {
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    await page.goto("/track");
    await expect(page.getByRole("heading", { level: 1, name: "Track order" })).toBeVisible();
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await track(page, phone.shown, code.toLowerCase().replace("-", " "));

    await expect(page).toHaveURL(`/track/${code}`);
    await expect(page.getByRole("heading", { name: `Order ${code}` })).toBeVisible();
    await expect(page.locator("[data-status]")).toHaveText("Received");
    await expect(page.locator('[data-step="requestReceived"]')).toHaveAttribute(
      "data-state",
      "current",
    );
    await expect(page.getByText("We are checking your order")).toBeVisible();
    await expect(page.getByText("Invitation printing × 120")).toBeVisible();
    await expect(page.getByText("Chosen when you accept the quote")).toBeVisible();
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }

    // Polling source: cookie-gated JSON with the same view.
    const json = await page.request.get(`/api/orders/${code}`);
    expect(json.status()).toBe(200);
    expect(await json.json()).toMatchObject({ code, status: "received", kind: "quote" });
  });

  test("an unpaid reload offers the slip upload and can be cancelled", async ({ page }) => {
    const phone = newPhone();
    const code = await newReload(phone.e164);
    await page.goto("/track");
    await track(page, phone.local, code);
    await expect(page.locator("[data-status]")).toHaveText("Awaiting payment");
    await expect(page.getByText("Waiting for your payment")).toBeVisible();
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveAttribute(
      "href",
      `/order/${code}/payment`,
    );

    await page.getByRole("button", { name: "Cancel order" }).click();
    const dialog = page.getByRole("dialog", { name: "Cancel this order?" });
    await dialog.getByLabel("Reason (optional)").fill("Changed my mind");
    await dialog.getByRole("button", { name: "Cancel order" }).click();
    await expect(page.getByText("Your order was cancelled.")).toBeVisible();
    await expect(page.locator("[data-status]")).toHaveText("Cancelled");
    await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveCount(0);
  });

  test("without the order cookie the page asks for the phone again", async ({
    browser,
    extraHTTPHeaders,
  }) => {
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      extraHTTPHeaders,
    });
    const page = await context.newPage();
    await page.goto(`/track/${code}`);
    await expect(page.getByText(`To open ${code} on this device`)).toBeVisible();
    await expect(page.getByLabel("Order ID")).toHaveValue(code);
    await expect(page.getByText("Invitation printing")).toHaveCount(0);
    expect((await page.request.get(`/api/orders/${code}`)).status()).toBe(404);

    await page.getByLabel("Phone number").fill(phone.local);
    await page.getByRole("button", { name: "Track order" }).click();
    await expect(page.getByRole("heading", { name: `Order ${code}` })).toBeVisible();
    await context.close();
  });

  test("the home shortcut hands over and opens the order", async ({ page }) => {
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    await page.goto("/");
    const home = page.getByRole("region", { name: "Track your order" });
    await home.getByLabel("Phone number").fill(phone.local);
    await home.getByLabel("Order ID").fill(code);
    await home.getByRole("button", { name: "Track order" }).click();
    await expect(page).toHaveURL(`/track/${code}`, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: `Order ${code}` })).toBeVisible();
  });

  test("wrong details get one generic message, then a bot check after 3 failures", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "Counts failures per address: run once.");
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    await page.goto("/track");
    const generic = page.getByText(
      "We could not find that order. Check the phone number and order ID.",
    );

    await track(page, "0770000001", code); // wrong phone
    await expect(generic).toBeVisible();
    await track(page, phone.local, "UP-999999999"); // unknown code
    await expect(generic).toBeVisible();
    await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveCount(0);
    await track(page, "0770000002", code); // third failure
    await expect(generic).toBeVisible();
    await expect(page.getByRole("group", { name: "Security check" })).toBeVisible();

    await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
      timeout: 20_000,
    });
    await track(page, phone.local, code);
    await expect(page.getByRole("heading", { name: `Order ${code}` })).toBeVisible();
  });
});

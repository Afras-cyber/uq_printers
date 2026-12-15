import { randomInt } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { uniqueClientAddress } from "./support/client-address";
import { cancelOrders, createServiceClient } from "./support/db";

test.use(uniqueClientAddress);

// Requests create real orders on the dev DB (they cannot be deleted: order_events is
// append-only). Names start with "E2E", each worker uses its own random phone and cancels its
// orders afterwards.
const db = createServiceClient();
const PHONE_LOCAL = `077${String(randomInt(0, 10_000_000)).padStart(7, "0")}`;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << >>\n%%EOF\n");

const form = (page: Page, name: string) => page.getByRole("form", { name });

async function waitForBotCheck(page: Page) {
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 20_000,
  });
}

async function sentCode(page: Page) {
  const code = page.locator("[data-order-code]");
  await expect(code).toHaveText(/^UP-\d+$/, { timeout: 20_000 });
  return (await code.textContent())!;
}

async function order(code: string) {
  const { data, error } = await db!
    .from("orders")
    .select(
      "id, kind, status, name, total_cents, reload_provider, reload_phone, quotes (service_slug, design_id, spec), order_files (path, kind, original_name, mime)",
    )
    .eq("code", code)
    .single();
  if (error) throw error;
  return data;
}

test.afterAll(async () => {
  if (db) await cancelOrders(db, `+94${PHONE_LOCAL.slice(1)}`);
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local (creates requests on the dev DB)");
});

test.describe("quote requests", () => {
  test("invitation quote with an uploaded design reaches the shop with its file", async ({
    page,
  }) => {
    await page.goto("/services/invitations?size=a6&paper=matte");
    const quote = form(page, "Request a quote");
    await quote.getByLabel("Full name").fill("E2E Quote Customer");
    await quote.getByLabel("Phone / WhatsApp number").fill(PHONE_LOCAL);
    await quote.getByLabel("Quantity").fill("150");
    await quote.getByLabel("Event date").fill("2027-02-14");
    await quote.getByLabel("Notes").fill("Gold names, Sinhala and English");
    await quote
      .locator('input[type="file"]')
      .setInputFiles({ name: "Our card.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(quote.getByText(/· uploaded$/)).toBeVisible({ timeout: 20_000 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      const results = await new AxeBuilder({ page })
        .include('form[aria-label="Request a quote"]')
        .exclude("iframe")
        .analyze();
      expect(results.violations).toEqual([]);
    }
    await waitForBotCheck(page);
    await quote.getByRole("button", { name: "Request a quote" }).click();

    await expect(page.getByRole("heading", { name: "Request sent!" })).toBeVisible({
      timeout: 20_000,
    });
    const code = await sentCode(page);
    const row = await order(code);
    expect(row).toMatchObject({
      kind: "quote",
      status: "received",
      name: "E2E Quote Customer",
      total_cents: 0,
    });
    expect(row.quotes).toMatchObject({
      service_slug: "invitations",
      design_id: null,
      spec: {
        quantity: 150,
        size: "a6",
        paper: "matte",
        occasion: "wedding",
        event_date: "2027-02-14",
      },
    });
    expect(row.order_files).toHaveLength(1);
    expect(row.order_files[0]).toMatchObject({
      kind: "design",
      original_name: "Our card.pdf",
      mime: "application/pdf",
    });
    expect(row.order_files[0].path).toMatch(new RegExp(`^${row.id}/[0-9a-f-]{36}\\.pdf$`));
    const { data: moved } = await db!.storage.from("orders").exists(row.order_files[0].path);
    expect(moved).toBe(true);
  });

  test("a gallery design pre-fills the quote and is recorded with it", async ({ page }) => {
    const { data: design } = await db!
      .from("gallery_designs")
      .select("id, slug, title, sizes")
      .eq("service_slug", "invitations")
      .eq("is_published", true)
      .limit(1)
      .single();
    test.skip(!design, "no published invitation design");

    await page.goto(`/gallery/${design!.slug}`);
    await page.getByRole("link", { name: "Get a quote for this design" }).click();
    await expect(page).toHaveURL(new RegExp(`/services/invitations\\?.*design=${design!.slug}`));
    const quote = form(page, "Request a quote");
    await expect(quote.getByText(`Starting from the design “${design!.title}”`)).toBeVisible();
    if (design!.sizes[0]) {
      await expect(page.getByRole("radio", { checked: true }).first()).toBeVisible();
    }

    await quote.getByLabel("Full name").fill("E2E Gallery Customer");
    await quote.getByLabel("Phone / WhatsApp number").fill(PHONE_LOCAL);
    await quote.getByLabel("Quantity").fill("80");
    await waitForBotCheck(page);
    await quote.getByRole("button", { name: "Request a quote" }).click();
    const row = await order(await sentCode(page));
    expect(row.quotes).toMatchObject({ design_id: design!.id });
    if (design!.sizes[0]) expect(row.quotes).toMatchObject({ spec: { size: design!.sizes[0] } });
  });

  test("photocopy needs a file; answers survive a refresh", async ({ page }) => {
    await page.goto("/services/photocopy-laminating");
    const request = form(page, "Send your file");
    await request.getByLabel("Full name").fill("E2E Copy Customer");
    await request.getByLabel("Copies").fill("20");
    await page.reload();
    await expect(request.getByLabel("Full name")).toHaveValue("E2E Copy Customer");
    await expect(request.getByLabel("Copies")).toHaveValue("20");

    await request.getByLabel("Phone / WhatsApp number").fill(PHONE_LOCAL);
    await request.getByRole("button", { name: "Submit request" }).click();
    await expect(request.getByText("Upload the file you want printed.")).toBeVisible();
  });

  test("other printing asks what is needed before sending", async ({ page }) => {
    await page.goto("/services/other-printing");
    const request = form(page, "Tell us what you need");
    await request.getByRole("button", { name: "Request a quote" }).click();
    await expect(request.getByText("Enter your name (at least 2 characters).")).toBeVisible();
    await expect(request.getByText("Tell us what you need printed.")).toBeVisible();
    await expect(request.getByText("Enter how many you need.")).toBeVisible();
    await expect(request.getByLabel("Full name")).toBeFocused();
  });
});

test.describe("mobile reload", () => {
  test("custom amount within limits creates a bank-transfer reload order", async ({ page }) => {
    await page.goto("/services/mobile-reload?network=mobitel&amount=other");
    const reload = form(page, "Request a reload");
    await reload.getByLabel("Amount (Rs.)").fill("30");
    await reload.getByLabel("Full name").fill("E2E Reload Customer");
    await reload.getByLabel("Mobile number to reload").fill("0112345678");
    await reload.getByRole("button", { name: "Request reload" }).click();
    await expect(
      reload.getByText("Enter a Sri Lankan mobile number, e.g. 077 123 4567."),
    ).toBeVisible();

    await reload.getByLabel("Mobile number to reload").fill(PHONE_LOCAL);
    await reload.getByRole("button", { name: "Request reload" }).click();
    await expect(reload.getByText(/^Enter a whole-rupee amount from Rs\. \d/)).toBeVisible();

    await reload.getByLabel("Amount (Rs.)").fill("750");
    await expect(reload.locator("[data-reload-summary]")).toHaveText(
      "Mobitel reload of Rs. 750, paid by bank transfer.",
    );
    await expect(reload.getByRole("link", { name: "I will visit the shop" })).toHaveAttribute(
      "href",
      "/contact",
    );
    await waitForBotCheck(page);
    await reload.getByRole("button", { name: "Request reload" }).click();

    await expect(page.getByRole("heading", { name: "Reload requested!" })).toBeVisible({
      timeout: 20_000,
    });
    const code = await sentCode(page);
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveAttribute(
      "href",
      `/order/${code}/payment`,
    );
    const row = await order(code);
    expect(row).toMatchObject({
      kind: "reload",
      status: "awaiting_payment",
      total_cents: 75000,
      reload_provider: "mobitel",
      reload_phone: `+94${PHONE_LOCAL.slice(1)}`,
    });
  });
});

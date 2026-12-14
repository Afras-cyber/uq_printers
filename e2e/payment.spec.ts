import { randomInt } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cancelOrders, createServiceClient, e2eStaffId, sendQuote } from "./support/db";

// Bank transfer slip upload (S8.3). Orders are created through the same service-role RPCs the
// forms use, opened with phone + order ID, paid with a real file and cancelled afterwards.
const db = createServiceClient();
const usedPhones: string[] = [];

// Smallest valid PNG (1×1): the server checks the magic bytes.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << >>\n%%EOF\n");

function newPhone() {
  const local = `077${String(randomInt(0, 10_000_000)).padStart(7, "0")}`;
  const e164 = `+94${local.slice(1)}`;
  usedPhones.push(e164);
  return { local, e164 };
}

async function newReload(phone: string) {
  const { data, error } = await db!.rpc("place_reload", {
    p_idempotency_key: `e2e-pay-${crypto.randomUUID()}`,
    p_name: "E2E Payment Customer",
    p_phone: phone,
    p_provider: "mobitel",
    p_reload_phone: phone,
    p_amount_cents: 75000,
  });
  if (error) throw error;
  return (data as { code: string }).code;
}

async function newQuote(phone: string) {
  const { data, error } = await db!.rpc("submit_quote", {
    p_idempotency_key: `e2e-pay-${crypto.randomUUID()}`,
    p_name: "E2E Payment Customer",
    p_phone: phone,
    p_service_slug: "invitations",
    p_spec: { quantity: 150 },
  });
  if (error) throw error;
  return (data as { code: string }).code;
}

async function openOrder(page: Page, phone: string, code: string) {
  await page.goto("/track");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Order ID").fill(code);
  await page.getByRole("button", { name: "Track order" }).click();
  await expect(page).toHaveURL(`/track/${code}`);
}

async function uploadSlip(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.locator('input[type="file"]').setInputFiles(file);
  await expect(page.locator('[data-upload-status="done"]')).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Submit slip" }).click();
  await expect(page.getByRole("heading", { name: "Slip received" })).toBeVisible({
    timeout: 20_000,
  });
}

/** Order status, latest payment and slip files straight from the DB. */
async function paymentRecord(code: string) {
  const { data, error } = await db!
    .from("orders")
    .select(
      "status, total_cents, payments(status, amount_cents, slip_file_id), order_files(id, kind, path)",
    )
    .eq("code", code)
    .single();
  if (error) throw error;
  return data;
}

// An address per test (IPv6 documentation range), so the per-address track limit (5 / 15 min)
// never spans tests, projects or earlier runs.
test.use({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-forwarded-for": `2001:db8::${randomInt(1, 2 ** 32).toString(16)}` });
  },
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

test.afterAll(async () => {
  if (!db) return;
  for (const phone of usedPhones) {
    const { data } = await db.from("orders").select("order_files(path)").eq("phone", phone);
    const paths = (data ?? []).flatMap((o) => o.order_files.map((f) => f.path));
    if (paths.length) await db.storage.from("orders").remove(paths);
    await cancelOrders(db, phone);
  }
});

test.describe("bank transfer slip upload", () => {
  test("a reload's slip moves the order to payment review", async ({ page }) => {
    const phone = newPhone();
    const code = await newReload(phone.e164);
    await openOrder(page, phone.local, code);
    await page.getByRole("link", { name: "Upload payment slip" }).click();

    await expect(page).toHaveURL(`/order/${code}/payment`);
    await expect(page.getByRole("heading", { level: 1, name: "Bank transfer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Order ${code}` })).toBeVisible();
    await expect(page.locator("[data-status]:visible")).toHaveText("Awaiting payment");
    await expect(page.getByText("Mobile reload")).toBeVisible();
    await expect(page.getByText("Rs. 750").first()).toBeVisible();
    await expect(page.getByTestId("account-number")).toHaveText("0000 0000 0000");
    await expect(
      page.getByText(`Use your order ID ${code} as the payment reference.`),
    ).toBeVisible();
    // The /track page stays mounted (hidden) after client navigation; scope to this form.
    await expect(page.locator("#slip-order")).toHaveValue(code);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }

    // Nothing uploaded yet.
    await page.getByRole("button", { name: "Submit slip" }).click();
    await expect(page.getByText("Upload your payment slip first.")).toBeVisible();
    // A file of the wrong type never leaves the browser.
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "slip.docx", mimeType: "application/msword", buffer: PDF });
    await expect(page.getByText("This file type is not accepted here.")).toBeVisible();
    await page.getByRole("button", { name: "Remove slip.docx" }).click();

    await uploadSlip(page, { name: "slip.png", mimeType: "image/png", buffer: PNG });
    await expect(page.locator("[data-status]:visible")).toHaveText("Checking payment");
    await expect(page.getByRole("button", { name: "Submit slip" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Bank details" })).toHaveCount(0);

    const record = await paymentRecord(code);
    expect(record.status).toBe("payment_review");
    const slip = record.order_files.find((f) => f.kind === "slip");
    expect(slip?.path).toMatch(/\.png$/);
    expect(record.payments).toEqual([
      { status: "slip_uploaded", amount_cents: 75000, slip_file_id: slip?.id },
    ]);
    const stored = await db!.storage.from("orders").exists(slip!.path);
    expect(stored.data).toBe(true);

    // The track page now shows the slip as received, with no upload link.
    await page.getByRole("link", { name: "Track this order" }).click();
    await expect(page.locator("[data-status]:visible")).toHaveText("Checking payment");
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveCount(0);
  });

  test("quote: ask for changes, accept with bank transfer, then upload the slip", async ({
    page,
  }) => {
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    await sendQuote(db!, await e2eStaffId(db!), code, [
      { label: "150 cards, A5, art card", amountCents: 1_200_000 },
      { label: "Envelopes", amountCents: 90_000 },
    ]);
    await openOrder(page, phone.local, code);
    await expect(page.locator("[data-status]:visible")).toHaveText("Quote ready");

    // Customer message to the shop.
    await page.getByRole("button", { name: "Ask for changes" }).click();
    const changes = page.getByRole("dialog", { name: "Ask for changes" });
    await changes.getByLabel("What should we change?").fill("Matte paper please");
    await changes.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Message sent. We will update your quote.")).toBeVisible();
    await expect(page.getByText("Matte paper please")).toBeVisible();

    await page.getByRole("button", { name: "Accept quote & pay" }).click();
    const accept = page.getByRole("dialog", { name: "Accept this quote" });
    await accept.getByText("Bank transfer").click();
    await accept.getByRole("button", { name: "Accept quote" }).click();

    await expect(page).toHaveURL(`/order/${code}/payment`);
    await expect(page.locator("[data-status]:visible")).toHaveText("Awaiting payment");
    await expect(page.getByText("Quote total")).toBeVisible();
    await expect(page.getByText("Rs. 12,900").first()).toBeVisible();
    await uploadSlip(page, { name: "transfer.pdf", mimeType: "application/pdf", buffer: PDF });

    const record = await paymentRecord(code);
    expect(record.status).toBe("payment_review");
    expect(record.payments).toEqual([
      expect.objectContaining({ status: "slip_uploaded", amount_cents: 1_290_000 }),
    ]);
  });

  test("without the order cookie it asks for the phone; a wrong phone gets the generic error", async ({
    browser,
    extraHTTPHeaders,
  }) => {
    const phone = newPhone();
    const code = await newReload(phone.e164);
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      extraHTTPHeaders,
    });
    const page = await context.newPage();
    await page.goto(`/order/${code}/payment`);
    await expect(page.getByText(`To open ${code} on this device`)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bank details" })).toHaveCount(0);
    await expect(page.getByText("0000 0000 0000")).toHaveCount(0);

    // A fresh wrong number: the per-phone limit would otherwise carry over between runs.
    await page.getByLabel("Phone number").fill(newPhone().local);
    await page.getByRole("button", { name: "Track order" }).click();
    await expect(
      page.getByText("We could not find that order. Check the phone number and order ID."),
    ).toBeVisible();

    await page.getByLabel("Phone number").fill(phone.local);
    await page.getByRole("button", { name: "Track order" }).click();
    await expect(page).toHaveURL(`/order/${code}/payment`);
    await expect(page.getByRole("heading", { name: "Upload your slip" })).toBeVisible();
    await context.close();
  });

  test("an order that cannot take a slip shows why instead of the form", async ({ page }) => {
    const phone = newPhone();
    const code = await newQuote(phone.e164);
    await openOrder(page, phone.local, code);
    await page.goto(`/order/${code}/payment`);
    await expect(page.getByRole("heading", { name: "Nothing to pay yet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit slip" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Bank details" })).toHaveCount(0);
  });
});

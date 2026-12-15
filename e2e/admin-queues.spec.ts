import AxeBuilder from "@axe-core/playwright";
import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { cancelOrders, createServiceClient } from "./support/db";

// S10.3 gate: one shop, one quote and one reload order taken from placement to "Completed"
// through the staff screens: Realtime toasts, the quote queue and builder (send, extend), the
// slip queue (zoom, reject, confirm) and the order page's next steps. Customer steps use the
// same service-role RPCs the customer forms call (their UI is covered by S7/S8 specs).
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
let staff: Account | null = null;
let phone = "";
let bookId = "";
const BOOK = "a4-exercise-book-80-pages";

// 1×1 PNG: attach_slip only checks the file row; the image is shown in the zoom view.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  staff = await prepareUser(db, `e2e-queues-staff-${project}@example.test`, "Queue Staff", "staff");
  phone = `+9477${randomInt(1_000_000, 9_999_999)}`;
  const book = await db.from("products").select("id").eq("slug", BOOK).single();
  if (book.error) throw book.error;
  bookId = book.data.id;
});

test.afterAll(async () => {
  if (!db || !phone) return;
  const { data } = await db.from("orders").select("order_files(path)").eq("phone", phone);
  const paths = (data ?? []).flatMap((o) => o.order_files.map((f) => f.path));
  if (paths.length) await db.storage.from("orders").remove(paths);
  await cancelOrders(db, phone);
  // The completed shop order took one book out of stock; put it back for other specs.
  const book = await db.from("products").select("stock_qty").eq("id", bookId).single();
  if (book.data && book.data.stock_qty !== null) {
    await db
      .from("products")
      .update({ stock_qty: book.data.stock_qty + 1 })
      .eq("id", bookId);
  }
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

const key = () => `e2e-queues-${crypto.randomUUID()}`;
const codeOf = (data: unknown) => (data as { code: string }).code;

async function orderId(code: string) {
  const { data, error } = await db!.from("orders").select("id").eq("code", code).single();
  if (error) throw error;
  return data.id;
}

/** The customer's slip, through attach_slip as the payment page does. */
async function attachSlip(code: string) {
  const id = await orderId(code);
  const path = `${id}/e2e-${crypto.randomUUID()}.png`;
  const up = await db!.storage.from("orders").upload(path, PNG, { contentType: "image/png" });
  if (up.error) throw up.error;
  const file = await db!
    .from("order_files")
    .insert({
      order_id: id,
      path,
      kind: "slip",
      mime: "image/png",
      size: PNG.length,
      original_name: "slip.png",
    })
    .select("id")
    .single();
  if (file.error) throw file.error;
  const res = await db!.rpc("attach_slip", { p_code: code, p_order_file_id: file.data.id });
  if (res.error) throw res.error;
}

async function signIn(page: Page, account: Account, next: string) {
  await page.goto(next);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(next, { timeout: 15_000 });
}

/** Realtime is subscribed (the socket carries the staff JWT). */
async function expectLive(page: Page) {
  await expect(page.locator('[data-realtime="live"]')).toBeAttached({ timeout: 20_000 });
}

const headerStatus = (page: Page) => page.locator("header [data-status]").first();

/** Clicks the main next step until the order reads `final` (pickup orders: no dialogs). */
async function advanceTo(page: Page, final: string) {
  for (let i = 0; i < 8; i++) {
    const current = (await headerStatus(page).textContent())?.trim();
    if (current === final) return;
    await page.locator("[data-primary-action]:visible").first().click();
    await expect(headerStatus(page)).not.toHaveText(current ?? "", { timeout: 15_000 });
  }
  await expect(headerStatus(page)).toHaveText(final);
}

async function noViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Confirms (or rejects) the slip on /admin/payments. */
async function reviewSlip(page: Page, code: string, approve: boolean) {
  const card = page.locator(`[data-slip-order="${code}"]`);
  if (approve) {
    await card.getByRole("button", { name: "Confirm payment" }).click();
    await page
      .getByRole("dialog", { name: `Confirm payment for ${code}?` })
      .getByRole("button", { name: "Confirm payment" })
      .click();
    await expect(page.getByText("Payment confirmed")).toBeVisible();
  } else {
    await card.getByRole("button", { name: "Reject slip" }).click();
    const dialog = page.getByRole("dialog", { name: `Reject the slip for ${code}?` });
    await dialog.getByLabel("Reason").fill("Amount does not match");
    await dialog.getByRole("button", { name: "Reject slip" }).click();
    await expect(page.getByText("Slip rejected")).toBeVisible();
  }
  await expect(card).toBeHidden();
}

test("shop order: live toast, ask for payment, slip from the queue, then completed", async ({
  page,
}) => {
  await signIn(page, staff!, "/admin/orders");
  await expectLive(page);

  const placed = await db!.rpc("place_order", {
    p_idempotency_key: key(),
    p_name: "E2E Queue Shop",
    p_phone: phone,
    p_items: [{ product_id: bookId, qty: 1 }],
    p_fulfilment: "pickup",
    p_payment_method: "bank_transfer",
  });
  if (placed.error) throw placed.error;
  const code = codeOf(placed.data);

  // Realtime: a toast, and the list re-renders with the new order.
  await expect(page.getByText(`New order ${code}`)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(code, { exact: true }).filter({ visible: true }).first()).toBeVisible(
    { timeout: 10_000 },
  );

  await page.goto(`/admin/orders/${await orderId(code)}`);
  await advanceTo(page, "Awaiting payment");

  // The slip arrives while staff watch the queue.
  await page.goto("/admin/payments");
  await expectLive(page);
  await attachSlip(code);
  await expect(page.getByText("A new payment slip is waiting").first()).toBeVisible({
    timeout: 20_000,
  });
  const card = page.locator(`[data-slip-order="${code}"]`);
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText("Rs. 180");

  // Zoom view.
  await card.getByRole("button", { name: `Enlarge the slip for ${code}` }).click();
  const zoom = page.getByRole("dialog", { name: `Slip for ${code}` });
  await expect(zoom.getByRole("img", { name: `Bank slip for ${code}` })).toBeVisible();
  await zoom.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoom.getByRole("button", { name: "Fit to screen" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(zoom).toBeHidden();
  await noViolations(page);

  await reviewSlip(page, code, true);
  await page.goto(`/admin/orders/${await orderId(code)}`);
  await expect(headerStatus(page)).toHaveText("Payment confirmed");
  await advanceTo(page, "Completed");
});

test("quote: price it in the builder, extend it, then pay and complete", async ({ page }) => {
  const submitted = await db!.rpc("submit_quote", {
    p_idempotency_key: key(),
    p_name: "E2E Queue Quote",
    p_phone: phone,
    p_service_slug: "invitations",
    p_spec: { quantity: 150, size: "A5" },
  });
  if (submitted.error) throw submitted.error;
  const code = codeOf(submitted.data);

  await signIn(page, staff!, "/admin/quotes");
  const queued = page.locator(`[data-quote-code="${code}"]`);
  await expect(queued).toContainText("Invitation printing");
  await expect(queued).toContainText("150");
  await noViolations(page);
  await queued.click();

  const builder = page.getByRole("form", { name: `Quote for ${code}` });
  await builder.getByLabel("Line 1", { exact: true }).fill("150 cards, A5, art card");
  await builder.getByLabel("Line 1 amount (Rs.)").fill("12,000");
  await builder.getByRole("button", { name: "Add line" }).click();
  await builder.getByLabel("Line 2 amount (Rs.)").fill("900");
  await builder.getByRole("button", { name: "Send quote" }).click();
  await expect(builder.getByText("Give each line a name.")).toBeVisible();
  await builder.getByLabel("Line 2", { exact: true }).fill("Envelopes");
  await expect(builder.getByText("Rs. 12,900.00")).toBeVisible();
  await builder.getByRole("button", { name: "Send quote" }).click();
  await expect(page.getByText(`Quote sent for ${code}`)).toBeVisible();
  await expect(headerStatus(page)).toHaveText("Quote ready");

  // Extend: a later date, sent again with the same lines.
  const later = await page.evaluate(() => {
    const d = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  await builder.getByLabel("Valid until").fill(later);
  await builder.getByRole("button", { name: "Send updated quote" }).click();
  await expect(page.getByText(`Quote updated for ${code}`)).toBeVisible();
  const quote = await db!
    .from("quotes")
    .select("valid_until, quote_lines(label, amount_cents)")
    .eq("order_id", await orderId(code))
    .single();
  expect(quote.data?.valid_until?.slice(0, 10)).toBe(later);
  expect(quote.data?.quote_lines).toHaveLength(2);

  await page.goto("/admin/quotes?tab=sent");
  await expect(page.locator(`[data-quote-code="${code}"]`)).toContainText("Rs. 12,900");

  // Customer accepts and pays by bank transfer.
  const accepted = await db!.rpc("customer_quote_action", {
    p_code: code,
    p_action: "accept",
    p_payment_method: "bank_transfer",
  });
  if (accepted.error) throw accepted.error;
  await attachSlip(code);

  await page.goto("/admin/payments");
  await reviewSlip(page, code, true);
  await page.goto(`/admin/orders/${await orderId(code)}`);
  await advanceTo(page, "Completed");
});

test("reload: reject a slip, confirm the next one, then complete", async ({ page }) => {
  const placed = await db!.rpc("place_reload", {
    p_idempotency_key: key(),
    p_name: "E2E Queue Reload",
    p_phone: phone,
    p_provider: "mobitel",
    p_reload_phone: phone,
    p_amount_cents: 50000,
  });
  if (placed.error) throw placed.error;
  const code = codeOf(placed.data);
  await attachSlip(code);

  await signIn(page, staff!, "/admin/payments");
  await reviewSlip(page, code, false);
  const id = await orderId(code);
  const rejected = await db!.from("orders").select("status").eq("id", id).single();
  expect(rejected.data?.status).toBe("awaiting_payment");

  await attachSlip(code);
  await page.reload();
  await reviewSlip(page, code, true);
  await page.goto(`/admin/orders/${id}`);
  await advanceTo(page, "Completed");
});

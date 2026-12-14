import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { randomInt } from "node:crypto";
import { createServiceClient } from "./support/db";

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    // The Turnstile iframe is Cloudflare's own markup.
    const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
    expect(results.violations).toEqual([]);
  }
}

const db = createServiceClient();
const BOOK = "a4-exercise-book-80-pages"; // Rs. 180
const BOX = "geometry-box"; // Rs. 520
let ids: Record<string, string> = {};
// A random phone per worker (workers load this file in parallel), so afterAll removes
// exactly the orders this worker placed.
const PHONE_LOCAL = `077${String(randomInt(0, 10_000_000)).padStart(7, "0")}`;
const PHONE_E164 = `+94${PHONE_LOCAL.slice(1)}`;

test.beforeAll(async () => {
  test.skip(!db, "needs Supabase keys in .env.local (places real orders on the dev DB)");
  const { data, error } = await db!.from("products").select("id, slug").in("slug", [BOOK, BOX]);
  if (error) throw error;
  ids = Object.fromEntries(data.map((p) => [p.slug, p.id]));
});

// Orders cannot be deleted (order_events is append-only) or cancelled through the API yet
// (transition_order is not exposed), so the "E2E …" orders stay on the dev DB and only their
// stock is put back. Switch to cancelling them once S8.1 `customer_cancel` exists.
test.afterAll(async () => {
  if (!db) return;
  const { data: orders, error } = await db
    .from("orders")
    .select("order_items (product_id, qty)")
    .eq("phone", PHONE_E164);
  if (error) throw error;
  for (const item of (orders ?? []).flatMap((o) => o.order_items)) {
    if (!item.product_id) continue;
    const { data: p } = await db
      .from("products")
      .select("stock_qty")
      .eq("id", item.product_id)
      .single();
    if (p?.stock_qty != null) {
      await db
        .from("products")
        .update({ stock_qty: p.stock_qty + item.qty })
        .eq("id", item.product_id);
    }
  }
});

async function openCheckout(page: Page, items: { productId: string; qty: number }[]) {
  await page.addInitScript(
    (state) => {
      if (!sessionStorage.getItem("cart-seeded")) {
        localStorage.setItem("up_cart", JSON.stringify({ state, version: 1 }));
        sessionStorage.setItem("cart-seeded", "1");
      }
    },
    { items, coupon: null },
  );
  await page.goto("/checkout");
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
}

const summary = (page: Page) => page.getByRole("region", { name: "Order summary" });
const value = (page: Page, label: string) =>
  summary(page)
    .locator("dt", { hasText: new RegExp(`^${label.replace(/[()]/g, "\\$&")}$`) })
    .locator("+ dd");

async function fillDetails(page: Page, name: string) {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone / WhatsApp number").fill(PHONE_LOCAL);
}

/** Waits for Cloudflare's always-pass test key to hand the widget a token. */
async function waitForBotCheck(page: Page) {
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 20_000,
  });
}

test.describe("checkout", () => {
  test("validates the form, hides the address for pickup and limits COD", async ({ page }) => {
    await openCheckout(page, [{ productId: ids[BOOK], qty: 2 }]);
    await expect(page).toHaveTitle("Checkout | Unique Printers");
    await expect(value(page, "Delivery")).toHaveText("Chosen at checkout");
    await expectNoAxeViolations(page);

    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByText("Enter your name (at least 2 characters).")).toBeVisible();
    await expect(page.getByText("Enter your phone number.")).toBeVisible();
    await expect(page.getByText("Choose pickup or a delivery area.")).toBeVisible();
    await expect(page.getByText("Choose how you will pay.")).toBeVisible();
    await expect(page.getByLabel("Full name")).toBeFocused();

    await page.getByRole("radio", { name: /Outside Avissawella/ }).check();
    await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeDisabled();
    await expect(value(page, "Delivery")).toHaveText("Confirmed by our team");
    await expect(value(page, "Total (excl. delivery)")).toHaveText("Rs. 360");

    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await expect(page.getByLabel("Address")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeEnabled();
    await expect(value(page, "Total")).toHaveText("Rs. 360");
  });

  test("COD local delivery order: confirmation, cookie-gated page, cart cleared", async ({
    page,
    browser,
  }) => {
    await openCheckout(page, [
      { productId: ids[BOOK], qty: 2 },
      { productId: ids[BOX], qty: 1 },
    ]);
    await fillDetails(page, "E2E Cod Customer");
    await page.getByRole("radio", { name: /Near Avissawella/ }).check();
    await page.getByLabel("Address").fill("12 Test Lane");
    await page.getByLabel("Town / city").fill("Avissawella");
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await expect(value(page, "Delivery")).toHaveText("Rs. 150");
    await expect(value(page, "Total")).toHaveText("Rs. 1,030");
    await waitForBotCheck(page);
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page).toHaveURL(/\/order\/UP-\d+\/confirmed$/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Order placed!" })).toBeVisible();
    const code = (await page.locator("[data-order-code]").textContent())!;
    await expect(
      page.getByText(
        `Keep this ID. To track your order you need it together with your phone number: ${PHONE_LOCAL.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3")}.`,
      ),
    ).toBeVisible();
    await expect(page.getByText("A4 Exercise Book 80 pages × 2")).toBeVisible();
    await expect(page.getByText("Near Avissawella (Seethawaka area) · COD")).toBeVisible();
    await expect(page.getByText("We prepare and deliver")).toBeVisible();
    await expect(page.getByText("Rs. 1,030")).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "Cart, empty" })).toBeVisible();
    await expectNoAxeViolations(page);

    const { data: order } = await db!
      .from("orders")
      .select("status, total_cents")
      .eq("code", code)
      .single();
    expect(order).toEqual({ status: "confirmed", total_cents: 103000 });

    // Another browser without the order cookie cannot open it.
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const stranger = await context.newPage();
    await stranger.goto(`/order/${code}/confirmed`);
    await expect(
      stranger.getByRole("heading", { name: "Open your order from the track page" }),
    ).toBeVisible();
    await expect(stranger.getByText("Rs. 1,030")).toHaveCount(0);
    await context.close();
  });

  test("bank transfer pickup order asks for a payment slip", async ({ page }) => {
    await openCheckout(page, [{ productId: ids[BOX], qty: 1 }]);
    await fillDetails(page, "E2E Bank Customer");
    await page.getByRole("radio", { name: /Pick up at the shop/ }).check();
    await page.getByRole("radio", { name: /Bank transfer/ }).check();
    await waitForBotCheck(page);
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page).toHaveURL(/\/order\/UP-\d+\/confirmed$/, { timeout: 20_000 });
    const code = (await page.locator("[data-order-code]").textContent())!;
    await expect(page.getByText("Pay by bank transfer")).toBeVisible();
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveAttribute(
      "href",
      `/order/${code}/payment`,
    );
    const { data: order } = await db!
      .from("orders")
      .select("status, expires_at")
      .eq("code", code)
      .single();
    expect(order?.status).toBe("awaiting_payment");
    expect(order?.expires_at).not.toBeNull();
  });

  test("courier order waits for the fee; tampered prices are ignored", async ({ page }) => {
    // Add browser-side prices to the server action call: the server must ignore them.
    await page.route("**/checkout", async (route) => {
      const request = route.request();
      if (request.method() !== "POST" || !request.headers()["next-action"]) return route.continue();
      const body = request.postData() ?? "";
      const tampered = body.replace(
        /"items":\[(.*?)\]/,
        (_m, inner: string) =>
          `"items":[${inner.replace(/"qty":(\d+)/g, '"qty":$1,"priceCents":1,"unitPriceCents":1')}],"subtotalCents":1,"totalCents":1,"discountCents":99999`,
      );
      expect(tampered).not.toBe(body);
      await route.continue({ postData: tampered });
    });

    await openCheckout(page, [{ productId: ids[BOOK], qty: 3 }]);
    await fillDetails(page, "E2E Courier Customer");
    await page.getByRole("radio", { name: /Outside Avissawella/ }).check();
    await page.getByLabel("Address").fill("5 Far Road");
    await page.getByLabel("Town / city").fill("Galle");
    await page.getByRole("radio", { name: /Bank transfer/ }).check();
    await waitForBotCheck(page);
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page).toHaveURL(/\/order\/UP-\d+\/confirmed$/, { timeout: 20_000 });
    const code = (await page.locator("[data-order-code]").textContent())!;
    await expect(page.getByText("Courier · fee to be confirmed")).toBeVisible();
    await expect(page.getByText("We confirm the courier fee")).toBeVisible();
    await expect(page.getByRole("link", { name: "Upload payment slip" })).toHaveCount(0);

    const { data: order } = await db!
      .from("orders")
      .select("status, subtotal_cents, discount_cents, total_cents, delivery_fee_pending")
      .eq("code", code)
      .single();
    expect(order).toEqual({
      status: "received",
      subtotal_cents: 54000,
      discount_cents: 0,
      total_cents: 54000,
      delivery_fee_pending: true,
    });
  });
});

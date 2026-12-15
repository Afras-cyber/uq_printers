import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createServiceClient } from "./support/db";

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
}

const SLUGS = ["a4-exercise-book-80-pages", "geometry-box", "blue-ballpoint-pens-pack-of-10"];
const GONE_ID = "00000000-0000-4000-8000-0000000000ff";
let ids: Record<string, string> = {};

test.beforeAll(async () => {
  const db = createServiceClient();
  test.skip(!db, "needs Supabase keys in .env.local to look up seeded product ids");
  const { data, error } = await db!.from("products").select("id, slug").in("slug", SLUGS);
  if (error) throw error;
  ids = Object.fromEntries(data.map((p) => [p.slug, p.id]));
});

/** Opens /cart with a saved cart, the way the store persists it (key up_cart, version 1). */
async function openCart(
  page: Page,
  items: { productId: string; qty: number }[],
  coupon: string | null = null,
) {
  await page.addInitScript(
    (state) => {
      if (!sessionStorage.getItem("cart-seeded")) {
        localStorage.setItem("up_cart", JSON.stringify({ state, version: 1 }));
        sessionStorage.setItem("cart-seeded", "1");
      }
    },
    { items, coupon },
  );
  await page.goto("/cart");
}

const summary = (page: Page) => page.getByRole("region", { name: "Order summary" });
const value = (page: Page, label: string) =>
  summary(page)
    .locator("dt", { hasText: new RegExp(`^${label.replace(/[()]/g, "\\$&")}$`) })
    .locator("+ dd");

test.describe("cart page", () => {
  test("empty cart points to the shop", async ({ page }) => {
    await page.goto("/cart");
    await expect(page).toHaveTitle("Your cart | Unique Printers");
    await expect(page.getByRole("heading", { level: 1, name: "Your cart" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse the shop" })).toHaveAttribute(
      "href",
      "/shop",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expectNoAxeViolations(page);
  });

  test("lines use fresh prices and totals follow quantity changes", async ({ page }) => {
    await openCart(page, [
      { productId: ids["a4-exercise-book-80-pages"], qty: 2 },
      { productId: ids["geometry-box"], qty: 1 },
    ]);
    const book = page.locator(`[data-cart-line="${ids["a4-exercise-book-80-pages"]}"]`);
    await expect(book).toContainText("A4 Exercise Book 80 pages");
    await expect(book).toContainText("Rs. 180");
    await expect(value(page, "Subtotal")).toHaveText("Rs. 880");
    await expect(value(page, "Delivery")).toHaveText("Chosen at checkout");
    await expect(value(page, "Total (excl. delivery)")).toHaveText("Rs. 880");
    await expect(page.getByRole("link", { name: "Go to checkout" })).toHaveAttribute(
      "href",
      "/checkout",
    );
    await expectNoAxeViolations(page);

    await book.getByRole("button", { name: "Increase quantity" }).click();
    await expect(value(page, "Subtotal")).toHaveText("Rs. 1,060");

    await page.getByRole("button", { name: "Remove Geometry Box" }).click();
    await expect(value(page, "Total (excl. delivery)")).toHaveText("Rs. 540");
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Cart, 3 items" }),
    ).toBeVisible();
  });

  test("coupon: format check, unknown code, applied discount that survives a reload", async ({
    page,
  }) => {
    await openCart(page, [
      { productId: ids["a4-exercise-book-80-pages"], qty: 2 },
      { productId: ids["geometry-box"], qty: 1 },
    ]);
    const code = page.getByRole("textbox", { name: "Coupon code" });

    await code.fill("ab");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(/^Coupon codes use letters/)).toBeVisible();
    await expect(code).toHaveAttribute("aria-invalid", "true");

    await code.fill("nope123");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("NOPE123 is not a valid coupon code.")).toBeVisible();
    await page.getByRole("button", { name: "Remove coupon NOPE123" }).click();

    await code.fill(" school10 ");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("Coupon SCHOOL10 applied: Back to school 10% off")).toBeVisible();
    await expect(value(page, "Offer savings")).toHaveText("− Rs. 88");
    await expect(value(page, "Total (excl. delivery)")).toHaveText("Rs. 792");
    await expectNoAxeViolations(page);

    await page.reload();
    await expect(page.getByText("Coupon SCHOOL10 applied: Back to school 10% off")).toBeVisible();
    await page.getByRole("button", { name: "Remove coupon SCHOOL10" }).click();
    await expect(value(page, "Total (excl. delivery)")).toHaveText("Rs. 880");
    await expect(summary(page).getByText("Offer savings")).toHaveCount(0);
  });

  test("over-stock and missing products block checkout until fixed", async ({ page }) => {
    // Seed stock: 6 pens.
    await openCart(page, [
      { productId: ids["blue-ballpoint-pens-pack-of-10"], qty: 8 },
      { productId: GONE_ID, qty: 1 },
    ]);
    const pens = page.locator(`[data-cart-line="${ids["blue-ballpoint-pens-pack-of-10"]}"]`);
    await expect(pens).toContainText("Only 6 left. Lower the quantity to continue.");
    await expect(page.getByText("1 item in your cart is no longer available.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Go to checkout" })).toBeDisabled();
    await expect(page.getByText("Fix the items marked above to continue.")).toBeVisible();

    await page.getByRole("button", { name: "Remove unavailable items" }).click();
    await pens.getByRole("button", { name: "Decrease quantity" }).click();
    await pens.getByRole("button", { name: "Decrease quantity" }).click();
    await expect(pens).not.toContainText("Only 6 left");
    await expect(page.getByRole("link", { name: "Go to checkout" })).toBeVisible();
    await expect(value(page, "Subtotal")).toHaveText("Rs. 1,500");
  });
});

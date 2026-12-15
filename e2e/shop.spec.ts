import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoAxeViolations(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
}

const card = (page: Page, name: RegExp) =>
  page
    .getByRole("main")
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name }) });

test.describe("shop listing", () => {
  test("shows prices, discounts and stock states", async ({ page }) => {
    await page.goto("/shop");
    await expect(page).toHaveTitle("Shop | Unique Printers");
    await expect(page.getByRole("heading", { level: 1, name: "Shop" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /^\d+ items$/ })).toBeVisible();

    const exercise = card(page, /^A4 Exercise Book/);
    await expect(exercise).toContainText("20% OFF");
    await expect(exercise).toContainText("Rs. 180");
    await expect(card(page, /^Blue Ballpoint Pens/)).toContainText("Only 6 left");

    const outOfStock = card(page, /^Colour Pencils/);
    await expect(outOfStock).toContainText("Out of stock");
    await expect(outOfStock.getByRole("button", { name: /Add to cart/ })).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  test("search, category and past-paper filters live in the URL", async ({ page }) => {
    await page.goto("/shop");
    await page.getByRole("searchbox", { name: "Search products" }).fill("ballp");
    await expect(page).toHaveURL(/q=ballp/);
    await expect(page.getByRole("status").filter({ hasText: "1 item" })).toBeVisible();

    await page.goto("/shop");
    await page
      .getByRole("group", { name: "Categories" })
      .getByRole("button", { name: "Past papers" })
      .click();
    await expect(page).toHaveURL(/category=past-papers/);
    await page.getByLabel("Medium").selectOption({ label: "English medium" });
    await page.getByLabel("Year").selectOption("2023");
    await expect(page).toHaveURL(/medium=english/);
    // medium=english alone already gives one item, so wait for the year too before reloading.
    await expect(page).toHaveURL(/year=2023/);
    await expect(page.getByRole("status").filter({ hasText: "1 item" })).toBeVisible();
    await expect(card(page, /^O\/L Mathematics/)).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Medium")).toHaveValue("english");
    await expect(page.getByLabel("Year")).toHaveValue("2023");
    await expectNoAxeViolations(page);
  });

  test("sorts by price and shows an empty state", async ({ page }) => {
    await page.goto("/shop?sort=price-asc");
    await expect(page.getByLabel("Sort")).toHaveValue("price-asc");
    // The listing streams in after the shell; allTextContents() does not wait on its own.
    await expect(page.getByRole("main").getByRole("article").first()).toBeVisible();
    const prices = (
      await page.getByRole("main").getByRole("article").locator(".text-price").allTextContents()
    ).map((text) => Number(text.replace(/[^\d]/g, "")));
    expect(prices.length).toBeGreaterThan(1);
    expect(prices).toEqual(prices.toSorted((a, b) => a - b));

    await page.goto("/shop?q=zzzznothing");
    await expect(page.getByRole("heading", { name: "No products match" })).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/shop$/);
  });
});

test.describe("cart", () => {
  test("add to cart updates the badge and bar, survives a reload, and the FAB stays clear", async ({
    page,
  }) => {
    await page.goto("/shop");
    await card(page, /^A4 Exercise Book/)
      .getByRole("button", { name: /Add to cart/ })
      .click();
    await expect(page.getByText("A4 Exercise Book 80 pages added to cart.")).toBeVisible();
    await card(page, /^Geometry Box/)
      .getByRole("button", { name: /Add to cart/ })
      .click();

    await expect(
      page.getByRole("banner").getByRole("link", { name: "Cart, 2 items" }),
    ).toBeVisible();
    const bar = page.getByRole("link", { name: /2 items.*Rs\. 700.*View cart/ });
    await expect(bar).toHaveAttribute("href", "/cart");

    await page.reload();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Cart, 2 items" }),
    ).toBeVisible();

    const fab = await page.getByRole("link", { name: /Ask a question on WhatsApp/ }).boundingBox();
    const barBox = await page.getByRole("link", { name: /View cart/ }).boundingBox();
    expect(fab && barBox).toBeTruthy();
    if (fab && barBox) expect(fab.y + fab.height).toBeLessThanOrEqual(barBox.y);
  });

  test("cart lines API validates ids", async ({ request }) => {
    expect((await request.get("/api/cart/lines?ids=not-a-uuid")).status()).toBe(400);
    const empty = await request.get("/api/cart/lines?ids=00000000-0000-4000-8000-000000000000");
    expect(empty.status()).toBe(200);
    expect(await empty.json()).toEqual([]);
  });
});

test.describe("product page", () => {
  test("past paper: callout, details, quantity and related products", async ({ page }) => {
    await page.goto("/shop/grade-5-past-papers-2024");
    await expect(page).toHaveTitle(/Grade 5 Scholarship Papers 2024/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Grade 5 Scholarship Papers 2024 (printed)" }),
    ).toBeVisible();
    await expect(
      page.getByText("Printed copy only. We do not sell digital downloads."),
    ).toBeVisible();
    await expect(page.getByText("In stock")).toBeVisible();

    const details = page.getByRole("region", { name: "Details" });
    await expect(details).toContainText("Printed copy");
    await expect(details).toContainText("Sinhala medium");
    // Before adding to cart: a toast caught mid fade-in skews axe's contrast check.
    await expectNoAxeViolations(page);
    await page.emulateMedia({ colorScheme: "light" });

    const stepper = page.getByRole("group", { name: "Quantity" });
    await expect(stepper.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
    await stepper.getByRole("button", { name: "Increase quantity" }).click();
    await stepper.getByRole("button", { name: "Increase quantity" }).click();
    await page.getByRole("button", { name: /^Add to cart · Rs\. 1,800/ }).click();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Cart, 3 items" }),
    ).toBeVisible();

    await expect(page.getByRole("heading", { name: "You may also need" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse all Past papers" })).toHaveAttribute(
      "href",
      "/shop?category=past-papers",
    );
  });

  test("out-of-stock product cannot be added", async ({ page }) => {
    await page.goto("/shop/colour-pencils-12");
    await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
    await expect(page.getByRole("group", { name: "Quantity" })).toHaveCount(0);
  });

  test("unknown product shows the not-found page", async ({ page }) => {
    await page.goto("/shop/no-such-product");
    await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
});

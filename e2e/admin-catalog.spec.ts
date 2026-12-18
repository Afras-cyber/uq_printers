import { test, expect } from "@playwright/test";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

test.use(uniqueClientAddress);

test.describe("admin catalogue", () => {
  test("manager can open product, category and gallery admin routes", async ({ page }) => {
    const db = createServiceClient();
    if (!db) {
      test.skip(true, "Hosted Supabase service key is required");
      return;
    }
    // Own account (not the S9.1 owner) so this spec can run next to admin-auth.
    const project = test.info().project.name;
    const account = await prepareUser(
      db,
      `e2e-catalog-manager-${project}@example.test`,
      "Catalog Manager",
      "manager",
    );

    await page.goto("/admin/products");
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password").fill(account.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    // Wait for the redirect back: /admin/login also matches a loose /admin pattern.
    await expect(page).toHaveURL(/\/admin\/products$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New product" }).first()).toBeVisible();

    const tablist = page.getByRole("tablist", { name: "Product categories" });
    await expect(tablist).toBeVisible();
    await expect(tablist.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "true");
    const tabs = tablist.getByRole("tab");
    if ((await tabs.count()) > 1) {
      const second = tabs.nth(1);
      await second.click();
      await expect(second).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveURL(/[?&]category=/);
      await expect(page.getByRole("tabpanel")).toBeVisible();
      await tabs.first().press("Home");
      await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
      await expect(page).not.toHaveURL(/[?&]category=/);
    }

    await page.goto("/admin/categories");
    await expect(page.getByRole("heading", { level: 1, name: "Categories" })).toBeVisible();

    await page.goto("/admin/gallery");
    await expect(page.getByRole("heading", { level: 1, name: "Gallery designs" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New design" }).first()).toBeVisible();
  });
});

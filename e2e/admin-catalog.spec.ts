import { test, expect } from "@playwright/test";
import { e2eAccounts, prepareUser, clearLoginFailures } from "./support/admin";
import { createServiceClient } from "./support/db";

test.describe("admin catalogue", () => {
  test("manager can open product, category and gallery admin routes", async ({ page }) => {
    const db = createServiceClient();
    if (!db) {
      test.skip(true, "Hosted Supabase service key is required");
      return;
    }
    const names = e2eAccounts(test.info().project.name);
    const account = await prepareUser(db, names.owner.email, names.owner.name, "manager");
    await clearLoginFailures(db, account.email, account.userId);

    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password").fill(account.password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/admin/);
    await page.goto("/admin/products");
    await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New product" }).first()).toBeVisible();

    await page.goto("/admin/categories");
    await expect(page.getByRole("heading", { level: 1, name: "Categories" })).toBeVisible();

    await page.goto("/admin/gallery");
    await expect(page.getByRole("heading", { level: 1, name: "Gallery designs" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New design" }).first()).toBeVisible();
  });
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("foundation page loads, toggles theme, and passes axe checks", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const lightAxe = await new AxeBuilder({ page }).analyze();
  expect(lightAxe.violations).toEqual([]);

  const toggle = page.getByRole("button", { name: /toggle theme/i });
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  const darkAxe = await new AxeBuilder({ page }).analyze();
  expect(darkAxe.violations).toEqual([]);

  const healthRes = await page.request.get("/api/health");
  expect(healthRes.status()).toBe(200);
  expect(errors).toEqual([]);
});

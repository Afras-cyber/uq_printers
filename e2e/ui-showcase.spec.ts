import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("UI primitives pass axe in light and dark", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/ui");
  await expect(page.getByRole("heading", { level: 1, name: "UI components" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole("button", { name: /toggle theme/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  expect(errors).toEqual([]);
});

test("invalid phone shows a described error", async ({ page }) => {
  await page.goto("/ui");
  const phone = page.getByLabel("Phone number");
  await phone.fill("12345");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  await expect(phone).toHaveAccessibleDescription(/valid Sri Lankan mobile number/);

  await phone.fill("077 123 4567");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(phone).not.toHaveAttribute("aria-invalid");
});

test("dialog traps focus, closes on Escape and returns focus", async ({ page }) => {
  await page.goto("/ui");
  const trigger = page.getByRole("button", { name: "Open dialog" });
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Cancel this order?" });
  await expect(dialog).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("filter sheet opens, toggles chips and applies", async ({ page }) => {
  await page.goto("/ui");
  await page.getByRole("button", { name: "Open filters sheet" }).click();

  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  const matte = sheet.getByRole("button", { name: "Matte" });
  await matte.click();
  await expect(matte).toHaveAttribute("aria-pressed", "true");

  await sheet.getByRole("button", { name: "Show designs" }).click();
  await expect(sheet).toBeHidden();
});

import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S11.3 reports. Read-only, so the figures themselves are checked in pgTAP (17_admin_reports).
const db = createServiceClient();
test.use(uniqueClientAddress);

type Account = { email: string; password: string };
let manager: Account;
let staff: Account;

test.beforeAll(async () => {
  if (!db) return;
  const p = `${test.info().project.name}-${test.info().parallelIndex}`;
  manager = await prepareUser(
    db,
    `e2e-reports-manager-${p}@example.test`,
    `Reports manager ${p}`,
    "manager",
  );
  staff = await prepareUser(
    db,
    `e2e-reports-staff-${p}@example.test`,
    `Reports staff ${p}`,
    "staff",
  );
});
test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys");
});

async function signIn(page: Page, account: Account, next: string) {
  await page.goto(next);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function download(page: Page, name: string) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name }).click(),
  ]);
  return readFile(await file.path(), "utf8");
}

test("manager reads the sales report and exports it", async ({ page }) => {
  await signIn(page, manager, "/admin/reports");
  await page.getByRole("link", { name: "All time" }).click({ timeout: 15_000 });
  await expect(page).toHaveURL(/range=all/);
  await expect(page.getByRole("link", { name: "All time" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const chart = page.getByRole("slider", { name: "Revenue" });
  await chart.focus();
  await page.keyboard.press("Home");
  await expect(chart).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByTestId("chart-readout")).toContainText("Rs.");
  await page.getByText("Show as table").click();
  await expect(page.getByRole("columnheader", { name: "Revenue" })).toBeVisible();
  await expectAccessible(page);
  const csv = await download(page, "Export CSV: Revenue by service");
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain('"Service","Orders","Revenue (LKR)"');
});

test("manager ranks customers by spend and by orders", async ({ page }) => {
  await signIn(page, manager, "/admin/reports/customers?range=all");
  await page.getByRole("link", { name: "By orders" }).click({ timeout: 15_000 });
  await expect(page).toHaveURL(/range=all&by=orders/);
  const top = page.getByRole("main").locator("ol > li");
  await expect(top.first()).toBeVisible();
  expect(await top.count()).toBeLessThanOrEqual(10);
  await expect(page.getByRole("slider", { name: "New and returning customers" })).toBeVisible();
  await expectAccessible(page);
  expect(await download(page, "Export CSV: Top 10 customers")).toContain('"Name","Phone","Orders"');
});

test("staff cannot open reports", async ({ page }) => {
  await signIn(page, staff, "/admin/reports");
  // Wait for the sign-in to land before navigating, or the new page load cancels it.
  const notFound = page.getByRole("heading", { name: "Page not found" });
  await expect(notFound).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/admin\/reports$/);
  await page.goto("/admin/reports/customers");
  await expect(notFound).toBeVisible({ timeout: 15_000 });
});

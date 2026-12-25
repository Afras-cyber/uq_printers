import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { prepareUser, totp } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S11.3 settings: hours, closures, delivery, shop and bank, by role. Rows made here are tagged per
// project. The single shop_settings row is changed by the desktop project only, then restored.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
const accounts: Partial<Record<"owner" | "manager" | "staff", Account>> = {};
const tag = () => `E2E settings ${test.info().project.name}`;
const isDesktop = () => test.info().project.name === "desktop";

async function removeRows() {
  await db!.from("closures").delete().like("reason", `${tag()}%`);
  await db!.from("delivery_areas").delete().like("name", `${tag()}%`);
}

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  for (const role of ["owner", "manager", "staff"] as const) {
    accounts[role] = await prepareUser(
      db,
      `e2e-settings-${role}-${project}@example.test`,
      `Settings ${role}`,
      role,
    );
  }
  await removeRows();
});

test.afterAll(async () => {
  if (db) await removeRows();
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

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });

test("staff see hours, closures and delivery but change nothing", async ({ page }) => {
  await signIn(page, accounts.staff!, "/admin/settings");
  await expect(page).toHaveURL("/admin/settings/hours", { timeout: 15_000 });
  await expect(page.getByText("You can see these settings.")).toBeVisible();
  await expect(page.getByLabel("Monday opens").or(page.getByText("Monday")).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Save hours" })).toHaveCount(0);
  await expect(page.getByLabel("The shop is closed right now")).toBeDisabled();
  await expect(page.getByRole("link", { name: "Shop and bank" })).toHaveCount(0);

  await page.goto("/admin/settings/closures");
  await expect(heading(page, "Upcoming closures")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add closure" })).toHaveCount(0);
  await page.goto("/admin/settings/delivery");
  await expect(heading(page, "Delivery areas")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(New area|Edit|Save)/ })).toHaveCount(0);
  await page.goto("/admin/settings/shop");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("manager edits hours, closures and delivery", async ({ page }) => {
  await signIn(page, accounts.manager!, "/admin/settings/hours");
  await expect(heading(page, "Weekly hours")).toBeVisible({ timeout: 15_000 });
  await expectAccessible(page);

  // An open day needs both times; nothing is sent.
  const friday = page.getByRole("group", { name: "Friday" });
  if (await friday.getByLabel("Closed").isChecked()) await friday.getByLabel("Closed").uncheck();
  await friday.getByLabel("Friday opens").fill("");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Enter opening and closing times")).toBeVisible();

  // Closures: add, refuse the same date again, show in the list, remove.
  await page.getByRole("link", { name: "Closures" }).click();
  await expect(heading(page, "Add a closure")).toBeVisible();
  const date = isDesktop() ? "2098-03-02" : "2098-03-01";
  await page.getByLabel("Date").fill(date);
  await page.getByLabel("Reason").fill(tag());
  await page.getByRole("button", { name: "Add closure" }).click();
  await expect(page.getByText("Closure added.")).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: tag() });
  await expect(row).toBeVisible();
  await expect(page.getByLabel("Date")).toHaveValue("");
  await page.getByLabel("Date").fill(date);
  await page.getByRole("button", { name: "Add closure" }).click();
  await expect(
    page.getByRole("main").getByText("There is already a closure on this date."),
  ).toBeVisible();
  await expectAccessible(page);
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: /^Remove closure on/ }).click();
  await expect(page.getByText("Closure removed.")).toBeVisible();
  await expect(row).toHaveCount(0);

  // Areas: add, edit to courier (clears the fee and COD), delete.
  await page.getByRole("link", { name: "Delivery", exact: true }).click();
  await expect(heading(page, "Delivery areas")).toBeVisible();
  await expectAccessible(page);
  const area = page.getByRole("listitem").filter({ hasText: tag() });
  await page.getByRole("button", { name: "New area" }).click();
  let dialog = page.getByRole("dialog", { name: "New delivery area" });
  await dialog.getByRole("button", { name: "Save area" }).click();
  await expect(dialog.getByText("Fill this in.")).toBeVisible();
  await dialog.getByLabel("Area name").fill(tag());
  await dialog.getByLabel("Delivery fee (Rs.)").fill("150");
  await dialog.getByLabel("Show this area at checkout").uncheck();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Save area" }).click();
  await expect(page.getByText("Delivery area saved.")).toBeVisible();
  await expect(area).toContainText("Our delivery, Rs. 150");
  await expect(area).toContainText("Hidden");
  await area.getByRole("button", { name: /^Edit/ }).click();
  dialog = page.getByRole("dialog", { name: "Edit delivery area" });
  await dialog.getByLabel("We deliver here ourselves").uncheck();
  await dialog.getByRole("button", { name: "Save area" }).click();
  await expect(area).toContainText("Courier, bank transfer only");
  const saved = await db!
    .from("delivery_areas")
    .select("fee_cents, cod_allowed, is_active")
    .eq("name", tag())
    .single();
  expect(saved.data).toEqual({ fee_cents: 0, cod_allowed: false, is_active: false });
  await area.getByRole("button", { name: /^Edit/ }).click();
  page.once("dialog", (confirm) => confirm.accept());
  await page.getByRole("button", { name: "Delete area" }).click();
  await expect(page.getByText("Delivery area deleted.")).toBeVisible();
  await expect(area).toHaveCount(0);

  await page.goto("/admin/settings/shop");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("a manager's courier text reaches the home page", async ({ page }) => {
  test.skip(!isDesktop(), "changes the shared settings row: run once");
  const before = await db!.from("shop_settings").select("courier_fee_hint").single();
  expect(before.error).toBeNull();
  const original = before.data!.courier_fee_hint ?? "";
  const hint = `Usually Rs. ${300 + (Date.now() % 100)} to 999`;
  await page.goto("/");
  await expect(page.getByText(hint)).toHaveCount(0);

  await signIn(page, accounts.manager!, "/admin/settings/delivery");
  const field = page.getByLabel("Text, e.g.");
  await field.fill(hint, { timeout: 15_000 });
  try {
    await page.getByRole("button", { name: "Save courier text" }).click();
    await expect(page.getByText("Courier text saved.")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText(hint).first()).toBeVisible();
  } finally {
    // Through the form, so the public cache is refreshed too.
    await page.goto("/admin/settings/delivery");
    await field.fill(original);
    await page.getByRole("button", { name: "Save courier text" }).click();
    await expect(page.getByText("Courier text saved.")).toBeVisible();
  }
});

test("owner edits shop information; the WhatsApp links follow", async ({ page }) => {
  await signIn(page, accounts.owner!, "/admin/settings/shop");
  await page.getByRole("button", { name: "Show QR code" }).click({ timeout: 15_000 });
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page).toHaveURL("/admin", { timeout: 15_000 });

  await page.goto("/admin/settings/shop");
  await expect(heading(page, "Bank details")).toBeVisible();
  await expectAccessible(page);

  // Bad values are refused before saving, and a declined confirmation saves nothing.
  const account = page.getByLabel("Account number");
  await account.fill("12ab");
  await page.getByRole("button", { name: "Save bank details" }).click();
  await expect(page.getByText("Use 6 to 30 digits.")).toBeVisible();
  const bank = () => db!.from("bank_details").select("account_number").maybeSingle();
  const bankBefore = await bank();
  await account.fill("999 888 777");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Save bank details" }).click();
  expect((await bank()).data).toEqual(bankBefore.data);

  if (!isDesktop()) return; // the shared settings row is changed once
  const field = page.getByLabel("WhatsApp number");
  const original = await field.inputValue();
  const save = page.getByRole("button", { name: "Save shop information" });
  try {
    await field.fill("077 150 0009");
    await save.click();
    await expect(page.getByText("Shop information saved.")).toBeVisible();
    await page.goto("/contact");
    await expect(page.locator('main a[href^="https://wa.me/94771500009"]').first()).toBeVisible();
    await expect(page.locator("a[data-whatsapp-fab]")).toHaveAttribute("href", /wa\.me\/94771500009/);
  } finally {
    await page.goto("/admin/settings/shop");
    await field.fill(original);
    await save.click();
    await expect(page.getByText("Shop information saved.")).toBeVisible();
  }
});

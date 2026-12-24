import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S11.2: offers list, scope builder with live preview, coupon offer, switch off, delete.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
let manager: Account | null = null;
let staff: Account | null = null;
const created: string[] = [];

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  manager = await prepareUser(
    db,
    `e2e-offers-manager-${project}@example.test`,
    "Offers Manager",
    "manager",
  );
  staff = await prepareUser(
    db,
    `e2e-offers-staff-${project}@example.test`,
    "Offers Staff",
    "staff",
  );
});

test.afterAll(async () => {
  if (!db || !created.length) return;
  await db.from("coupons").delete().in("offer_id", created);
  await db.from("offers").delete().in("id", created);
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys");
});

async function signIn(page: Page, account: Account, next: string) {
  await page.goto(next);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(next, { timeout: 15_000 });
}

test("staff cannot open offers", async ({ page }) => {
  await signIn(page, staff!, "/admin");
  await page.goto("/admin/offers");
  await expect(page.getByRole("heading", { level: 1, name: "Offers and coupons" })).toHaveCount(0);
});

test("manager builds a coupon offer, switches it off and deletes it", async ({ page }) => {
  const code = `E2E${Date.now().toString(36).toUpperCase()}`;
  const title = `E2E offer ${code}`;
  await signIn(page, manager!, "/admin/offers");
  await expect(page.getByRole("heading", { level: 1, name: "Offers and coupons" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();

  await page.getByRole("link", { name: "New offer" }).click();
  await expect(page).toHaveURL(/\/admin\/offers\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "New offer" })).toBeVisible();

  // Validation runs before anything is sent.
  await page.getByRole("button", { name: "Save offer" }).click();
  await expect(page.getByText("Enter a name.")).toBeVisible();

  await page.getByLabel("Name").fill(title);
  await page.getByLabel("Percent off (1–100)").fill("15");

  // Scope: all shop products except past papers; the preview updates live.
  await page.getByRole("button", { name: "All shop products" }).click();
  const preview = page.getByRole("status").filter({ hasText: "Applies to" });
  await expect(preview).toContainText("no services");
  const before = await preview.textContent();
  await page.getByRole("button", { name: "Add an exception" }).click();
  await page.getByLabel("Row 2: which one").selectOption("past_paper");
  await expect(preview).not.toHaveText(before ?? "");

  await page.getByLabel("Coupon: the customer enters a code").check();
  await page.getByLabel("Coupon code").fill(code.toLowerCase());
  await page.getByLabel("Total uses allowed").fill("50");

  await page.getByLabel("Show a countdown banner on the website").check();
  await page.getByLabel("Banner text").fill("15% off stationery");
  await expect(page.getByText("15% OFF", { exact: true })).toBeVisible();

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }

  await page.getByRole("button", { name: "Save offer" }).click();
  await expect(page.getByText("Offer saved.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/offers\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  created.push(id);
  await expect(page.getByRole("heading", { level: 1, name: "Edit offer" })).toBeVisible();
  await expect(page.getByLabel("Coupon code")).toHaveValue(code);

  const { data } = await db!
    .from("offers")
    .select(
      "value, auto_apply, offer_targets(target_type, target_ref, is_exclusion), coupons(code, max_uses)",
    )
    .eq("id", id)
    .single();
  expect(data).toMatchObject({ value: 15, auto_apply: false, coupons: [{ code, max_uses: 50 }] });
  expect(data!.offer_targets).toEqual(
    expect.arrayContaining([
      { target_type: "all_products", target_ref: null, is_exclusion: false },
      { target_type: "product_kind", target_ref: "past_paper", is_exclusion: true },
    ]),
  );

  // The same code on another offer is refused inline.
  await page.goto("/admin/offers/new");
  await page.getByLabel("Name").fill(`${title} copy`);
  await page.getByLabel("Coupon: the customer enters a code").check();
  await page.getByLabel("Coupon code").fill(code);
  await page.getByRole("button", { name: "Save offer" }).click();
  await expect(page.getByText("Another offer already uses this code.")).toBeVisible();

  // Running list → switch off → it moves to "Switched off".
  await page.goto("/admin/offers");
  const card = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: title, exact: true }) });
  await expect(card).toContainText(`Coupon ${code}`);
  await expect(card).toContainText("0 uses of 50");
  await card.getByRole("button", { name: `Turn off: ${title}` }).click();
  await expect(page.getByText("Offer turned off.")).toBeVisible();
  await page.getByRole("link", { name: /^Switched off/ }).click();
  await expect(page).toHaveURL(/tab=off/);
  await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();

  // An unused offer can be deleted.
  await page.getByRole("link", { name: title, exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete offer" }).click();
  await expect(page.getByText("Offer deleted.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/offers$/);
  const { count } = await db!
    .from("offers")
    .select("id", { count: "exact", head: true })
    .eq("id", id);
  expect(count).toBe(0);
});

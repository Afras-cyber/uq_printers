import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S11.2: customer list and detail, per role (§11.3a). Anonymise (owner, needs 2FA set-up) is
// covered by pgTAP 14; here we check a manager does not get the button.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
let manager: Account | null = null;
let staff: Account | null = null;
const created: string[] = [];

// Per-project numbers so mobile and desktop runs never share a customer.
const stamp = Date.now().toString().slice(-6);
let mainPhone = "";
let otherPhone = "";
let mainName = "";

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  const digit = project.includes("mobile") ? "1" : "2";
  mainPhone = `+9477${digit}${stamp}`;
  otherPhone = `+9476${digit}${stamp}`;
  mainName = `E2E Customer ${digit}${stamp}`;
  manager = await prepareUser(
    db,
    `e2e-customers-manager-${project}@example.test`,
    "Customers Manager",
    "manager",
  );
  staff = await prepareUser(
    db,
    `e2e-customers-staff-${project}@example.test`,
    "Customers Staff",
    "staff",
  );
  const { data, error } = await db
    .from("customers")
    .insert([
      {
        phone_e164: mainPhone,
        name: mainName,
        email: `e2e-${digit}${stamp}@example.test`,
        orders_count: 2,
        completed_orders_count: 1,
        lifetime_spend_cents: 125_000,
        largest_order_cents: 125_000,
        first_order_at: "2026-06-01T04:00:00Z",
        last_order_at: new Date().toISOString(),
      },
      {
        phone_e164: otherPhone,
        name: `${mainName} (old number)`,
        // Same keys as the row above: PostgREST sends null, not the default, for a missing key.
        email: null,
        orders_count: 1,
        completed_orders_count: 0,
        lifetime_spend_cents: 0,
        largest_order_cents: 0,
        last_order_at: "2026-07-01T04:00:00Z",
        first_order_at: "2026-07-01T04:00:00Z",
      },
    ])
    .select("id");
  if (error) throw error;
  created.push(...data.map((row) => row.id));
});

test.afterAll(async () => {
  if (!db || !created.length) return;
  await db.from("customers").delete().in("id", created);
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

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways).toBe(false);
}

test("staff see contacts and notes, not spend or management", async ({ page }) => {
  const search = `/admin/customers?q=${encodeURIComponent(mainPhone)}`;
  await signIn(page, staff!, search);
  await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
  await expect(page.getByRole("link", { name: mainName, exact: true })).toBeVisible();
  await expect(page.getByText("Showing 1 of 1 customer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0);
  await expect(page.getByRole("option", { name: "Highest spend" })).toHaveCount(0);
  await expect(page.getByText("Rs. 1,250")).toHaveCount(0);

  // ?sort=spend is ignored for staff.
  await page.goto(`${search}&sort=spend`);
  await expect(page.getByLabel("Sort")).toHaveValue("last");

  await page.getByRole("link", { name: mainName, exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/customers\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: mainName })).toBeVisible();
  await expect(page.getByRole("link", { name: `Call ${mainName}` })).toHaveAttribute(
    "href",
    `tel:${mainPhone}`,
  );
  await expect(page.getByText("Total spend")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Manage" })).toHaveCount(0);

  await page.getByLabel("Add a note").fill("Prefers pickup after 4 pm");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Note added.")).toBeVisible();
  await expect(page.getByText("Prefers pickup after 4 pm")).toBeVisible();
  await expect(page.getByText(/Customers Staff ·/)).toBeVisible();
});

test("manager sees spend, exports, tags, blocks and merges", async ({ page }) => {
  await signIn(page, manager!, "/admin/customers");
  await page.getByLabel("Search customers").fill(mainName);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/q=E2E/);
  await expect(page.getByRole("link", { name: mainName, exact: true })).toBeVisible();
  await expect(page.getByText("Showing 2 of 2 customers")).toBeVisible();
  await page.getByLabel("Sort").selectOption("spend");
  await expect(page).toHaveURL(/sort=spend/);
  await expectAccessible(page);

  // Export: UTF-8 BOM CSV of the current list, audited without the rows.
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^customers-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile(await download.path());
  expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csv.toString("utf8")).toContain(`"${mainName}","${mainPhone}"`);
  expect(csv.toString("utf8")).toContain('"1250.00"');
  const { data: audit } = await db!
    .from("audit_log")
    .select("diff")
    .eq("action", "customers.export")
    // Mobile and desktop export at the same time: find this run's entry by its search.
    .contains("diff", { q: mainName })
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(audit?.diff).toMatchObject({ q: mainName, sort: "spend", rows: 2 });

  // Detail: spend figures and the manage tools, but no anonymise (owner only).
  await page.getByRole("link", { name: mainName, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: mainName })).toBeVisible();
  await expect(page.getByText("Total spend")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Manage" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Anonymise customer" })).toHaveCount(0);
  await expectAccessible(page);
  const id = page.url().split("/").pop()!;

  await page.getByRole("button", { name: "+ vip" }).click();
  await page.getByLabel("New tag").fill("Sunday School");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Save tags" }).click();
  await expect(page.getByText("Tags saved.")).toBeVisible();
  await expect(page.getByText("VIP", { exact: true }).first()).toBeVisible();

  await page.getByLabel("WhatsApp number").fill("077 999 0000");
  await page.getByRole("button", { name: "Save number" }).click();
  await expect(page.getByText("WhatsApp number saved.")).toBeVisible();

  await page.getByRole("button", { name: "Block customer" }).click();
  const blockDialog = page.getByRole("dialog");
  await blockDialog.getByRole("button", { name: "Block customer" }).click();
  await expect(blockDialog.getByText("Enter a reason.")).toBeVisible();
  await blockDialog.getByLabel("Reason (staff only)").fill("Three fake orders");
  await blockDialog.getByRole("button", { name: "Block customer" }).click();
  await expect(page.getByText("Customer blocked.")).toBeVisible();
  await expect(page.getByText("Blocked: Three fake orders")).toBeVisible();

  let { data: row } = await db!
    .from("customers")
    .select("tags, whatsapp_phone, is_blocked, blocked_reason")
    .eq("id", id)
    .single();
  expect(row).toEqual({
    tags: ["vip", "sunday-school"],
    whatsapp_phone: "+94779990000",
    is_blocked: true,
    blocked_reason: "Three fake orders",
  });

  await page.getByRole("button", { name: "Unblock customer" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unblock customer" }).click();
  await expect(page.getByText("Customer unblocked.")).toBeVisible();

  // Merge the old-number record into this one.
  await page.getByRole("button", { name: "Merge another record" }).click();
  const mergeDialog = page.getByRole("dialog");
  await mergeDialog.getByLabel("Other record's phone number").fill("0711111111");
  await mergeDialog.getByRole("button", { name: "Find record" }).click();
  await expect(mergeDialog.getByText("No other customer has this number.")).toBeVisible();
  await mergeDialog.getByLabel("Other record's phone number").fill(otherPhone);
  await mergeDialog.getByRole("button", { name: "Find record" }).click();
  await expect(mergeDialog.getByText(`${mainName} (old number)`)).toBeVisible();
  await mergeDialog.getByRole("button", { name: "Merge records" }).click();
  await expect(page.getByText(`${mainName} (old number) merged.`)).toBeVisible();

  ({ data: row } = await db!
    .from("customers")
    .select("orders_count, is_blocked")
    .eq("id", id)
    .single());
  expect(row).toEqual({ orders_count: 3, is_blocked: false });
  const { count } = await db!
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("phone_e164", otherPhone);
  expect(count).toBe(0);
});

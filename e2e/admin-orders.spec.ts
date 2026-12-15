import AxeBuilder from "@axe-core/playwright";
import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { Database } from "../src/types/database";
import { prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S10.2: the orders list (cards on phones, table on desktops, URL filters, saved views, column
// chooser) and the order page (valid next steps, courier fee, fee change, slip review,
// messages, internal notes, print view). Orders are made directly with the service role so
// every state is ready without going through checkout; the S10.1 RPCs do the real work.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
type Status = Database["public"]["Enums"]["order_status"];
type Label = "cod" | "courier" | "slipOk" | "slipReject" | "cancel";

let staff: Account | null = null;
let manager: Account | null = null;
let managerStaffId = "";
let phone = "";
const orders = {} as Record<Label, { id: string; code: string }>;

const isMobile = () => test.info().project.name === "mobile";
// 1×1 PNG for the slip.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function makeOrder(
  label: Label,
  input: Partial<Database["public"]["Tables"]["orders"]["Insert"]>,
  path: Status[],
) {
  const subtotal = 120000;
  const fee = input.delivery_fee_cents ?? 0;
  const { data, error } = await db!
    .from("orders")
    .insert({
      kind: "shop",
      phone,
      name: `E2E Orders ${label}`,
      fulfilment: "pickup",
      payment_method: "bank_transfer",
      subtotal_cents: subtotal,
      total_cents: subtotal + fee,
      ...input,
    })
    .select("id, code, total_cents, payment_method")
    .single();
  if (error) throw error;
  const pay = await db!
    .from("payments")
    .insert({ order_id: data.id, method: data.payment_method!, amount_cents: data.total_cents });
  if (pay.error) throw pay.error;
  for (const to of path) {
    const moved = await db!.rpc("transition_order", {
      p_order_id: data.id,
      p_to_status: to,
      p_actor_type: "staff",
      p_actor_id: managerStaffId,
    });
    if (moved.error) throw moved.error;
  }
  orders[label] = { id: data.id, code: data.code };
  return data;
}

/** The customer's slip, as attach_slip leaves it: a file, a payment to review. */
async function attachSlip(label: Label) {
  const { id } = orders[label];
  const path = `${id}/e2e-slip.png`;
  const up = await db!.storage.from("orders").upload(path, PNG, { contentType: "image/png" });
  if (up.error) throw up.error;
  const file = await db!
    .from("order_files")
    .insert({
      order_id: id,
      path,
      kind: "slip",
      mime: "image/png",
      size: PNG.length,
      original_name: "slip.png",
    })
    .select("id")
    .single();
  if (file.error) throw file.error;
  const pay = await db!
    .from("payments")
    .update({ status: "slip_uploaded", slip_file_id: file.data.id })
    .eq("order_id", id);
  if (pay.error) throw pay.error;
  const moved = await db!.rpc("transition_order", {
    p_order_id: id,
    p_to_status: "payment_review",
    p_actor_type: "customer",
  });
  if (moved.error) throw moved.error;
}

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  staff = await prepareUser(
    db,
    `e2e-orders-staff-${project}@example.test`,
    "Orders Staff",
    "staff",
  );
  manager = await prepareUser(
    db,
    `e2e-orders-manager-${project}@example.test`,
    "Orders Manager",
    "manager",
  );
  const profile = await db
    .from("staff_profiles")
    .select("id")
    .eq("user_id", manager.userId)
    .single();
  if (profile.error) throw profile.error;
  managerStaffId = profile.data.id;
  phone = `+9477${randomInt(1_000_000, 9_999_999)}`;

  await makeOrder("cod", { payment_method: "cod" }, ["confirmed"]);
  await makeOrder("cancel", { payment_method: "cod" }, ["confirmed"]);
  await makeOrder(
    "courier",
    {
      fulfilment: "courier",
      address: { line1: "12 Temple Rd", town: "Kandy" },
      delivery_fee_pending: true,
    },
    [],
  );
  await makeOrder("slipOk", {}, ["awaiting_payment"]);
  await attachSlip("slipOk");
  await makeOrder("slipReject", {}, ["awaiting_payment"]);
  await attachSlip("slipReject");
});

test.afterAll(async () => {
  if (!db || !phone) return;
  // Leave nothing open on the shared dev DB (a manager may cancel at any of these steps).
  const open = await db
    .from("orders")
    .select("id")
    .eq("phone", phone)
    .not("status", "in", "(cancelled,completed,declined,expired)");
  for (const { id } of open.data ?? []) {
    await db.rpc("transition_order", {
      p_order_id: id,
      p_to_status: "cancelled",
      p_actor_type: "staff",
      p_actor_id: managerStaffId,
      p_note: "E2E cleanup",
    });
  }
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

async function signIn(page: Page, account: Account, next: string) {
  await page.goto(next);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(next, { timeout: 15_000 });
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const axe = (page: Page) => new AxeBuilder({ page });

const orderPath = (label: Label) => `/admin/orders/${orders[label].id}`;
/** The status chip in the order header. */
const headerStatus = (page: Page) => page.locator("header [data-status]").first();

test("orders list: search, filter sheet, presets, saved view and the right layout", async ({
  page,
}) => {
  await signIn(page, staff!, `/admin/orders?q=${encodeURIComponent(phone)}`);
  await expect(page.getByText(/Showing 5 of 5 orders/)).toBeVisible();
  await expectNoHorizontalScroll(page);

  if (isMobile()) {
    await expect(page.locator(`[data-order-code="${orders.cod.code}"]`)).toBeVisible();
    await expect(page.getByRole("table")).toBeHidden();
  } else {
    await expect(page.getByRole("row", { name: new RegExp(orders.cod.code) })).toBeVisible();
    // Column chooser: hide Payment, remembered after a reload.
    await page.getByText("Columns", { exact: true }).click();
    await page.getByRole("checkbox", { name: "Payment" }).uncheck();
    await expect(page.getByRole("columnheader", { name: "Payment" })).toBeHidden();
    await page.reload();
    await expect(page.getByRole("columnheader", { name: "Delivery" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Payment" })).toBeHidden();
    await page.evaluate(() => localStorage.removeItem("up-admin-orders-columns"));
  }

  // Filter sheet → URL.
  await page.getByRole("button", { name: "Filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filter orders" });
  await sheet.getByRole("button", { name: "Checking payment" }).click();
  await sheet.getByRole("button", { name: "Show orders" }).click();
  await expect(page).toHaveURL(/status=payment_review/);
  await expect(page.getByText(/Showing 2 of 2 orders/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Filters (1)" })).toBeVisible();

  // Save the view; it survives a reload and can be removed.
  await page.getByRole("button", { name: "Save this view" }).click();
  await page.getByLabel("Name").fill("My slips");
  await page.getByRole("button", { name: "Save view" }).click();
  await page.goto("/admin/orders");
  await page.getByRole("button", { name: "My slips", exact: true }).click();
  await expect(page).toHaveURL(/status=payment_review/);
  await page.getByRole("button", { name: "Remove saved view My slips" }).click();
  await expect(page.getByRole("button", { name: "My slips", exact: true })).toBeHidden();

  // Built-in preset from the dashboard wording.
  await page.getByRole("button", { name: "Slips to review" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\?status=payment_review$/);
  await expect(page.getByRole("button", { name: "Slips to review" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await axe(page).analyze()).violations).toEqual([]);
  }
});

test("order page: next step, message, internal note and timeline", async ({ page }) => {
  await signIn(page, staff!, orderPath("cod"));
  await expect(page.getByRole("heading", { level: 1, name: orders.cod.code })).toBeVisible();
  await expect(headerStatus(page)).toHaveText("Confirmed");
  await expectNoHorizontalScroll(page);
  // Staff cannot change fees (owner/manager only) and see only valid steps.
  await expect(page.getByRole("button", { name: "Change fees" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Ready for pickup" })).toBeHidden();

  // Phones use the pinned bar; desktops the button in the actions card.
  const startPacking = isMobile()
    ? page.locator(".fixed").getByRole("button", { name: "Start packing" })
    : page.locator("[data-primary-action]");
  await startPacking.click();
  await expect(page.getByText(`${orders.cod.code} is now Packing`)).toBeVisible();
  await expect(headerStatus(page)).toHaveText("Packing");
  await expect(page.locator("#order-timeline")).toContainText("by Orders Staff");
  // Staff cannot cancel while packing (manager+).
  await expect(page.getByRole("button", { name: "Cancel order" })).toBeHidden();

  await page.getByLabel("Message to the customer").fill("Your order is ready after 4 pm.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("#order-messages")).toContainText("Your order is ready after 4 pm.");
  await expect(page.locator("#order-messages")).toContainText("Orders Staff · shop");

  await page.getByLabel("Add a note").fill("Customer asked for a gift wrap.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.locator("#order-notes")).toContainText("Customer asked for a gift wrap.");

  await expect
    .poll(
      async () => (await db!.from("order_notes").select("body").eq("order_id", orders.cod.id)).data,
    )
    .toEqual([{ body: "Customer asked for a gift wrap." }]);

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await axe(page).analyze()).violations).toEqual([]);
  }
});

test("cancel needs a reason, which the timeline keeps", async ({ page }) => {
  await signIn(page, staff!, orderPath("cancel"));
  await page.getByRole("button", { name: "Cancel order" }).first().click();
  const dialog = page.getByRole("dialog", { name: `Cancel order ${orders.cancel.code}?` });
  await dialog.getByLabel("Reason").fill("Customer called to cancel");
  await dialog.getByRole("button", { name: "Cancel order" }).click();
  await expect(headerStatus(page)).toHaveText("Cancelled");
  await expect(page.locator("#order-timeline")).toContainText("Customer called to cancel");
  await expect(page.getByText("This order is closed.")).toBeVisible();
});

test("courier fee: staff enter it and the order waits for payment", async ({ page }) => {
  await signIn(page, staff!, orderPath("courier"));
  await expect(page.locator("#order-summary")).toContainText("To be confirmed");
  await page.getByRole("button", { name: "Enter courier fee" }).click();
  const dialog = page.getByRole("dialog", { name: `Courier fee for ${orders.courier.code}` });
  await dialog.getByLabel("Courier fee (Rs.)").fill("abc");
  await dialog.getByRole("button", { name: "Save fees" }).click();
  await expect(dialog.getByText("Enter an amount in rupees")).toBeVisible();
  await dialog.getByLabel("Courier fee (Rs.)").fill("450");
  await dialog.getByRole("button", { name: "Save fees" }).click();
  await expect(headerStatus(page)).toHaveText("Awaiting payment");
  await expect(page.locator("#order-summary")).toContainText("Rs. 1,650.00");
  await expect(page.getByRole("button", { name: "Enter courier fee" })).toBeHidden();
});

test("manager changes a fee with a reason (audited)", async ({ page }) => {
  await signIn(page, manager!, orderPath("courier"));
  await page.getByRole("button", { name: "Change fees" }).click();
  const dialog = page.getByRole("dialog", { name: `Change fees on ${orders.courier.code}` });
  await dialog.getByLabel("Delivery fee (Rs.)").fill("350");
  await dialog.getByRole("button", { name: "Save fees" }).click();
  await expect(dialog.getByText("Enter a reason.")).toBeVisible();
  await dialog.getByLabel("Reason").fill("Lighter parcel");
  await dialog.getByRole("button", { name: "Save fees" }).click();
  await expect(page.locator("#order-summary")).toContainText("Rs. 1,550.00");
  await expect(page.locator("#order-summary")).toContainText("Fee note: Lighter parcel");
  const audit = await db!
    .from("audit_log")
    .select("action")
    .eq("row_id", orders.courier.id)
    .eq("action", "order.fees");
  expect(audit.data).toHaveLength(1);
});

test("slip review: view, confirm one and reject another with a reason", async ({ page }) => {
  await signIn(page, staff!, orderPath("slipOk"));
  await expect(page.getByText("Review the payment slip below.")).toBeVisible();
  const slip = page.getByRole("link", { name: "View slip" });
  await expect(slip).toHaveAttribute("href", /\/storage\/v1\/object\/sign\/orders\//);
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await page
    .getByRole("dialog", { name: `Confirm payment for ${orders.slipOk.code}?` })
    .getByRole("button", { name: "Confirm payment" })
    .click();
  await expect(headerStatus(page)).toHaveText("Payment confirmed");
  await expect(page.locator("#order-payment")).toContainText("Reviewed by Orders Staff");

  await page.goto(orderPath("slipReject"));
  await page.getByRole("button", { name: "Reject slip" }).click();
  const dialog = page.getByRole("dialog", {
    name: `Reject the slip for ${orders.slipReject.code}?`,
  });
  await dialog.getByLabel("Reason").fill("Amount does not match");
  await dialog.getByRole("button", { name: "Reject slip" }).click();
  await expect(headerStatus(page)).toHaveText("Awaiting payment");
  await expect(page.locator("#order-payment")).toContainText("Reason: Amount does not match");
});

test("print view: packing slip and courier label with a QR code", async ({ page }) => {
  await signIn(page, staff!, `${orderPath("courier")}/print`);
  await expect(
    page.getByRole("heading", { name: `Packing slip · ${orders.courier.code}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: `QR code that opens ${orders.courier.code} in the admin panel` }),
  ).toBeVisible();
  await expect(page.getByText("12 Temple Rd")).toBeVisible();
  await expectNoHorizontalScroll(page);
  // The admin chrome is not printed.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
});

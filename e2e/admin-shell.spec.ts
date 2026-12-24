import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import type { Database } from "../src/types/database";
import { openAccountPanel, prepareUser } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S9.2: responsive admin shell, PWA manifest, dashboard and quick switches, plus the 3-layer
// gate on admin paths. Own accounts (not the S9.1 ones) so the two specs can run in parallel.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
let staff: Account | null = null;
let manager: Account | null = null;

test.beforeAll(async () => {
  if (!db) return;
  const project = test.info().project.name;
  staff = await prepareUser(db, `e2e-shell-staff-${project}@example.test`, "Shell Staff", "staff");
  manager = await prepareUser(
    db,
    `e2e-shell-manager-${project}@example.test`,
    "Shell Manager",
    "manager",
  );
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

async function signIn(page: Page, account: Account, next = "/admin") {
  await page.goto(next);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  // Sign-in makes several calls to the hosted dev project; allow for latency under parallel load.
  await expect(page).toHaveURL(next, { timeout: 15_000 });
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const isMobile = () => test.info().project.name === "mobile";

test("layer 1: signed-out visitors on any admin path go to sign in", async ({ page }) => {
  for (const path of ["/admin", "/admin/orders?status=ready", "/admin/no-such-page"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/admin/login?next=${encodeURIComponent(path)}`);
  }
});

test("the admin PWA manifest is public and linked from admin pages", async ({ page, request }) => {
  const res = await request.get("/admin.webmanifest");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/manifest+json");
  const manifest = await res.json();
  expect(manifest).toMatchObject({ start_url: "/admin", scope: "/admin", display: "standalone" });
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(icon.src)).status(), icon.src).toBe(200);
  }
  await page.goto("/admin/login");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/admin.webmanifest");
  // The shop keeps its own manifest.
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
});

test("staff: responsive shell, view-only switches, no revenue", async ({ page }) => {
  await signIn(page, staff!);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Hello, Shell Staff")).toBeVisible();
  for (const counter of ["New orders", "Quotes to price", "Slips to review", "Ready for pickup"]) {
    await expect(page.getByRole("link", { name: new RegExp(counter) })).toBeVisible();
  }
  await expect(page.getByText("Only a manager or the owner can change these.")).toBeVisible();
  for (const name of ["Emergency closed", "Free delivery", "COD handling charge"]) {
    await expect(page.getByRole("switch", { name })).toBeDisabled();
  }
  await expect(page.getByRole("heading", { name: "Revenue" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Low stock" })).toBeVisible();
  await expectNoHorizontalScroll(page);

  if (isMobile()) {
    const tabs = page.getByRole("navigation", { name: "Admin tabs" });
    await expect(tabs.getByRole("link")).toHaveText(["Dashboard", "Orders", "Quotes"]);
    await expect(tabs.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("navigation", { name: "Admin sections" })).toBeHidden();
    const sheet = await openAccountPanel(page);
    await expect(sheet).toBeVisible();
    // Full screen, with only the modules a staff member may use.
    const box = await sheet.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(800);
    for (const name of ["Payments", "Customers", "Products", "Settings"]) {
      await expect(sheet.getByRole("link", { name })).toBeVisible();
    }
    for (const name of ["Offers", "Staff", "Reports", "Audit log"]) {
      await expect(sheet.getByRole("link", { name })).toHaveCount(0);
    }
    await expect(sheet.getByRole("searchbox", { name: "Search orders" })).toBeVisible();
    await sheet.getByRole("link", { name: "Payments" }).click();
    await expect(page).toHaveURL("/admin/payments");
    await expect(sheet).toBeHidden();
  } else {
    const sidebar = page.getByRole("navigation", { name: "Admin sections" });
    await expect(sidebar).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Admin tabs" })).toBeHidden();
    await expect(sidebar.getByRole("link", { name: "Offers" })).toHaveCount(0);

    // Shortcuts: `/` focuses search; `g o` opens orders.
    await page.locator("body").press("/");
    await expect(page.getByRole("searchbox", { name: "Search orders" })).toBeFocused();
    await page.keyboard.type("UP-1");
    await expect(page.getByRole("searchbox", { name: "Search orders" })).toHaveValue("UP-1");
    // Typing in the field must not trigger shortcuts; leave it, then use them.
    await page.keyboard.press("g");
    await page.keyboard.press("o");
    await expect(page).toHaveURL("/admin");
    await page.getByRole("searchbox", { name: "Search orders" }).evaluate((el) => {
      (el as HTMLInputElement).blur();
    });
    await page.keyboard.press("g");
    await page.keyboard.press("o");
    await expect(page).toHaveURL("/admin/orders");

    // Collapse to icons; the choice survives a reload.
    await sidebar.getByRole("link", { name: "Orders" }).waitFor();
    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect(page.getByRole("button", { name: "Expand menu" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Expand menu" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Orders" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByRole("button", { name: "Expand menu" }).click();
  }

  // Modules not built yet (and pages a role may not open) show the admin 404 in the shell.
  // (Orders, quotes and payments exist since S10.2/S10.3, customers since S11.2; reports is S11.3.)
  await page.goto("/admin/reports");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the dashboard" })).toBeVisible();
});

test("layout at 768 px: icon sidebar, no tab bar, no sideways scroll", async ({ page }) => {
  test.skip(isMobile(), "one tablet check is enough");
  await page.setViewportSize({ width: 768, height: 1024 });
  await signIn(page, staff!);
  const sidebar = page.getByRole("navigation", { name: "Admin sections" });
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Admin tabs" })).toBeHidden();
  const width = (await page.locator("aside").boundingBox())?.width ?? 0;
  expect(width).toBeLessThan(100);
  await expect(sidebar.getByRole("link", { name: "Orders" })).toHaveAttribute("title", "Orders");
  await expectNoHorizontalScroll(page);
});

test("the dashboard is accessible in light and dark", async ({ page }) => {
  await signIn(page, staff!);
  await expect(page.getByRole("heading", { name: "Needs action" })).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("an offline banner shows when the connection drops", async ({ page, context }) => {
  await signIn(page, staff!);
  // Let the page finish streaming first: dropping the connection mid-load fails the load itself.
  await expect(page.getByRole("heading", { name: "Low stock" })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText("You are offline.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("You are offline.")).toBeHidden();
});

test("layer 3: a staff session cannot change shop settings (RLS)", async () => {
  const client = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await client.auth.signInWithPassword({
    email: staff!.email,
    password: staff!.password,
  });
  expect(error).toBeNull();
  const { data } = await client
    .from("shop_settings")
    .update({ cod_fee_enabled: true })
    .eq("singleton", true)
    .select("id");
  expect(data ?? []).toEqual([]);
  await client.auth.signOut();
});

test("layer 2: a deactivated staff member is signed out of the panel", async ({ page }) => {
  await signIn(page, staff!);
  const { error } = await db!
    .from("staff_profiles")
    .update({ is_active: false })
    .eq("user_id", staff!.userId);
  expect(error).toBeNull();
  try {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  } finally {
    await db!.from("staff_profiles").update({ is_active: true }).eq("user_id", staff!.userId);
  }
});

test("manager: sees revenue and flips a quick switch", async ({ page }) => {
  await signIn(page, manager!);
  await expect(page.getByRole("heading", { name: "Revenue" })).toBeVisible();
  await expect(page.getByText("This week (from Monday)")).toBeVisible();
  const sidebarOrSheet = isMobile()
    ? await openAccountPanel(page)
    : page.getByRole("navigation", { name: "Admin sections" });
  await expect(sidebarOrSheet.getByRole("link", { name: "Offers" })).toBeVisible();
  await expect(sidebarOrSheet.getByRole("link", { name: "Staff" })).toHaveCount(0);
  if (isMobile()) await page.keyboard.press("Escape");

  // Changing shared settings on the dev DB: one project only, restored right away.
  test.skip(isMobile(), "the switch is exercised once, on desktop");
  const before = await db!.from("shop_settings").select("cod_fee_enabled").single();
  if (before.error) throw before.error;
  const initial = before.data.cod_fee_enabled;
  const toggle = page.getByRole("switch", { name: "COD handling charge" });
  try {
    await expect(toggle).toHaveAttribute("aria-checked", String(initial));
    await toggle.click();
    await expect(
      page.getByText(`COD handling charge is now ${initial ? "off" : "on"}.`),
    ).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-checked", String(!initial));
    const after = await db!.from("shop_settings").select("cod_fee_enabled").single();
    expect(after.data?.cod_fee_enabled).toBe(!initial);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", String(initial));
  } finally {
    await db!.from("shop_settings").update({ cod_fee_enabled: initial }).eq("singleton", true);
  }
});

import { randomInt } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import type { Database } from "../src/types/database";
import {
  e2eAccounts,
  nextTotpWindow,
  openAccountPanel,
  prepareUser,
  seedOwner,
  totp,
} from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S9.1: staff sign-in, owner 2FA, the 3-layer gate and the login rate limit, against the
// hosted dev project. Accounts are per Playwright project; tests share them, so run in order.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });

const INVALID = "Email or password is incorrect, or this account has no staff access.";
let accounts: {
  owner: { email: string; password: string; userId: string; output: string };
  staff: { email: string; password: string; userId: string };
  outsider: { email: string; password: string; userId: string };
} | null = null;

test.use(uniqueClientAddress);

test.beforeAll(async () => {
  if (!db) return;
  const names = e2eAccounts(test.info().project.name);
  accounts = {
    owner: await seedOwner(db, names.owner.email, names.owner.name),
    staff: await prepareUser(db, names.staff.email, names.staff.name, "staff"),
    outsider: await prepareUser(db, names.outsider.email, names.outsider.name, null),
  };
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys in .env.local");
});

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** The shell shows who is signed in (account menu, or the More sheet on phones). */
async function expectSignedInAs(page: Page, name: string, role: string) {
  const panel = await openAccountPanel(page);
  await expect(panel.getByText(`Signed in as ${name}`)).toBeVisible();
  await expect(panel.getByText(`Role: ${role}`)).toBeVisible();
  await page.keyboard.press("Escape");
}

/** Audit entries for this staff member since `since`. */
async function auditActions(userId: string, since: string) {
  const profile = await db!.from("staff_profiles").select("id").eq("user_id", userId).single();
  if (profile.error) throw profile.error;
  const { data, error } = await db!
    .from("audit_log")
    .select("action")
    .eq("actor", profile.data.id)
    .gte("created_at", since);
  if (error) throw error;
  return data.map((e) => e.action);
}

test("seed:admin creates an active owner", async () => {
  expect(accounts!.owner.output).toContain(`${accounts!.owner.email} is an active owner`);
  expect(accounts!.owner.output).not.toContain(accounts!.owner.password);
  const { data } = await db!
    .from("staff_profiles")
    .select("role, is_active")
    .eq("user_id", accounts!.owner.userId)
    .single();
  expect(data).toEqual({ role: "owner", is_active: true });
});

test("signed out: /admin goes to the sign-in page, which is accessible", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/login?next=%2Fadmin");
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign in" })).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();
});

test("wrong password, unknown email and a non-staff account get one message", async ({ page }) => {
  await page.goto("/admin/login");
  await signIn(page, accounts!.staff.email, "not-the-password");
  await expect(page.getByRole("alert").filter({ hasText: INVALID })).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveValue("");

  await signIn(page, `nobody-${randomInt(1e9)}@example.test`, "whatever-password");
  await expect(page.getByRole("alert").filter({ hasText: INVALID })).toBeVisible();

  // Layer 2: a real Supabase account without a staff profile gets no session.
  await signIn(page, accounts!.outsider.email, accounts!.outsider.password);
  await expect(page.getByRole("alert").filter({ hasText: INVALID })).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("layer 3: a non-staff session reads nothing from staff tables (RLS)", async () => {
  const anon = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await anon.auth.signInWithPassword({
    email: accounts!.outsider.email,
    password: accounts!.outsider.password,
  });
  expect(error).toBeNull();
  for (const table of ["orders", "staff_profiles", "customers", "audit_log"] as const) {
    const { data } = await anon.from(table).select("id").limit(1);
    expect(data ?? [], `${table} readable`).toEqual([]);
  }
  const bank = await anon.from("bank_details").select("id");
  expect(bank.data ?? []).toEqual([]);
  await anon.auth.signOut();
});

test("staff sign in, land on the page they asked for, stay signed in and sign out", async ({
  page,
}) => {
  const since = new Date().toISOString();
  await page.goto("/admin");
  await signIn(page, accounts!.staff.email.toUpperCase(), accounts!.staff.password);
  await expect(page).toHaveURL("/admin");
  await expectSignedInAs(page, "E2E Counter", "Staff");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

  const res = await page.reload();
  expect(res?.headers()["cache-control"]).toBe("no-store");
  expect(res?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await expectSignedInAs(page, "E2E Counter", "Staff");

  // Already signed in: the sign-in page sends staff on.
  await page.goto("/admin/login");
  await expect(page).toHaveURL("/admin");
  expect(await auditActions(accounts!.staff.userId, since)).toContain("auth.sign_in");

  await (await openAccountPanel(page)).getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/admin/login");
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/login?next=%2Fadmin");
});

test("an owner sets up two-step sign-in, then needs a code every time", async ({ page }) => {
  test.setTimeout(120_000);
  const since = new Date().toISOString();
  await page.goto("/admin/login");
  await signIn(page, accounts!.owner.email, accounts!.owner.password);
  await expect(page).toHaveURL("/admin/login/setup");
  await expect(page.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
  // Not in yet: the panel sends the owner back to finish 2FA.
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/login/setup");

  await page.getByRole("button", { name: "Show QR code" }).click();
  await expect(page.getByRole("img", { name: "QR code for the authenticator app" })).toBeVisible();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByLabel("6-digit code").fill(totp(secret) === "123456" ? "654321" : "123456");
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page.getByText("That code did not work.", { exact: false })).toBeVisible();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page).toHaveURL("/admin");
  await expectSignedInAs(page, "E2E Owner", "Owner");
  expect(await auditActions(accounts!.owner.userId, since)).toEqual(
    expect.arrayContaining(["auth.totp_enrolled", "auth.sign_in"]),
  );

  await (await openAccountPanel(page)).getByRole("button", { name: "Sign out" }).click();
  await nextTotpWindow(); // a new code, not a replay of the setup code
  await page.goto("/admin");
  await signIn(page, accounts!.owner.email, accounts!.owner.password);
  await expect(page.getByRole("heading", { name: "Two-step sign-in" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Two-step sign-in" })).toBeVisible();

  await page.getByLabel("6-digit code").fill("12");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.locator("#admin-totp-error")).toHaveText(
    "Enter the 6-digit code from your authenticator app.",
  );
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL("/admin");
  await expectSignedInAs(page, "E2E Owner", "Owner");
});

test("sign-in attempts are rate limited per email", async ({ page }) => {
  const email = `limited-${randomInt(1e9)}@example.test`;
  await page.goto("/admin/login");
  for (let i = 0; i < 5; i++) {
    await signIn(page, email, `wrong-${i}-password`);
    await expect(page.getByRole("alert").filter({ hasText: INVALID })).toBeVisible();
  }
  await signIn(page, email, "wrong-5-password");
  await expect(
    page.getByRole("alert").filter({ hasText: "Too many attempts. Please wait a few minutes" }),
  ).toBeVisible();
});

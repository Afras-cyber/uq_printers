import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openAccountPanel, prepareUser, totp } from "./support/admin";
import { uniqueClientAddress } from "./support/client-address";
import { createServiceClient } from "./support/db";

// S11.3 staff and audit log. The invited account never signs in, so it can be deleted again; the
// password link is tested on a fixed account, because audit entries keep an account for good.
const db = createServiceClient();
test.describe.configure({ mode: "serial" });
test.use(uniqueClientAddress);

type Account = { email: string; password: string; userId: string };
const accounts: Partial<Record<"owner" | "manager" | "member", Account>> = {};
const project = () => test.info().project.name;
const memberName = () => `Linked member ${project()}`;
const inviteEmail = () => `e2e-invite-${project()}@example.test`;

async function deleteInvited() {
  const { data, error } = await db!
    .from("staff_profiles")
    .select("user_id")
    .like("name", `Invited ${project()}%`);
  if (error) throw error;
  for (const row of data) await db!.auth.admin.deleteUser(row.user_id);
}

test.beforeAll(async () => {
  if (!db) return;
  const p = project();
  accounts.owner = await prepareUser(
    db,
    `e2e-team-owner-${p}@example.test`,
    `Team owner ${p}`,
    "owner",
  );
  accounts.manager = await prepareUser(
    db,
    `e2e-team-manager-${p}@example.test`,
    `Team manager ${p}`,
    "manager",
  );
  accounts.member = await prepareUser(
    db,
    `e2e-team-member-${p}@example.test`,
    memberName(),
    "staff",
  );
  await deleteInvited();
});

test.afterAll(async () => {
  if (db) await deleteInvited();
});

test.beforeEach(() => {
  test.skip(!db, "needs Supabase keys");
});

async function signIn(page: Page, email: string, password: string, next = "/admin") {
  await page.goto(next);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function setUpTotp(page: Page) {
  await page.getByRole("button", { name: "Show QR code" }).click({ timeout: 15_000 });
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page).toHaveURL("/admin", { timeout: 15_000 });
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

test("owner invites, edits, sends a password link and deactivates", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signIn(page, accounts.owner!.email, accounts.owner!.password);
  await setUpTotp(page);
  await page.goto("/admin/staff");
  const card = (name: string) => page.getByRole("listitem").filter({ hasText: name });
  await expect(card(accounts.owner!.email)).toContainText("You", { timeout: 15_000 });
  await expect(card(accounts.owner!.email).getByRole("button")).toHaveCount(0);

  // Invite: validation, the link, and the same email refused.
  const invited = `Invited ${project()}`;
  await page.getByRole("button", { name: "Invite staff" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite staff" });
  await dialog.getByRole("button", { name: "Create invite" }).click();
  await expect(dialog.getByText("Enter a valid email address.")).toBeVisible();
  await dialog.getByLabel("Name").fill(invited);
  await dialog.getByLabel("Email").fill(inviteEmail());
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Create invite" }).click();
  const link = page.getByTestId("password-link");
  await expect(link).toContainText("/admin/login/invite#");
  await expectAccessible(page);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();
  await expect(card(invited)).toContainText("Has not signed in yet");
  await page.getByRole("button", { name: "Invite staff" }).click();
  await dialog.getByLabel("Name").fill(`${invited} again`);
  await dialog.getByLabel("Email").fill(inviteEmail());
  await dialog.getByRole("button", { name: "Create invite" }).click();
  await expect(dialog.getByText("An account with this email already exists.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).last().click();

  // Role change.
  await card(invited)
    .getByRole("button", { name: `Edit: ${invited}` })
    .click();
  const edit = page.getByRole("dialog", { name: `Edit ${invited}` });
  await edit.getByLabel("Role").selectOption("manager");
  await edit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card(invited)).toContainText("Manager");

  // Password link: the member picks a password, the old one and the used link stop working.
  await page.reload();
  page.once("dialog", (d) => d.accept());
  await card(memberName())
    .getByRole("button", { name: /^New password link/ })
    .click();
  const url = (await link.textContent())!;
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();

  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": `10.77.${Date.now() % 250}.${project().length}` },
    viewport: page.viewportSize(),
  });
  const member = await context.newPage();
  await member.goto(url);
  await member.getByLabel("New password").fill("short");
  await member.getByRole("button", { name: "Save password" }).click();
  await expect(member.getByText("Use at least 12 characters.")).toBeVisible();
  await expect(member.getByText("The two passwords are different.")).toBeVisible();
  await expectAccessible(member);
  const password = randomBytes(18).toString("base64url");
  await member.getByLabel("New password").fill(password);
  await member.getByLabel("Repeat the password").fill(password);
  await member.getByRole("button", { name: "Save password" }).click();
  await expect(member.getByText("Your password is saved.")).toBeVisible();

  // Setting the password does not sign anyone in, and the link is used up.
  await member.goto("/admin");
  await expect(member).toHaveURL(/\/admin\/login/);
  await member.goto(url);
  await member.getByLabel("New password").fill(password);
  await member.getByLabel("Repeat the password").fill(password);
  await member.getByRole("button", { name: "Save password" }).click();
  await expect(member.getByText("This link has expired or was already used.")).toBeVisible();
  await signIn(member, accounts.member!.email, accounts.member!.password);
  await expect(member.getByText("Email or password is incorrect")).toBeVisible();
  await signIn(member, accounts.member!.email, password);
  await expect(member).toHaveURL("/admin", { timeout: 15_000 });

  // Staff may add two-step sign-in; staff pages stay closed to them.
  await (
    await openAccountPanel(member)
  )
    .getByRole("link", { name: "Set up two-step sign-in" })
    .click();
  await expect(member.getByRole("heading", { name: "Set up two-step sign-in" })).toBeVisible();
  await setUpTotp(member);
  for (const path of ["/admin/staff", "/admin/audit"]) {
    await member.goto(path);
    await expect(member.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }

  // Lost phone: the owner removes the authenticator.
  page.once("dialog", (d) => d.accept());
  await card(memberName())
    .getByRole("button", { name: /^Reset two-step/ })
    .click();
  await expect(page.getByText("Two-step sign-in reset.")).toBeVisible();

  // Deactivated: the open session stops working at once.
  page.once("dialog", (d) => d.accept());
  await card(memberName())
    .getByRole("button", { name: /^Deactivate/ })
    .click();
  await expect(card(memberName())).toContainText("Deactivated");
  await member.goto("/admin");
  await expect(member).toHaveURL(/\/admin\/login/);
  await context.close();

  // The log names the owner and what they did.
  const profile = await db!
    .from("staff_profiles")
    .select("id")
    .eq("user_id", accounts.owner!.userId)
    .single();
  await page.goto(`/admin/audit?actor=${profile.data!.id}&area=staff`);
  const entries = page.getByRole("main").getByRole("listitem");
  await expect(entries.first()).toContainText("Changed: staff member", { timeout: 15_000 });
  await entries
    .first()
    .getByText(/detail/)
    .click();
  await expect(entries.first()).toContainText("is active");
  await expect(entries.filter({ hasText: "Made a password link" }).first()).toBeVisible();
  await expect(entries.filter({ hasText: "Reset two-step sign-in" }).first()).toBeVisible();
  await expectAccessible(page);
});

test("manager reads and filters the audit log but cannot manage staff", async ({ page }) => {
  await signIn(page, accounts.manager!.email, accounts.manager!.password, "/admin/audit");
  await expect(page.getByRole("heading", { level: 1, name: "Audit log" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByLabel("Who").selectOption({ label: `Team manager ${project()}` });
  await page.getByLabel("What").selectOption("staff");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/area=staff/);
  await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Signed in");
  await page.goto("/admin/audit?from=2001-01-01&to=2001-01-02");
  await expect(page.getByText("No entries match these filters.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page.getByRole("main").getByRole("listitem").first()).toBeVisible();

  await page.goto("/admin/staff");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

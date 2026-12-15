import { execFileSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";

type Db = SupabaseClient<Database>;
type Role = Database["public"]["Enums"]["staff_role"];

/**
 * Fixed e2e accounts on the dev project, one set per Playwright project (mobile/desktop run in
 * parallel), reused across runs: a staff member who signed in has audit entries (append-only),
 * so the account cannot be deleted. Each run gives them a new random password and removes the
 * owner's 2FA so setup can be tested again.
 */
export function e2eAccounts(project: string) {
  return {
    owner: { email: `e2e-owner-${project}@example.test`, name: "E2E Owner" },
    staff: { email: `e2e-counter-${project}@example.test`, name: "E2E Counter" },
    outsider: { email: `e2e-outsider-${project}@example.test`, name: "E2E Outsider" },
  };
}

async function findUser(db: Db, email: string) {
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((u) => u.email === email);
    if (user || data.users.length < 200) return user ?? null;
  }
}

/** Removes every MFA factor of a user (service role). */
async function clearFactors(db: Db, userId: string) {
  const { data, error } = await db.auth.admin.mfa.listFactors({ userId });
  if (error) throw error;
  for (const factor of data.factors) {
    const removed = await db.auth.admin.mfa.deleteFactor({ id: factor.id, userId });
    if (removed.error) throw removed.error;
  }
}

/** The owner, created or re-activated through the real `pnpm seed:admin` script. */
export async function seedOwner(db: Db, email: string, name: string) {
  const password = randomBytes(18).toString("base64url");
  const output = execFileSync(
    process.execPath,
    ["scripts/seed-admin.ts", "--email", email, "--name", name, "--reset-password"],
    { env: { ...process.env, SEED_ADMIN_PASSWORD: password }, encoding: "utf8" },
  );
  const user = await findUser(db, email);
  if (!user) throw new Error(`seed:admin did not create ${email}: ${output}`);
  await clearFactors(db, user.id);
  await clearLoginFailures(db, email, user.id);
  return { email, password, userId: user.id, output };
}

/**
 * Clears failed sign-in and 2FA counts (`admin_login_fail` by email, `admin_totp_fail` by user,
 * S9.1), so earlier runs' wrong-password/code checks never lock the e2e accounts. Same key
 * maths as `rateLimitKey`.
 */
export async function clearLoginFailures(db: Db, email: string, userId: string) {
  const secret = process.env.ORDER_COOKIE_SECRET;
  if (!secret) throw new Error("ORDER_COOKIE_SECRET missing");
  const key = (scope: string, value: string) =>
    `${scope}:${createHmac("sha256", secret).update(`${scope}:${value}`).digest("base64url").slice(0, 22)}`;
  const { error } = await db
    .from("rate_limits")
    .delete()
    .in("key", [key("admin_login_fail", email), key("admin_totp_fail", userId)]);
  if (error) throw error;
}

/** A user with a fresh password and the given staff role (null = no staff profile). */
export async function prepareUser(db: Db, email: string, name: string, role: Role | null) {
  const password = randomBytes(18).toString("base64url");
  let user = await findUser(db, email);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
  } else {
    const { error } = await db.auth.admin.updateUserById(user.id, { password });
    if (error) throw error;
  }
  await clearFactors(db, user.id);
  await clearLoginFailures(db, email, user.id);
  if (role) {
    const { error } = await db
      .from("staff_profiles")
      .upsert({ user_id: user.id, name, role, is_active: true }, { onConflict: "user_id" });
    if (error) throw error;
  } else {
    const { error } = await db
      .from("staff_profiles")
      .update({ is_active: false })
      .eq("user_id", user.id);
    if (error) throw error;
  }
  return { email, password, userId: user.id };
}

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of input.replace(/=+$/, "").toUpperCase()) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error("bad base32");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((b) => parseInt(b, 2)));
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30 s), what an authenticator app shows. */
export function totp(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const hmac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

/** Waits until the next 30 s TOTP window, so a fresh code is not a replay of the last one. */
export async function nextTotpWindow() {
  const left = 30_000 - (Date.now() % 30_000);
  await new Promise((resolve) => setTimeout(resolve, left + 500));
}

/**
 * Opens the account panel of the admin shell (S9.2): the "More" sheet on phones, the account
 * menu from 768 px. It shows "Signed in as …", the role, the theme switch and Sign out.
 */
export async function openAccountPanel(page: import("@playwright/test").Page) {
  const more = page.getByRole("navigation", { name: "Admin tabs" }).getByRole("button", {
    name: "More",
  });
  const account = page.getByRole("button", { name: "Account menu" });
  // Wait for the shell to stream in before choosing which control this viewport has.
  await more.or(account).first().waitFor();
  if (await more.isVisible()) {
    await more.click();
    return page.getByRole("dialog", { name: "All sections" });
  }
  await account.click();
  return page.locator("#admin-account-menu");
}

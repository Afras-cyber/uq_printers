// S9.1 `pnpm seed:admin`: creates (or re-activates) the first `owner` account.
//
//   pnpm seed:admin --email owner@example.com --name "Shop Owner"
//
// The password comes from SEED_ADMIN_PASSWORD (at least 12 characters); without it a strong
// one is generated and printed once. An existing user keeps their password unless
// --reset-password is given. The owner sets up two-step sign-in at the first login.
// Uses the service-role key from .env.local; run it only against a database you own.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

const MIN_PASSWORD = 12;

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string", default: "Owner" },
    "reset-password": { type: "boolean", default: false },
  },
});

function fail(message: string): never {
  console.error(`seed:admin: ${message}`);
  process.exit(1);
}

const email = values.email?.trim().toLowerCase();
const name = values.name?.trim() || "Owner";
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("pass --email you@example.com");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");

const given = process.env.SEED_ADMIN_PASSWORD;
if (given !== undefined && given.length < MIN_PASSWORD) {
  fail(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD} characters`);
}
const password = given ?? randomBytes(18).toString("base64url");

const db = createClient<Database>(url, key, { auth: { persistSession: false } });

async function findUser(address: string) {
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === address);
    if (user || data.users.length < 200) return user ?? null;
  }
}

let user = await findUser(email);
let setPassword = false;
if (!user) {
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  user = data.user;
  setPassword = true;
} else if (values["reset-password"]) {
  const { error } = await db.auth.admin.updateUserById(user.id, { password });
  if (error) throw error;
  setPassword = true;
}

const { data: profile, error } = await db
  .from("staff_profiles")
  .upsert({ user_id: user.id, name, role: "owner", is_active: true }, { onConflict: "user_id" })
  .select("id")
  .single();
if (error) throw error;

const { error: auditError } = await db.rpc("write_audit", {
  p_actor: profile.id,
  p_action: "staff.seed_owner",
  p_table: "staff_profiles",
  p_row_id: profile.id,
  p_diff: { email, password_set: setPassword },
});
if (auditError) throw auditError;

console.log(`seed:admin: ${email} is an active owner (staff id ${profile.id}).`);
if (setPassword && given === undefined) {
  console.log(`seed:admin: generated password (shown once): ${password}`);
} else if (!setPassword) {
  console.log("seed:admin: existing password kept (use --reset-password to change it).");
}

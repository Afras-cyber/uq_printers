"use server";

import { recordAudit } from "@/features/admin/auth/audit";
import { getActionStaff } from "@/features/admin/auth/session";
import { createAction, fail, ok } from "@/lib/action";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { editStaffSchema, inviteSchema, staffActiveSchema, staffIdSchema } from "./schemas";

// Owner only (§11.3). Profile rows are written with the owner's session, so RLS checks the role
// again and the S9.1 trigger audits them. Auth accounts need the service role; those calls are
// audited here. Owners cannot act on themselves, so an active owner always remains.
type Done = { done: true };
export type PasswordLink = { name: string; token: string };

/** A one-time token for /admin/login/invite. A new one replaces the last. */
async function createToken(email: string): Promise<string> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: "recovery",
    email,
  });
  if (error) throw error;
  return data.properties.hashed_token;
}

/** The target's profile, or null when it does not exist. */
async function findProfile(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .select("id, user_id, name, is_active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const runInvite = createAction(inviteSchema, async ({ name, email, role }) => {
  if (!(await getActionStaff("owner"))) return fail("forbidden");
  const auth = createAdminClient().auth.admin;
  // No password yet, so nobody can sign in before the link is used.
  const created = await auth.createUser({ email, email_confirm: true });
  if (created.error?.code === "email_exists") return fail("conflict", { email: ["emailTaken"] });
  if (created.error) throw created.error;

  const userId = created.data.user.id;
  const supabase = await createClient();
  const { error } = await supabase.from("staff_profiles").insert({ user_id: userId, name, role });
  if (error) {
    await auth.deleteUser(userId); // leave no account without a profile
    throw error;
  }
  return ok<PasswordLink>({ name, token: await createToken(email) });
});

export async function inviteStaff(input: unknown) {
  return runInvite(input);
}

const runEdit = createAction(editStaffSchema, async ({ id, name, role }) => {
  const owner = await getActionStaff("owner");
  if (!owner || owner.id === id) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .update({ name, role })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length ? ok<Done>({ done: true }) : fail("not_found");
});

export async function editStaff(input: unknown) {
  return runEdit(input);
}

// Access ends at once: the session check and every RLS policy read is_active.
const runSetActive = createAction(staffActiveSchema, async ({ id, active }) => {
  const owner = await getActionStaff("owner");
  if (!owner || owner.id === id) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .update({ is_active: active })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length ? ok<Done>({ done: true }) : fail("not_found");
});

export async function setStaffActive(input: unknown) {
  return runSetActive(input);
}

const runPasswordLink = createAction(staffIdSchema, async ({ id }) => {
  const owner = await getActionStaff("owner");
  if (!owner || owner.id === id) return fail("forbidden");
  const profile = await findProfile(id);
  if (!profile?.is_active) return fail("not_found");
  const { data, error } = await createAdminClient().auth.admin.getUserById(profile.user_id);
  if (error) throw error;
  if (!data.user.email) return fail("not_found");
  const token = await createToken(data.user.email);
  await recordAudit(owner, { action: "staff.password_link", table: "staff_profiles", rowId: id });
  return ok<PasswordLink>({ name: profile.name, token });
});

/** A new link for someone who lost their invite or forgot their password. */
export async function createPasswordLink(input: unknown) {
  return runPasswordLink(input);
}

const runResetTotp = createAction(staffIdSchema, async ({ id }) => {
  const owner = await getActionStaff("owner");
  if (!owner || owner.id === id) return fail("forbidden");
  const profile = await findProfile(id);
  if (!profile) return fail("not_found");
  const { mfa } = createAdminClient().auth.admin;
  const factors = await mfa.listFactors({ userId: profile.user_id });
  if (factors.error) throw factors.error;
  if (factors.data.factors.length === 0) return fail("conflict", { form: ["noTotp"] });
  for (const factor of factors.data.factors) {
    const removed = await mfa.deleteFactor({ id: factor.id, userId: profile.user_id });
    if (removed.error) throw removed.error;
  }
  await recordAudit(owner, { action: "staff.totp_reset", table: "staff_profiles", rowId: id });
  return ok<Done>({ done: true });
});

/** For a lost phone: removes the authenticator; an owner must set up a new one at sign-in. */
export async function resetStaffTotp(input: unknown) {
  return runResetTotp(input);
}

"use server";

import { createClient } from "@supabase/supabase-js";
import { createAction, fail, ok } from "@/lib/action";
import { rateLimitByIp } from "@/lib/action-guards";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordAudit } from "./audit";
import { setPasswordSchema } from "./schemas";

const linkInvalid = () => fail("validation", { form: ["admin.auth.invite.linkInvalid"] });

const runSetPassword = createAction(
  setPasswordSchema,
  async ({ token, password }) => {
    // Its own client: the token's session stays in memory and never becomes a cookie, so the
    // person still signs in normally, two-step code included.
    const link = createClient(
      publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    );
    const verified = await link.auth.verifyOtp({ type: "recovery", token_hash: token });
    if (verified.error || !verified.data.user) return linkInvalid();

    const admin = createAdminClient();
    const userId = verified.data.user.id;
    const { data: profile, error } = await admin
      .from("staff_profiles")
      .select("id")
      .eq("user_id", userId)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    if (!profile) {
      await link.auth.signOut({ scope: "local" });
      return linkInvalid();
    }

    const updated = await admin.auth.admin.updateUserById(userId, { password });
    // The link is used up by now, so a refused password needs a new one.
    if (updated.error?.code === "weak_password") {
      return fail("validation", { form: ["admin.auth.invite.weakPassword"] });
    }
    if (updated.error) throw updated.error;
    // Ends every session, including any opened with the old password.
    await link.auth.signOut({ scope: "global" });
    await recordAudit(profile, {
      action: "auth.password_set",
      table: "staff_profiles",
      rowId: profile.id,
    });
    return ok({ done: true as const });
  },
  { guards: [rateLimitByIp({ scope: "admin_set_password", limit: 10, windowSeconds: 900 })] },
);

/** /admin/login/invite: the one-time token from the owner's link sets the password. */
export async function setPasswordFromLink(input: unknown) {
  return runSetPassword(input);
}

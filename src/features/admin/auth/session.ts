import "server-only";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSessionExpired, roleAtLeast, type StaffRole } from "./rules";

export type Staff = { id: string; userId: string; name: string; role: StaffRole; email: string };

/** Where a request stands on the way into the admin panel. */
export type StaffSession =
  | { state: "signedOut" }
  | { state: "expired" }
  | { state: "notStaff" }
  /** Password done; this user has a verified TOTP factor and must enter a code. */
  | { state: "needsTotp"; staff: Staff }
  /** An owner without TOTP: 2FA is required for owners (Plan §7), so set it up first. */
  | { state: "needsEnrollment"; staff: Staff }
  /** `hasTotp` is false for a manager or staff member who has not set up the optional 2FA. */
  | { state: "ok"; staff: Staff; hasTotp: boolean };

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Layer 2 of the admin gate (proxy → this → RLS): the verified JWT claims, the active
 * `staff_profiles` row (read through RLS as the user) and the MFA level. Actions pass the
 * client they just signed in with; pages use `getStaffSession`.
 */
export async function readStaffSession(supabase: ServerClient): Promise<StaffSession> {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return { state: "signedOut" };
  if (isSessionExpired(claims)) return { state: "expired" };

  const { data: profile, error } = await supabase
    .from("staff_profiles")
    .select("id, name, role")
    .eq("user_id", claims.sub)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  if (!profile) return { state: "notStaff" };
  const staff: Staff = {
    id: profile.id,
    userId: claims.sub,
    name: profile.name,
    role: profile.role,
    email: typeof claims.email === "string" ? claims.email : "",
  };

  // The level comes from the verified claims. The factor list must too: the `user` copy in
  // the session cookie is not verified, so `getAuthenticatorAssuranceLevel()` without a JWT
  // would let an edited cookie hide a factor. listFactors() asks the Auth server (getUser).
  if (claims.aal === "aal2") return { state: "ok", staff, hasTotp: true };
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) throw factors.error;
  if (factors.data.totp.length > 0) return { state: "needsTotp", staff };
  if (staff.role === "owner") return { state: "needsEnrollment", staff };
  return { state: "ok", staff, hasTotp: false };
}

/** Owners must set up 2FA before going on; the other roles may, from the account menu. */
export function canEnrollTotp(
  session: StaffSession,
): session is Extract<StaffSession, { state: "needsEnrollment" | "ok" }> {
  return session.state === "needsEnrollment" || (session.state === "ok" && !session.hasTotp);
}

/** The current request's admin session (cached per render). */
export const getStaffSession = cache(async (): Promise<StaffSession> => {
  await connection();
  return readStaffSession(await createClient());
});

/**
 * For admin pages and layouts: the signed-in staff member, or a redirect to /admin/login
 * (which finishes 2FA or explains an expired session). A role below `minRole` gets a 404,
 * so pages a role cannot use do not reveal themselves.
 */
export async function requireStaff(minRole: StaffRole = "staff"): Promise<Staff> {
  const session = await getStaffSession();
  if (session.state !== "ok") redirect("/admin/login");
  if (!roleAtLeast(session.staff.role, minRole)) notFound();
  return session.staff;
}

/** For admin server actions: the staff member, or null (the action returns `forbidden`). */
export async function getActionStaff(minRole: StaffRole = "staff"): Promise<Staff | null> {
  const session = await getStaffSession();
  return session.state === "ok" && roleAtLeast(session.staff.role, minRole) ? session.staff : null;
}

import "server-only";
import type { StaffRole } from "@/features/admin/auth/rules";
import { QueryError } from "@/lib/query-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type StaffMember = {
  id: string;
  name: string;
  role: StaffRole;
  isActive: boolean;
  email: string;
  /** Null until the person has used their invite link. */
  lastSignInAt: string | null;
};

const PER_PAGE = 1000;

/**
 * Everyone with a staff profile, active first. Call it only after `requireStaff("owner")`:
 * emails and sign-in times live in Supabase Auth, which only the service role can read.
 */
export async function listStaff(): Promise<StaffMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .select("id, user_id, name, role, is_active")
    .order("is_active", { ascending: false })
    .order("name");
  if (error) throw new QueryError("listStaff", error);

  const users = new Map<string, { email: string; lastSignInAt: string | null }>();
  for (let page = 1; ; page++) {
    const result = await createAdminClient().auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (result.error) throw new QueryError("listStaff.users", result.error);
    for (const user of result.data.users) {
      users.set(user.id, { email: user.email ?? "", lastSignInAt: user.last_sign_in_at ?? null });
    }
    if (result.data.users.length < PER_PAGE) break;
  }
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    isActive: row.is_active,
    email: users.get(row.user_id)?.email ?? "",
    lastSignInAt: users.get(row.user_id)?.lastSignInAt ?? null,
  }));
}

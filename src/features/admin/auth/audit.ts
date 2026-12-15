import "server-only";
import type { Json } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Staff } from "./session";

type AuditEntry = {
  /** Dotted verb, e.g. `staff.invite`, `orders.export`. */
  action: string;
  table?: string;
  rowId?: string;
  /** What changed. Never phone numbers, addresses or slip contents beyond what the row holds. */
  diff?: Json;
};

/**
 * Plan §7 "Logging and audit" for writes the database trigger cannot see: service-role calls
 * such as the Auth admin API, exports, sign-ins. Table writes made with the staff member's own
 * session are recorded by the `audit_staff_write` trigger instead (S9.1 migration).
 */
export async function recordAudit(actor: Pick<Staff, "id">, entry: AuditEntry) {
  const { error } = await createAdminClient().rpc("write_audit", {
    p_actor: actor.id,
    p_action: entry.action,
    p_table: entry.table,
    p_row_id: entry.rowId,
    p_diff: entry.diff ?? {},
  });
  if (error) throw error;
}

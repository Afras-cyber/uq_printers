import "server-only";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import { AREA_TABLES, type AuditFilters } from "./filters";

const DAY_MS = 24 * 60 * 60 * 1000;
const dayStart = (date: string) => new Date(`${date}T00:00:00+05:30`);

/** Newest entries first. RLS lets only owner and manager read audit_log (§11.3). */
export async function listAuditEntries(filters: AuditFilters) {
  const supabase = await createClient();
  let query = supabase
    .from("audit_log")
    .select("id, actor_label, action, table_name, row_id, diff, created_at")
    .order("created_at", { ascending: false })
    .order("id")
    // One extra row tells whether there is more, without counting the whole log.
    .limit(filters.limit + 1);
  if (filters.actor) query = query.eq("actor", filters.actor);
  if (filters.area) query = query.in("table_name", [...AREA_TABLES[filters.area]]);
  if (filters.from) query = query.gte("created_at", dayStart(filters.from).toISOString());
  if (filters.to) {
    query = query.lt("created_at", new Date(dayStart(filters.to).getTime() + DAY_MS).toISOString());
  }
  const { data, error } = await query;
  if (error) throw new QueryError("listAuditEntries", error);
  return { entries: data.slice(0, filters.limit), hasMore: data.length > filters.limit };
}
export type AuditEntry = Awaited<ReturnType<typeof listAuditEntries>>["entries"][number];

/** Everyone who can appear as an actor, former staff included. */
export async function listAuditActors() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("staff_profiles").select("id, name").order("name");
  if (error) throw new QueryError("listAuditActors", error);
  return data;
}

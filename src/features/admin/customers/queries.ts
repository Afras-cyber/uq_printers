import "server-only";
import { z } from "zod";
import type { StaffRole } from "@/features/admin/auth/rules";
import { parseOrderSearch } from "@/features/admin/orders/filters";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { canSeeSpend, lapsedBefore, VIP_TAG, type CustomerFilters } from "./filters";

type Tables = Database["public"]["Tables"];
type Client = Awaited<ReturnType<typeof createClient>>;
type CustomerRow = Tables["customers"]["Row"];

// Plan §11.3a: every staff member sees contact details, counts, last order and notes; spend
// and rankings are for owner and manager. Staff can read order totals anyway (they process
// the orders), so this is enforced in what the server reads and renders, not by RLS.
const BASE_COLUMNS =
  "id, name, phone_e164, whatsapp_phone, email, orders_count, completed_orders_count, cancelled_orders_count, first_order_at, last_order_at, tags, marketing_opt_in, is_blocked, blocked_reason";
const SPEND_COLUMNS = ", lifetime_spend_cents, largest_order_cents";

export type CustomerListRow = Pick<
  CustomerRow,
  | "id"
  | "name"
  | "phone_e164"
  | "whatsapp_phone"
  | "email"
  | "orders_count"
  | "completed_orders_count"
  | "cancelled_orders_count"
  | "first_order_at"
  | "last_order_at"
  | "tags"
  | "marketing_opt_in"
  | "is_blocked"
  | "blocked_reason"
> &
  Partial<Pick<CustomerRow, "lifetime_spend_cents" | "largest_order_cents">>;

const columnsFor = (role: StaffRole) => BASE_COLUMNS + (canSeeSpend(role) ? SPEND_COLUMNS : "");

/** A search for an order code: the customer who placed it (null = nobody, list is empty). */
async function customerIdForCode(supabase: Client, code: string) {
  const { data, error } = await supabase
    .from("orders")
    .select("customer_id")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new QueryError("customerIdForCode", error);
  return data?.customer_id ?? null;
}

const NO_MATCH = "00000000-0000-0000-0000-000000000000";

/**
 * The filtered customer query (list and CSV export). Anonymised customers are left out:
 * they hold no contact details and stay only for the counters in the reports.
 */
async function customerQuery(
  supabase: Client,
  filters: Pick<CustomerFilters, "q" | "segment" | "sort">,
  role: StaffRole,
  now: Date,
  range: [number, number],
) {
  // Resolved first: a PostgREST builder is a thenable, so it is only awaited once, at the end.
  const search = parseOrderSearch(filters.q);
  const codeCustomer =
    search?.by === "code" ? ((await customerIdForCode(supabase, search.value)) ?? NO_MATCH) : null;

  let query = supabase
    .from("customers")
    .select(columnsFor(role), { count: "exact" })
    .is("anonymized_at", null);

  switch (filters.segment) {
    case "new":
      query = query.eq("orders_count", 1);
      break;
    case "repeat":
      query = query.gte("orders_count", 2);
      break;
    case "lapsed":
      query = query.lt("last_order_at", lapsedBefore(now).toISOString());
      break;
    case "vip":
      query = query.contains("tags", [VIP_TAG]);
      break;
    case "blocked":
      query = query.eq("is_blocked", true);
      break;
  }

  if (codeCustomer) {
    query = query.eq("id", codeCustomer);
  } else if (search?.by === "phone") {
    query = query.or(`phone_e164.eq.${search.value},whatsapp_phone.eq.${search.value}`);
  } else if (search?.by === "name") {
    query = query.ilike("name", `%${search.value}%`);
  }

  const sort = filters.sort === "spend" && !canSeeSpend(role) ? "last" : filters.sort;
  if (sort === "spend") query = query.order("lifetime_spend_cents", { ascending: false });
  else if (sort === "orders") query = query.order("orders_count", { ascending: false });
  return query
    .order("last_order_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .range(...range);
}

/** /admin/customers, read with the staff session (RLS: staff only). */
export async function listCustomers(
  filters: CustomerFilters,
  role: StaffRole,
  now: Date = new Date(),
) {
  const supabase = await createClient();
  const { data, error, count } = await customerQuery(supabase, filters, role, now, [
    0,
    filters.limit - 1,
  ]);
  if (error) throw new QueryError("listCustomers", error);
  return { rows: data as unknown as CustomerListRow[], total: count ?? 0 };
}

export const EXPORT_LIMIT = 5000;

/** Every matching customer for the CSV export (owner and manager only, checked by the action). */
export async function exportCustomers(
  filters: Pick<CustomerFilters, "q" | "segment" | "sort">,
  role: StaffRole,
) {
  const supabase = await createClient();
  const { data, error, count } = await customerQuery(supabase, filters, role, new Date(), [
    0,
    EXPORT_LIMIT - 1,
  ]);
  if (error) throw new QueryError("exportCustomers", error);
  return { rows: data as unknown as CustomerListRow[], total: count ?? 0 };
}

const summarySchema = z.object({
  services: z.array(
    z.object({
      key: z.string(),
      name: z.string().nullable(),
      orders: z.number(),
      completed: z.number(),
      spend_cents: z.number().nullable(),
    }),
  ),
  spend: z
    .object({ lifetime_cents: z.number(), largest_cents: z.number(), average_cents: z.number() })
    .nullable(),
});

export type CustomerSummary = z.infer<typeof summarySchema>;

const HISTORY_LIMIT = 50;
export type CustomerOrder = Pick<
  Tables["orders"]["Row"],
  "id" | "code" | "kind" | "status" | "total_cents" | "placed_at"
>;

/** Everything the customer page shows, or null for an unknown or anonymised id. */
export async function getCustomerDetail(id: string, role: StaffRole) {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const customer = await supabase
    .from("customers")
    .select(`${columnsFor(role)}, anonymized_at`)
    .eq("id", id)
    .maybeSingle();
  if (customer.error) throw new QueryError("getCustomerDetail", customer.error);
  const row = customer.data as unknown as
    (CustomerListRow & { anonymized_at: string | null }) | null;
  if (!row || row.anonymized_at) return null;

  const [orders, notes, summary, directory] = await Promise.all([
    supabase
      .from("orders")
      .select("id, code, kind, status, total_cents, placed_at", { count: "exact" })
      .eq("customer_id", id)
      .order("placed_at", { ascending: false })
      .range(0, HISTORY_LIMIT - 1),
    supabase
      .from("customer_notes")
      .select("id, staff_id, body, created_at")
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
    supabase.rpc("customer_summary", { p_id: id }),
    supabase.rpc("staff_directory"),
  ]);
  if (orders.error) throw new QueryError("getCustomerDetail.orders", orders.error);
  if (notes.error) throw new QueryError("getCustomerDetail.notes", notes.error);
  // Merged away or deleted between the two reads: the page is a 404, not an error.
  if (summary.error?.code === "P0001" && summary.error.message === "not_found") return null;
  if (summary.error) throw new QueryError("getCustomerDetail.summary", summary.error);
  if (directory.error) throw new QueryError("getCustomerDetail.staff", directory.error);

  return {
    customer: row,
    orders: orders.data as CustomerOrder[],
    ordersTotal: orders.count ?? 0,
    notes: notes.data,
    summary: summarySchema.parse(summary.data),
    staffNames: Object.fromEntries(directory.data.map((s) => [s.id, s.name])) as Record<
      string,
      string
    >,
  };
}

export type CustomerDetail = NonNullable<Awaited<ReturnType<typeof getCustomerDetail>>>;

/** A merge candidate by phone (main or WhatsApp), never the customer itself. */
export async function findCustomerByPhone(phone: string, exceptId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("id, name, phone_e164, orders_count, last_order_at")
    .is("anonymized_at", null)
    .neq("id", exceptId)
    .or(`phone_e164.eq.${phone},whatsapp_phone.eq.${phone}`)
    .order("orders_count", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new QueryError("findCustomerByPhone", error);
  return data;
}

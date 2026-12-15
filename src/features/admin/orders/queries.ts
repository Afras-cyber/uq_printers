import "server-only";
import { z } from "zod";
import { ORDERS_BUCKET } from "@/features/uploads/server";
import { QueryError } from "@/lib/query-error";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { parseOrderSearch, placedSince, type OrderFilters, type OrderStatus } from "./filters";
import { transitionKey, type TransitionTable } from "./next-actions";

type Tables = Database["public"]["Tables"];
type Client = Awaited<ReturnType<typeof createClient>>;

/** Signed file links last long enough to view or download, not to share (Plan §6 storage). */
const SIGNED_URL_SECONDS = 10 * 60;

const LIST_COLUMNS =
  "id, code, kind, status, name, phone, fulfilment, payment_method, total_cents, delivery_fee_pending, placed_at";

export type OrderRow = Pick<
  Tables["orders"]["Row"],
  | "id"
  | "code"
  | "kind"
  | "status"
  | "name"
  | "phone"
  | "fulfilment"
  | "payment_method"
  | "total_cents"
  | "delivery_fee_pending"
  | "placed_at"
>;

async function getTransitions(supabase: Client): Promise<TransitionTable> {
  const { data, error } = await supabase
    .from("order_transitions")
    .select("kind, from_status, to_status, allowed_roles");
  if (error) throw new QueryError("getTransitions", error);
  const table: TransitionTable = {};
  for (const row of data) {
    const key = transitionKey(row.kind, row.from_status);
    (table[key] ??= []).push({ to: row.to_status, allowedRoles: row.allowed_roles });
  }
  return table;
}

/** The orders list, read with the staff session (RLS). */
export async function listOrders(filters: OrderFilters, now: Date = new Date()) {
  const supabase = await createClient();
  let query = supabase.from("orders").select(LIST_COLUMNS, { count: "exact" });
  if (filters.status.length) query = query.in("status", filters.status);
  if (filters.kind.length) query = query.in("kind", filters.kind);
  if (filters.fulfilment.length) query = query.in("fulfilment", filters.fulfilment);
  if (filters.payment.length) query = query.in("payment_method", filters.payment);
  if (filters.placed)
    query = query.gte("placed_at", placedSince(filters.placed, now).toISOString());

  const search = parseOrderSearch(filters.q);
  if (search?.by === "code") query = query.eq("code", search.value);
  else if (search?.by === "phone") query = query.eq("phone", search.value);
  else if (search?.by === "name") query = query.ilike("name", `%${search.value}%`);

  query =
    filters.sort === "total"
      ? query.order("total_cents", { ascending: false }).order("placed_at", { ascending: false })
      : query.order("placed_at", { ascending: filters.sort === "oldest" });

  const [result, transitions] = await Promise.all([
    query.range(0, filters.limit - 1),
    getTransitions(supabase),
  ]);
  if (result.error) throw new QueryError("listOrders", result.error);
  return { rows: result.data as OrderRow[], total: result.count ?? 0, transitions };
}

const DETAIL_COLUMNS = `
  *,
  delivery_areas ( name, fee_cents ),
  customers ( id, orders_count, completed_orders_count, tags, is_blocked ),
  order_items ( id, name, qty, unit_price_cents, line_total_cents, product_id ),
  quotes ( id, service_slug, spec, status, valid_until, sent_at, design_id,
           services ( name ), gallery_designs ( title, slug ),
           quote_lines ( id, label, amount_cents, sort ) ),
  order_files ( id, path, kind, original_name, mime, size, created_at ),
  payments ( id, method, status, amount_cents, slip_file_id, reviewed_by, reviewed_at, reject_reason, created_at ),
  order_events ( id, from_status, to_status, actor_type, actor_id, note, created_at ),
  order_messages ( id, from_staff, staff_id, body, created_at ),
  order_notes ( id, staff_id, body, created_at )
`;

export type OrderFile = Pick<
  Tables["order_files"]["Row"],
  "id" | "kind" | "original_name" | "mime" | "size" | "created_at"
> & { url: string | null };

const byCreated = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));

/** Everything the order page shows, or null for an unknown id. */
export async function getOrderDetail(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const [result, directory, transitions, settings] = await Promise.all([
    supabase.from("orders").select(DETAIL_COLUMNS).eq("id", id).maybeSingle(),
    supabase.rpc("staff_directory"),
    getTransitions(supabase),
    supabase.from("shop_settings").select("quote_valid_days").single(),
  ]);
  if (result.error) throw new QueryError("getOrderDetail", result.error);
  if (settings.error) throw new QueryError("getOrderDetail.settings", settings.error);
  if (directory.error) throw new QueryError("getOrderDetail.staff", directory.error);
  const order = result.data;
  if (!order) return null;

  // Private bucket: staff read through short-lived signed links (storage RLS: is_staff()).
  const files = byCreated(order.order_files);
  const signed = files.length
    ? await supabase.storage.from(ORDERS_BUCKET).createSignedUrls(
        files.map((f) => f.path),
        SIGNED_URL_SECONDS,
      )
    : { data: [], error: null };
  if (signed.error) throw new QueryError("getOrderDetail.files", signed.error);
  const urlByPath = new Map(signed.data.map((s) => [s.path, s.error ? null : s.signedUrl]));

  const staffNames = Object.fromEntries(directory.data.map((s) => [s.id, s.name]));
  const quote = order.quotes
    ? {
        ...order.quotes,
        quote_lines: [...order.quotes.quote_lines].sort((a, b) => a.sort - b.sort),
      }
    : null;

  return {
    order,
    quote,
    items: order.order_items,
    files: files.map(({ path, ...file }): OrderFile => ({
      ...file,
      url: urlByPath.get(path) ?? null,
    })),
    payments: byCreated(order.payments).reverse(),
    events: byCreated(order.order_events),
    messages: byCreated(order.order_messages),
    notes: byCreated(order.order_notes),
    areaName: order.delivery_areas?.name ?? null,
    areaFeeCents: order.delivery_areas?.fee_cents ?? null,
    quoteValidDays: settings.data.quote_valid_days,
    customer: order.customers,
    staffNames,
    rules: transitions[transitionKey(order.kind, order.status)] ?? [],
  };
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;
export type { OrderStatus };

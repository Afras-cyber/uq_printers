import { existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";

// Test tooling only: the app itself reads env through src/lib/env.ts.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/**
 * Service-role client for specs that change shop data on the hosted dev DB. Null when the
 * keys are missing (e.g. CI without secrets), so the spec can skip itself.
 */
export function createServiceClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, { auth: { persistSession: false } });
}

/** Colombo calendar date and weekday (0 = Sunday), matching closures.date / opening_hours. */
export function colomboToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    weekday: weekdays.indexOf(get("weekday") ?? ""),
    minutesOfDay: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/**
 * Cancels every open order placed with this phone through the customer RPC, as a customer
 * would (shop orders get their stock back). Orders already final are left alone.
 */
export async function cancelOrders(db: SupabaseClient<Database>, phoneE164: string) {
  const { data, error } = await db
    .from("orders")
    .select("code")
    .eq("phone", phoneE164)
    .not("status", "in", "(cancelled,completed,declined,expired)");
  if (error) throw error;
  for (const { code } of data) {
    const res = await db.rpc("customer_cancel", { p_code: code, p_reason: "E2E cleanup" });
    if (res.error) throw new Error(`cancel ${code}: ${res.error.message}`);
  }
}

const E2E_STAFF = "E2E Staff";

/**
 * The active staff member specs act as when they move an order the way staff will (S10.1).
 * Found or created once and kept: `order_events` is append-only, so a staff member who has
 * acted cannot be deleted (real staff are deactivated instead).
 */
export async function e2eStaffId(db: SupabaseClient<Database>): Promise<string> {
  const found = await db
    .from("staff_profiles")
    .select("id")
    .eq("name", E2E_STAFF)
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (found.error) throw found.error;
  if (found.data) return found.data.id;

  const { data, error } = await db.auth.admin.createUser({
    email: `e2e-staff-${crypto.randomUUID()}@example.test`,
    email_confirm: true,
  });
  if (error) throw error;
  const profile = await db
    .from("staff_profiles")
    .insert({ user_id: data.user.id, name: E2E_STAFF, role: "staff" })
    .select("id")
    .single();
  if (profile.error) throw profile.error;
  return profile.data.id;
}

/**
 * Prices a pending quote and sends it (what the S10.1 quote builder will do): lines, quote
 * `sent` for 7 days, order totals, then `received → quote_ready` as that staff member.
 */
export async function sendQuote(
  db: SupabaseClient<Database>,
  staffId: string,
  code: string,
  lines: { label: string; amountCents: number }[],
) {
  const order = await db.from("orders").select("id, quotes(id)").eq("code", code).single();
  if (order.error) throw order.error;
  const quoteId = order.data.quotes?.id;
  if (!quoteId) throw new Error(`no quote on ${code}`);
  const total = lines.reduce((sum, l) => sum + l.amountCents, 0);

  const inserted = await db.from("quote_lines").insert(
    lines.map((l, sort) => ({
      quote_id: quoteId,
      label: l.label,
      amount_cents: l.amountCents,
      sort,
    })),
  );
  if (inserted.error) throw inserted.error;
  const now = Date.now();
  const quote = await db
    .from("quotes")
    .update({
      status: "sent",
      sent_at: new Date(now).toISOString(),
      valid_until: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .eq("id", quoteId);
  if (quote.error) throw quote.error;
  const totals = await db
    .from("orders")
    .update({ subtotal_cents: total, total_cents: total })
    .eq("id", order.data.id);
  if (totals.error) throw totals.error;
  const moved = await db.rpc("transition_order", {
    p_order_id: order.data.id,
    p_to_status: "quote_ready",
    p_actor_type: "staff",
    p_actor_id: staffId,
  });
  if (moved.error) throw moved.error;
}

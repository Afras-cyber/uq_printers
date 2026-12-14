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

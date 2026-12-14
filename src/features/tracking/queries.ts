import "server-only";
import { connection } from "next/server";
import { hasOrderAccess } from "@/lib/cookies";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseOrderView, type OrderView } from "./view";

/**
 * The customer's view of an order, or null when this browser has no `up_order_{code}` cookie
 * for it (or the order is gone). The cookie is the proof of phone + code from /track or checkout.
 */
export async function getOrderView(code: string): Promise<OrderView | null> {
  await connection(); // request time: the cookie check reads the clock
  if (!(await hasOrderAccess(code))) return null;
  const { data, error } = await createAdminClient().rpc("order_view", { p_code: code });
  if (error) {
    if (error.code === "P0001" && error.message === "not_found") return null;
    throw error;
  }
  return parseOrderView(data);
}

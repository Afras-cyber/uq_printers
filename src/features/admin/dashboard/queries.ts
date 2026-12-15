import "server-only";
import { roleAtLeast } from "@/features/admin/auth/rules";
import type { Staff } from "@/features/admin/auth/session";
import { QueryError } from "@/lib/query-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  closureWindow,
  lowStockItems,
  LOW_STOCK_SHOWN,
  OUTBOX_FAILED_ATTEMPTS,
  revenueSummary,
  shopDayStart,
  shopWeekStart,
} from "./metrics";
import type { CounterKey, DashboardData } from "./types";

type Client = Awaited<ReturnType<typeof createClient>>;

function check<T extends { error: { code?: string; message: string } | null }>(
  name: string,
  result: T,
): T {
  if (result.error) throw new QueryError(`getDashboardData.${name}`, result.error);
  return result;
}

const countOrders = (supabase: Client) =>
  supabase.from("orders").select("id", { count: "exact", head: true });

// Where each counter leads. The orders list reads these filters from the URL (S10.2).
const COUNTER_HREF: Record<CounterKey, string> = {
  newOrders: "/admin/orders?status=received&kind=shop,reload",
  quotesToPrice: "/admin/quotes",
  paymentsToReview: "/admin/payments",
  awaitingPayment: "/admin/orders?status=awaiting_payment",
  readyForPickup: "/admin/orders?status=ready&fulfilment=pickup",
  placedToday: "/admin/orders?placed=today",
};

/**
 * Everything the dashboard shows, read with the staff member's own session so RLS applies
 * (layer 3). The one exception is the failed-email count: `notification_outbox` has no staff
 * policy (it holds customer emails), so only its count is read with the service role (ADR-005).
 */
export async function getDashboardData(
  staff: Staff,
  now: Date = new Date(),
): Promise<DashboardData> {
  const supabase = await createClient();
  const dayStart = shopDayStart(now).toISOString();
  const window = closureWindow(now);
  const seesRevenue = roleAtLeast(staff.role, "manager");

  const [
    newOrders,
    quotesToPrice,
    paymentsToReview,
    awaitingPayment,
    readyForPickup,
    placedToday,
    stock,
    closures,
    outbox,
    settings,
    revenue,
  ] = await Promise.all([
    countOrders(supabase).eq("status", "received").in("kind", ["shop", "reload"]),
    countOrders(supabase).eq("status", "received").eq("kind", "quote"),
    countOrders(supabase).eq("status", "payment_review"),
    countOrders(supabase).eq("status", "awaiting_payment"),
    countOrders(supabase).eq("status", "ready").eq("fulfilment", "pickup"),
    countOrders(supabase).gte("placed_at", dayStart),
    // PostgREST cannot compare two columns, so tracked products are filtered here.
    supabase
      .from("products")
      .select("id, name, stock_qty, low_stock_at")
      .not("stock_qty", "is", null)
      .not("low_stock_at", "is", null),
    supabase
      .from("closures")
      .select("id", { count: "exact", head: true })
      .gte("date", window.from)
      .lte("date", window.to),
    createAdminClient()
      .from("notification_outbox")
      .select("id", { count: "exact", head: true })
      .is("sent_at", null)
      .gte("attempts", OUTBOX_FAILED_ATTEMPTS),
    supabase
      .from("shop_settings")
      .select("emergency_closed, free_delivery_enabled, cod_fee_enabled, cod_fee_cents")
      .single(),
    seesRevenue
      ? supabase
          .from("orders")
          .select("total_cents, placed_at, status")
          .gte("placed_at", shopWeekStart(now).toISOString())
      : Promise.resolve(null),
  ]);

  const counts: Record<CounterKey, number> = {
    newOrders: check("newOrders", newOrders).count ?? 0,
    quotesToPrice: check("quotesToPrice", quotesToPrice).count ?? 0,
    paymentsToReview: check("paymentsToReview", paymentsToReview).count ?? 0,
    awaitingPayment: check("awaitingPayment", awaitingPayment).count ?? 0,
    readyForPickup: check("readyForPickup", readyForPickup).count ?? 0,
    placedToday: check("placedToday", placedToday).count ?? 0,
  };
  const low = lowStockItems(check("stock", stock).data ?? []);
  const toggles = check("settings", settings).data;
  if (!toggles) {
    throw new QueryError("getDashboardData.settings", { message: "no shop_settings row" });
  }

  return {
    counters: (Object.keys(COUNTER_HREF) as CounterKey[]).map((key) => ({
      key,
      count: counts[key],
      href: COUNTER_HREF[key],
    })),
    lowStock: { items: low.slice(0, LOW_STOCK_SHOWN), total: low.length },
    closuresMissing: (check("closures", closures).count ?? 0) === 0,
    failedEmails: check("outbox", outbox).count ?? 0,
    toggles: {
      emergencyClosed: toggles.emergency_closed,
      freeDelivery: toggles.free_delivery_enabled,
      codFee: toggles.cod_fee_enabled,
      codFeeCents: toggles.cod_fee_cents,
    },
    revenue: revenue ? revenueSummary(check("revenue", revenue).data ?? [], now) : null,
  };
}

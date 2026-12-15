import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { SHOP_TIME_ZONE, shopDateKey } from "@/lib/dates";
import type { Database } from "@/types/database";

type OrderStatus = Database["public"]["Enums"]["order_status"];

/** Plan §6.1 warning: Poya days and holidays must be entered ahead (no closure in 60 days). */
export const CLOSURE_HORIZON_DAYS = 60;
/** Plan §15: outbox rows that failed this many times show a dashboard banner. */
export const OUTBOX_FAILED_ATTEMPTS = 5;
export const LOW_STOCK_SHOWN = 5;

/** Orders that never became a sale do not count as revenue. */
export const NOT_REVENUE: OrderStatus[] = ["cancelled", "declined", "expired"];

/** Start of the shop's day (Colombo midnight) as a UTC instant. */
export function shopDayStart(now: Date = new Date()): Date {
  return fromZonedTime(`${shopDateKey(now)}T00:00:00`, SHOP_TIME_ZONE);
}

/** Start of the shop's week: Monday 00:00 in Colombo, as a UTC instant. */
export function shopWeekStart(now: Date = new Date()): Date {
  const isoWeekday = Number(formatInTimeZone(now, SHOP_TIME_ZONE, "i")); // 1 = Monday
  const day = shopDayStart(now);
  return addDays(day, -(isoWeekday - 1));
}

/** Calendar dates (Colombo) from today through the warning horizon, inclusive. */
export function closureWindow(now: Date = new Date()) {
  return {
    from: shopDateKey(now),
    to: shopDateKey(addDays(now, CLOSURE_HORIZON_DAYS)),
  };
}

export type StockRow = {
  id: string;
  name: string;
  stock_qty: number | null;
  low_stock_at: number | null;
};

export type LowStockItem = { id: string; name: string; qty: number; threshold: number };

/** Tracked products at or below their alert level, emptiest first. */
export function lowStockItems(rows: StockRow[]): LowStockItem[] {
  return rows
    .flatMap((row) =>
      row.stock_qty !== null && row.low_stock_at !== null && row.stock_qty <= row.low_stock_at
        ? [{ id: row.id, name: row.name, qty: row.stock_qty, threshold: row.low_stock_at }]
        : [],
    )
    .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name));
}

export type RevenueRow = { total_cents: number; placed_at: string; status: OrderStatus };
export type RevenueTotal = { cents: number; count: number };

/** Value and count of orders placed today and this week (cancelled/declined/expired left out). */
export function revenueSummary(
  rows: RevenueRow[],
  now: Date = new Date(),
): { today: RevenueTotal; week: RevenueTotal } {
  const dayStart = shopDayStart(now).getTime();
  const weekStart = shopWeekStart(now).getTime();
  const today: RevenueTotal = { cents: 0, count: 0 };
  const week: RevenueTotal = { cents: 0, count: 0 };
  for (const row of rows) {
    if (NOT_REVENUE.includes(row.status)) continue;
    const placed = new Date(row.placed_at).getTime();
    if (placed >= weekStart) {
      week.cents += row.total_cents;
      week.count += 1;
    }
    if (placed >= dayStart) {
      today.cents += row.total_cents;
      today.count += 1;
    }
  }
  return { today, week };
}

import { describe, expect, it } from "vitest";
import {
  closureWindow,
  lowStockItems,
  revenueSummary,
  shopDayStart,
  shopWeekStart,
} from "./metrics";

// Thursday 17 Dec 2026, 01:00 in Colombo (UTC+05:30) = Wednesday 16 Dec 19:30 UTC.
const NOW = new Date("2026-12-16T19:30:00Z");

describe("shop periods", () => {
  it("starts the day at Colombo midnight", () => {
    expect(shopDayStart(NOW).toISOString()).toBe("2026-12-16T18:30:00.000Z");
  });

  it("starts the week on Monday in Colombo", () => {
    expect(shopWeekStart(NOW).toISOString()).toBe("2026-12-13T18:30:00.000Z");
    const monday = new Date("2026-12-13T18:30:00Z"); // Monday 00:00 Colombo
    expect(shopWeekStart(monday).toISOString()).toBe("2026-12-13T18:30:00.000Z");
    const sunday = new Date("2026-12-20T18:00:00Z"); // Sunday 23:30 Colombo
    expect(shopWeekStart(sunday).toISOString()).toBe("2026-12-13T18:30:00.000Z");
  });

  it("checks closures for the next 60 Colombo days", () => {
    expect(closureWindow(NOW)).toEqual({ from: "2026-12-17", to: "2027-02-15" });
  });
});

describe("lowStockItems", () => {
  it("keeps tracked products at or below their alert level, emptiest first", () => {
    const rows = [
      { id: "a", name: "Pens", stock_qty: 5, low_stock_at: 5 },
      { id: "b", name: "Books", stock_qty: 0, low_stock_at: 3 },
      { id: "c", name: "Rulers", stock_qty: 9, low_stock_at: 3 },
      { id: "d", name: "Erasers", stock_qty: null, low_stock_at: 3 },
      { id: "e", name: "Glue", stock_qty: 1, low_stock_at: null },
    ];
    expect(lowStockItems(rows)).toEqual([
      { id: "b", name: "Books", qty: 0, threshold: 3 },
      { id: "a", name: "Pens", qty: 5, threshold: 5 },
    ]);
  });
});

describe("revenueSummary", () => {
  it("sums today and this week, leaving out cancelled, declined and expired orders", () => {
    const rows = [
      { total_cents: 1000, placed_at: "2026-12-16T19:00:00Z", status: "received" as const }, // today
      { total_cents: 2000, placed_at: "2026-12-15T10:00:00Z", status: "completed" as const }, // Tue
      { total_cents: 5000, placed_at: "2026-12-16T19:10:00Z", status: "cancelled" as const },
      { total_cents: 7000, placed_at: "2026-12-13T18:00:00Z", status: "completed" as const }, // last Sun 23:30
    ];
    expect(revenueSummary(rows, NOW)).toEqual({
      today: { cents: 1000, count: 1 },
      week: { cents: 3000, count: 2 },
    });
  });
});

import { describe, expect, it } from "vitest";
import { describeDiff, fieldLabel, rowHref } from "./describe";
import { auditFiltersToSearch, parseAuditFilters, PAGE_SIZE } from "./filters";

describe("describeDiff", () => {
  it("shows only the changed columns of an update, money and times readable", () => {
    expect(
      describeDiff({
        price_cents: { from: 10_000, to: 12_550 },
        ends_at: { from: null, to: "2026-12-25T04:00:00+00:00" },
        is_active: { from: true, to: false },
      }).changes,
    ).toEqual([
      { field: "price_cents", from: "Rs. 100.00", to: "Rs. 125.50" },
      { field: "ends_at", from: null, to: "25 Dec 2026, 9:30 AM" },
      { field: "is_active", from: "true", to: "false" },
    ]);
  });
  it("lists the filled columns of a new or deleted row and names it", () => {
    const row = { id: "x", name: "Pen", notes: null, created_at: "2026-01-01T00:00:00Z" };
    expect(describeDiff({ new: row })).toEqual({
      label: "Pen",
      redacted: false,
      changes: [{ field: "name", from: null, to: "Pen" }],
    });
    expect(describeDiff({ old: row }).changes).toEqual([{ field: "name", from: "Pen", to: null }]);
  });
  it("reads RPC details, which mix plain values and changes", () => {
    const { label, changes } = describeDiff({
      code: "UP-1001",
      from: "received",
      total_cents: { from: 100, to: 200 },
    });
    expect(label).toBe("UP-1001");
    expect(changes).toContainEqual({ field: "from", from: null, to: "received" });
    expect(changes).toContainEqual({ field: "total_cents", from: "Rs. 1.00", to: "Rs. 2.00" });
  });
  it("handles redacted, empty and very long entries", () => {
    expect(describeDiff({ redacted: true })).toEqual({ label: null, redacted: true, changes: [] });
    expect(describeDiff({}).changes).toEqual([]);
    expect(describeDiff({ note: "a".repeat(500) }).changes[0]!.to).toHaveLength(201);
  });
});

describe("audit helpers", () => {
  it("names fields and links rows that still have a page", () => {
    expect(fieldLabel("delivery_fee_cents")).toBe("delivery fee");
    expect(rowHref("update", "offers", "1")).toBe("/admin/offers/1");
    expect(rowHref("delete", "offers", "1")).toBeNull();
    expect(rowHref("update", "closures", "1")).toBeNull();
  });
  it("drops invalid filters and round-trips valid ones", () => {
    expect(
      parseAuditFilters({ actor: "x,or", area: "nope", from: "2026-13-01", limit: "9999" }),
    ).toEqual({ actor: "", area: "", from: "", to: "", limit: 500 });
    const filters = {
      actor: "20000000-0000-0000-0000-000000000001",
      area: "offers" as const,
      from: "2026-12-01",
      to: "2026-12-25",
      limit: PAGE_SIZE,
    };
    const search = auditFiltersToSearch(filters);
    expect(parseAuditFilters(Object.fromEntries(new URLSearchParams(search)))).toEqual(filters);
  });
});

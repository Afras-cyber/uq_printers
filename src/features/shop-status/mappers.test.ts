import { describe, expect, it } from "vitest";
import { toOpeningHours, toShopInfo, toShopStatus } from "./mappers";

describe("toShopStatus", () => {
  it("maps an open row", () => {
    expect(
      toShopStatus({
        is_open: true,
        reason: "open",
        message: null,
        closes_at: "2026-12-14T13:00:00+00:00",
        next_open_at: null,
      }),
    ).toEqual({ isOpen: true, reason: "open", closesAt: "2026-12-14T13:00:00+00:00" });
  });

  it("maps a closure with its reason and next opening", () => {
    expect(
      toShopStatus({
        is_open: false,
        reason: "closure",
        message: "Poya day",
        closes_at: null,
        next_open_at: "2026-12-12T03:00:00+00:00",
      }),
    ).toEqual({
      isOpen: false,
      reason: "closure",
      message: "Poya day",
      nextOpenAt: "2026-12-12T03:00:00+00:00",
    });
  });

  it("rejects an unknown reason instead of guessing", () => {
    expect(() =>
      toShopStatus({ is_open: false, reason: "lunch", message: null, next_open_at: null }),
    ).toThrow();
  });
});

describe("toOpeningHours", () => {
  it("returns all seven weekdays, trims seconds and treats missing days as closed", () => {
    const hours = toOpeningHours([
      { weekday: 1, opens: "08:30:00", closes: "18:30:00", is_closed: false },
      { weekday: 5, opens: null, closes: null, is_closed: true },
    ]);
    expect(hours).toHaveLength(7);
    expect(hours[1]).toEqual({ weekday: 1, isClosed: false, opens: "08:30", closes: "18:30" });
    expect(hours[5]).toEqual({ weekday: 5, isClosed: true, opens: null, closes: null });
    expect(hours[0]?.isClosed).toBe(true);
  });
});

describe("toShopInfo", () => {
  it("falls back to the brand name when the settings row is missing", () => {
    const info = toShopInfo(null, [], [{ date: "2026-12-23", reason: "Poya day", kind: "poya" }]);
    expect(info.name).toBe("Unique Printers");
    expect(info.phone).toBeNull();
    expect(info).toMatchObject({
      quoteValidDays: 7,
      unpaidExpiryDays: 3,
      customerRetentionYears: 3,
      reloadMinCents: 5000,
      reloadMaxCents: 500000,
    });
    expect(info.upcomingClosures).toEqual([
      { date: "2026-12-23", reason: "Poya day", kind: "poya" },
    ]);
  });
});

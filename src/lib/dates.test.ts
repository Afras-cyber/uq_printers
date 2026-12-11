import { describe, expect, it } from "vitest";
import { formatInShopTime, shopDateKey, shopWeekday } from "./dates";

describe("shop time helpers (Asia/Colombo, UTC+05:30)", () => {
  it("uses the Colombo calendar date, not UTC", () => {
    // 20:00 UTC on the 10th is 01:30 on the 11th in Colombo.
    expect(shopDateKey(new Date("2026-12-10T20:00:00Z"))).toBe("2026-12-11");
    expect(shopDateKey(new Date("2026-12-10T18:00:00Z"))).toBe("2026-12-10");
  });

  it("returns weekday 0 = Sunday … 6 = Saturday like opening_hours", () => {
    expect(shopWeekday(new Date("2026-12-11T04:00:00Z"))).toBe(5); // Friday
    expect(shopWeekday(new Date("2026-12-13T04:00:00Z"))).toBe(0); // Sunday
    expect(shopWeekday(new Date("2026-12-12T20:00:00Z"))).toBe(0); // Sat UTC, Sun 01:30 Colombo
  });

  it("formats in shop time", () => {
    expect(formatInShopTime("2026-12-14T03:00:00Z", "yyyy-MM-dd HH:mm")).toBe("2026-12-14 08:30");
  });
});

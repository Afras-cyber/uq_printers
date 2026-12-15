import { describe, expect, it } from "vitest";
import { nextOpenDay, summarizeHours } from "./summary";
import type { OpeningHours } from "./types";

const week = (overrides: Partial<Record<number, Partial<OpeningHours>>> = {}): OpeningHours[] =>
  Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    isClosed: false,
    opens: "08:30",
    closes: "18:30",
    ...overrides[weekday],
  }));

describe("nextOpenDay", () => {
  // 2026-12-11 is a Friday; 20:00 in Colombo = 14:30 UTC.
  const now = new Date("2026-12-11T14:30:00Z");

  it("compares Colombo calendar days", () => {
    expect(nextOpenDay("2026-12-11T16:00:00Z", now)).toBe("today");
    // 05:30 Colombo on Sat is still Friday in UTC.
    expect(nextOpenDay("2026-12-12T00:00:00Z", now)).toBe("tomorrow");
    expect(nextOpenDay("2026-12-13T03:00:00Z", now)).toBe("later");
  });
});

describe("summarizeHours", () => {
  it("wraps around the closed day", () => {
    expect(summarizeHours(week({ 5: { isClosed: true, opens: null, closes: null } }))).toEqual({
      ranges: [{ from: 6, to: 4, opens: "08:30", closes: "18:30" }],
      closedDays: [5],
    });
  });

  it("splits runs with different hours and starts on Monday when always open", () => {
    expect(summarizeHours(week({ 0: { opens: "09:00", closes: "13:00" } }))).toEqual({
      ranges: [
        { from: 1, to: 6, opens: "08:30", closes: "18:30" },
        { from: 0, to: 0, opens: "09:00", closes: "13:00" },
      ],
      closedDays: [],
    });
  });

  it("treats missing days as closed", () => {
    const hours = week().filter((d) => d.weekday !== 0 && d.weekday !== 3);
    expect(summarizeHours(hours)).toEqual({
      ranges: [
        { from: 1, to: 2, opens: "08:30", closes: "18:30" },
        { from: 4, to: 6, opens: "08:30", closes: "18:30" },
      ],
      closedDays: [0, 3],
    });
  });
});

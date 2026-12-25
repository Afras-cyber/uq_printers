import { describe, expect, it } from "vitest";
import { parseReportParams, rangeDates, reportHref } from "./range";
import { axisTicks, tickLabel } from "./scale";

describe("report ranges", () => {
  // 19:00 UTC on 31 December is already 1 January in Colombo.
  const newYear = new Date("2026-12-31T19:00:00Z");
  it("uses Colombo calendar days", () => {
    expect(rangeDates("month", newYear)).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(rangeDates("last-month", newYear)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(rangeDates("90d", newYear)).toEqual({ from: "2026-10-04", to: "2027-01-01" });
    expect(rangeDates("year", newYear).from).toBe("2027-01-01");
    expect(rangeDates("all", newYear).from).toBeNull();
  });
  it("round-trips the URL and ignores unknown values", () => {
    expect(parseReportParams({ range: "x", by: ["orders"] })).toEqual({
      range: "month",
      by: "spend",
    });
    expect(parseReportParams({ range: "year", by: "orders" })).toEqual({
      range: "year",
      by: "orders",
    });
    expect(reportHref("/r", "month")).toBe("/r");
    expect(reportHref("/r", "year", "orders")).toBe("/r?range=year&by=orders");
  });
});

describe("chart axis", () => {
  it("picks clean whole steps that cover the highest value", () => {
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(1)).toEqual([0, 1]);
    expect(axisTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(axisTicks(47_300)).toEqual([0, 20_000, 40_000, 60_000]);
  });
  it("labels one axis in one style", () => {
    expect(tickLabel(2000, 8000)).toBe("2,000");
    expect(tickLabel(5000, 20_000)).toBe("5K");
  });
});

import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersToSearch,
  MAX_LIMIT,
  PAGE_SIZE,
  parseOrderFilters,
  parseOrderSearch,
  placedSince,
  presetFilters,
  sameFilters,
} from "./filters";

describe("parseOrderFilters", () => {
  it("reads the dashboard counter links", () => {
    expect(parseOrderFilters({ status: "received", kind: "shop,reload" })).toMatchObject({
      status: ["received"],
      kind: ["shop", "reload"],
    });
    expect(parseOrderFilters({ status: "ready", fulfilment: "pickup" })).toMatchObject({
      status: ["ready"],
      fulfilment: ["pickup"],
    });
    expect(parseOrderFilters({ placed: "today" }).placed).toBe("today");
  });

  it("drops unknown values and clamps the page size", () => {
    const filters = parseOrderFilters({
      status: ["ready,bogus", "packing"],
      sort: "price",
      placed: "year",
      limit: "100000",
    });
    expect(filters.status).toEqual(["packing", "ready"]);
    expect(filters.sort).toBe("newest");
    expect(filters.placed).toBeNull();
    expect(filters.limit).toBe(MAX_LIMIT);
    expect(parseOrderFilters({ limit: "3" }).limit).toBe(PAGE_SIZE);
    expect(parseOrderFilters({ limit: "x" }).limit).toBe(PAGE_SIZE);
  });

  it("trims and caps the search text", () => {
    expect(parseOrderFilters({ q: `  ${"a".repeat(100)}  ` }).q).toHaveLength(80);
  });
});

describe("filtersToSearch", () => {
  it("round-trips and leaves defaults out", () => {
    expect(filtersToSearch(EMPTY_FILTERS)).toBe("");
    const filters = {
      ...EMPTY_FILTERS,
      q: "Nimal",
      status: ["ready" as const],
      sort: "total" as const,
      limit: 50,
    };
    const search = filtersToSearch(filters);
    expect(search).toBe("?q=Nimal&status=ready&sort=total&limit=50");
    expect(parseOrderFilters(Object.fromEntries(new URLSearchParams(search)))).toEqual(filters);
  });
});

describe("parseOrderSearch", () => {
  it("recognises order codes in any shape", () => {
    expect(parseOrderSearch("UP-1042")).toEqual({ by: "code", value: "UP-1042" });
    expect(parseOrderSearch("up1042")).toEqual({ by: "code", value: "UP-1042" });
    expect(parseOrderSearch("1042")).toEqual({ by: "code", value: "UP-1042" });
  });

  it("normalises phone numbers", () => {
    expect(parseOrderSearch("077 123 4567")).toEqual({ by: "phone", value: "+94771234567" });
    expect(parseOrderSearch("+94771234567")).toEqual({ by: "phone", value: "+94771234567" });
  });

  it("keeps names literal for ilike", () => {
    expect(parseOrderSearch("Nimal %_(Perera),")).toEqual({ by: "name", value: "Nimal Perera" });
    expect(parseOrderSearch("  ")).toBeNull();
    expect(parseOrderSearch("%%")).toBeNull();
  });
});

describe("placedSince", () => {
  it("counts from Colombo midnight", () => {
    // 2026-12-15 02:00 Colombo = 2026-12-14T20:30Z
    const now = new Date("2026-12-14T20:30:00Z");
    expect(placedSince("today", now).toISOString()).toBe("2026-12-14T18:30:00.000Z");
    expect(placedSince("7d", now).toISOString()).toBe("2026-12-08T18:30:00.000Z");
    expect(placedSince("30d", now).toISOString()).toBe("2026-11-15T18:30:00.000Z");
  });
});

describe("presets", () => {
  it("are full filter states that count as active", () => {
    const slips = presetFilters("slips");
    expect(slips.status).toEqual(["payment_review"]);
    expect(activeFilterCount(slips)).toBe(1);
    expect(sameFilters(slips, { ...slips, limit: 100 })).toBe(true);
    expect(sameFilters(slips, presetFilters("unpaid"))).toBe(false);
    expect(activeFilterCount(presetFilters("toPack"))).toBe(5);
  });
});

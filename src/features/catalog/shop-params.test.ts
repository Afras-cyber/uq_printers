import { describe, expect, it } from "vitest";
import { loadShopParams, toPrefixTsQuery, toShopQuery } from "./shop-params";

describe("toPrefixTsQuery", () => {
  it("prefix-matches each word and strips tsquery syntax", () => {
    expect(toPrefixTsQuery("Pen")).toBe("pen:*");
    expect(toPrefixTsQuery("grade 10 maths!")).toBe("grade:* & 10:* & maths:*");
    expect(toPrefixTsQuery("a & b | !c:*")).toBe("a:* & b:* & c:*");
    expect(toPrefixTsQuery("කතා පොත")).toBe("කතා:* & පොත:*");
    expect(toPrefixTsQuery("  !! ")).toBeNull();
  });
});

describe("toShopQuery", () => {
  it("keeps past-paper filters only for the past papers category", () => {
    const params = loadShopParams("?category=stationery&grade=grade-10&year=2023&page=2");
    expect(toShopQuery(params)).toMatchObject({
      category: "stationery",
      grade: "",
      year: null,
      limit: 48,
    });
    expect(
      toShopQuery(loadShopParams("?category=past-papers&grade=grade-10&year=2023")),
    ).toMatchObject({ grade: "grade-10", year: 2023, sort: "popular", limit: 24 });
  });

  it("clamps the page and falls back on unknown values", () => {
    expect(toShopQuery(loadShopParams("?page=99&sort=bogus"))).toMatchObject({
      limit: 96,
      sort: "popular",
    });
    expect(toShopQuery(loadShopParams("?page=-3")).limit).toBe(24);
  });
});

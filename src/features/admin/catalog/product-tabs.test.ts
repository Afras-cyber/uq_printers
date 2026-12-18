import { describe, expect, it } from "vitest";
import {
  ALL_TAB,
  UNCATEGORISED_TAB,
  buildProductTabs,
  productsInTab,
  resolveTab,
} from "./product-tabs";

const pens = { slug: "pens", name: "Pens" };
const books = { slug: "books", name: "Books" };
const products = [
  { id: "1", category: pens },
  { id: "2", category: books },
  { id: "3", category: pens },
  { id: "4", category: null },
];

describe("product tabs", () => {
  it("builds All, categories by name with counts, then Uncategorised", () => {
    expect(buildProductTabs(products)).toEqual([
      { key: ALL_TAB, label: "All", count: 4 },
      { key: "books", label: "Books", count: 1 },
      { key: "pens", label: "Pens", count: 2 },
      { key: UNCATEGORISED_TAB, label: "Uncategorised", count: 1 },
    ]);
  });

  it("omits Uncategorised when every product has a category", () => {
    expect(buildProductTabs(products.slice(0, 3)).map((tab) => tab.key)).toEqual([
      ALL_TAB,
      "books",
      "pens",
    ]);
  });

  it("falls back to All for unknown keys", () => {
    const tabs = buildProductTabs(products);
    expect(resolveTab(tabs, "pens")).toBe("pens");
    expect(resolveTab(tabs, "missing")).toBe(ALL_TAB);
    expect(resolveTab(tabs, null)).toBe(ALL_TAB);
  });

  it("filters products by tab", () => {
    expect(productsInTab(products, ALL_TAB)).toHaveLength(4);
    expect(productsInTab(products, "pens").map((product) => product.id)).toEqual(["1", "3"]);
    expect(productsInTab(products, UNCATEGORISED_TAB).map((product) => product.id)).toEqual(["4"]);
  });
});

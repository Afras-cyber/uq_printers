import { describe, expect, it } from "vitest";
import {
  toCatalogImage,
  toPastPaperFacets,
  toProductSummary,
  toServiceSummary,
  toStockState,
} from "./mappers";

describe("toStockState", () => {
  it.each([
    [null, 5, { state: "in" }],
    [0, 5, { state: "out" }],
    [3, 5, { state: "low", qty: 3 }],
    [5, 5, { state: "low", qty: 5 }],
    [6, 5, { state: "in" }],
    [2, null, { state: "in" }],
  ] as const)("stock %s, low at %s", (qty, lowAt, expected) => {
    expect(toStockState(qty, lowAt)).toEqual(expected);
  });
});

describe("toServiceSummary", () => {
  it("reads the price hint from config", () => {
    expect(
      toServiceSummary({
        slug: "photocopy-laminating",
        name: "Photocopy & laminating",
        summary: "Walk in or upload",
        config: { from_cents: 800, price_unit: "page", sizes: ["a4"] },
      }),
    ).toMatchObject({ fromCents: 800, priceUnit: "page" });
  });

  it("ignores a missing or malformed hint", () => {
    const base = { slug: "other", name: "Other", summary: null };
    expect(toServiceSummary({ ...base, config: { types: [] } })).toMatchObject({
      fromCents: null,
      priceUnit: null,
    });
    expect(toServiceSummary({ ...base, config: { from_cents: "60" } })).toMatchObject({
      fromCents: null,
    });
    expect(toServiceSummary({ ...base, config: [] })).toMatchObject({ fromCents: null });
  });
});

describe("toCatalogImage", () => {
  it("picks the lowest sort and falls back to the item name for alt text", () => {
    expect(
      toCatalogImage(
        [
          { path: "p/b.webp", alt: "Back", sort: 2 },
          { path: "p/a.webp", alt: "", sort: 1 },
        ],
        "A4 Exercise Book",
      ),
    ).toEqual({
      src: "https://placeholder.supabase.co/storage/v1/object/public/catalog/p/a.webp",
      alt: "A4 Exercise Book",
    });
    expect(toCatalogImage([], "x")).toBeNull();
  });
});

describe("toProductSummary", () => {
  it("maps a discounted low-stock product", () => {
    expect(
      toProductSummary({
        id: "p1",
        slug: "a4-exercise-book",
        name: "A4 Exercise Book 80 pages",
        kind: "stationery",
        price_cents: 18000,
        compare_at_cents: 22500,
        stock_qty: 2,
        low_stock_at: 5,
        product_images: [],
      }),
    ).toEqual({
      id: "p1",
      slug: "a4-exercise-book",
      name: "A4 Exercise Book 80 pages",
      kind: "stationery",
      priceCents: 18000,
      compareAtCents: 22500,
      stock: { state: "low", qty: 2 },
      maxQty: 2,
      image: null,
    });
  });

  it("caps unlimited and large stock at the line maximum", () => {
    const base = {
      id: "p2",
      slug: "papers",
      name: "Papers",
      kind: "past_paper" as const,
      price_cents: 60000,
      compare_at_cents: null,
      low_stock_at: null,
      product_images: [],
    };
    expect(toProductSummary({ ...base, stock_qty: null }).maxQty).toBe(99);
    expect(toProductSummary({ ...base, stock_qty: 500 }).maxQty).toBe(99);
    expect(toProductSummary({ ...base, stock_qty: 0 }).maxQty).toBe(0);
  });
});

describe("toPastPaperFacets", () => {
  it("dedupes, drops blanks and sorts naturally (years newest first)", () => {
    expect(
      toPastPaperFacets([
        { grade: "grade-10", subject: "maths", year: 2023, medium: "sinhala" },
        { grade: "grade-5", subject: "scholarship", year: 2024, medium: "sinhala" },
        { grade: "grade-10", subject: null, year: null, medium: "english" },
      ]),
    ).toEqual({
      grades: ["grade-5", "grade-10"],
      subjects: ["maths", "scholarship"],
      years: [2024, 2023],
      media: ["english", "sinhala"],
    });
  });
});

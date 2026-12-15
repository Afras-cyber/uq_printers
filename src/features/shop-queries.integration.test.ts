import { describe, expect, it } from "vitest";
import {
  getPastPaperFacets,
  getProduct,
  getProducts,
  getProductsByIds,
  getRelatedProducts,
} from "@/features/catalog/queries";
import { loadShopParams, toShopQuery } from "@/features/catalog/shop-params";

const query = (search: string) => toShopQuery(loadShopParams(search));

// Runs against the seeded hosted dev DB (supabase/seed.sql) as anon.
describe("shop queries (anon, hosted dev DB)", () => {
  it("lists published products only, with a total", async () => {
    const { items, total } = await getProducts(query(""));
    expect(total).toBeGreaterThanOrEqual(11);
    expect(items.map((p) => p.slug)).not.toContain("draft-scientific-calculator");
    // Popular: discounted products first.
    expect(items[0].compareAtCents).not.toBeNull();
  });

  it("prefix search matches partial words", async () => {
    const { items } = await getProducts(query("?q=ballp"));
    expect(items.map((p) => p.slug)).toEqual(["blue-ballpoint-pens-pack-of-10"]);
  });

  it("a top-level category includes its children", async () => {
    const { items } = await getProducts(query("?category=past-papers"));
    const slugs = items.map((p) => p.slug);
    expect(slugs).toContain("grade-5-past-papers-2024"); // child: Grade 5 Scholarship
    expect(slugs).toContain("ol-mathematics-past-papers-2023-english"); // child: G.C.E. O/L
    expect(items.every((p) => p.kind === "past_paper")).toBe(true);
  });

  it("past-paper filters narrow the list and facets come from the data", async () => {
    const { items } = await getProducts(query("?category=past-papers&medium=english&year=2023"));
    expect(items.map((p) => p.slug)).toEqual(["ol-mathematics-past-papers-2023-english"]);

    const facets = await getPastPaperFacets();
    expect(facets.grades).toEqual(expect.arrayContaining(["grade-5", "grade-10", "grade-11"]));
    expect(facets.years[0]).toBeGreaterThanOrEqual(2024);
  });

  it("sorts by price", async () => {
    const { items } = await getProducts(query("?sort=price-asc"));
    const prices = items.map((p) => p.priceCents);
    expect(prices).toEqual(prices.toSorted((a, b) => a - b));
  });

  it("product detail, related products and fresh cart prices", async () => {
    const result = await getProduct("grade-10-maths-past-papers-2023");
    if (!result || !("product" in result)) throw new Error("product missing");
    expect(result.product).toMatchObject({
      kind: "past_paper",
      grade: "grade-10",
      stock: { state: "out" },
      maxQty: 0,
      category: { slug: "past-papers" },
    });

    const related = await getRelatedProducts(result.product);
    expect(related.length).toBeGreaterThan(0);
    expect(related.map((p) => p.id)).not.toContain(result.product.id);

    const lines = await getProductsByIds([
      result.product.id,
      "00000000-0000-4000-8000-000000000000",
    ]);
    expect(lines.map((p) => p.id)).toEqual([result.product.id]);
  });

  it("unknown and unpublished slugs are not found", async () => {
    expect(await getProduct("no-such-product")).toBeNull();
    expect(await getProduct("draft-scientific-calculator")).toBeNull();
  });
});

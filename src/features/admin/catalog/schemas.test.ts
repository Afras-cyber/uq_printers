import { describe, expect, it } from "vitest";
import { categorySchema, galleryDesignSchema, productImportSchema, productSchema, stockAdjustmentSchema } from "./schemas";

describe("admin catalogue schemas", () => {
  it("validates product cents and rejects invalid compare-at prices", () => {
    const base = {
      slug: "a4-exercise-book",
      name: "A4 exercise book",
      description: "",
      categoryId: "11111111-1111-4111-8111-111111111111",
      kind: "stationery" as const,
      priceRupees: 250,
      compareAtRupees: 300,
      stockQty: 12,
      lowStockAt: 3,
      isPublished: true,
    };
    expect(productSchema.safeParse(base).success).toBe(true);
    expect(productSchema.safeParse({ ...base, compareAtRupees: 200 }).success).toBe(false);
  });

  it("validates stock adjustments and reason", () => {
    expect(stockAdjustmentSchema.safeParse({
      productId: "11111111-1111-4111-8111-111111111111",
      quantity: -2,
      reason: "Damaged stock",
    }).success).toBe(true);
    expect(stockAdjustmentSchema.safeParse({
      productId: "11111111-1111-4111-8111-111111111111",
      quantity: 1,
      reason: "x",
    }).success).toBe(false);
  });

  it("validates categories and gallery designs", () => {
    expect(categorySchema.safeParse({
      slug: "school-books",
      name: "School books",
      kind: "school_book",
      parentId: null,
      sort: 1,
      isActive: true,
    }).success).toBe(true);
    expect(galleryDesignSchema.safeParse({
      slug: "wedding-card",
      title: "Wedding card",
      description: "",
      serviceSlug: "invitations",
      sizes: ["A5"],
      papers: ["Ivory"],
      finishes: ["None"],
      languages: ["English"],
      colours: ["Gold"],
      occasions: ["Wedding"],
      pinned: false,
      isPublished: true,
    }).success).toBe(true);
  });

  it("validates bounded CSV import rows", () => {
    expect(productImportSchema.safeParse({
      rows: [{
        slug: "pencil",
        name: "Pencil",
        kind: "stationery",
        categorySlug: "stationery",
        priceCents: 500,
        stockQty: 20,
        isPublished: true,
      }],
    }).success).toBe(true);
  });
});

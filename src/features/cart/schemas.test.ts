import { describe, expect, it } from "vitest";
import { couponCodeSchema, previewTotalsSchema } from "./schemas";

const A = "11111111-1111-4111-8111-111111111111";

describe("couponCodeSchema", () => {
  it("trims and upper-cases what the customer typed", () => {
    expect(couponCodeSchema.parse("  save10 ")).toBe("SAVE10");
  });

  it("rejects codes the coupons table could never hold", () => {
    for (const bad of ["", "AB", "SAVE 10", "SAVE%", "X".repeat(33)]) {
      expect(couponCodeSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("previewTotalsSchema", () => {
  it("accepts ids and quantities only, dropping any price the browser adds", () => {
    const parsed = previewTotalsSchema.parse({
      items: [{ productId: A, qty: 2, priceCents: 1 }],
      couponCode: "save10",
      subtotalCents: 1,
    });
    expect(parsed).toEqual({ items: [{ productId: A, qty: 2 }], couponCode: "SAVE10" });
  });

  it("rejects an empty cart, bad quantities and unknown choices", () => {
    expect(previewTotalsSchema.safeParse({ items: [] }).success).toBe(false);
    expect(previewTotalsSchema.safeParse({ items: [{ productId: A, qty: 100 }] }).success).toBe(
      false,
    );
    expect(
      previewTotalsSchema.safeParse({ items: [{ productId: A, qty: 1 }], paymentMethod: "card" })
        .success,
    ).toBe(false);
  });
});

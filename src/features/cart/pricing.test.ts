import { describe, expect, it } from "vitest";
import { isPurchasable, parsePricing } from "./pricing";
import { A, B, rpcPricing } from "./pricing.fixtures";

describe("parsePricing", () => {
  it("maps the preview_totals jsonb to camelCase", () => {
    const preview = parsePricing(rpcPricing());
    expect(preview).toMatchObject({
      subtotalCents: 36000,
      discountCents: 7200,
      totalCents: 28800,
      offer: { title: "20% off books", viaCoupon: false },
      coupon: null,
      freeDelivery: null,
    });
    expect(preview.lines[0]).toEqual({
      productId: A,
      name: "A4 Exercise Book",
      unitPriceCents: 18000,
      qty: 2,
      lineTotalCents: 36000,
      stockQty: 10,
      inStock: true,
    });
  });

  it("labels free delivery with the global banner, else the offer title", () => {
    const global = parsePricing(
      rpcPricing({
        free_delivery: {
          source: "global",
          offer_id: null,
          title: null,
          banner: "Free delivery week",
        },
      }),
    );
    expect(global.freeDelivery).toEqual({ source: "global", label: "Free delivery week" });
    const offer = parsePricing(
      rpcPricing({
        free_delivery: { source: "offer", offer_id: B, title: "Ship free", banner: null },
      }),
    );
    expect(offer.freeDelivery).toEqual({ source: "offer", label: "Ship free" });
  });

  it("throws on an unexpected shape", () => {
    expect(() => parsePricing({ ...rpcPricing(), total_cents: "288" })).toThrow();
    expect(() => parsePricing(rpcPricing({ coupon: { code: "X", status: "weird" } }))).toThrow();
  });
});

describe("isPurchasable", () => {
  it("is false when a product is gone or a line exceeds stock", () => {
    expect(isPurchasable(parsePricing(rpcPricing()))).toBe(true);
    expect(isPurchasable(parsePricing(rpcPricing({ unavailable_product_ids: [B] })))).toBe(false);
    const short = rpcPricing();
    short.lines[0] = { ...short.lines[0], stock_qty: 1, in_stock: false };
    expect(isPurchasable(parsePricing(short))).toBe(false);
  });
});

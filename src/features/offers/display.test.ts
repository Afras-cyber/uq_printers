import { describe, expect, it } from "vitest";
import { discountPercent, offerHref } from "./display";
import type { Offer, OfferTarget } from "./types";

const offer = (targets: OfferTarget[]): Offer => ({
  id: "o1",
  title: "Sale",
  kind: "percent",
  value: 20,
  startsAt: "2026-12-01T00:00:00Z",
  endsAt: null,
  showBanner: false,
  bannerText: null,
  minSubtotalCents: null,
  maxDiscountCents: null,
  autoApply: true,
  targets,
});
const target = (type: OfferTarget["type"], ref: string | null = null, isExclusion = false) => ({
  type,
  ref,
  isExclusion,
});

describe("offerHref", () => {
  it("links a single-service offer to that service", () => {
    expect(offerHref(offer([target("service", "invitations")]))).toBe("/services/invitations");
  });

  it("links product offers to the shop, ignoring exclusions", () => {
    expect(
      offerHref(offer([target("all_products"), target("product_kind", "past_paper", true)])),
    ).toBe("/shop");
  });

  it("falls back to /offers for broad or mixed offers", () => {
    expect(offerHref(offer([]))).toBe("/offers");
    expect(offerHref(offer([target("all")]))).toBe("/offers");
    expect(offerHref(offer([target("service", "invitations"), target("product", "p1")]))).toBe(
      "/offers",
    );
  });
});

describe("discountPercent", () => {
  it("rounds the saving", () => {
    expect(discountPercent(18000, 22500)).toBe(20);
    expect(discountPercent(9900, 10000)).toBe(1);
  });

  it("returns null without a real saving", () => {
    expect(discountPercent(18000, null)).toBeNull();
    expect(discountPercent(18000, 18000)).toBeNull();
    expect(discountPercent(18000, 10000)).toBeNull();
    expect(discountPercent(9990, 10000)).toBeNull();
  });
});

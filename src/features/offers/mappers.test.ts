import { describe, expect, it } from "vitest";
import { pickBannerOffer, toOffer } from "./mappers";
import type { Offer } from "./types";

const now = new Date("2026-12-11T10:00:00Z");

function offer(overrides: Partial<Offer>): Offer {
  return {
    id: "o",
    title: "Offer",
    kind: "percent",
    value: 10,
    startsAt: "2026-12-01T00:00:00Z",
    endsAt: "2026-12-31T00:00:00Z",
    showBanner: true,
    bannerText: "Sale",
    minSubtotalCents: null,
    maxDiscountCents: null,
    autoApply: true,
    targets: [],
    ...overrides,
  };
}

describe("pickBannerOffer", () => {
  it("shows the banner offer that ends soonest, open-ended last", () => {
    const offers = [
      offer({ id: "open-ended", endsAt: null }),
      offer({ id: "later", endsAt: "2026-12-30T00:00:00Z" }),
      offer({ id: "sooner", endsAt: "2026-12-15T00:00:00Z" }),
      offer({ id: "no-banner", endsAt: "2026-12-12T00:00:00Z", showBanner: false }),
    ];
    expect(pickBannerOffer(offers, now)?.id).toBe("sooner");
    expect(pickBannerOffer([offers[0]!], now)?.id).toBe("open-ended");
  });

  it("skips offers outside their window (the list may be cached)", () => {
    const offers = [
      offer({ id: "ended", endsAt: "2026-12-11T09:59:59Z" }),
      offer({ id: "future", startsAt: "2026-12-12T00:00:00Z" }),
    ];
    expect(pickBannerOffer(offers, now)).toBeNull();
  });
});

describe("toOffer", () => {
  it("maps targets including exclusions", () => {
    const mapped = toOffer({
      id: "o2",
      title: "Back to school 10% off",
      kind: "percent",
      value: 10,
      starts_at: "2026-12-10T00:00:00Z",
      ends_at: null,
      show_banner: false,
      banner_text: null,
      min_subtotal_cents: null,
      max_discount_cents: 50000,
      auto_apply: false,
      offer_targets: [
        { target_type: "all_products", target_ref: null, is_exclusion: false },
        { target_type: "product_kind", target_ref: "past_paper", is_exclusion: true },
      ],
    });
    expect(mapped).toMatchObject({ endsAt: null, autoApply: false, maxDiscountCents: 50000 });
    expect(mapped.targets).toEqual([
      { type: "all_products", ref: null, isExclusion: false },
      { type: "product_kind", ref: "past_paper", isExclusion: true },
    ]);
  });
});

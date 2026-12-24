import { describe, expect, it } from "vitest";
import { couponStats, offerStatus, parseOfferTab, timelineBar } from "./status";

const now = new Date("2026-12-18T06:00:00Z");
const offer = (starts_at: string, ends_at: string | null, is_active = true) => ({
  starts_at,
  ends_at,
  is_active,
});

describe("offerStatus", () => {
  it("classifies by switch and window", () => {
    expect(offerStatus(offer("2026-12-01T00:00:00Z", null), now)).toBe("active");
    expect(offerStatus(offer("2026-12-20T00:00:00Z", null), now)).toBe("upcoming");
    expect(offerStatus(offer("2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z"), now)).toBe("ended");
    expect(offerStatus(offer("2026-12-01T00:00:00Z", null, false), now)).toBe("off");
  });

  it("falls back to the active tab", () => {
    expect(parseOfferTab("upcoming")).toBe("upcoming");
    expect(parseOfferTab("nope")).toBe("active");
    expect(parseOfferTab(undefined)).toBe("active");
  });
});

describe("timelineBar", () => {
  const from = new Date("2026-12-01T00:00:00Z");
  it("places an offer on the strip", () => {
    expect(timelineBar(offer("2026-12-15T00:00:00Z", "2026-12-29T00:00:00Z"), from, 28)).toEqual({
      left: 50,
      width: 50,
      openEnded: false,
    });
  });
  it("clips offers that start before or run past the strip", () => {
    expect(timelineBar(offer("2026-11-01T00:00:00Z", null), from, 28)).toEqual({
      left: 0,
      width: 100,
      openEnded: true,
    });
  });
  it("hides offers outside the strip", () => {
    expect(timelineBar(offer("2026-10-01T00:00:00Z", "2026-11-01T00:00:00Z"), from, 28)).toBeNull();
    expect(timelineBar(offer("2027-02-01T00:00:00Z", null), from, 28)).toBeNull();
  });
});

describe("couponStats", () => {
  it("counts uses, customers and the discount on live orders", () => {
    const stats = couponStats(
      "c1",
      [
        { coupon_id: "c1", phone: "+94770000001" },
        { coupon_id: "c1", phone: "+94770000001" },
        { coupon_id: "c1", phone: "+94770000002" },
        { coupon_id: "c2", phone: "+94770000003" },
      ],
      [
        { coupon_id: "c1", discount_cents: 1000, status: "completed" },
        { coupon_id: "c1", discount_cents: 500, status: "cancelled" },
        { coupon_id: "c1", discount_cents: 700, status: "received" },
      ],
    );
    expect(stats).toEqual({ uses: 3, customers: 2, orders: 2, discountCents: 1700 });
  });
});

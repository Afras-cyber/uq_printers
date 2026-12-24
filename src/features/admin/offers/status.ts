export type OfferStatus = "active" | "upcoming" | "ended" | "off";
export const OFFER_TABS = ["active", "upcoming", "ended", "off"] as const;

type Window = { is_active: boolean; starts_at: string; ends_at: string | null };

export function offerStatus(offer: Window, now: Date): OfferStatus {
  if (!offer.is_active) return "off";
  if (new Date(offer.starts_at) > now) return "upcoming";
  if (offer.ends_at && new Date(offer.ends_at) <= now) return "ended";
  return "active";
}

export function parseOfferTab(value: unknown): OfferStatus {
  return OFFER_TABS.includes(value as OfferStatus) ? (value as OfferStatus) : "active";
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const TIMELINE_DAYS = 56;

/**
 * Position of an offer on the 8-week calendar strip that starts at `from`, as percentages.
 * Null when the offer does not touch the strip. Open-ended offers run to the right edge.
 */
export function timelineBar(offer: Window, from: Date, days = TIMELINE_DAYS) {
  const start = from.getTime();
  const end = start + days * DAY_MS;
  const offerStart = new Date(offer.starts_at).getTime();
  const offerEnd = offer.ends_at ? new Date(offer.ends_at).getTime() : Number.POSITIVE_INFINITY;
  if (offerEnd <= start || offerStart >= end) return null;
  const left = Math.max(0, (offerStart - start) / (end - start));
  const right = Math.min(1, (offerEnd - start) / (end - start));
  return {
    left: Math.round(left * 1000) / 10,
    width: Math.max(1, Math.round((right - left) * 1000) / 10),
    openEnded: offer.ends_at === null || offerEnd > end,
  };
}

type Redemption = { coupon_id: string; phone: string };
type CouponOrder = { coupon_id: string | null; discount_cents: number; status: string };
const NOT_COUNTED = new Set(["cancelled", "declined", "expired"]);

/** Coupon usage: redemptions, distinct customers, and the discount given on live orders. */
export function couponStats(couponId: string, redemptions: Redemption[], orders: CouponOrder[]) {
  const mine = redemptions.filter((row) => row.coupon_id === couponId);
  const counted = orders.filter(
    (order) => order.coupon_id === couponId && !NOT_COUNTED.has(order.status),
  );
  return {
    uses: mine.length,
    customers: new Set(mine.map((row) => row.phone)).size,
    orders: counted.length,
    discountCents: counted.reduce((sum, order) => sum + order.discount_cents, 0),
  };
}

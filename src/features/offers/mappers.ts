import type { Database } from "@/types/database";
import type { Offer } from "./types";

type Tables = Database["public"]["Tables"];
export type OfferRow = Pick<
  Tables["offers"]["Row"],
  | "id"
  | "title"
  | "kind"
  | "value"
  | "starts_at"
  | "ends_at"
  | "show_banner"
  | "banner_text"
  | "min_subtotal_cents"
  | "max_discount_cents"
  | "auto_apply"
> & {
  offer_targets: Pick<
    Tables["offer_targets"]["Row"],
    "target_type" | "target_ref" | "is_exclusion"
  >[];
};

export function toOffer(row: OfferRow): Offer {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    value: row.value,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    showBanner: row.show_banner,
    bannerText: row.banner_text,
    minSubtotalCents: row.min_subtotal_cents,
    maxDiscountCents: row.max_discount_cents,
    autoApply: row.auto_apply,
    targets: row.offer_targets.map((t) => ({
      type: t.target_type,
      ref: t.target_ref,
      isExclusion: t.is_exclusion,
    })),
  };
}

/** The list is cached for minutes, so check the date window again against `now`. */
export const isLive = (offer: Offer, now: Date) =>
  Date.parse(offer.startsAt) <= now.getTime() &&
  (offer.endsAt === null || Date.parse(offer.endsAt) > now.getTime());

/**
 * Plan §8.5: the OfferBar shows the live `show_banner` offer that ends soonest (open-ended
 * offers last). The list is cached, so the window is checked again against `now`.
 */
export function pickBannerOffer(offers: Offer[], now: Date): Offer | null {
  const endTime = (offer: Offer) => (offer.endsAt ? Date.parse(offer.endsAt) : Infinity);
  return (
    offers
      .filter((offer) => offer.showBanner && isLive(offer, now))
      .toSorted((a, b) => endTime(a) - endTime(b))[0] ?? null
  );
}

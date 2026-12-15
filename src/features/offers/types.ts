import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type OfferTarget = {
  type: Enums["offer_target_type"];
  /** Service slug, product kind, or category / product / design id; null for broad targets. */
  ref: string | null;
  isExclusion: boolean;
};

export type Offer = {
  id: string;
  title: string;
  kind: Enums["offer_kind"];
  /** percent: 1..100; fixed: discount in cents; free_delivery: 0. */
  value: number;
  startsAt: string;
  endsAt: string | null;
  showBanner: boolean;
  bannerText: string | null;
  minSubtotalCents: number | null;
  maxDiscountCents: number | null;
  /** false = needs a coupon code. */
  autoApply: boolean;
  targets: OfferTarget[];
};

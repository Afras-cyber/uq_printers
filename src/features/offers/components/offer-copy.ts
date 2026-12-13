import { formatLKR } from "@/lib/money";
import type { Offer } from "../types";

type OffersT = (
  key: "badge" | "description" | "minSubtotal",
  values: Record<string, string | number>,
) => string;

/** Badge ("20% OFF", "Rs. 100 OFF", "FREE") and card description for an offer. */
export function offerCopy(offer: Offer, t: OffersT) {
  const values = {
    kind: offer.kind,
    value: offer.value,
    amount: formatLKR(offer.value, { cents: "auto" }),
  };
  const lines = [
    offer.bannerText && offer.bannerText !== offer.title
      ? offer.bannerText
      : t("description", { ...values, auto: String(offer.autoApply) }),
  ];
  if (offer.minSubtotalCents) {
    lines.push(t("minSubtotal", { amount: formatLKR(offer.minSubtotalCents, { cents: "auto" }) }));
  }
  return { badge: t("badge", values), description: lines.join(" ") };
}

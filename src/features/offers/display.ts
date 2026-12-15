import type { Offer } from "./types";

/** Where an offer card links: the one service it covers, the shop for product offers, else /offers. */
export function offerHref(offer: Offer): string {
  const included = offer.targets.filter((t) => !t.isExclusion);
  const [only] = included;
  if (included.length === 1 && only.type === "service" && only.ref) {
    return `/services/${only.ref}`;
  }
  const productTypes = new Set(["all_products", "product_kind", "category", "product"]);
  if (included.length > 0 && included.every((t) => productTypes.has(t.type))) return "/shop";
  return "/offers";
}

/** Product cards show the saving as a whole percentage ("20% OFF"); null when there is none. */
export function discountPercent(priceCents: number, compareAtCents: number | null): number | null {
  if (compareAtCents === null || compareAtCents <= priceCents || compareAtCents <= 0) return null;
  const percent = Math.round(((compareAtCents - priceCents) / compareAtCents) * 100);
  return percent > 0 ? percent : null;
}

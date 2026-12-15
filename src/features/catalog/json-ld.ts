import { BUSINESS_ID } from "@/features/shop-status/json-ld";
import { absoluteUrl } from "@/lib/seo";
import type { ProductDetail } from "./types";

const availability = {
  in: "https://schema.org/InStock",
  low: "https://schema.org/LimitedAvailability",
  out: "https://schema.org/OutOfStock",
} as const;

/** Plan §13 Product with an LKR offer; the price is the shelf price (offers apply at checkout). */
export function productJsonLd(product: ProductDetail) {
  const url = absoluteUrl(`/shop/${product.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.slug,
    url,
    category: product.category.name,
    ...(product.description && { description: product.description }),
    ...(product.images.length > 0 && { image: product.images.map((image) => image.src) }),
    offers: {
      "@type": "Offer",
      url,
      price: (product.priceCents / 100).toFixed(2),
      priceCurrency: "LKR",
      availability: availability[product.stock.state],
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": BUSINESS_ID },
    },
  };
}

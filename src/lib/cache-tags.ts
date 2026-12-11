// Cache tags for 'use cache' reads. Admin actions call revalidateTag(tag, "max") (or
// updateTag) with these, so edits reach customers without a redeploy.
export const cacheTags = {
  shopInfo: "shop-info", // shop_settings, opening_hours, closures
  services: "services",
  catalog: "catalog", // categories, products, product_images
  gallery: "gallery", // gallery_designs, design_images
  offers: "offers", // offers, offer_targets
} as const;

export const productTag = (id: string) => `product:${id}`;
export const designTag = (id: string) => `design:${id}`;

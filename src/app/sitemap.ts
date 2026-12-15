import type { MetadataRoute } from "next";
import { getCategories, getProductIndex, getServices } from "@/features/catalog/queries";
import { getDesignIndex } from "@/features/gallery/queries";
import { absoluteUrl } from "@/lib/seo";

const staticPaths = [
  "/",
  "/services",
  "/gallery",
  "/shop",
  "/offers",
  "/contact",
  "/faq",
  "/about",
  "/delivery",
  "/privacy",
  "/terms",
  "/refunds",
];

/**
 * Plan §13: public pages, services, main shop categories, every published product and
 * gallery design. Private routes are never listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [services, categories, products, designs] = await Promise.all([
    getServices(),
    getCategories(),
    getProductIndex(),
    getDesignIndex(),
  ]);

  return [
    ...staticPaths.map((path) => ({ url: absoluteUrl(path) })),
    ...services.map((service) => ({ url: absoluteUrl(`/services/${service.slug}`) })),
    ...categories
      .filter((category) => category.parentId === null)
      .map((category) => ({ url: absoluteUrl(`/shop?category=${category.slug}`) })),
    ...products.map((product) => ({
      url: absoluteUrl(`/shop/${product.slug}`),
      lastModified: product.updatedAt,
    })),
    ...designs.map((design) => ({
      url: absoluteUrl(`/gallery/${design.slug}`),
      lastModified: design.updatedAt,
    })),
  ];
}

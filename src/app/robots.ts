import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

// Plan §13: everything public is crawlable; private and transactional routes are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/track", "/order", "/checkout", "/cart", "/ui"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}

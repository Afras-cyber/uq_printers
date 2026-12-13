import { absoluteUrl } from "@/lib/seo";
import type { DesignDetail } from "./types";

/** Plan §13: gallery designs as CreativeWork (with images when there are any). */
export function designJsonLd(design: DesignDetail, labels: { occasion?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: design.title,
    url: absoluteUrl(`/gallery/${design.slug}`),
    ...(design.description && { description: design.description }),
    ...(labels.occasion && { genre: labels.occasion }),
    ...(design.images.length > 0 && { image: design.images.map((image) => image.src) }),
    creator: { "@id": absoluteUrl("/#business") },
  };
}

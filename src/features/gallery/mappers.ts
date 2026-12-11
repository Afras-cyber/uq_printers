import { toCatalogImage, type ImageRow } from "@/features/catalog/mappers";
import type { Database } from "@/types/database";
import type { DesignSummary } from "./types";

export type DesignRow = Pick<
  Database["public"]["Tables"]["gallery_designs"]["Row"],
  | "id"
  | "slug"
  | "title"
  | "service_slug"
  | "occasions"
  | "sizes"
  | "papers"
  | "finishes"
  | "pinned"
> & { design_images: ImageRow[] };

export function toDesignSummary(row: DesignRow): DesignSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    serviceSlug: row.service_slug,
    occasions: row.occasions,
    sizes: row.sizes,
    papers: row.papers,
    finishes: row.finishes,
    pinned: row.pinned,
    image: toCatalogImage(row.design_images, row.title),
  };
}

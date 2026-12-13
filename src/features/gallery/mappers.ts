import { toCatalogImage, type ImageRow } from "@/features/catalog/mappers";
import { catalogImageUrl } from "@/lib/storage";
import type { Database } from "@/types/database";
import type { DesignDetail, DesignSummary, GalleryFacets } from "./types";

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
  | "languages"
  | "colours"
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
    languages: row.languages,
    colours: row.colours,
    pinned: row.pinned,
    image: toCatalogImage(row.design_images, row.title),
  };
}

export type DesignDetailRow = DesignRow &
  Pick<Database["public"]["Tables"]["gallery_designs"]["Row"], "description">;

export function toDesignDetail(row: DesignDetailRow): DesignDetail {
  return {
    ...toDesignSummary(row),
    description: row.description,
    images: row.design_images
      .toSorted((a, b) => a.sort - b.sort)
      .map((image) => ({ src: catalogImageUrl(image.path), alt: image.alt || row.title })),
  };
}

// Preferred chip order; values not listed (added later by staff) follow alphabetically.
const preferred: Partial<Record<keyof GalleryFacets, string[]>> = {
  occasion: ["wedding", "birthday", "baby-shower", "religious", "certificates", "posters-flyers"],
  size: ["a6", "a5", "a4", "dl", "custom"],
  language: ["sinhala", "tamil", "english", "multi-language"],
  colour: ["ivory", "black", "red", "gold", "blue", "green", "pink"],
};

function order(key: keyof GalleryFacets, values: Set<string>) {
  const rank = (v: string) => {
    const i = preferred[key]?.indexOf(v) ?? -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  // "other" always last.
  return [...values].toSorted(
    (a, b) =>
      Number(a === "other") - Number(b === "other") || rank(a) - rank(b) || a.localeCompare(b),
  );
}

type FacetRow = Pick<
  Database["public"]["Tables"]["gallery_designs"]["Row"],
  "service_slug" | "occasions" | "sizes" | "papers" | "finishes" | "colours" | "languages"
>;

export function toGalleryFacets(rows: FacetRow[]): GalleryFacets {
  const collect = (pick: (row: FacetRow) => string[]) => new Set(rows.flatMap(pick));
  return {
    service: order(
      "service",
      collect((r) => [r.service_slug]),
    ),
    occasion: order(
      "occasion",
      collect((r) => r.occasions),
    ),
    size: order(
      "size",
      collect((r) => r.sizes),
    ),
    paper: order(
      "paper",
      collect((r) => r.papers),
    ),
    finish: order(
      "finish",
      collect((r) => r.finishes),
    ),
    colour: order(
      "colour",
      collect((r) => r.colours),
    ),
    language: order(
      "language",
      collect((r) => r.languages),
    ),
  };
}

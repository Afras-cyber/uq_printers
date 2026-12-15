import type { CatalogImage } from "@/features/catalog/types";

/** Card data for gallery grids and the home Trending strip. Option values are slugs. */
export type DesignSummary = {
  id: string;
  slug: string;
  title: string;
  serviceSlug: string;
  occasions: string[];
  sizes: string[];
  papers: string[];
  finishes: string[];
  languages: string[];
  colours: string[];
  pinned: boolean;
  image: CatalogImage | null;
};

/** Design page: card data plus description and every image. */
export type DesignDetail = DesignSummary & { description: string | null; images: CatalogImage[] };

/** One gallery page; `nextCursor` is null on the last page, `total` only on the first. */
export type GalleryPage = {
  items: DesignSummary[];
  nextCursor: string | null;
  total: number | null;
};

/** Filter-sheet options, taken from published designs (Plan §8.9: no code change for new values). */
export type GalleryFacets = Record<
  "service" | "occasion" | "size" | "paper" | "finish" | "colour" | "language",
  string[]
>;

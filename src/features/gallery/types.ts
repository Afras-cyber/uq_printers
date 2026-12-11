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
  pinned: boolean;
  image: CatalogImage | null;
};

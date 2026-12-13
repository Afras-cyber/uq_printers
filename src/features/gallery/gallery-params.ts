import { createLoader, parseAsArrayOf, parseAsString, parseAsStringLiteral } from "nuqs/server";

export const gallerySorts = ["trending", "newest", "popular"] as const;
export type GallerySort = (typeof gallerySorts)[number];

/** Filter-sheet facets, in sheet order; each maps to a GIN-indexed text[] column. */
export const facetKeys = ["occasion", "size", "paper", "finish", "colour", "language"] as const;
export type FacetKey = (typeof facetKeys)[number];
export const facetColumns = {
  occasion: "occasions",
  size: "sizes",
  paper: "papers",
  finish: "finishes",
  colour: "colours",
  language: "languages",
} as const satisfies Record<FacetKey, string>;

const list = parseAsArrayOf(parseAsString).withDefault([]);

/**
 * /gallery URL state (Plan §8.9), shared by the server page (createLoader), the client
 * filter UI (useQueryStates) and /api/gallery. Facets are comma lists: OR within a facet,
 * AND across facets.
 */
export const galleryParams = {
  service: parseAsString.withDefault(""),
  occasion: list,
  size: list,
  paper: list,
  finish: list,
  colour: list,
  language: list,
  sort: parseAsStringLiteral(gallerySorts).withDefault("trending"),
  view: parseAsStringLiteral(["grid", "list"] as const).withDefault("grid"),
};

export const loadGalleryParams = createLoader(galleryParams);

export type GalleryQuery = { service: string; sort: GallerySort } & Record<FacetKey, string[]>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const clean = (values: string[]) =>
  [...new Set(values.filter((v) => SLUG.test(v)))].toSorted().slice(0, 12);

/** Valid slugs only, deduped and sorted, so equal filters share one cache entry. */
export function toGalleryQuery(
  params: Awaited<ReturnType<typeof loadGalleryParams>>,
): GalleryQuery {
  return {
    service: SLUG.test(params.service) ? params.service : "",
    occasion: clean(params.occasion),
    size: clean(params.size),
    paper: clean(params.paper),
    finish: clean(params.finish),
    colour: clean(params.colour),
    language: clean(params.language),
    sort: params.sort,
  };
}

/** Values shown as removable pills and counted on the Filters button (occasion has its chips). */
export function sheetFilterCount(query: Pick<GalleryQuery, FacetKey>) {
  return facetKeys.filter((k) => k !== "occasion").reduce((n, k) => n + query[k].length, 0);
}

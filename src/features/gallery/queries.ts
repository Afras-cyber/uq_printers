import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags, designTag } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import { decodeCursor, encodeCursor } from "./cursor";
import { facetColumns, facetKeys, type GalleryQuery, type GallerySort } from "./gallery-params";
import { toDesignDetail, toDesignSummary, toGalleryFacets } from "./mappers";
import type { DesignDetail, DesignSummary, GalleryFacets, GalleryPage } from "./types";

const DESIGN_SUMMARY_COLUMNS =
  "id, slug, title, service_slug, occasions, sizes, papers, finishes, languages, colours, pinned, design_images(path, alt, sort)";

export const GALLERY_PAGE_SIZE = 12;

const tagDesigns = (designs: { id: string }[]) => {
  if (designs.length > 0) cacheTag(...designs.map((d) => designTag(d.id)));
};

/**
 * Home Trending strip: top designs by trend_score (Plan §8.8; pinned designs score +1000).
 * trend_score is recalculated hourly by pg_cron, so an hourly cache matches.
 */
export async function getTrendingDesigns(limit = 6): Promise<DesignSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const { data, error } = await createPublicClient()
    .from("gallery_designs")
    .select(DESIGN_SUMMARY_COLUMNS)
    .order("trend_score", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw new QueryError("getTrendingDesigns", error);

  const designs = data.map(toDesignSummary);
  tagDesigns(designs);
  return designs;
}

/** "Recent work" on a service page: that service's designs, highest trend score first. */
export async function getServiceDesigns(serviceSlug: string, limit = 4): Promise<DesignSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const { data, error } = await createPublicClient()
    .from("gallery_designs")
    .select(DESIGN_SUMMARY_COLUMNS)
    .eq("service_slug", serviceSlug)
    .order("trend_score", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw new QueryError("getServiceDesigns", error);

  const designs = data.map(toDesignSummary);
  tagDesigns(designs);
  return designs;
}

// Keyset columns match the partial indexes from the gallery migration (sort desc, id asc).
// "Popular" uses all-time views: PostgREST cannot order by view_count + quote_count.
const sortColumns = {
  trending: "trend_score",
  newest: "created_at",
  popular: "view_count",
} as const satisfies Record<GallerySort, string>;

/**
 * One page of the filtered gallery (Plan §8.9): `&&` overlap within a facet, AND across
 * facets, keyset pagination by the sort column and id. Each filter + cursor is a cache entry.
 */
export async function getGalleryPage(
  query: GalleryQuery,
  cursorParam: string | null,
  limit = GALLERY_PAGE_SIZE,
): Promise<GalleryPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const column = sortColumns[query.sort];
  const cursor = decodeCursor(cursorParam, query.sort);
  const supabase = createPublicClient();

  // count only for the first page ("48 designs"); later pages just continue.
  let request = supabase
    .from("gallery_designs")
    .select(`${DESIGN_SUMMARY_COLUMNS}, trend_score, created_at, view_count`, {
      count: cursor ? undefined : "exact",
    });
  if (query.service) request = request.eq("service_slug", query.service);
  for (const key of facetKeys) {
    if (query[key].length > 0) request = request.overlaps(facetColumns[key], query[key]);
  }
  if (cursor) {
    // decodeCursor only lets a finite number or ISO timestamp and a uuid through.
    const v = typeof cursor.v === "number" ? cursor.v : `"${cursor.v}"`;
    request = request.or(`${column}.lt.${v},and(${column}.eq.${v},id.gt.${cursor.id})`);
  }

  const { data, error, count } = await request
    .order(column, { ascending: false })
    .order("id", { ascending: true })
    .limit(limit + 1);
  if (error) throw new QueryError("getGalleryPage", error);

  const rows = data.slice(0, limit);
  const last = rows.at(-1);
  const nextCursor =
    data.length > limit && last ? encodeCursor({ v: last[column], id: last.id }) : null;
  const items = rows.map(toDesignSummary);
  tagDesigns(items);
  return { items, nextCursor, total: cursor ? null : (count ?? items.length) };
}

/** Distinct option values across published designs, for chips and the filter sheet. */
export async function getGalleryFacets(): Promise<GalleryFacets> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const { data, error } = await createPublicClient()
    .from("gallery_designs")
    .select("service_slug, occasions, sizes, papers, finishes, colours, languages");
  if (error) throw new QueryError("getGalleryFacets", error);
  return toGalleryFacets(data);
}

/** Design page by slug; a renamed design is found by its old slug and returned as a redirect. */
export async function getDesign(
  slug: string,
): Promise<{ design: DesignDetail } | { redirectTo: string } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("gallery_designs")
    .select(`${DESIGN_SUMMARY_COLUMNS}, description`)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new QueryError("getDesign", error);
  if (data) {
    cacheTag(designTag(data.id));
    return { design: toDesignDetail(data) };
  }

  const renamed = await supabase
    .from("gallery_designs")
    .select("slug")
    .contains("old_slugs", [slug])
    .limit(1)
    .maybeSingle();
  if (renamed.error) throw new QueryError("getDesign.oldSlug", renamed.error);
  return renamed.data ? { redirectTo: renamed.data.slug } : null;
}

/** "Similar designs": same service, sharing an occasion when it has one; trending first. */
export async function getSimilarDesigns(
  design: DesignSummary,
  limit = 4,
): Promise<DesignSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  let request = createPublicClient()
    .from("gallery_designs")
    .select(DESIGN_SUMMARY_COLUMNS)
    .eq("service_slug", design.serviceSlug)
    .neq("id", design.id);
  if (design.occasions.length > 0) request = request.overlaps("occasions", design.occasions);

  const { data, error } = await request
    .order("trend_score", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw new QueryError("getSimilarDesigns", error);
  const designs = data.map(toDesignSummary);
  tagDesigns(designs);
  return designs;
}

/** Published design slugs and edit times: design page prerendering and the sitemap. */
export async function getDesignIndex(): Promise<{ slug: string; updatedAt: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.gallery);

  const { data, error } = await createPublicClient()
    .from("gallery_designs")
    .select("slug, updated_at")
    .order("slug");
  if (error) throw new QueryError("getDesignIndex", error);
  return data.map((row) => ({ slug: row.slug, updatedAt: row.updated_at }));
}

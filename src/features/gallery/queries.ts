import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags, designTag } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import { toDesignSummary } from "./mappers";
import type { DesignSummary } from "./types";

const DESIGN_SUMMARY_COLUMNS =
  "id, slug, title, service_slug, occasions, sizes, papers, finishes, pinned, design_images(path, alt, sort)";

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
  if (designs.length > 0) cacheTag(...designs.map((d) => designTag(d.id)));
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
  if (designs.length > 0) cacheTag(...designs.map((d) => designTag(d.id)));
  return designs;
}

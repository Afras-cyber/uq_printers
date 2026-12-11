import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags, productTag } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import { toCategory, toProductSummary, toServiceSummary } from "./mappers";
import type { Category, ProductSummary, ServiceSummary } from "./types";

const PRODUCT_SUMMARY_COLUMNS =
  "id, slug, name, kind, price_cents, compare_at_cents, stock_qty, low_stock_at, product_images(path, alt, sort)";

/** Active printing services in display order (home tiles, services landing). */
export async function getServices(): Promise<ServiceSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.services);

  const { data, error } = await createPublicClient()
    .from("services")
    .select("slug, name, summary, config")
    .order("sort");
  if (error) throw new QueryError("getServices", error);
  return data.map(toServiceSummary);
}

/** Active categories, parents and children, in display order. */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, slug, name, kind, parent_id")
    .order("sort");
  if (error) throw new QueryError("getCategories", error);
  return data.map(toCategory);
}

/**
 * Home "Shop" strip. There is no featured flag yet, so this shows discounted products
 * first (highest compare-at price), then the newest.
 */
export async function getFeaturedProducts(limit = 4): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SUMMARY_COLUMNS)
    .order("compare_at_cents", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new QueryError("getFeaturedProducts", error);

  const products = data.map(toProductSummary);
  if (products.length > 0) cacheTag(...products.map((p) => productTag(p.id)));
  return products;
}

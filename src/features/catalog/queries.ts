import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cacheTags, productTag } from "@/lib/cache-tags";
import { QueryError } from "@/lib/query-error";
import { createPublicClient } from "@/lib/supabase/public";
import {
  toCategory,
  toPastPaperFacets,
  toProductDetail,
  toProductSummary,
  toServiceDetail,
  toServiceSummary,
} from "./mappers";
import { toPrefixTsQuery, type ShopQuery } from "./shop-params";
import type {
  Category,
  PastPaperFacets,
  ProductDetail,
  ProductSummary,
  ServiceDetail,
  ServiceSummary,
} from "./types";

const PRODUCT_SUMMARY_COLUMNS =
  "id, slug, name, kind, price_cents, compare_at_cents, stock_qty, low_stock_at, product_images(path, alt, sort)";

// Each product read is also tagged product:{id}, so one product edit refreshes every list.
const tagProducts = (products: { id: string }[]) => {
  if (products.length > 0) cacheTag(...products.map((p) => productTag(p.id)));
};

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

/** One active service with its parsed config (service pages); null when missing or inactive. */
export async function getService(slug: string): Promise<ServiceDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.services);

  const { data, error } = await createPublicClient()
    .from("services")
    .select("slug, name, summary, config")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new QueryError("getService", error);
  return data ? toServiceDetail(data) : null;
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
  tagProducts(products);
  return products;
}

/** /shop listing for one filter combination (each combination is its own cache entry). */
export async function getProducts(
  query: ShopQuery,
): Promise<{ items: ProductSummary[]; total: number }> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  let request = createPublicClient()
    .from("products")
    .select(PRODUCT_SUMMARY_COLUMNS, { count: "exact" });

  if (query.category) {
    // A top-level category includes its children (e.g. Past papers → Grade 5 Scholarship).
    const categories = await getCategories();
    const ids = categories
      .filter(
        (c) =>
          c.slug === query.category ||
          categories.some((parent) => parent.slug === query.category && parent.id === c.parentId),
      )
      .map((c) => c.id);
    if (ids.length === 0) return { items: [], total: 0 };
    request = request.in("category_id", ids);
  }
  const tsQuery = toPrefixTsQuery(query.q);
  if (tsQuery) request = request.textSearch("search", tsQuery, { config: "simple" });
  if (query.grade) request = request.eq("grade", query.grade);
  if (query.subject) request = request.eq("subject", query.subject);
  if (query.medium) request = request.eq("medium", query.medium);
  if (query.year !== null) request = request.eq("year", query.year);

  switch (query.sort) {
    case "newest":
      request = request.order("created_at", { ascending: false });
      break;
    case "price-asc":
      request = request.order("price_cents", { ascending: true });
      break;
    case "price-desc":
      request = request.order("price_cents", { ascending: false });
      break;
    default:
      // No sales data is public, so "popular" = discounted first, then newest (as on Home).
      request = request
        .order("compare_at_cents", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
  }

  const { data, error, count } = await request.order("id").range(0, query.limit - 1);
  if (error) throw new QueryError("getProducts", error);
  const items = data.map(toProductSummary);
  tagProducts(items);
  return { items, total: count ?? items.length };
}

/** Grade / subject / year / medium options for the past-paper filters. */
export async function getPastPaperFacets(): Promise<PastPaperFacets> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const { data, error } = await createPublicClient()
    .from("products")
    .select("grade, subject, year, medium")
    .eq("kind", "past_paper");
  if (error) throw new QueryError("getPastPaperFacets", error);
  return toPastPaperFacets(data);
}

const PRODUCT_DETAIL_COLUMNS = `${PRODUCT_SUMMARY_COLUMNS}, description, grade, medium, subject, year, categories(id, slug, name)`;

/**
 * Product page by slug. A renamed product is found by its old slug and returned as a
 * redirect, so shared links keep working.
 */
export async function getProduct(
  slug: string,
): Promise<{ product: ProductDetail } | { redirectTo: string } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new QueryError("getProduct", error);
  if (data) {
    cacheTag(productTag(data.id));
    return { product: toProductDetail(data) };
  }

  const renamed = await supabase
    .from("products")
    .select("slug")
    .contains("old_slugs", [slug])
    .limit(1)
    .maybeSingle();
  if (renamed.error) throw new QueryError("getProduct.oldSlug", renamed.error);
  return renamed.data ? { redirectTo: renamed.data.slug } : null;
}

/** "You may also need": same category first, then the same kind; never the product itself. */
export async function getRelatedProducts(
  product: ProductDetail,
  limit = 4,
): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const supabase = createPublicClient();
  const sameCategory = await supabase
    .from("products")
    .select(PRODUCT_SUMMARY_COLUMNS)
    .eq("category_id", product.category.id)
    .neq("id", product.id)
    .order("compare_at_cents", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (sameCategory.error) throw new QueryError("getRelatedProducts", sameCategory.error);

  let rows = sameCategory.data;
  if (rows.length < limit) {
    const sameKind = await supabase
      .from("products")
      .select(PRODUCT_SUMMARY_COLUMNS)
      .eq("kind", product.kind)
      .not("id", "in", `(${[product.id, ...rows.map((r) => r.id)].join(",")})`)
      .order("created_at", { ascending: false })
      .limit(limit - rows.length);
    if (sameKind.error) throw new QueryError("getRelatedProducts.kind", sameKind.error);
    rows = [...rows, ...sameKind.data];
  }
  const items = rows.map(toProductSummary);
  tagProducts(items);
  return items;
}

/**
 * Fresh prices and stock for cart ids (Plan §10: the cart stores only ids and quantities).
 * Unpublished or deleted products are simply missing from the result.
 */
export async function getProductsByIds(ids: string[]): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(cacheTags.catalog);
  if (ids.length === 0) return [];

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SUMMARY_COLUMNS)
    .in("id", ids);
  if (error) throw new QueryError("getProductsByIds", error);
  const items = data.map(toProductSummary);
  tagProducts(items);
  return items;
}

/** Published product slugs and edit times: product page prerendering and the sitemap. */
export async function getProductIndex(): Promise<{ slug: string; updatedAt: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(cacheTags.catalog);

  const { data, error } = await createPublicClient()
    .from("products")
    .select("slug, updated_at")
    .order("slug");
  if (error) throw new QueryError("getProductIndex", error);
  return data.map((row) => ({ slug: row.slug, updatedAt: row.updated_at }));
}

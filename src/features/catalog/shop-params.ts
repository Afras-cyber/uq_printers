import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs/server";

export const shopSorts = ["popular", "newest", "price-asc", "price-desc"] as const;
export type ShopSort = (typeof shopSorts)[number];

export const SHOP_PAGE_SIZE = 24;
const MAX_PAGES = 4;

/**
 * /shop URL filters, shared by the server listing (createLoader) and the client filter bar
 * (useQueryStates), so both always read the same values. Empty strings mean "no filter".
 */
export const shopParams = {
  q: parseAsString.withDefault(""),
  category: parseAsString.withDefault(""),
  grade: parseAsString.withDefault(""),
  subject: parseAsString.withDefault(""),
  medium: parseAsString.withDefault(""),
  year: parseAsInteger,
  sort: parseAsStringLiteral(shopSorts).withDefault("popular"),
  page: parseAsInteger.withDefault(1),
};

export const loadShopParams = createLoader(shopParams);

export type ShopQuery = {
  q: string;
  category: string;
  grade: string;
  subject: string;
  medium: string;
  year: number | null;
  sort: ShopSort;
  limit: number;
};

/** Normalised query for getProducts(): trimmed search, clamped page, sub-filters only for past papers. */
export function toShopQuery(params: Awaited<ReturnType<typeof loadShopParams>>): ShopQuery {
  const pastPapers = params.category === "past-papers";
  const page = Math.min(Math.max(params.page, 1), MAX_PAGES);
  return {
    q: params.q.trim().slice(0, 80),
    category: params.category,
    grade: pastPapers ? params.grade : "",
    subject: pastPapers ? params.subject : "",
    medium: pastPapers ? params.medium : "",
    year: pastPapers ? params.year : null,
    sort: params.sort,
    limit: page * SHOP_PAGE_SIZE,
  };
}

/**
 * "pen bo" → "pen:* & bo:*" (prefix match on every word); null when nothing searchable.
 * \p{M} keeps Sinhala/Tamil vowel signs inside their words.
 */
export function toPrefixTsQuery(q: string): string | null {
  const words =
    q
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu)
      ?.slice(0, 6) ?? [];
  return words.length > 0 ? words.map((w) => `${w}:*`).join(" & ") : null;
}

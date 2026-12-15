import type { StockState } from "@/components/shared/product-card";
import { catalogImageUrl } from "@/lib/storage";
import type { Database } from "@/types/database";
import { parseServiceConfig } from "./service-config";
import type {
  CatalogImage,
  Category,
  PastPaperFacets,
  ProductDetail,
  ProductSummary,
  ServiceDetail,
  ServiceSummary,
} from "./types";

type Tables = Database["public"]["Tables"];
export type ServiceRow = Pick<Tables["services"]["Row"], "slug" | "name" | "summary" | "config">;
export type CategoryRow = Pick<
  Tables["categories"]["Row"],
  "id" | "slug" | "name" | "kind" | "parent_id"
>;
export type ImageRow = Pick<Tables["product_images"]["Row"], "path" | "alt" | "sort">;

/** Upper bound for one cart line; the server re-checks stock in place_order. */
export const MAX_LINE_QTY = 99;
export type ProductRow = Pick<
  Tables["products"]["Row"],
  | "id"
  | "slug"
  | "name"
  | "kind"
  | "price_cents"
  | "compare_at_cents"
  | "stock_qty"
  | "low_stock_at"
> & { product_images: ImageRow[] };

export function toServiceDetail(row: ServiceRow): ServiceDetail {
  const config = parseServiceConfig(row.config);
  return {
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    fromCents: config.fromCents,
    priceUnit: config.priceUnit,
    popular: config.popular,
    config,
  };
}

export function toServiceSummary(row: ServiceRow): ServiceSummary {
  const { slug, name, summary, fromCents, priceUnit, popular } = toServiceDetail(row);
  return { slug, name, summary, fromCents, priceUnit, popular };
}

export function toCategory(row: CategoryRow): Category {
  return { id: row.id, slug: row.slug, name: row.name, kind: row.kind, parentId: row.parent_id };
}

/** Plan §8.6: null stock = unlimited; `stock_qty <= low_stock_at` shows "Only N left". */
export function toStockState(stockQty: number | null, lowStockAt: number | null): StockState {
  if (stockQty === null) return { state: "in" };
  if (stockQty === 0) return { state: "out" };
  if (lowStockAt !== null && stockQty <= lowStockAt) return { state: "low", qty: stockQty };
  return { state: "in" };
}

export function toCatalogImage(images: ImageRow[], fallbackAlt: string): CatalogImage | null {
  const first = images.toSorted((a, b) => a.sort - b.sort)[0];
  return first ? { src: catalogImageUrl(first.path), alt: first.alt || fallbackAlt } : null;
}

export function toProductSummary(row: ProductRow): ProductSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    kind: row.kind,
    priceCents: row.price_cents,
    compareAtCents: row.compare_at_cents,
    stock: toStockState(row.stock_qty, row.low_stock_at),
    maxQty: Math.min(row.stock_qty ?? MAX_LINE_QTY, MAX_LINE_QTY),
    image: toCatalogImage(row.product_images, row.name),
  };
}

export type ProductDetailRow = ProductRow &
  Pick<Tables["products"]["Row"], "description" | "grade" | "medium" | "subject" | "year"> & {
    categories: Pick<Tables["categories"]["Row"], "id" | "slug" | "name"> | null;
  };

export function toProductDetail(row: ProductDetailRow): ProductDetail {
  const images = row.product_images
    .toSorted((a, b) => a.sort - b.sort)
    .map((image) => ({ src: catalogImageUrl(image.path), alt: image.alt || row.name }));
  return {
    ...toProductSummary(row),
    description: row.description,
    category: row.categories ?? { id: "", slug: "", name: "" },
    grade: row.grade,
    medium: row.medium,
    subject: row.subject,
    year: row.year,
    images,
  };
}

type FacetRow = Pick<Tables["products"]["Row"], "grade" | "subject" | "year" | "medium">;

// "grade-5" before "grade-10": compare the numbers inside slugs, not the characters.
const natural = new Intl.Collator("en", { numeric: true }).compare;
const distinct = <T>(values: (T | null)[]) => [
  ...new Set(values.filter((v): v is T => v !== null && v !== "")),
];

export function toPastPaperFacets(rows: FacetRow[]): PastPaperFacets {
  return {
    grades: distinct(rows.map((r) => r.grade)).toSorted(natural),
    subjects: distinct(rows.map((r) => r.subject)).toSorted(natural),
    years: distinct(rows.map((r) => r.year)).toSorted((a, b) => b - a),
    media: distinct(rows.map((r) => r.medium)).toSorted(natural),
  };
}

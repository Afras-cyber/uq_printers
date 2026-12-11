import { z } from "zod";
import type { StockState } from "@/components/shared/product-card";
import { catalogImageUrl } from "@/lib/storage";
import type { Database } from "@/types/database";
import type { CatalogImage, Category, ProductSummary, ServiceSummary } from "./types";

type Tables = Database["public"]["Tables"];
export type ServiceRow = Pick<Tables["services"]["Row"], "slug" | "name" | "summary" | "config">;
export type CategoryRow = Pick<
  Tables["categories"]["Row"],
  "id" | "slug" | "name" | "kind" | "parent_id"
>;
export type ImageRow = Pick<Tables["product_images"]["Row"], "path" | "alt" | "sort">;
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

// services.config is staff-edited JSON: read only the price hint and ignore anything malformed.
const priceHintSchema = z.object({
  from_cents: z.number().int().nonnegative().optional().catch(undefined),
  price_unit: z.string().min(1).optional().catch(undefined),
});

export function toServiceSummary(row: ServiceRow): ServiceSummary {
  const hint = priceHintSchema.safeParse(row.config);
  return {
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    fromCents: hint.success ? (hint.data.from_cents ?? null) : null,
    priceUnit: hint.success ? (hint.data.price_unit ?? null) : null,
  };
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
    image: toCatalogImage(row.product_images, row.name),
  };
}

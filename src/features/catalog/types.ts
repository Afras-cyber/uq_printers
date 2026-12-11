import type { StockState } from "@/components/shared/product-card";
import type { Database } from "@/types/database";

export type ProductKind = Database["public"]["Enums"]["product_kind"];

export type ServiceSummary = {
  slug: string;
  name: string;
  summary: string | null;
  /** "From Rs. 60" price hint from services.config; null when the service has none. */
  fromCents: number | null;
  /** Unit of the price hint, e.g. "card" or "page". */
  priceUnit: string | null;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  kind: ProductKind;
  parentId: string | null;
};

export type CatalogImage = { src: string; alt: string };

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  kind: ProductKind;
  priceCents: number;
  compareAtCents: number | null;
  stock: StockState;
  image: CatalogImage | null;
};

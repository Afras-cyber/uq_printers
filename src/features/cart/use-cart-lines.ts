"use client";

import { useQuery } from "@tanstack/react-query";
import type { ProductSummary } from "@/features/catalog/types";
import { useCart } from "./store";

export type CartLine = { product: ProductSummary; qty: number };

/**
 * Cart lines with prices fetched fresh from /api/cart/lines (never from storage).
 * Products that are gone or unpublished drop out of `lines`.
 */
export function useCartLines() {
  const items = useCart((state) => state.items);
  const ids = items.map((i) => i.productId).toSorted();
  const query = useQuery({
    queryKey: ["cart-lines", ids],
    queryFn: async ({ signal }): Promise<ProductSummary[]> => {
      const res = await fetch(`/api/cart/lines?ids=${ids.join(",")}`, { signal });
      if (!res.ok) throw new Error(`cart lines ${res.status}`);
      return res.json();
    },
    enabled: ids.length > 0,
    placeholderData: (previous) => previous,
  });

  const byId = new Map((query.data ?? []).map((p) => [p.id, p]));
  const lines: CartLine[] = items.flatMap((item) => {
    const product = byId.get(item.productId);
    return product ? [{ product, qty: item.qty }] : [];
  });
  return {
    lines,
    count: items.reduce((sum, i) => sum + i.qty, 0),
    subtotalCents: lines.reduce((sum, l) => sum + l.product.priceCents * l.qty, 0),
    isLoading: query.isPending && ids.length > 0,
  };
}

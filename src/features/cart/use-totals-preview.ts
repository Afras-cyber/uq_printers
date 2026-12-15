"use client";

import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { previewTotals } from "./actions";
import type { PreviewTotalsInput } from "./schemas";

// Quantity taps arrive in bursts; one preview per pause is enough.
const DEBOUNCE_MS = 300;

/**
 * Live server totals for the cart/checkout (`previewTotals`). `data` is the ActionResult, so
 * callers show coupon and stock problems; a thrown network error lands in `isError`.
 * Pass null while there is nothing to price.
 */
export function useTotalsPreview(input: PreviewTotalsInput | null) {
  const debounced = useDebouncedValue(input, DEBOUNCE_MS);
  const query = useQuery({
    queryKey: ["totals-preview", debounced],
    queryFn: () => previewTotals(debounced),
    enabled: debounced !== null,
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });
  // Still waiting for the debounce or the server: the totals on screen may be out of date.
  const isUpdating = JSON.stringify(input) !== JSON.stringify(debounced) || query.isFetching;
  return { ...query, isUpdating };
}

"use server";

import { createAction, ok, rpcFailure } from "@/lib/action";
import { rateLimitByIp } from "@/lib/action-guards";
import { normalizePhone } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { parsePricing } from "./pricing";
import { previewTotalsSchema } from "./schemas";

// Live preview on every cart/checkout change; generous, but caps coupon-code guessing.
const PREVIEWS_PER_WINDOW = 120;
const PREVIEW_WINDOW_SECONDS = 300;

const runPreviewTotals = createAction(
  previewTotalsSchema,
  async (input) => {
    const { data, error } = await createAdminClient().rpc("preview_totals", {
      p_items: input.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
      p_fulfilment: input.fulfilment,
      p_delivery_area_id: input.deliveryAreaId,
      p_payment_method: input.paymentMethod,
      p_coupon_code: input.couponCode,
      p_phone: (input.phone && normalizePhone(input.phone)) || undefined,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure) return failure;
      throw error;
    }
    return ok(parsePricing(data));
  },
  {
    guards: [
      rateLimitByIp({
        scope: "preview_totals",
        limit: PREVIEWS_PER_WINDOW,
        windowSeconds: PREVIEW_WINDOW_SECONDS,
      }),
    ],
  },
);

/**
 * Display-only totals for the cart and checkout (Plan §9 `previewTotals`). Prices, discounts
 * and fees come from the database; `place_order` recomputes everything again.
 */
export async function previewTotals(input: unknown) {
  return runPreviewTotals(input);
}

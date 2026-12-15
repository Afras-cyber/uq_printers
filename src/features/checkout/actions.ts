"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { createAction, fail, ok, rpcFailure, type ActionResult } from "@/lib/action";
import { rateLimitByIp, turnstile } from "@/lib/action-guards";
import { productTag } from "@/lib/cache-tags";
import { setOrderAccessCookie } from "@/lib/cookies";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeliveryAreas } from "./queries";
import { PICKUP, placeShopOrderSchema } from "./schemas";
import type { PlacedOrder } from "./types";

// Generous because mobile carriers put many customers behind one address (CGNAT); this
// stops scripted floods, Turnstile and the per-key idempotency stop the rest (Plan §7).
const ORDERS_PER_WINDOW = 30;
const ORDER_WINDOW_SECONDS = 900;

const placedSchema = z.object({ code: z.string(), product_ids: z.array(z.uuid()) });

const runPlaceShopOrder = createAction(
  placeShopOrderSchema,
  async (input): Promise<ActionResult<PlacedOrder>> => {
    // The area decides local delivery vs courier; the browser only says which area.
    let fulfilment: "pickup" | "local_delivery" | "courier" = "pickup";
    let deliveryAreaId: string | undefined;
    if (input.delivery !== PICKUP) {
      const area = (await getDeliveryAreas()).find((a) => a.id === input.delivery);
      if (!area) return fail("validation", { delivery: ["deliveryRequired"] });
      fulfilment = area.localDelivery ? "local_delivery" : "courier";
      deliveryAreaId = area.id;
    }

    const { data, error } = await createAdminClient().rpc("place_order", {
      p_idempotency_key: input.idempotencyKey,
      p_name: input.name,
      p_phone: input.phone,
      p_items: input.items.map((i) => ({ product_id: i.productId, qty: i.qty })),
      p_fulfilment: fulfilment,
      p_payment_method: input.paymentMethod,
      p_email: input.email,
      p_address: fulfilment === PICKUP ? undefined : { line1: input.address, town: input.town },
      p_delivery_area_id: deliveryAreaId,
      p_coupon_code: input.couponCode,
      p_notes: input.notes,
      p_marketing_opt_in: input.marketingOptIn,
    });
    if (error) {
      const failure = rpcFailure(error);
      if (failure) return failure;
      throw error;
    }

    const placed = placedSchema.parse(data);
    // Stock changed: product pages and cart lines must not keep showing the old count.
    for (const id of placed.product_ids) revalidateTag(productTag(id), "max");
    await setOrderAccessCookie(placed.code);
    return ok({ code: placed.code });
  },
  {
    guards: [
      rateLimitByIp({
        scope: "place_order",
        limit: ORDERS_PER_WINDOW,
        windowSeconds: ORDER_WINDOW_SECONDS,
      }),
      turnstile,
    ],
  },
);

/**
 * Places a shop order (Plan §9 `placeShopOrder`): zod → rate limit → Turnstile →
 * `place_order` (idempotency, stock lock, server pricing) → order cookie.
 */
export async function placeShopOrder(input: unknown) {
  return runPlaceShopOrder(input);
}

import { z } from "zod";

// Shape returned by `preview_totals` / `compute_order_pricing` (S6.1 migration), in camelCase.
const cents = z.number().int();

const pricingSchema = z
  .object({
    lines: z.array(
      z.object({
        product_id: z.uuid(),
        name: z.string(),
        unit_price_cents: cents,
        qty: z.number().int(),
        line_total_cents: cents,
        stock_qty: z.number().int().nullable(),
        in_stock: z.boolean(),
      }),
    ),
    unavailable_product_ids: z.array(z.uuid()),
    subtotal_cents: cents,
    discount_cents: cents,
    delivery_fee_cents: cents,
    delivery_fee_pending: z.boolean(),
    cod_fee_cents: cents,
    total_cents: cents,
    offer: z.object({ id: z.uuid(), title: z.string(), via_coupon: z.boolean() }).nullable(),
    coupon: z
      .object({
        code: z.string(),
        status: z.enum([
          "applied",
          "better_offer_applied",
          "invalid",
          "used_up",
          "limit_reached",
          "not_eligible",
        ]),
      })
      .nullable(),
    free_delivery: z
      .object({
        source: z.enum(["global", "offer", "coupon"]),
        title: z.string().nullable(),
        banner: z.string().nullable(),
      })
      .nullable(),
    cod_fee_waived: z.enum(["threshold", "free_delivery"]).nullable(),
  })
  .transform((p) => ({
    lines: p.lines.map((l) => ({
      productId: l.product_id,
      name: l.name,
      unitPriceCents: l.unit_price_cents,
      qty: l.qty,
      lineTotalCents: l.line_total_cents,
      /** null = stock is not counted. */
      stockQty: l.stock_qty,
      inStock: l.in_stock,
    })),
    unavailableProductIds: p.unavailable_product_ids,
    subtotalCents: p.subtotal_cents,
    discountCents: p.discount_cents,
    deliveryFeeCents: p.delivery_fee_cents,
    deliveryFeePending: p.delivery_fee_pending,
    codFeeCents: p.cod_fee_cents,
    totalCents: p.total_cents,
    offer: p.offer && { title: p.offer.title, viaCoupon: p.offer.via_coupon },
    coupon: p.coupon,
    freeDelivery: p.free_delivery && {
      source: p.free_delivery.source,
      label: p.free_delivery.banner ?? p.free_delivery.title,
    },
    codFeeWaived: p.cod_fee_waived,
  }));

export type TotalsPreview = z.output<typeof pricingSchema>;
export type CouponStatus = NonNullable<TotalsPreview["coupon"]>["status"];

/** Parses the RPC's jsonb; an unexpected shape throws (the action reports `server`). */
export function parsePricing(value: unknown): TotalsPreview {
  return pricingSchema.parse(value);
}

/** True when every line can be bought as it stands (nothing missing or over stock). */
export function isPurchasable(preview: TotalsPreview): boolean {
  return preview.unavailableProductIds.length === 0 && preview.lines.every((l) => l.inStock);
}

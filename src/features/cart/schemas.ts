import { z } from "zod";
import { cartItemsSchema } from "./items";

// Same format as coupons.code; messages are keys under `validation` in messages/en.json.
export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,32}$/, "couponInvalid");

export const fulfilmentSchema = z.enum(["pickup", "local_delivery", "courier"]);
export const paymentMethodSchema = z.enum(["cod", "bank_transfer"]);

/**
 * `previewTotals` input (Plan §9): only ids, quantities and choices — never prices.
 * Checkout (S6.3) adds fulfilment, area, payment and phone; the cart sends items + coupon.
 */
export const previewTotalsSchema = z.object({
  items: cartItemsSchema.min(1).max(50),
  fulfilment: fulfilmentSchema.optional(),
  deliveryAreaId: z.uuid().optional(),
  paymentMethod: paymentMethodSchema.optional(),
  couponCode: couponCodeSchema.optional(),
  /** Raw input; normalised on the server and only used for per-phone coupon limits. */
  phone: z.string().trim().max(32).optional(),
});

export type PreviewTotalsInput = z.input<typeof previewTotalsSchema>;

/** Cart coupon field. */
export const couponFormSchema = z.object({ code: couponCodeSchema });

export type CouponFormInput = z.input<typeof couponFormSchema>;
export type CouponFormValues = z.output<typeof couponFormSchema>;

import { z } from "zod";
import { cartItemsSchema } from "@/features/cart/items";
import { couponCodeSchema, paymentMethodSchema } from "@/features/cart/schemas";
import { normalizePhone } from "@/lib/phone";

/** Radio value for collecting the order at the shop; every other value is a delivery area id. */
export const PICKUP = "pickup";

// Error messages are keys under `validation` in messages/en.json.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .transform((v) => v || undefined)
    .optional();

const checkoutFields = {
  name: z.string().trim().min(2, "nameRequired").max(80, "nameTooLong"),
  phone: z
    .string()
    .trim()
    .min(1, "phoneRequired")
    .transform((value, ctx) => {
      const e164 = normalizePhone(value);
      if (!e164) {
        ctx.addIssue({ code: "custom", message: "phoneInvalid" });
        return z.NEVER;
      }
      return e164;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "tooLong")
    .refine((v) => v === "" || z.email().safeParse(v).success, "emailInvalid")
    .transform((v) => v || undefined)
    .optional(),
  address: optionalText(200),
  town: optionalText(80),
  /** PICKUP or a delivery area id. */
  delivery: z
    .string({ error: "deliveryRequired" })
    .refine((v) => v === PICKUP || z.uuid().safeParse(v).success, "deliveryRequired"),
  paymentMethod: z.enum(paymentMethodSchema.options, { error: "paymentRequired" }),
  notes: optionalText(1000),
  marketingOptIn: z.boolean(),
};

type Fields = { delivery: string; address?: string; town?: string };

// Address is needed for every delivery, not for pickup.
function requireAddress(value: Fields, ctx: z.RefinementCtx) {
  if (value.delivery === PICKUP) return;
  if (!value.address)
    ctx.addIssue({ code: "custom", path: ["address"], message: "addressRequired" });
  if (!value.town) ctx.addIssue({ code: "custom", path: ["town"], message: "townRequired" });
}

/** The visible checkout form (react-hook-form). */
export const checkoutFormSchema = z.object(checkoutFields).superRefine(requireAddress);

/** `placeShopOrder` input: the form plus cart, coupon and the anti-abuse fields. */
export const placeShopOrderSchema = z
  .object({
    ...checkoutFields,
    items: cartItemsSchema.min(1).max(50),
    couponCode: couponCodeSchema.optional(),
    /** One per checkout mount; place_order replays the first response for a repeat. */
    idempotencyKey: z.string().min(8).max(100),
    turnstileToken: z.string().min(1, "botCheck").max(2048),
    /** Honeypot: hidden from people, filled by naive bots. */
    company: z.string().max(0).optional(),
  })
  .superRefine(requireAddress);

export type CheckoutFormInput = z.input<typeof checkoutFormSchema>;
export type CheckoutFormValues = z.output<typeof checkoutFormSchema>;
export type PlaceShopOrderInput = z.input<typeof placeShopOrderSchema>;

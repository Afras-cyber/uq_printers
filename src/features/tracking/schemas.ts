import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

// orders.code = 'UP-' || nextval(order_code_seq), starting at 1001.
const ORDER_CODE = /^UP-\d{4,}$/;

/** "up 1042", "#UP1042" and "1042" all become "UP-1042"; anything else is returned as typed. */
export function normalizeOrderCode(input: string): string {
  const compact = input.replace(/[\s#]/g, "").toUpperCase();
  const digits = /^(?:UP-?)?(\d+)$/.exec(compact)?.[1];
  return digits ? `UP-${digits}` : compact;
}

// Error messages are keys under `validation` in messages/en.json.
export const trackOrderSchema = z.object({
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
  code: z
    .string()
    .trim()
    .min(1, "orderCodeRequired")
    .transform(normalizeOrderCode)
    .pipe(z.string().regex(ORDER_CODE, "orderCodeInvalid")),
});

export type TrackOrderInput = z.input<typeof trackOrderSchema>;
export type TrackOrderValues = z.output<typeof trackOrderSchema>;

const orderCode = z
  .string()
  .trim()
  .transform(normalizeOrderCode)
  .pipe(z.string().regex(ORDER_CODE));

/** Inputs of the cookie-gated order actions on /track/[code]. */
export const orderActionSchemas = {
  code: z.object({ code: orderCode }),
  accept: z.object({ code: orderCode, paymentMethod: z.enum(["cod", "bank_transfer"]) }),
  cancel: z.object({
    code: orderCode,
    reason: z
      .string()
      .trim()
      .max(500, "tooLong")
      .transform((v) => v || undefined)
      .optional(),
  }),
  message: z.object({
    code: orderCode,
    body: z.string().trim().min(1, "messageRequired").max(1000, "tooLong"),
  }),
};

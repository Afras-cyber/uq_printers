import { z } from "zod";
import { parseRupeesToCents } from "@/lib/money";
import { ORDER_STATUSES } from "./filters";

// Error messages are keys under `validation` in messages/en.json.
const MAX_FEE_CENTS = 10_000_000; // Rs. 100,000, same cap as the S10.1 RPCs

/** A rupee amount typed by staff ("350", "1,250.50") → integer cents. */
export const rupeesField = z
  .string()
  .trim()
  .min(1, "amountRequired")
  .transform((value, ctx) => {
    const cents = parseRupeesToCents(value);
    if (cents === null || cents > MAX_FEE_CENTS) {
      ctx.addIssue({ code: "custom", message: "feeInvalid" });
      return z.NEVER;
    }
    return cents;
  });

const reason = z.string().trim().min(1, "reasonRequired").max(500, "tooLong");
const orderId = z.uuid();

export const setOrderStatusSchema = z
  .object({
    orderId,
    to: z.enum(ORDER_STATUSES),
    note: z.string().trim().max(500, "tooLong").optional(),
    courierName: z.string().trim().max(80, "tooLong").optional(),
    trackingNumber: z.string().trim().max(80, "tooLong").optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.to === "cancelled" || value.to === "declined") && !value.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "reasonRequired" });
    }
  });

export const courierFeeSchema = z.object({ orderId, fee: rupeesField });

export const orderFeesSchema = z.object({
  orderId,
  deliveryFee: rupeesField,
  codFee: rupeesField,
  reason,
});

export const reviewPaymentSchema = z
  .object({
    paymentId: z.uuid(),
    approve: z.boolean(),
    reason: z.string().trim().max(500, "tooLong").optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.approve && !value.reason) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "reasonRequired" });
    }
  });

const body = z.string().trim().min(1, "messageRequired").max(2000, "tooLong");
export const orderMessageSchema = z.object({ orderId, body });
export const orderNoteSchema = z.object({ orderId, body });

export type SetOrderStatusInput = z.input<typeof setOrderStatusSchema>;

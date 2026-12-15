import { z } from "zod";
import { orderActionSchemas } from "@/features/tracking/schemas";
import { fileIdSchema } from "@/features/uploads/schemas";

// Error messages are keys under `validation` in messages/en.json.
/** `attachPaymentSlip`: the order (cookie-gated) and one checked `slip/…` upload. */
export const attachPaymentSlipSchema = orderActionSchemas.code.extend({
  fileId: z
    .string({ error: "slipRequired" })
    .min(1, "slipRequired")
    .pipe(fileIdSchema.refine((id) => id.startsWith("slip/"), "slipRequired")),
  fileName: z.string().trim().max(200).optional(),
});

export type AttachPaymentSlipInput = z.input<typeof attachPaymentSlipSchema>;

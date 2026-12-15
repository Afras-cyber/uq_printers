import { z } from "zod";

export const quickToggleSchema = z.object({
  toggle: z.enum(["emergencyClosed", "freeDelivery", "codFee"]),
  value: z.boolean(),
});

export type QuickToggleInput = z.infer<typeof quickToggleSchema>;

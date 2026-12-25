import { revalidateTag } from "next/cache";
import { z } from "zod";
import { productTag } from "@/lib/cache-tags";
import { cronHandler } from "@/lib/cron";
import { createAdminClient } from "@/lib/supabase/admin";

const resultSchema = z.object({
  orders: z.number(),
  quotes: z.number(),
  product_ids: z.array(z.string()),
});

/** Plan §9 `POST /api/cron/expire`: closes unpaid orders and old quotes; stock goes back. */
export const POST = cronHandler("expire", async () => {
  const { data, error } = await createAdminClient().rpc("expire_orders");
  if (error) throw error;
  const { orders, quotes, product_ids } = resultSchema.parse(data);
  for (const id of product_ids) revalidateTag(productTag(id), "max");
  return { orders, quotes };
});

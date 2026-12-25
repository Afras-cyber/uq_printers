import { z } from "zod";
import { ORDERS_BUCKET } from "@/features/uploads/server";
import { cronHandler } from "@/lib/cron";
import { createAdminClient } from "@/lib/supabase/admin";

const resultSchema = z.object({
  enabled: z.boolean(),
  customers: z.number(),
  files: z.array(z.object({ id: z.string(), path: z.string() })),
});
// Small enough for one Storage call and one URL-length `in` filter.
const CHUNK = 100;

/**
 * Anonymises customers past the retention period and deletes their files (ADR-013). Does nothing
 * until `shop_settings.customer_retention_enabled` is on. A file whose deletion fails stays
 * listed, so the next run tries it again.
 */
export const POST = cronHandler("retention", async () => {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("run_customer_retention");
  if (error) throw error;
  const { enabled, customers, files } = resultSchema.parse(data);
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const removed = await supabase.storage.from(ORDERS_BUCKET).remove(chunk.map((f) => f.path));
    if (removed.error) throw removed.error;
    const marked = await supabase
      .from("order_files")
      .update({ purged_at: new Date().toISOString(), original_name: null })
      .in(
        "id",
        chunk.map((f) => f.id),
      );
    if (marked.error) throw marked.error;
  }
  return { enabled, customers, files: files.length };
});

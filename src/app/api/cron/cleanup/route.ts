import { deleteStaleUploads } from "@/features/uploads/server";
import { cronHandler } from "@/lib/cron";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Plan §9 `POST /api/cron/cleanup`: deletes `incoming` uploads never attached within 24 hours
 * and rate-limit windows older than a day.
 */
const cleanup = cronHandler("cleanup", async () => {
  const uploads = await deleteStaleUploads();
  const { count, error } = await createAdminClient()
    .from("rate_limits")
    .delete({ count: "exact" })
    .lt("window_start", new Date(Date.now() - DAY_MS).toISOString());
  if (error) throw error;
  return { uploads, rateLimits: count ?? 0 };
});

export const GET = cleanup;
export const POST = cleanup;

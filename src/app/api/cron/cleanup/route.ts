import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { deleteStaleUploads } from "@/features/uploads/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

function authorized(request: NextRequest): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${getServerEnv().CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Plan §9 `POST /api/cron/cleanup`: deletes `incoming` uploads never attached within 24 hours
 * and rate-limit windows older than a day. `Authorization: Bearer <CRON_SECRET>`; GET too,
 * because Vercel Cron sends GET.
 */
async function cleanup(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const uploads = await deleteStaleUploads();
    const { count, error } = await createAdminClient()
      .from("rate_limits")
      .delete({ count: "exact" })
      .lt("window_start", new Date(Date.now() - DAY_MS).toISOString());
    if (error) throw error;
    return NextResponse.json({ uploads, rateLimits: count ?? 0 });
  } catch (error) {
    console.error("[cron/cleanup]", error instanceof Error ? error.name : "error");
    return NextResponse.json({ error: "cleanup_failed" }, { status: 500 });
  }
}

export const GET = cleanup;
export const POST = cleanup;

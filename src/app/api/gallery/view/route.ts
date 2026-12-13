import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  isBot,
  secondsUntilShopMidnight,
  VIEW_COOKIE,
  viewedToday,
  withView,
} from "@/features/gallery/view-cookie";
import { getServerEnv, isProduction } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const bodySchema = z.object({ designId: z.uuid() });
// Generous per-network limit: protects the counters from scripted inflation, not people.
const VIEWS_PER_HOUR = 120;

/**
 * Counts a design view once per browser per Colombo day (Plan §8.8). Always answers 204 so
 * the response reveals nothing; the address is only used as a salted hash for rate limiting.
 */
export async function POST(request: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  if (isBot(request.headers.get("user-agent"))) return done;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return done;
  const { designId } = parsed.data;

  const viewed = viewedToday(request.cookies.get(VIEW_COOKIE)?.value);
  if (viewed.includes(designId)) return done;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ipHash = createHmac("sha256", getServerEnv().ORDER_COOKIE_SECRET)
    .update(`design-view:${ip}`)
    .digest("base64url")
    .slice(0, 22);

  try {
    const supabase = createAdminClient();
    const allowed = await supabase.rpc("consume_rate_limit", {
      p_key: `design_view:${ipHash}`,
      p_limit: VIEWS_PER_HOUR,
      p_window_seconds: 3600,
    });
    if (allowed.error) throw allowed.error;
    if (allowed.data) {
      const recorded = await supabase.rpc("record_design_event", {
        p_design_id: designId,
        p_kind: "view",
      });
      if (recorded.error) throw recorded.error;
    }
  } catch (error) {
    // Error code only: never the address or request body.
    console.error("[design-view]", (error as { code?: string }).code ?? "error");
    return done;
  }

  done.cookies.set(VIEW_COOKIE, withView(viewed, designId), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: secondsUntilShopMidnight(),
  });
  return done;
}
